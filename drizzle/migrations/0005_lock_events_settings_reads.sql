DROP POLICY IF EXISTS "settings public read" ON public.fest_settings;
DROP POLICY IF EXISTS "events public read" ON public.events;
REVOKE SELECT ON public.fest_settings FROM anon, authenticated;
REVOKE SELECT ON public.events FROM anon, authenticated;
GRANT ALL ON public.fest_settings TO service_role;
GRANT ALL ON public.events TO service_role;