ALTER TABLE public.fest_settings ADD COLUMN page_content jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.events ADD COLUMN removed_at timestamptz;
ALTER TABLE public.events ADD COLUMN image_url text NOT NULL DEFAULT '';
COMMENT ON COLUMN public.events.removed_at IS 'Soft removal from public catalogue; preserve existing registrations, tickets and sheets.';
CREATE OR REPLACE FUNCTION public.guard_event_registration() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM 1 FROM public.events WHERE id = NEW.event_id AND removed_at IS NULL AND registration_open = true FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event registrations are closed'; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER guard_event_registration BEFORE INSERT ON public.registrations FOR EACH ROW EXECUTE FUNCTION public.guard_event_registration();