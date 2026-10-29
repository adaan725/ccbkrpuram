-- Migration 0014: Allow students to register for multiple events using the same USN
-- Drop any table-wide unique constraints on registrations that prevent multi-event registration:
ALTER TABLE public.registrations DROP CONSTRAINT IF EXISTS registrations_usn_key CASCADE;
ALTER TABLE public.registrations DROP CONSTRAINT IF EXISTS registrations_email_key CASCADE;
ALTER TABLE public.registrations DROP CONSTRAINT IF EXISTS registrations_mobile_key CASCADE;

-- Drop any standalone unique indexes on usn, email, or mobile:
DROP INDEX IF EXISTS public.registrations_usn_key;
DROP INDEX IF EXISTS public.registrations_usn_idx;
DROP INDEX IF EXISTS public.registrations_usn_unique;
DROP INDEX IF EXISTS public.registrations_unique_usn;
DROP INDEX IF EXISTS public.registrations_lower_usn_idx;
DROP INDEX IF EXISTS public.registrations_email_key;
DROP INDEX IF EXISTS public.registrations_email_idx;
DROP INDEX IF EXISTS public.registrations_mobile_key;

-- Ensure the scoped composite unique index exists:
-- Allows the same USN across DIFFERENT events, but blocks registering twice for the SAME event.
DROP INDEX IF EXISTS public.registrations_unique_usn_event;
CREATE UNIQUE INDEX registrations_unique_usn_event
ON public.registrations (event_id, lower(usn))
WHERE status <> 'CANCELLED';
