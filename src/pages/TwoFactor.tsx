import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function TwoFactor({ setup = false }: { setup?: boolean }) {
  const { user, isLoading, signOut } = useAuth();
  const [enrollment, setEnrollment] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [enabled, setEnabled] = useState(false);
  const factors = useQuery({
    queryKey: ["mfa-factors", user?.id], enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;
      return data.totp;
    }, retry: false,
  });
  const assurance = useQuery({
    queryKey: ["mfa-assurance", user?.id, enabled], enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (error) throw error;
      return data;
    }, retry: false,
  });

  if (isLoading) return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin" aria-label="Loading" /></div>;
  if (!user) return <Navigate to="/auth" replace />;
  if (!setup && assurance.data && assurance.data.nextLevel !== "aal2") return <Navigate to="/" replace />;
  if (!setup && assurance.data?.currentLevel === "aal2") return <Navigate to="/" replace />;

  const start = async () => {
    setBusy(true); setMessage("");
    try {
      // Discard abandoned, unverified TOTP enrollments before creating a new one.
      const { data: all, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      for (const factor of all.all.filter(f => f.factor_type === "totp" && f.status === "unverified")) {
        const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (error) throw error;
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Tripex authenticator", issuer: "Tripex" });
      if (error) throw error;
      setEnrollment({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    } catch { setMessage("Could not start setup. Please try again."); }
    finally { setBusy(false); }
  };
  const verify = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const factorId = enrollment?.id ?? factors.data?.[0]?.id;
      if (!factorId) throw new Error("Missing factor");
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) throw error;
      setEnrollment(null); setCode(""); setEnabled(true);
      await Promise.all([factors.refetch(), assurance.refetch()]);
      // A full reload clears all cached account data and revalidates the elevated session.
      if (!setup) window.location.replace("/");
    } catch { setMessage("Verification failed. Enter a fresh code from your authenticator and try again."); }
    finally { setBusy(false); }
  };
  const disable = async () => {
    if (!window.confirm("Disable two-factor authentication for your account?")) return;
    setBusy(true); setMessage("");
    try {
      for (const factor of factors.data ?? []) {
        const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (error) throw error;
      }
      await Promise.all([factors.refetch(), assurance.refetch()]);
      setEnabled(false); setMessage("Two-factor authentication has been disabled.");
    } catch { setMessage("Could not disable two-factor authentication. Verify your current session and try again."); }
    finally { setBusy(false); }
  };
  const hasFactor = !!factors.data?.length;
  const needsVerification = !setup || (hasFactor && assurance.data?.currentLevel !== "aal2");
  const loading = factors.isPending || assurance.isPending;
  const failed = factors.isError || assurance.isError;
  return <div className="min-h-screen bg-gradient-hero flex items-center justify-center p-4" dir="ltr">
    <Card className="w-full max-w-md shadow-xl">
      <CardHeader className="text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-primary mb-3" />
        <CardTitle>{setup ? "Account security" : "Two-factor authentication"}</CardTitle>
        <CardDescription>{setup ? "Protect your account with an authenticator app." : "Enter the code from your authenticator to finish signing in."}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {loading ? <p role="status">Checking account security...</p> : failed ? <div role="alert" className="space-y-3"><p>Could not check your security settings. Access stays locked until verification succeeds.</p><Button onClick={() => { void factors.refetch(); void assurance.refetch(); }}>Retry</Button></div> : <>
          {setup && !hasFactor && !enrollment && <><p className="text-sm text-muted-foreground">Use an app such as Google Authenticator or Microsoft Authenticator. Keep access to your authenticator: password reset does not remove two-factor authentication.</p><Button className="w-full" disabled={busy} onClick={start}>Enable two-factor authentication</Button></>}
          {setup && hasFactor && !needsVerification && <><p role="status" className="text-primary font-medium">Two-factor authentication is enabled.</p><Button variant="outline" className="w-full" disabled={busy} onClick={disable}>Disable two-factor authentication</Button></>}
          {enrollment && <div className="space-y-3"><p className="text-sm">Scan this QR code with your authenticator app, then enter its six-digit code below.</p><img className="mx-auto w-52 h-52 bg-white rounded-lg" src={enrollment.qr.startsWith("data:") ? enrollment.qr : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(enrollment.qr)}`} alt="Authenticator setup QR code" /><details><summary className="text-sm cursor-pointer">Cannot scan? Use the setup key</summary><p className="break-all font-mono text-sm p-3 border rounded mt-2">{enrollment.secret}</p></details></div>}
          {(enrollment || needsVerification) && <form onSubmit={verify} className="space-y-3"><Label htmlFor="mfa-code">Authentication code</Label><Input id="mfa-code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} placeholder="6-digit code" /><Button className="w-full" disabled={busy || code.length !== 6 || (!enrollment && !hasFactor)} type="submit">{busy ? "Verifying..." : "Verify code"}</Button></form>}
        </>}
        {message && <p role="alert" className="text-sm">{message}</p>}
        {setup && <Link className="block text-center text-sm text-primary" to="/">Back to chat</Link>}
        <Button className="w-full" variant="ghost" disabled={busy} onClick={signOut}>Sign Out</Button>
      </CardContent>
    </Card>
  </div>;
}
