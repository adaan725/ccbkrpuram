-- === Migration: 0000_migration.sql ===
create extension if not exists pgcrypto with schema extensions;

create type public.app_role as enum ('admin','volunteer');
create type public.event_category as enum ('CULTURAL','ART','MANAGEMENT','TECHNICAL','SPORTS');
create type public.fee_unit as enum ('PER_PERSON','PER_TEAM');
create type public.registration_status as enum ('PAYMENT_DUE','PAYMENT_PENDING','APPROVED','PAYMENT_REJECTED','CANCELLED');
create type public.payment_status as enum ('SUBMITTED','APPROVED','REJECTED');
create type public.ticket_status as enum ('ACTIVE','REVOKED');

-- roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create policy "own roles readable" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

-- first ever signed-up user becomes admin (bootstrap)
create or replace function public.bootstrap_first_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles(user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_user_created_bootstrap after insert on auth.users for each row execute function public.bootstrap_first_admin();

-- fest settings (single row)
create table public.fest_settings (
  id int primary key default 1 check (id = 1),
  fest_name text not null default '[Fest Name]',
  tagline text not null default '[Theme / tagline]',
  college_name text not null default '[Host College]',
  logo_url text,
  event_dates text not null default '[Event dates]',
  venue text not null default '[Venue]',
  upi_id text not null default '[official-upi-id@bank]',
  upi_payee_name text not null default '[Payee name]',
  payment_qr_url text,
  contact_email text not null default '[contact email]',
  contact_phone text not null default '[contact phone]',
  organizer text not null default '[Organizing committee]',
  rules text not null default 'Carry a valid college ID card. Report 30 minutes before your event. Decisions of the judges are final. Fees once paid are non-refundable.',
  updated_at timestamptz not null default now()
);
grant select on public.fest_settings to anon, authenticated;
grant all on public.fest_settings to service_role;
alter table public.fest_settings enable row level security;
create policy "settings public read" on public.fest_settings for select to anon, authenticated using (true);
insert into public.fest_settings(id) values (1);

-- events
create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category public.event_category not null,
  description text not null default '',
  instructions text not null default '',
  min_participants int not null check (min_participants >= 1),
  max_participants int not null,
  fee_amount int not null check (fee_amount >= 0),
  fee_unit public.fee_unit not null,
  is_team boolean not null default false,
  requires_gender boolean not null default false,
  needs_confirmation boolean not null default false,
  allow_duplicate boolean not null default false,
  registration_open boolean not null default true,
  capacity int,
  sort_order int not null default 0,
  updated_at timestamptz not null default now(),
  check (max_participants >= min_participants)
);
grant select on public.events to anon, authenticated;
grant all on public.events to service_role;
alter table public.events enable row level security;
create policy "events public read" on public.events for select to anon, authenticated using (true);

-- registrations
create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  event_id uuid not null references public.events(id),
  leader_name text not null,
  college text not null,
  usn text not null,
  email text not null,
  mobile text not null,
  gender text,
  team_name text,
  participant_count int not null,
  amount int not null,
  status public.registration_status not null default 'PAYMENT_DUE',
  access_token_hash text not null unique,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.registrations(event_id);
create index on public.registrations(status);
create index on public.registrations(lower(email));
create unique index registrations_unique_usn_event on public.registrations(event_id, lower(usn)) where status <> 'CANCELLED';
grant all on public.registrations to service_role;
alter table public.registrations enable row level security;

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registrations(id) on delete cascade,
  position int not null,
  name text not null,
  usn text,
  mobile text,
  gender text,
  unique (registration_id, position)
);
grant all on public.team_members to service_role;
alter table public.team_members enable row level security;

create table public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registrations(id) on delete cascade,
  utr text not null,
  screenshot_path text not null,
  amount int not null,
  status public.payment_status not null default 'SUBMITTED',
  reviewed_by uuid,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now()
);
create unique index payment_utr_unique on public.payment_submissions(upper(utr)) where status <> 'REJECTED';
create unique index payment_one_open_per_reg on public.payment_submissions(registration_id) where status = 'SUBMITTED';
create index on public.payment_submissions(status);
grant all on public.payment_submissions to service_role;
alter table public.payment_submissions enable row level security;

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null unique references public.registrations(id) on delete cascade,
  ticket_code text not null unique,
  token text not null unique,
  status public.ticket_status not null default 'ACTIVE',
  issued_by uuid not null,
  issued_at timestamptz not null default now()
);
grant all on public.tickets to service_role;
alter table public.tickets enable row level security;

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null unique references public.tickets(id) on delete cascade,
  checked_in_by uuid not null,
  checked_in_at timestamptz not null default now()
);
grant all on public.check_ins to service_role;
alter table public.check_ins enable row level security;

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_logs(created_at desc);
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 0
);
grant all on public.rate_limits to service_role;
alter table public.rate_limits enable row level security;

-- rate limit helper
create or replace function public.hit_rate_limit(_key text, _max int, _window_seconds int)
returns boolean language plpgsql security definer set search_path = public as $$
declare r public.rate_limits;
begin
  insert into public.rate_limits(key, window_start, hits) values (_key, now(), 1)
  on conflict (key) do update set
    hits = case when public.rate_limits.window_start < now() - make_interval(secs => _window_seconds) then 1 else public.rate_limits.hits + 1 end,
    window_start = case when public.rate_limits.window_start < now() - make_interval(secs => _window_seconds) then now() else public.rate_limits.window_start end
  returning * into r;
  return r.hits <= _max;
end $$;

-- atomic approval
create or replace function public.approve_payment(_submission_id uuid, _admin uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s public.payment_submissions; reg public.registrations; t public.tickets;
begin
  select * into s from public.payment_submissions where id = _submission_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Payment submission not found'); end if;
  select * into reg from public.registrations where id = s.registration_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Registration not found'); end if;
  if reg.status = 'APPROVED' or exists (select 1 from public.tickets where registration_id = reg.id) then
    return jsonb_build_object('ok', false, 'error', 'Registration already approved');
  end if;
  if s.status <> 'SUBMITTED' then return jsonb_build_object('ok', false, 'error', 'Submission already reviewed'); end if;
  update public.payment_submissions set status = 'APPROVED', reviewed_by = _admin, reviewed_at = now() where id = s.id;
  update public.registrations set status = 'APPROVED', rejection_reason = null, updated_at = now() where id = reg.id;
  insert into public.tickets(registration_id, ticket_code, token, issued_by)
  values (reg.id,
          'TKT-' || upper(encode(extensions.gen_random_bytes(5), 'hex')),
          encode(extensions.gen_random_bytes(32), 'hex'),
          _admin)
  returning * into t;
  insert into public.audit_logs(actor, action, entity, entity_id, details)
  values (_admin, 'PAYMENT_APPROVED', 'registration', reg.id::text, jsonb_build_object('submission_id', s.id, 'ticket_id', t.id, 'ref', reg.ref, 'amount', s.amount));
  return jsonb_build_object('ok', true, 'ticket_code', t.ticket_code);
end $$;

create or replace function public.reject_payment(_submission_id uuid, _admin uuid, _reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.payment_submissions; reg public.registrations;
begin
  if coalesce(trim(_reason), '') = '' then return jsonb_build_object('ok', false, 'error', 'Reason required'); end if;
  select * into s from public.payment_submissions where id = _submission_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Payment submission not found'); end if;
  if s.status <> 'SUBMITTED' then return jsonb_build_object('ok', false, 'error', 'Submission already reviewed'); end if;
  select * into reg from public.registrations where id = s.registration_id for update;
  if reg.status = 'APPROVED' then return jsonb_build_object('ok', false, 'error', 'Registration already approved'); end if;
  update public.payment_submissions set status = 'REJECTED', reviewed_by = _admin, reviewed_at = now(), rejection_reason = _reason where id = s.id;
  update public.registrations set status = 'PAYMENT_REJECTED', rejection_reason = _reason, updated_at = now() where id = reg.id;
  insert into public.audit_logs(actor, action, entity, entity_id, details)
  values (_admin, 'PAYMENT_REJECTED', 'registration', reg.id::text, jsonb_build_object('submission_id', s.id, 'reason', _reason, 'ref', reg.ref));
  return jsonb_build_object('ok', true);
end $$;

-- atomic check-in
create or replace function public.check_in_ticket(_token text, _volunteer uuid, _event_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.tickets; reg public.registrations; ev public.events; ci public.check_ins; info jsonb;
begin
  select * into t from public.tickets where token = _token or ticket_code = upper(_token) for update;
  if not found then return jsonb_build_object('status', 'INVALID'); end if;
  select * into reg from public.registrations where id = t.registration_id;
  select * into ev from public.events where id = reg.event_id;
  info := jsonb_build_object('name', reg.leader_name, 'team_name', reg.team_name, 'event', ev.name, 'ref', reg.ref, 'ticket_code', t.ticket_code, 'participants', reg.participant_count);
  if t.status <> 'ACTIVE' then return info || jsonb_build_object('status', 'INVALID'); end if;
  if reg.status = 'PAYMENT_PENDING' or reg.status = 'PAYMENT_DUE' then return info || jsonb_build_object('status', 'PENDING'); end if;
  if reg.status = 'PAYMENT_REJECTED' then return info || jsonb_build_object('status', 'REJECTED'); end if;
  if reg.status <> 'APPROVED' then return info || jsonb_build_object('status', 'INVALID'); end if;
  if _event_id is not null and _event_id <> reg.event_id then return info || jsonb_build_object('status', 'WRONG_EVENT'); end if;
  insert into public.check_ins(ticket_id, checked_in_by) values (t.id, _volunteer) on conflict (ticket_id) do nothing returning * into ci;
  if ci.id is null then
    select * into ci from public.check_ins where ticket_id = t.id;
    return info || jsonb_build_object('status', 'ALREADY_USED', 'checked_in_at', ci.checked_in_at);
  end if;
  insert into public.audit_logs(actor, action, entity, entity_id, details) values (_volunteer, 'CHECK_IN', 'ticket', t.id::text, jsonb_build_object('ref', reg.ref));
  return info || jsonb_build_object('status', 'VALID', 'checked_in_at', ci.checked_in_at);
end $$;

revoke all on function public.approve_payment(uuid, uuid) from public, anon, authenticated;
revoke all on function public.reject_payment(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.check_in_ticket(text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.approve_payment(uuid, uuid) to service_role;
grant execute on function public.reject_payment(uuid, uuid, text) to service_role;
grant execute on function public.check_in_ticket(text, uuid, uuid) to service_role;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;

-- seed events
insert into public.events(slug,name,category,description,instructions,min_participants,max_participants,fee_amount,fee_unit,is_team,requires_gender,needs_confirmation,sort_order) values
('solo-singing','Solo Singing','CULTURAL','Take the stage alone and own it.','Track/karaoke must be submitted on a pen drive. Time limit set by organizers.',1,1,100,'PER_PERSON',false,false,false,1),
('group-singing','Group Singing','CULTURAL','Harmonies, chorus and crowd energy.','2–8 members per team. One registration per team.',2,8,300,'PER_TEAM',true,false,false,2),
('solo-dance','Solo Dance','CULTURAL','Any style, one performer, one spotlight.','Music track to be submitted before the event.',1,1,200,'PER_PERSON',false,false,false,3),
('group-dance','Group Dance','CULTURAL','Choreography that shakes the floor.','5–12 members per team.',5,12,300,'PER_TEAM',true,false,false,4),
('fashion-show','Fashion Show','CULTURAL','Theme walk with styling and attitude.','5–12 members per team. Theme briefing will be shared by organizers.',5,12,1000,'PER_TEAM',true,false,false,5),
('instruments-playing','Instruments Playing','CULTURAL','Solo or ensemble instrumental performance.','Solo or group. ₹300 per person. Participation subject to organizer confirmation. Bring your own instruments.',1,6,300,'PER_PERSON',true,false,true,6),
('face-painting','Face Painting','ART','Turn a face into a canvas.','Teams of exactly 2 (artist + model). ₹200 per person.',2,2,200,'PER_PERSON',true,false,false,7),
('nail-art','Nail Art','ART','Miniature art on tiny canvases.','1–2 participants. ₹200 per person. Bring your own materials.',1,2,200,'PER_PERSON',true,false,false,8),
('quiz','Quiz','MANAGEMENT','Business, current affairs and general knowledge.','Teams of exactly 4.',4,4,300,'PER_TEAM',true,false,false,9),
('reel-making','Reel Making','TECHNICAL','Shoot, edit and post a reel on the theme.','Maximum 3 participants. ₹200 per person.',1,3,200,'PER_PERSON',true,false,false,10),
('online-gaming','Online Gaming','TECHNICAL','Competitive gaming. Game title announced by organizers.','Individual entry. Bring your own device if required.',1,1,300,'PER_PERSON',false,false,false,11),
('cricket','Cricket','SPORTS','Limited-overs college cricket.','11–15 players per squad.',11,15,500,'PER_TEAM',true,false,false,12),
('volleyball','Volleyball','SPORTS','Spike it, block it, win it.','6–10 players per team.',6,10,500,'PER_TEAM',true,false,false,13),
('football','Football','SPORTS','Field football tournament.','9–15 players per squad.',9,15,1000,'PER_TEAM',true,false,false,14),
('chess','Chess','SPORTS','Classic over-the-board chess.','Individual entry.',1,1,200,'PER_PERSON',false,false,false,15),
('badminton','Badminton (Men & Women)','SPORTS','Singles or doubles, men''s and women''s divisions.','Choose singles (1) or doubles (2). Division required. ₹200 per person; format may be revised by organizers.',1,2,200,'PER_PERSON',true,true,false,16),
('tug-of-war','Tug of War','SPORTS','Pure strength and teamwork.','Teams of 10. ₹200 per person. Subject to organizer confirmation.',10,10,200,'PER_PERSON',true,false,true,17);

-- === Migration: 0001_registration_student_id.sql ===
ALTER TABLE public.registrations ADD COLUMN student_id_path text;
COMMENT ON COLUMN public.registrations.student_id_path IS 'Private student-ids storage path; accessed by token-authorized upload and role-checked admin signed URLs only.';

-- === Migration: 0002_add_event_google_sheet_id.sql ===
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS google_sheet_id TEXT;

-- === Migration: 0003_add_payment_screening.sql ===
ALTER TABLE public.payment_submissions
  ADD COLUMN ocr_txn_id text,
  ADD COLUMN ocr_amount integer,
  ADD COLUMN screening_status text NOT NULL DEFAULT 'PENDING',
  ADD COLUMN screening_reason text,
  ADD COLUMN duplicate_flag boolean NOT NULL DEFAULT false,
  ADD COLUMN screened_at timestamptz;

CREATE INDEX payment_submissions_utr_idx ON public.payment_submissions (upper(utr));

COMMENT ON COLUMN public.payment_submissions.screening_status IS 'PENDING | PROCESSING | SCREENING_PASSED | REVIEW_REQUIRED — automated OCR screening only; never proof of payment. Manual admin approval still required.';

-- === Migration: 0004_auto_confirm_payments.sql ===
ALTER TABLE public.fest_settings ADD COLUMN IF NOT EXISTS auto_confirm_payments boolean NOT NULL DEFAULT true;
ALTER TABLE public.payment_submissions ADD COLUMN IF NOT EXISTS auto_confirmed boolean NOT NULL DEFAULT false;
ALTER TABLE public.payment_submissions ADD COLUMN IF NOT EXISTS authenticity_score numeric;
ALTER TABLE public.tickets ALTER COLUMN issued_by DROP NOT NULL;

-- === Migration: 0005_lock_events_settings_reads.sql ===
DROP POLICY IF EXISTS "settings public read" ON public.fest_settings;
DROP POLICY IF EXISTS "events public read" ON public.events;
REVOKE SELECT ON public.fest_settings FROM anon, authenticated;
REVOKE SELECT ON public.events FROM anon, authenticated;
GRANT ALL ON public.fest_settings TO service_role;
GRANT ALL ON public.events TO service_role;

-- === Migration: 0006_add_event_coordinator.sql ===
ALTER TABLE public.events ADD COLUMN coordinator_name text NOT NULL DEFAULT '';
ALTER TABLE public.events ADD COLUMN coordinator_contact text NOT NULL DEFAULT '';
COMMENT ON COLUMN public.events.coordinator_name IS 'Event coordinator name, editable by admin';
COMMENT ON COLUMN public.events.coordinator_contact IS 'Event coordinator contact (phone/email), editable by admin';

-- === Migration: 0007_add_event_rules.sql ===
ALTER TABLE public.events ADD COLUMN rules text;

-- === Migration: 0008_multi_day_event_tickets.sql ===
ALTER TABLE public.events ADD COLUMN multi_day boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.events.multi_day IS 'When true, the event runs on both fest days and its ticket may be scanned once per calendar day (entry renews at midnight, Asia/Kolkata).';

ALTER TABLE public.check_ins ADD COLUMN day date;
UPDATE public.check_ins SET day = (checked_in_at AT TIME ZONE 'Asia/Kolkata')::date;
ALTER TABLE public.check_ins ALTER COLUMN day SET NOT NULL;
ALTER TABLE public.check_ins ALTER COLUMN day SET DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date);

ALTER TABLE public.check_ins DROP CONSTRAINT check_ins_ticket_id_key;
CREATE UNIQUE INDEX check_ins_ticket_day_uq ON public.check_ins (ticket_id, day);

CREATE OR REPLACE FUNCTION public.check_in_ticket(_token text, _volunteer uuid, _event_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t public.tickets; reg public.registrations; ev public.events; ci public.check_ins; info jsonb; today date;
begin
  select * into t from public.tickets where token = _token or ticket_code = upper(_token) for update;
  if not found then return jsonb_build_object('status', 'INVALID'); end if;
  select * into reg from public.registrations where id = t.registration_id;
  select * into ev from public.events where id = reg.event_id;
  info := jsonb_build_object('name', reg.leader_name, 'team_name', reg.team_name, 'event', ev.name, 'ref', reg.ref, 'ticket_code', t.ticket_code, 'participants', reg.participant_count);
  if t.status <> 'ACTIVE' then return info || jsonb_build_object('status', 'INVALID'); end if;
  if reg.status = 'PAYMENT_PENDING' or reg.status = 'PAYMENT_DUE' then return info || jsonb_build_object('status', 'PENDING'); end if;
  if reg.status = 'PAYMENT_REJECTED' then return info || jsonb_build_object('status', 'REJECTED'); end if;
  if reg.status <> 'APPROVED' then return info || jsonb_build_object('status', 'INVALID'); end if;
  if _event_id is not null and _event_id <> reg.event_id then return info || jsonb_build_object('status', 'WRONG_EVENT'); end if;
  today := (now() at time zone 'Asia/Kolkata')::date;
  if ev.multi_day then
    select * into ci from public.check_ins where ticket_id = t.id and day = today;
  else
    select * into ci from public.check_ins where ticket_id = t.id;
  end if;
  if ci.id is not null then
    return info || jsonb_build_object('status', 'ALREADY_USED', 'checked_in_at', ci.checked_in_at);
  end if;
  insert into public.check_ins(ticket_id, checked_in_by, day) values (t.id, _volunteer, today) returning * into ci;
  insert into public.audit_logs(actor, action, entity, entity_id, details) values (_volunteer, 'CHECK_IN', 'ticket', t.id::text, jsonb_build_object('ref', reg.ref));
  return info || jsonb_build_object('status', 'VALID', 'checked_in_at', ci.checked_in_at);
end $function$;

-- === Migration: 0009_event_whatsapp_groups.sql ===
ALTER TABLE public.events ADD COLUMN whatsapp_group_url text;
COMMENT ON COLUMN public.events.whatsapp_group_url IS 'Optional WhatsApp invite link, shared only with registered participants through their private registration page';

-- === Migration: 0010_add_core_committee.sql ===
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

-- === Migration: 0011_add_homepage_qr_settings.sql ===
ALTER TABLE public.fest_settings
  ADD COLUMN home_qr_url TEXT,
  ADD COLUMN home_qr_caption TEXT NOT NULL DEFAULT '';

COMMENT ON COLUMN public.fest_settings.home_qr_url IS 'Optional admin-uploaded QR image URL shown on the public homepage above the footer';
COMMENT ON COLUMN public.fest_settings.home_qr_caption IS 'Optional caption displayed under the homepage QR image';

-- === Migration: 0012_admin_page_content_and_event_removal.sql ===
ALTER TABLE public.fest_settings ADD COLUMN page_content jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.events ADD COLUMN removed_at timestamptz;
ALTER TABLE public.events ADD COLUMN image_url text NOT NULL DEFAULT '';
COMMENT ON COLUMN public.events.removed_at IS 'Soft removal from public catalogue; preserve existing registrations, tickets and sheets.';
CREATE OR REPLACE FUNCTION public.guard_event_registration() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM 1 FROM public.events WHERE id = NEW.event_id AND removed_at IS NULL AND registration_open = true FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event registrations are closed'; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER guard_event_registration BEFORE INSERT ON public.registrations FOR EACH ROW EXECUTE FUNCTION public.guard_event_registration();

-- === Migration: 0013_atomic_admin_page_content.sql ===
CREATE OR REPLACE FUNCTION public.save_page_content(_page text, _fields jsonb) RETURNS void LANGUAGE sql SET search_path = public AS $$ UPDATE public.fest_settings SET page_content = jsonb_set(page_content, ARRAY[_page], _fields, true), updated_at = now() WHERE id = 1; $$;
REVOKE ALL ON FUNCTION public.save_page_content(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_page_content(text,jsonb) TO service_role;


-- === Storage Buckets Setup ===
INSERT INTO storage.buckets (id, name, public) VALUES
  ('payment-proofs', 'payment-proofs', false),
  ('student-ids', 'student-ids', false),
  ('admin-exports', 'admin-exports', false),
  ('site-images', 'site-images', false),
  ('committee-photos', 'committee-photos', false)
ON CONFLICT (id) DO NOTHING;


-- === Core Committee Seed Data ===
INSERT INTO public.core_committee (id, name, designation, contact, photo_url, sort_order) VALUES
('238a0d0c-3fd9-48fe-83ea-f8049e9630b6', 'Dr. Rekha B', 'Assistant professor (Dept. of Kannada)', '81056 54024', '', 1),
('73ed8a98-0dce-40ac-acdd-e45e310ecbca', 'Ms. Anitha Sendil Kumar', 'Assistant professor  (Dept. of Commerce &  Management)', '96635 77577', '', 2),
('0bb883e9-2384-4dd7-a993-c1f7fe48d1fb', 'Mr. Chaluvaraju B H', 'Chief Librarian. Dept. of Library & Information Centre.', '8050092708', '', 3),
('f19619de-7f0e-4f6b-adb2-d44053dc4f36', 'Mr. Bhavani Singh V', 'Assistant professor  Dept. of Commerce & Management', '88929 60098', '', 4),
('8b875e60-a862-4407-bb7f-572717579795', 'Dr. Suresha P', 'Assistant professor  Dept. of Kannada', '70909 18574', '', 5),
('9372af91-af6a-4bc9-b516-937f83b8d4d5', 'Ms. Sowmya R C', 'Assistant professor  Dept. of English', '81234 87934', '', 6),
('de496c46-ebfc-4d10-8903-ce6dc3a9ffd4', 'Ms. Thejashwini S', 'Assistant professor  Dept. of Computer Application.', '97406 19446', '', 7),
('a5b2e982-7371-45fc-af24-121743330c8f', 'Ms. Kanchana S', 'Assistant professor  Dept. of Commerce & Management  Admission counselor.', '95356 95978', '', 8),
('52b9ac1f-f330-4700-9930-0d85b66a8723', 'Ms. Padmashree Jain A B', 'Chief Admission Officer', '98443 48833', '', 9)
ON CONFLICT (id) DO NOTHING;

-- === Migration: 0014_allow_multi_event_registration.sql ===
ALTER TABLE public.registrations DROP CONSTRAINT IF EXISTS registrations_usn_key CASCADE;
ALTER TABLE public.registrations DROP CONSTRAINT IF EXISTS registrations_email_key CASCADE;
ALTER TABLE public.registrations DROP CONSTRAINT IF EXISTS registrations_mobile_key CASCADE;

DROP INDEX IF EXISTS public.registrations_usn_key;
DROP INDEX IF EXISTS public.registrations_usn_idx;
DROP INDEX IF EXISTS public.registrations_usn_unique;
DROP INDEX IF EXISTS public.registrations_unique_usn;
DROP INDEX IF EXISTS public.registrations_lower_usn_idx;
DROP INDEX IF EXISTS public.registrations_email_key;
DROP INDEX IF EXISTS public.registrations_email_idx;
DROP INDEX IF EXISTS public.registrations_mobile_key;

DROP INDEX IF EXISTS public.registrations_unique_usn_event;
CREATE UNIQUE INDEX registrations_unique_usn_event
ON public.registrations (event_id, lower(usn))
WHERE status <> 'CANCELLED';

-- === Migration: 0015_add_event_payment_required.sql ===
ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS payment_required boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.events.payment_required IS 'Whether registration for this event requires UPI payment. When false, the event is free of cost and entry ticket is issued immediately upon registration.';
