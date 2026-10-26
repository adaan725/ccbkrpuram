CREATE TABLE public.core_committee (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL DEFAULT '[Member name]',
 designation text NOT NULL DEFAULT '[Designation]',
 contact text NOT NULL DEFAULT '[Contact details]',
 photo_url text NOT NULL DEFAULT '',
 sort_order integer NOT NULL DEFAULT 0,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.core_committee TO service_role;
GRANT SELECT ON public.core_committee TO anon, authenticated;
ALTER TABLE public.core_committee ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Committee is publicly displayed" ON public.core_committee FOR SELECT TO anon, authenticated USING (true);