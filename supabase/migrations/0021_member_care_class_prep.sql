-- Extra member-care fields for class prep: avoid (dislikes), needs, and
-- recommended exercises. Surfaces on the class management screen.

alter table public.client_notes
  add column if not exists avoid     text check (char_length(avoid) <= 2000),
  add column if not exists needs     text check (char_length(needs) <= 2000),
  add column if not exists exercises text check (char_length(exercises) <= 2000);
