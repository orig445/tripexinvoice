import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export const ProtectedRoute = ({ children, requireAdmin = false }: ProtectedRouteProps) => {
  const { user, isAdmin, isLoading } = useAuth();

  const location = useLocation();
  const assurance = useQuery({
    queryKey: ["route-assurance", user?.id, location.pathname],
    enabled: !!user && !isLoading,
    staleTime: 0,
    queryFn: async () => {
      const { error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (error) throw error;
      return data;
    },
    retry: false,
  });

  if (isLoading || (user && assurance.isPending)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (assurance.isError) {
    return <div className="min-h-screen grid place-items-center bg-background"><div className="space-y-4 text-center"><p role="alert">Could not verify account security. Please try again.</p><button className="text-primary underline" onClick={() => assurance.refetch()}>Retry verification</button></div></div>;
  }

  if (assurance.data?.nextLevel === "aal2" && assurance.data.currentLevel !== "aal2") {
    return <Navigate to="/verify-2fa" replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};
