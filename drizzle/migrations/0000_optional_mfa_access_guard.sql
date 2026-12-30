CREATE OR REPLACE FUNCTION public.has_completed_mfa()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT auth.uid() IS NOT NULL AND (
   COALESCE(auth.jwt()->>'aal', '') = 'aal2'
   OR NOT EXISTS (SELECT 1 FROM auth.mfa_factors WHERE user_id = auth.uid() AND status = 'verified')
 );
$$;
REVOKE ALL ON FUNCTION public.has_completed_mfa() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_completed_mfa() TO authenticated, service_role;
DO $$
DECLARE t record;
BEGIN
 FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
 LOOP
   EXECUTE format('CREATE POLICY require_completed_mfa ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((select public.has_completed_mfa())) WITH CHECK ((select public.has_completed_mfa()))', t.relname);
 END LOOP;
END $$;
CREATE POLICY require_completed_mfa ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated USING ((select public.has_completed_mfa())) WITH CHECK ((select public.has_completed_mfa()));