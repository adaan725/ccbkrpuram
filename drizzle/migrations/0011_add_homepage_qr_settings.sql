ALTER TABLE public.fest_settings
  ADD COLUMN home_qr_url TEXT,
  ADD COLUMN home_qr_caption TEXT NOT NULL DEFAULT '';

COMMENT ON COLUMN public.fest_settings.home_qr_url IS 'Optional admin-uploaded QR image URL shown on the public homepage above the footer';
COMMENT ON COLUMN public.fest_settings.home_qr_caption IS 'Optional caption displayed under the homepage QR image';