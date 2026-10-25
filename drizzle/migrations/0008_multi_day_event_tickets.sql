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