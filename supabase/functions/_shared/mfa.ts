import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/** Verify the caller and check server-side enrollment; never trust a client MFA flag. */
export async function requireCompletedMfa(req: Request, corsHeaders: Record<string, string>): Promise<Response | null> {
  const headers = { ...corsHeaders, "Content-Type": "application/json" };
  const authorization = req.headers.get("Authorization");
  if (!authorization) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers });
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers });
  const { data, error } = await client.rpc("has_completed_mfa");
  if (error) return new Response(JSON.stringify({ error: "Could not verify account security" }), { status: 503, headers });
  if (data !== true) return new Response(JSON.stringify({ error: "Two-factor authentication required", code: "MFA_REQUIRED" }), { status: 403, headers });
  return null;
}
