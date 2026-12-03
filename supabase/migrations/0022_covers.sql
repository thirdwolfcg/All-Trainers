-- Cover images for studios, classes and events.
--
-- A public storage bucket, "covers": anyone can view a cover (schedules and
-- events are shared publicly), people upload only into their own folder
-- (covers/<their user id>/...), images only, up to 5 MB.
--
-- A class shows its own cover, or its studio's cover when it has none.
-- Each row can only point at a file in its owner's folder:
--   classes.cover_path  -> the instructor's folder
--   events.cover_path   -> the hosting instructor's folder
--   studios.cover_path  -> the folder of the instructor who added the studio
--
-- Studios had no edit rule at all, so the instructor who added a studio can
-- now update it (name, address, cover and so on).
--
-- Run in the Supabase SQL Editor after 0021.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('covers', 'covers', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "upload covers to my folder" on storage.objects;
create policy "upload covers to my folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "remove my covers" on storage.objects;
create policy "remove my covers" on storage.objects
  for delete to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);

alter table public.classes add column if not exists cover_path text check (char_length(cover_path) <= 300);
alter table public.events  add column if not exists cover_path text check (char_length(cover_path) <= 300);
alter table public.studios add column if not exists cover_path text check (char_length(cover_path) <= 300);

alter table public.classes drop constraint if exists classes_cover_own_folder;
alter table public.classes add constraint classes_cover_own_folder
  check (cover_path is null or cover_path like instructor_id::text || '/%');

alter table public.events drop constraint if exists events_cover_own_folder;
alter table public.events add constraint events_cover_own_folder
  check (cover_path is null or cover_path like instructor_id::text || '/%');

alter table public.studios drop constraint if exists studios_cover_own_folder;
alter table public.studios add constraint studios_cover_own_folder
  check (cover_path is null or cover_path like created_by::text || '/%');

drop policy if exists "instructors update studios they added" on public.studios;
create policy "instructors update studios they added" on public.studios for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());
