-- Add an isolated editorial store. Existing tables and their records are untouched.
BEGIN;
CREATE TABLE IF NOT EXISTS public.institutional_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section text NOT NULL CHECK (section IN ('international-conference', 'journal', 'newsletter', 'value-added-courses', 'fest')),
  draft jsonb NOT NULL,
  published jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS institutional_content_section_idx
  ON public.institutional_content (section, updated_at DESC);
ALTER TABLE public.institutional_content ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.institutional_content FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.institutional_content TO service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('institutional-content', 'institutional-content', false, 5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;
COMMIT;
