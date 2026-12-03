-- Member care fields on instructor-private client notes.
-- Likes, working weights/loads, and prep-for-next-class notes so instructors
-- can give each follower a personal touch without the client seeing them.

alter table public.client_notes
  add column if not exists likes      text check (char_length(likes) <= 2000),
  add column if not exists weights    text check (char_length(weights) <= 2000),
  add column if not exists prep_notes text check (char_length(prep_notes) <= 2000);
