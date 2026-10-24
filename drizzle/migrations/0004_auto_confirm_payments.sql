ALTER TABLE public.fest_settings ADD COLUMN IF NOT EXISTS auto_confirm_payments boolean NOT NULL DEFAULT true;
ALTER TABLE public.payment_submissions ADD COLUMN IF NOT EXISTS auto_confirmed boolean NOT NULL DEFAULT false;
ALTER TABLE public.payment_submissions ADD COLUMN IF NOT EXISTS authenticity_score numeric;
ALTER TABLE public.tickets ALTER COLUMN issued_by DROP NOT NULL;