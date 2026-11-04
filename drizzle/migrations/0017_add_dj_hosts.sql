-- Create dj_hosts table for DJ Night, Live Band and special guest acts
CREATE TABLE IF NOT EXISTS public.dj_hosts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL DEFAULT 'DJ', -- 'DJ' or 'BAND' (or 'HOST')
  slug text NOT NULL UNIQUE,           -- e.g. 'dj', 'band', 'dj-night'
  name text NOT NULL,                  -- Artist / Act name

  -- Native Typography Fields (Admin Controlled for Homepage Section)
  eyebrow text DEFAULT '',             -- e.g. 'PRO NIGHT · ELECTRONIC & EDM' or 'CAMBRIDGE COLLEGE PRESENTS'
  heading text DEFAULT '',             -- e.g. 'The DJ Night Experience'
  tagline text DEFAULT '',             -- e.g. 'Feel the bass and pulsating live beats'
  description text DEFAULT '',         -- Section description paragraph

  -- Inside Dedicated Page Typography (/dj and /band)
  inside_eyebrow text DEFAULT '',      -- e.g. 'CAMBRIDGE COLLEGE PRESENTS · INARA 2026'
  inside_heading text DEFAULT '',      -- e.g. 'DJ Night — The Stage & Sound'
  inside_intro text DEFAULT '',        -- Intro text for the dedicated page

  -- Event & Venue Info
  performance_date text DEFAULT '',    -- e.g. 'Day 1 · Nov 14, 2026'
  performance_time text DEFAULT '',    -- e.g. '7:30 PM onwards'
  stage_venue text DEFAULT '',         -- e.g. 'Main Open-Air Amphitheatre'
  badge text DEFAULT 'HEADLINER',      -- e.g. 'PRO NIGHT HEADLINER', 'LIVE IN CONCERT'
  social_url text DEFAULT '',          -- Instagram / Spotify / YouTube link

  -- Images & Story Feed
  card_photo_url text DEFAULT '',      -- Direct image link or uploaded image
  story_blocks jsonb NOT NULL DEFAULT '[]'::jsonb, -- Array of { id, photo_url, description }

  -- Controls
  sort_order integer NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for fast query and sorting
CREATE INDEX IF NOT EXISTS dj_hosts_category_idx ON public.dj_hosts(category);
CREATE INDEX IF NOT EXISTS dj_hosts_sort_order_idx ON public.dj_hosts(sort_order);
CREATE INDEX IF NOT EXISTS dj_hosts_slug_idx ON public.dj_hosts(slug);

-- Permissions and Row Level Security
GRANT ALL ON public.dj_hosts TO service_role;
GRANT SELECT ON public.dj_hosts TO anon, authenticated;
ALTER TABLE public.dj_hosts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "DJ and hosts are publicly viewable" ON public.dj_hosts;
CREATE POLICY "DJ and hosts are publicly viewable"
ON public.dj_hosts FOR SELECT TO anon, authenticated
USING (is_published = true);
