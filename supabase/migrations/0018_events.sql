-- Events and invites.
--
-- An instructor creates an event (a run club, a pop up class, a workshop, a
-- birthday ride, a retreat info night) and invites clients who follow them.
-- Each invited client answers Going, Maybe or Can't go, and can change their
-- answer. The instructor sees the whole guest list; a client sees only the
-- event, their own answer and how many people are going.
--
-- Rules the database enforces:
--   * Only the instructor who owns an event can change, cancel or delete it.
--   * Invites only go to the instructor's followers, never to someone either
--     side has blocked, and only for events that haven't ended or been cancelled.
--   * Only the invited client sets their answer. The instructor can take an
--     invite back, but can't answer for someone.
--   * If the event has a guest limit, nobody can switch to Going once it's full.
--
-- Run in the Supabase SQL Editor after 0017.

create table if not exists public.events (
  id             uuid primary key default gen_random_uuid(),
  instructor_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title          text not null check (char_length(trim(title)) between 1 and 120),
  description    text check (char_length(description) <= 2000),
  starts_at      timestamptz not null,
  ends_at        timestamptz,
  location_name  text check (char_length(location_name) <= 120),
  address        text check (char_length(address) <= 200),
  link_url       text check (char_length(link_url) <= 500 and link_url ~* '^https?://'),
  capacity       int check (capacity between 1 and 1000),
  going_count    int not null default 0,
  cancelled_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index if not exists events_instructor on public.events (instructor_id, starts_at);

create table if not exists public.event_invites (
  event_id      uuid not null references public.events (id) on delete cascade,
  client_id     uuid not null references public.profiles (id) on delete cascade,
  status        text not null default 'invited' check (status in ('invited', 'going', 'maybe', 'declined')),
  note          text check (char_length(note) <= 280),
  invited_at    timestamptz not null default now(),
  responded_at  timestamptz,
  primary key (event_id, client_id)
);
create index if not exists event_invites_client on public.event_invites (client_id);

-- Owner can't be changed, going_count is the database's to keep, and updated_at stays honest.
create or replace function public.events_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.instructor_id := auth.uid();
    new.going_count := 0;
    new.cancelled_at := null;
  else
    new.instructor_id := old.instructor_id;
    new.created_at := old.created_at;
    -- Only the invites trigger (which runs with pg_trigger_depth() > 1) may change the count.
    if pg_trigger_depth() <= 1 then
      new.going_count := old.going_count;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists events_guard on public.events;
create trigger events_guard before insert or update on public.events
  for each row execute function public.events_guard();

-- True if this person is invited to this event. Security definer so the events
-- policy can look at invites without the two policies calling each other.
create or replace function public.is_invited(ev uuid, who uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.event_invites i where i.event_id = ev and i.client_id = who);
$$;
revoke all on function public.is_invited(uuid, uuid) from public;
grant execute on function public.is_invited(uuid, uuid) to authenticated;

create or replace function public.owns_open_event(ev uuid, who uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.events e
    where e.id = ev and e.instructor_id = who and e.cancelled_at is null
      and coalesce(e.ends_at, e.starts_at + interval '3 hours') > now()
  );
$$;
revoke all on function public.owns_open_event(uuid, uuid) from public;
grant execute on function public.owns_open_event(uuid, uuid) to authenticated;

alter table public.events enable row level security;

drop policy if exists "instructor and invited clients see events" on public.events;
create policy "instructor and invited clients see events" on public.events for select to authenticated
  using (instructor_id = auth.uid() or public.is_invited(id, auth.uid()));

drop policy if exists "instructors create events" on public.events;
create policy "instructors create events" on public.events for insert to authenticated
  with check (instructor_id = auth.uid() and public.is_instructor(auth.uid()));

drop policy if exists "instructors change their events" on public.events;
create policy "instructors change their events" on public.events for update to authenticated
  using (instructor_id = auth.uid()) with check (instructor_id = auth.uid());

drop policy if exists "instructors delete their events" on public.events;
create policy "instructors delete their events" on public.events for delete to authenticated
  using (instructor_id = auth.uid());

-- Invites: the client's answer is theirs alone; the rest of the row is fixed.
create or replace function public.event_invites_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ev public.events%rowtype;
  going int;
begin
  if tg_op = 'INSERT' then
    new.status := 'invited';
    new.note := null;
    new.responded_at := null;
    new.invited_at := now();
    return new;
  end if;

  new.event_id := old.event_id;
  new.client_id := old.client_id;
  new.invited_at := old.invited_at;
  if new.status is distinct from old.status or new.note is distinct from old.note then
    if auth.uid() is distinct from old.client_id then
      raise exception 'only the invited client can answer' using errcode = '42501';
    end if;
    if new.status = 'invited' then
      raise exception 'pick going, maybe or declined' using errcode = '22023';
    end if;
    new.responded_at := now();
  end if;

  if new.status = 'going' and old.status <> 'going' then
    select * into ev from public.events where id = new.event_id for update;
    if ev.cancelled_at is not null then
      raise exception 'event_cancelled' using errcode = 'P0001';
    end if;
    if ev.capacity is not null then
      select count(*) into going from public.event_invites where event_id = new.event_id and status = 'going';
      if going >= ev.capacity then
        raise exception 'event_full' using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists event_invites_guard on public.event_invites;
create trigger event_invites_guard before insert or update on public.event_invites
  for each row execute function public.event_invites_guard();

-- Keep events.going_count in step so clients can see "8 going" without seeing who.
create or replace function public.event_invites_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ev uuid := coalesce(new.event_id, old.event_id);
begin
  update public.events
     set going_count = (select count(*) from public.event_invites where event_id = ev and status = 'going')
   where id = ev;
  return null;
end;
$$;

drop trigger if exists event_invites_count on public.event_invites;
create trigger event_invites_count after insert or update or delete on public.event_invites
  for each row execute function public.event_invites_count();

alter table public.event_invites enable row level security;

drop policy if exists "instructor and the client see an invite" on public.event_invites;
create policy "instructor and the client see an invite" on public.event_invites for select to authenticated
  using (
    client_id = auth.uid()
    or exists (select 1 from public.events e where e.id = event_id and e.instructor_id = auth.uid())
  );

drop policy if exists "instructors invite their followers" on public.event_invites;
create policy "instructors invite their followers" on public.event_invites for insert to authenticated
  with check (
    public.owns_open_event(event_id, auth.uid())
    and public.is_follower(auth.uid(), client_id)
    and not public.is_blocked_between(auth.uid(), client_id)
  );

drop policy if exists "clients answer their invites" on public.event_invites;
create policy "clients answer their invites" on public.event_invites for update to authenticated
  using (client_id = auth.uid()) with check (client_id = auth.uid());

drop policy if exists "instructors take back invites" on public.event_invites;
create policy "instructors take back invites" on public.event_invites for delete to authenticated
  using (exists (select 1 from public.events e where e.id = event_id and e.instructor_id = auth.uid()));

-- Events can be reported like everything else.
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('post', 'profile', 'message', 'class', 'story', 'review', 'event'));
