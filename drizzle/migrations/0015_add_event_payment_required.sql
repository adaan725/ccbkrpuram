-- Migration 0015: Add payment_required flag to events (defaults to true for all existing events)
ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS payment_required boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.events.payment_required IS 'Whether registration for this event requires UPI payment. When false, the event is free of cost and entry ticket is issued immediately upon registration.';
