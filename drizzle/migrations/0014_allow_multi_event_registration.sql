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

-- Ensure the composite unique index exists (allows same USN across different events, but not twice for the same event):
DROP INDEX IF EXISTS public.registrations_unique_usn_event;
CREATE UNIQUE INDEX registrations_unique_usn_event
ON public.registrations (event_id, lower(usn))
WHERE status <> 'CANCELLED';

-- Allow multi-event payment submissions with the same UTR (flagged for review via duplicate_flag):
DROP INDEX IF EXISTS public.payment_utr_unique;
CREATE UNIQUE INDEX IF NOT EXISTS payment_one_submission_per_utr_and_reg
ON public.payment_submissions (registration_id, upper(utr))
WHERE status <> 'REJECTED';
