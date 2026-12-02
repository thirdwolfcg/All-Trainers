-- Notifications: every schedule change reaches the right people on its own.
--
-- The problem this solves: when a class is cancelled, moved, or picked up by a
-- sub, or an event changes, instructors post an Instagram story and hope the
-- right people see it. Here the database writes a notification the moment the
-- change is saved, so the instructor doesn't have to remember to tell anyone
-- and can't leave anyone out.
--
-- Who hears about what:
--   * A class is cancelled, un-cancelled, moved to a new time, or moved to a new
--     studio: everyone booked into it, plus the instructor's followers if the
--     class is in the next 14 days.
--   * A sub takes a class: everyone booked plus the regular instructor's
--     followers ("Maya is teaching Jordan's class"), and separately the sub's
--     own followers ("Maya picked up a class Thursday").
--   * The instructor posts a note to a class (class_updates, e.g. "running 10
--     minutes late"): everyone booked.
--   * An event is cancelled or its time or place changes: everyone invited
--     who hasn't said Can't go.
--   * A client is invited to an event: that client.
--   * A client answers an invite: the instructor.
-- Nobody is told about their own change, and nobody across a block.
--
-- Rows are only ever written by these triggers. People can read, mark read and
-- clear their own. Push notifications (Dave's item 4) send from this table.
--
-- Run in the Supabase SQL Editor after 0018.

create table if not exists public.notifications (
  id            uuid primary key default gen_random_uuid(),
  recipient_id  uuid not null references public.profiles (id) on delete cascade,
  kind          text not null check (kind in (
                  'class_cancelled', 'class_restored', 'class_changed', 'class_sub', 'sub_pickup', 'class_note',
                  'event_invite', 'event_cancelled', 'event_changed', 'event_rsvp')),
  actor_id      uuid references public.profiles (id) on delete set null,
  class_id      uuid references public.classes (id) on delete cascade,
  event_id      uuid references public.events (id) on delete cascade,
  data          jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  read_at       timestamptz
);
create index if not exists notifications_inbox on public.notifications (recipient_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "people read their own notifications" on public.notifications;
create policy "people read their own notifications" on public.notifications for select to authenticated
  using (recipient_id = auth.uid());

drop policy if exists "people mark their own notifications read" on public.notifications;
create policy "people mark their own notifications read" on public.notifications for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

drop policy if exists "people clear their own notifications" on public.notifications;
create policy "people clear their own notifications" on public.notifications for delete to authenticated
  using (recipient_id = auth.uid());

-- Only read_at can change on a notification.
create or replace function public.notifications_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.id := old.id;
  new.recipient_id := old.recipient_id;
  new.kind := old.kind;
  new.actor_id := old.actor_id;
  new.class_id := old.class_id;
  new.event_id := old.event_id;
  new.data := old.data;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists notifications_guard on public.notifications;
create trigger notifications_guard before update on public.notifications
  for each row execute function public.notifications_guard();

-- Write one notification to each recipient, skipping the actor and anyone blocked either way.
create or replace function public.notify_many(
  recipients uuid[], k text, actor uuid, cls uuid, ev uuid, payload jsonb
) returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifications (recipient_id, kind, actor_id, class_id, event_id, data)
  select distinct r, k, actor, cls, ev, coalesce(payload, '{}'::jsonb)
  from unnest(recipients) as r
  where r is not null
    and r is distinct from actor
    and (actor is null or not public.is_blocked_between(actor, r));
$$;
revoke all on function public.notify_many(uuid[], text, uuid, uuid, uuid, jsonb) from public;

-- Everyone booked into a class.
create or replace function public.class_audience_booked(cls uuid)
returns uuid[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(client_id), '{}') from public.class_bookings where class_id = cls;
$$;

-- An instructor's followers.
create or replace function public.followers_of(instr uuid)
returns uuid[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(client_id), '{}') from public.follows where instructor_id = instr;
$$;

revoke all on function public.class_audience_booked(uuid) from public;
revoke all on function public.followers_of(uuid) from public;

-- Classes -------------------------------------------------------------------
create or replace function public.classes_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := coalesce(auth.uid(), new.instructor_id);
  booked uuid[] := public.class_audience_booked(new.id);
  soon boolean := new.starts_at < now() + interval '14 days';
  audience uuid[];
  changes jsonb := '{}'::jsonb;
begin
  -- Nothing to tell anyone about a class that's over.
  if greatest(old.starts_at, new.starts_at) < now() then
    return null;
  end if;

  audience := booked || case when soon then public.followers_of(new.instructor_id) else '{}'::uuid[] end;

  if new.status = 'cancelled' and old.status <> 'cancelled' then
    perform public.notify_many(audience, 'class_cancelled', actor, new.id, null, '{}'::jsonb);
    return null;
  end if;

  if old.status = 'cancelled' and new.status <> 'cancelled' then
    perform public.notify_many(audience, 'class_restored', actor, new.id, null, '{}'::jsonb);
  end if;

  if new.starts_at is distinct from old.starts_at then
    changes := changes || jsonb_build_object('from_starts_at', old.starts_at, 'to_starts_at', new.starts_at);
  end if;
  if new.studio_id is distinct from old.studio_id then
    changes := changes || jsonb_build_object(
      'from_studio', (select name from public.studios where id = old.studio_id),
      'to_studio', (select name from public.studios where id = new.studio_id));
  end if;
  if changes <> '{}'::jsonb and new.status <> 'cancelled' then
    perform public.notify_many(audience, 'class_changed', actor, new.id, null, changes);
  end if;

  if new.sub_instructor_id is not null and new.sub_instructor_id is distinct from old.sub_instructor_id then
    perform public.notify_many(audience, 'class_sub', new.sub_instructor_id, new.id, null,
      jsonb_build_object('sub_id', new.sub_instructor_id, 'instructor_id', new.instructor_id));
    -- The sub's own fans, minus anyone already told above.
    perform public.notify_many(
      array(select unnest(public.followers_of(new.sub_instructor_id)) except select unnest(audience)),
      'sub_pickup', new.sub_instructor_id, new.id, null,
      jsonb_build_object('sub_id', new.sub_instructor_id, 'instructor_id', new.instructor_id));
  end if;
  return null;
end;
$$;

drop trigger if exists classes_notify on public.classes;
create trigger classes_notify after update of status, starts_at, studio_id, sub_instructor_id on public.classes
  for each row execute function public.classes_notify();

-- A note posted to a class goes to everyone booked.
create or replace function public.class_updates_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.notify_many(public.class_audience_booked(new.class_id), 'class_note', new.instructor_id, new.class_id, null,
    jsonb_build_object('body', left(new.body, 280)));
  return null;
end;
$$;

drop trigger if exists class_updates_notify on public.class_updates;
create trigger class_updates_notify after insert on public.class_updates
  for each row execute function public.class_updates_notify();

-- Events --------------------------------------------------------------------
create or replace function public.events_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  audience uuid[];
  changes jsonb := '{}'::jsonb;
begin
  if greatest(old.starts_at, new.starts_at) < now() then
    return null;
  end if;
  select coalesce(array_agg(client_id), '{}') into audience
    from public.event_invites where event_id = new.id and status <> 'declined';

  if new.cancelled_at is not null and old.cancelled_at is null then
    perform public.notify_many(audience, 'event_cancelled', new.instructor_id, null, new.id, '{}'::jsonb);
    return null;
  end if;

  if new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at then
    changes := changes || jsonb_build_object('from_starts_at', old.starts_at, 'to_starts_at', new.starts_at);
  end if;
  if new.location_name is distinct from old.location_name or new.address is distinct from old.address then
    changes := changes || jsonb_build_object(
      'from_place', coalesce(old.location_name, old.address),
      'to_place', coalesce(new.location_name, new.address));
  end if;
  if changes <> '{}'::jsonb and new.cancelled_at is null then
    perform public.notify_many(audience, 'event_changed', new.instructor_id, null, new.id, changes);
  end if;
  return null;
end;
$$;

drop trigger if exists events_notify on public.events;
create trigger events_notify after update of starts_at, ends_at, location_name, address, cancelled_at on public.events
  for each row execute function public.events_notify();

create or replace function public.event_invites_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  host uuid;
begin
  select instructor_id into host from public.events where id = new.event_id;
  if tg_op = 'INSERT' then
    perform public.notify_many(array[new.client_id], 'event_invite', host, null, new.event_id, '{}'::jsonb);
  elsif new.status is distinct from old.status and new.status <> 'invited' then
    perform public.notify_many(array[host], 'event_rsvp', new.client_id, null, new.event_id,
      jsonb_build_object('status', new.status, 'note', new.note));
  end if;
  return null;
end;
$$;

drop trigger if exists event_invites_notify on public.event_invites;
create trigger event_invites_notify after insert or update of status on public.event_invites
  for each row execute function public.event_invites_notify();
