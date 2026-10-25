ALTER TABLE public.events ADD COLUMN coordinator_name text NOT NULL DEFAULT '';
ALTER TABLE public.events ADD COLUMN coordinator_contact text NOT NULL DEFAULT '';
COMMENT ON COLUMN public.events.coordinator_name IS 'Event coordinator name, editable by admin';
COMMENT ON COLUMN public.events.coordinator_contact IS 'Event coordinator contact (phone/email), editable by admin';