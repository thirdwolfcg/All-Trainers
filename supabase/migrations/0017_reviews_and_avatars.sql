-- Class reviews and profile photos.
--
-- Reviews: after a class, a client who took it (marked "I went" or had it
-- booked) can leave up to 5 stars, a comment, or both. One review per client
-- per class, which they can change or delete. Reviews are private feedback:
-- only the client who wrote it and the instructor who taught the class can see
-- it. (Showing ratings publicly is a product decision for later.)
--
-- Profile photos: a public "avatars" bucket where each person can upload only
-- into their own folder (avatars/<their user id>/...). profiles.avatar_path
-- already exists; it may only point into the person's own folder.
--
-- Run in the Supabase SQL Editor after 0016.

create table if not exists public.class_reviews (
  id             uuid primary key default gen_random_uuid(),
  class_id       uuid not null references public.classes (id) on delete cascade,
  client_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Who taught it (the sub, if there was one). Filled in by the trigger below.
  instructor_id  uuid references public.profiles (id) on delete cascade,
  rating         smallint check (rating between 1 and 5),
  comment        text check (char_length(comment) <= 1000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (class_id, client_id),
  check (rating is not null or (comment is not null and char_length(trim(comment)) > 0))
);
create index if not exists class_reviews_instructor on public.class_reviews (instructor_id, created_at desc);

-- The instructor on a review is always the person who taught the class, never what the client sends.
create or replace function public.class_reviews_fill()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select coalesce(c.sub_instructor_id, c.instructor_id) into new.instructor_id from public.classes c where c.id = new.class_id;
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.class_id := old.class_id;
    new.client_id := old.client_id;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists class_reviews_fill on public.class_reviews;
create trigger class_reviews_fill before insert or update on public.class_reviews
  for each row execute function public.class_reviews_fill();

-- True if this client took this class: it has started and they marked it, or had it booked.
create or replace function public.took_class(who uuid, cls uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.classes c where c.id = cls and c.starts_at <= now() and c.status <> 'cancelled')
     and (
       exists (select 1 from public.attendance a where a.client_id = who and a.class_id = cls)
       or exists (select 1 from public.class_bookings b where b.client_id = who and b.class_id = cls)
     );
$$;
revoke all on function public.took_class(uuid, uuid) from public;
grant execute on function public.took_class(uuid, uuid) to authenticated;

alter table public.class_reviews enable row level security;

drop policy if exists "review a class I took" on public.class_reviews;
create policy "review a class I took" on public.class_reviews for insert
  with check (client_id = auth.uid() and public.took_class(auth.uid(), class_id));

drop policy if exists "change my review" on public.class_reviews;
create policy "change my review" on public.class_reviews for update
  using (client_id = auth.uid()) with check (client_id = auth.uid());

drop policy if exists "delete my review" on public.class_reviews;
create policy "delete my review" on public.class_reviews for delete using (client_id = auth.uid());

drop policy if exists "see my reviews and reviews of my classes" on public.class_reviews;
create policy "see my reviews and reviews of my classes" on public.class_reviews for select
  using (client_id = auth.uid() or instructor_id = auth.uid());

-- Reviews can be reported like anything else people write.
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('post', 'profile', 'message', 'class', 'story', 'review'));

-- Profile photos ------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 3145728, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "upload my own avatar" on storage.objects;
create policy "upload my own avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "remove my own avatar" on storage.objects;
create policy "remove my own avatar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

alter table public.profiles drop constraint if exists profiles_avatar_own_folder;
alter table public.profiles
  add constraint profiles_avatar_own_folder
  check (avatar_path is null or avatar_path like id::text || '/%');
