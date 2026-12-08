-- Run as the database owner after creating a dedicated tallyara_app PostgreSQL login.
DO $runtime_role$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_roles AS role
    WHERE role.rolname = 'tallyara_app' AND role.rolcanlogin
      AND NOT (role.rolsuper OR role.rolcreatedb OR role.rolcreaterole OR role.rolreplication OR role.rolbypassrls)
      AND NOT EXISTS (SELECT 1 FROM pg_auth_members AS membership WHERE membership.member = role.oid)
  ) THEN
    RAISE EXCEPTION 'Create tallyara_app as a dedicated login without additional roles or administrative privileges';
  END IF;

  IF has_schema_privilege('tallyara_app', 'public', 'CREATE')
    OR has_database_privilege('tallyara_app', current_database(), 'CREATE') THEN
    RAISE EXCEPTION 'The runtime role must not have CREATE on the database or the public schema';
  END IF;

  EXECUTE format('GRANT CONNECT ON DATABASE %I TO tallyara_app', current_database());
  EXECUTE format('ALTER ROLE tallyara_app IN DATABASE %I SET statement_timeout = %L', current_database(), '8s');
  EXECUTE format('ALTER ROLE tallyara_app IN DATABASE %I SET lock_timeout = %L', current_database(), '3s');
  EXECUTE format('ALTER ROLE tallyara_app IN DATABASE %I SET idle_in_transaction_session_timeout = %L', current_database(), '10s');
END
$runtime_role$;

GRANT USAGE ON SCHEMA public TO tallyara_app;
GRANT SELECT, INSERT, UPDATE ON public.apps, public.workspace_settings, public.request_limits TO tallyara_app;
GRANT SELECT, INSERT ON public.saved_funnels TO tallyara_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.query_cache TO tallyara_app;
