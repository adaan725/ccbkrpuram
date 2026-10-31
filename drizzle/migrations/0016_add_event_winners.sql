-- Create event_winners table for the Wall of Fame
CREATE TABLE IF NOT EXISTS public.event_winners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name text NOT NULL,
  position text NOT NULL DEFAULT '1st Place',
  sort_order integer NOT NULL DEFAULT 1,
  winner_name text NOT NULL,
  team_members text DEFAULT NULL,
  college_name text NOT NULL DEFAULT '',
  prize text DEFAULT NULL,
  description text DEFAULT NULL,
  photo_url text NOT NULL DEFAULT '',
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for fast query and sorting
CREATE INDEX IF NOT EXISTS event_winners_sort_order_idx ON public.event_winners(sort_order);
CREATE INDEX IF NOT EXISTS event_winners_event_name_idx ON public.event_winners(event_name);

-- Permissions and Row Level Security
GRANT ALL ON public.event_winners TO service_role;
GRANT SELECT ON public.event_winners TO anon, authenticated;
ALTER TABLE public.event_winners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Event winners are publicly viewable" ON public.event_winners;
CREATE POLICY "Event winners are publicly viewable"
ON public.event_winners
FOR SELECT
TO anon, authenticated
USING (is_published = true);
