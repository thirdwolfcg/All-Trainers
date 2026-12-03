-- Zomi test data for the Supabase project.
--
-- HOW TO RUN
--   Supabase dashboard, SQL Editor, paste this whole file, Run.
--   Needs migrations 0001 through 0022 to have been run first, in order.
--   Then run `node scripts/upload-seed-images.mjs` to upload the artwork (portraits, covers,
--   photo posts and stories). Until then those images just don't show.
--   Safe to run again: it deletes the previous test data first, then rebuilds it.
--   Dates are relative to today in Denver, so the schedule always looks current.
--   Rerun it every few weeks (or before a demo) to roll the calendar forward.
--
-- LOGINS
--   Every test account is <first name>@alltrainers.test with password AllTrainers-test-2026.
--   This repo is public, so anyone can read that password. These accounts are for testing
--   only: delete them before launch by running just the CLEANUP section below.
--
-- WHO'S WHO (use these to test specific features)
--   Instructors
--     maya     Pilates and barre, the busiest account. Two studios, a pending sub request
--              waiting on her, member care notes on 8 clients, reviews, stories, two
--              events (one past brunch, one full holiday social), premium subscribers.
--     jordan   Cycle and HIIT. A cancelled Saturday ride, a class moved 30 minutes,
--              a class Theo picked up as his sub, playlists on every Throwback Ride,
--              a 90s Night event with 40 spots.
--     priya    Yoga at two studios, an every-other-week candlelight class, an event she
--              cancelled (Full Moon Yin), premium subscriber Sofia.
--     theo     Strength. Covering Jordan's HIIT Express as a sub, one class moved
--              outdoors, private sessions with Dev, an expired story.
--     sasha    Barre and dance. Asked Maya to cover Pop Sculpt (pending), turned down
--              Maya's request to cover Barre Burn, blocked and reported a troll (Brandon).
--     nia      Boxing (a custom style), teaches at two studios, a charity watch party event.
--     luca     Running (a custom style), outdoor bootcamp, the Saturday Run Club event.
--     remy     Brand new instructor: no classes, no posts, 2 followers. Tests empty
--              states and the Get set up checklist.
--   Clients
--     kendall  Superfan of Maya, premium, birthday in 2 days, lots of history and reviews.
--     marcus   Birthday today.
--     tess     Training for a half marathon, Run Club regular.
--     dev      Lifts with Theo, offered his spot in a sold-out Throwback Ride.
--     riley    Premium with Maya.
--     amara    Did not share her birthday.
--     jules    Lapsed: hasn't been to class in over two months.
--     sofia    Yoga regular, premium with Priya, birthday was 3 days ago.
--     ben      Rides with Jordan and boxes with Nia, gave a boxing spot to Leo.
--     hana     Premium with Maya but her payment is past due. On a waitlist.
--     owen     Strength and running, cancelled his premium with Theo.
--     zara     Barre girl, follows brand new Remy.
--     leo      Boxing, claimed Ben's spot.
--     grace    Entered a birthday but chose not to share it.
--     mateo    Rides and lifts, on a waitlist, follows Remy.
--     casey    Brand new client: follows nobody. Tests the empty Home.
--     brandon  Blocked by Sasha after a rude message. Sign in as him to test blocking.
--
-- WHAT THIS COVERS
--   Profiles, socials, birthdays and consent, founding and standard plans, studios and
--   booking links, repeating class series (weekly and every other week) with 8 weeks of
--   history and 4 weeks ahead, one-off classes, playlists and recipes on classes,
--   bookings, waitlists, spot offers (open and claimed), "I went" attendance and private
--   sessions, reviews with stars and comments, class updates, sub requests (pending,
--   accepted, declined), cancelled and moved classes, feed posts of every kind (notes,
--   recipes, playlists, videos, premium and free), stories with views (plus one expired),
--   events with invites and every RSVP answer (a full one, a past one, a cancelled one,
--   one whose time changed), member care notes, premium subscriptions in every state,
--   direct messages (read and unread), a block and reports, and the notifications the
--   database writes on its own when all of the above happens.
--
-- IMAGES: every account has an illustrated portrait; classes, studios and events have covers
-- (Jordan's Rhythm 45 and Theo's Full Body Strength have none, so they show their studio's
-- cover); there are 6 photo posts and 2 photo stories. The files live in supabase/seed-images
-- and are uploaded by scripts/upload-seed-images.mjs. Push notification tokens come from
-- real devices.

-- ---------------------------------------------------------------------------
-- CLEANUP (removes all test accounts and everything they own)
-- ---------------------------------------------------------------------------
delete from public.studios where id::text like '33333333-%';
delete from auth.users where email like '%@alltrainers.test';

-- ---------------------------------------------------------------------------
-- Helpers (temporary, they disappear when the session ends)
-- ---------------------------------------------------------------------------
create or replace function pg_temp.seed_user(uid uuid, mail text) returns void
language plpgsql as $$
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', mail,
    extensions.crypt('AllTrainers-test-2026', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(),
    '', '', '', '', '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, 'email',
          jsonb_build_object('sub', uid::text, 'email', mail, 'email_verified', true),
          now(), now(), now());
end;
$$;

-- Test ids: instructors 11111111-…-0000000000NN, clients 22222222-…, studios 33333333-…
create or replace function pg_temp.i(n int) returns uuid language sql immutable as $$
  select ('11111111-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create or replace function pg_temp.c(n int) returns uuid language sql immutable as $$
  select ('22222222-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create or replace function pg_temp.s(n int) returns uuid language sql immutable as $$
  select ('33333333-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create or replace function pg_temp.ev(n int) returns uuid language sql immutable as $$
  select ('66666666-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

-- "today + n days" at a Denver clock time
create or replace function pg_temp.at(days int, t time) returns timestamptz language sql as $$
  select (((now() at time zone 'America/Denver')::date + days) + t) at time zone 'America/Denver' $$;
create or replace function pg_temp.day(days int) returns date language sql as $$
  select (now() at time zone 'America/Denver')::date + days $$;

-- A stable number from 0 to 99 for a piece of text, so "random" choices are the same on every run.
create or replace function pg_temp.h(t text) returns int language sql immutable as $$
  select abs(hashtext(t)) % 100 $$;

-- Some triggers fill in "who is signed in" (auth.uid()). The SQL Editor has nobody signed in,
-- so the seed signs in as each person before acting for them. Pass null to sign out.
create or replace function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', case when uid is null then '' else json_build_object('sub', uid, 'role', 'authenticated')::text end, false),
         set_config('request.jwt.claim.sub', coalesce(uid::text, ''), false) $$;

-- The nth upcoming class with this title for an instructor (1 = the next one).
create or replace function pg_temp.next_class(instr int, t text, nth int default 1) returns uuid language sql as $$
  select id from public.classes
  where instructor_id = pg_temp.i(instr) and title = t and starts_at > now()
  order by starts_at offset nth - 1 limit 1 $$;

-- The most recent past class with this title for an instructor.
create or replace function pg_temp.last_class(instr int, t text) returns uuid language sql as $$
  select id from public.classes
  where instructor_id = pg_temp.i(instr) and title = t and starts_at < now() and status <> 'cancelled'
  order by starts_at desc limit 1 $$;

-- A client answers an event invite, signed in as themselves (the database checks that).
create or replace function pg_temp.rsvp(e int, who int, st text, nt text default null) returns void language plpgsql as $$
begin
  perform pg_temp.act_as(pg_temp.c(who));
  update public.event_invites set status = st, note = nt where event_id = pg_temp.ev(e) and client_id = pg_temp.c(who);
end;
$$;

-- ---------------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------------
select pg_temp.seed_user(pg_temp.i(n), name || '@alltrainers.test')
from (values (1, 'maya'), (2, 'jordan'), (3, 'priya'), (4, 'theo'), (5, 'sasha'), (6, 'nia'), (7, 'luca'), (8, 'remy')) as x(n, name);

select pg_temp.seed_user(pg_temp.c(n), name || '@alltrainers.test')
from (values (1, 'kendall'), (2, 'marcus'), (3, 'tess'), (4, 'dev'), (5, 'riley'), (6, 'amara'), (7, 'jules'), (8, 'sofia'),
             (9, 'ben'), (10, 'hana'), (11, 'owen'), (12, 'zara'), (13, 'leo'), (14, 'grace'), (15, 'mateo'), (16, 'casey'),
             (17, 'brandon')) as x(n, name);

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
insert into public.profiles (id, role, display_name, handle, bio, styles, neighborhood, instagram_handle, tiktok_handle, created_at)
select pg_temp.i(n), 'instructor', name, handle, bio, styles, hood, ig, tt, now() - make_interval(days => age)
from (values
  (1, 'Maya Chen', 'mayamoves',
   'Reformer girlie with a soft spot for slow burns and loud playlists. Teaching all over Denver, come find me.',
   '{pilates,barre}'::text[], 'LoHi', 'mayamoves', 'mayamoves', 210),
  (2, 'Jordan Ellis', 'jordanrides',
   'Rhythm rides, 2000s throwbacks and zero judgment. If you leave dry, I did it wrong.',
   '{cycle,hiit}', 'RiNo', 'jordanrides', null, 200),
  (3, 'Priya Raman', 'priya.flows',
   'Vinyasa and yin. Breath first, shapes second. Ask me about the Sunday candlelight flow.',
   '{yoga}', 'Wash Park', 'priya.flows', 'priyaflows', 190),
  (4, 'Theo Marquez', 'theolifts',
   'Strength coach. Form over ego, always. Privates available for lifting basics.',
   '{strength,hiit}', 'Highlands', null, null, 150),
  (5, 'Sasha Bloom', 'sashabarre',
   'Barre and sculpt. Tiny movements, big shakes. Former dancer, current pop music evangelist.',
   '{barre,dance}', 'Cherry Creek', null, 'sashabarre', 140),
  (6, 'Nia Washington', 'niapunches',
   'Boxing coach and former amateur fighter. Every class starts with footwork and ends with you feeling unstoppable.',
   '{Boxing,hiit}', 'Five Points', 'niapunches', 'niapunches', 95),
  (7, 'Luca Bianchi', 'lucaruns',
   'Run coach and outdoor bootcamp guy. Rain, snow or sunshine at Sloan''s Lake. Coffee after is mandatory.',
   '{Running,strength}', 'Sloan''s Lake', 'lucaruns', null, 60),
  (8, 'Remy Hart', 'remyhart',
   null,
   '{}', 'Berkeley', null, null, 1)
) as p(n, name, handle, bio, styles, hood, ig, tt, age);

insert into public.profiles (id, role, display_name, styles, neighborhood, created_at)
select pg_temp.c(n), 'client', name, '{}', hood, now() - make_interval(days => age)
from (values
  (1, 'Kendall Brooks', 'LoHi', 180),       (2, 'Marcus Ortiz', 'RiNo', 120),
  (3, 'Tess Nguyen', 'Wash Park', 200),      (4, 'Dev Patel', 'Highlands', 90),
  (5, 'Riley Kim', 'Capitol Hill', 150),     (6, 'Amara Okafor', 'Baker', 40),
  (7, 'Jules Romero', 'Sloan''s Lake', 300), (8, 'Sofia Alvarez', 'Wash Park', 110),
  (9, 'Ben Carter', 'RiNo', 80),             (10, 'Hana Sato', 'LoHi', 70),
  (11, 'Owen Fitzgerald', 'Highlands', 100), (12, 'Zara Ahmed', 'Cherry Creek', 65),
  (13, 'Leo Park', 'Five Points', 50),       (14, 'Grace Liu', 'Berkeley', 45),
  (15, 'Mateo Silva', 'Jefferson Park', 35), (16, 'Casey Morgan', 'Capitol Hill', 0),
  (17, 'Brandon Shaw', 'Aurora', 20)
) as p(n, name, hood, age);

-- Everyone gets their illustrated portrait (uploaded by scripts/upload-seed-images.mjs).
update public.profiles set avatar_path = id::text || '/seed-avatar.png'
where id::text like '11111111-%' or id::text like '22222222-%';

-- Birthdays (month and day only), spread so some land today and this week.
-- share = false means they entered it but didn't agree to share it with instructors.
insert into public.profile_private (user_id, birthday_month, birthday_day, share_birthday, birthday_shared_at)
select pg_temp.c(n), extract(month from pg_temp.day(d))::smallint, extract(day from pg_temp.day(d))::smallint,
       share, case when share then now() - interval '30 days' end
from (values
  (1, 2, true), (2, 0, true), (3, 19, true), (4, 5, true), (5, 140, true), (7, 220, true),
  (8, -3, true), (9, 60, true), (10, 11, true), (13, 33, true), (14, 8, false)
) as b(n, d, share);

-- Plans: the first three instructors are founding instructors.
insert into public.instructor_plans (instructor_id, plan, founding_until)
select pg_temp.i(n), plan, case when plan = 'founding' then date '2027-06-30' end
from (values (1, 'founding'), (2, 'founding'), (3, 'founding'), (4, 'standard'), (5, 'standard'),
             (6, 'standard'), (7, 'standard'), (8, 'standard')) as p(n, plan);

-- ---------------------------------------------------------------------------
-- Studios (made up) and where to book them
-- ---------------------------------------------------------------------------
insert into public.studios (id, name, address, neighborhood, website_url, created_by)
select pg_temp.s(n), name, addr, hood, web, pg_temp.i(by)
from (values
  (1, 'Lumen Reformer',       '1550 Boulder St',              'LoHi',         'https://example.com/lumen',    1),
  (2, 'Spoke & Spin',         '3200 Larimer St',              'RiNo',         'https://example.com/spoke',    2),
  (3, 'Stillwater Yoga',      '700 S Downing St',             'Wash Park',    'https://example.com/still',    3),
  (4, 'The Forge',            '3400 W 32nd Ave',              'Highlands',    'https://example.com/forge',    4),
  (5, 'Pointe Barre Co.',     '250 Columbine St',             'Cherry Creek', 'https://example.com/pointe',   5),
  (6, 'Knockout Boxing Club', '2600 Welton St',               'Five Points',  'https://example.com/knockout', 6),
  (7, 'Sloan''s Lake Park',   'W 17th Ave & Sheridan Blvd',   'Sloan''s Lake', null,                         7),
  (8, 'Ember Hot Yoga',       '45 Broadway',                  'Baker',        'https://example.com/ember',    3)
) as s(n, name, addr, hood, web, by);

update public.studios st set cover_path = st.created_by::text || '/seed-' || c.file || '.jpg'
from (values (1, 'studio-lumen'), (2, 'studio-spoke'), (3, 'studio-stillwater'), (4, 'studio-forge'),
             (5, 'studio-pointe'), (6, 'studio-knockout'), (7, 'studio-sloans-lake'), (8, 'studio-ember')) as c(n, file)
where st.id = pg_temp.s(c.n);

insert into public.studio_booking_links (studio_id, platform, url, label, created_by)
select pg_temp.s(st), platform, url, label, pg_temp.i(by)
from (values
  (1, 'studio',    'https://example.com/lumen',              'Lumen app',         1),
  (1, 'mindbody',  'https://www.mindbodyonline.com/explore', null,                1),
  (1, 'classpass', 'https://classpass.com',                  null,                1),
  (2, 'studio',    'https://example.com/spoke',              'Spoke & Spin app',  2),
  (2, 'classpass', 'https://classpass.com',                  null,                2),
  (3, 'mindbody',  'https://www.mindbodyonline.com/explore', null,                3),
  (4, 'studio',    'https://example.com/forge',              'The Forge website', 4),
  (5, 'mindbody',  'https://www.mindbodyonline.com/explore', null,                5),
  (5, 'classpass', 'https://classpass.com',                  null,                5),
  (6, 'studio',    'https://example.com/knockout',           'Knockout app',      6),
  (6, 'classpass', 'https://classpass.com',                  null,                6),
  (8, 'mindbody',  'https://www.mindbodyonline.com/explore', null,                3),
  (8, 'other',     'https://example.com/ember/drop-in',      'Drop-in pass',      3)
) as l(st, platform, url, label, by);

-- ---------------------------------------------------------------------------
-- Feed posts (one recipe has a fixed id so classes can attach it)
-- ---------------------------------------------------------------------------
insert into public.posts (id, instructor_id, kind, title, body, link_url, is_premium, created_at)
select coalesce(pid::uuid, gen_random_uuid()), pg_temp.i(n), kind, title, body, link, prem, now() - make_interval(hours => hrs)
from (values
  -- Maya
  (null, 1, 'note',     'Schedule drop', 'New Thursday jumpboard class at Lumen starting this week. 45 minutes, bring water and your best attitude.', null, false, 3),
  ('77777777-0000-4000-8000-000000000001', 1, 'recipe', 'Post-reformer protein oats', 'Rolled oats, a scoop of vanilla protein, cinnamon, almond milk, top with berries. Five minutes, no excuses.', null, false, 26),
  (null, 1, 'playlist', 'Reformer Flow, this week', 'Every song from Reformer Flow, in order. Track 7 is the one you all asked about.', 'https://open.spotify.com', true, 30),
  (null, 1, 'video',    'Footwork form check', 'A quick breakdown of footwork on the reformer, plus the cue I give when your knees start drifting.', 'https://www.instagram.com/', true, 72),
  (null, 1, 'note',     'Teaser Clinic is open', 'Ninety minutes on the teaser and nothing else. Small group, lots of hands-on help. Book through Lumen.', null, false, 120),
  (null, 1, 'note',     null, 'Grip socks on sale at Lumen this week. Not sponsored, I just love you.', null, false, 200),
  -- Jordan
  (null, 2, 'playlist', 'Throwback Ride setlist', 'Britney, Usher, a little Nelly. You know what it is.', 'https://open.spotify.com', true, 5),
  (null, 2, 'note',     'Saturday ride is off', 'Pop Diva Ride is cancelled this week. Back next Saturday with double the key changes.', null, false, 20),
  (null, 2, 'video',    'Climb technique in 60 seconds', 'Seated vs standing climbs, and why your resistance knob is your best friend.', 'https://www.tiktok.com/', false, 50),
  (null, 2, 'note',     '90s Night is coming', 'Costumes encouraged, prizes for best outfit. Invites are out to everyone who follows me.', null, false, 96),
  -- Priya
  (null, 3, 'recipe',   'Golden milk for yin nights', 'Warm oat milk, turmeric, ginger, black pepper, a drizzle of honey.', null, false, 40),
  (null, 3, 'note',     'Full Moon Yin is off', 'The forecast says snow, so we''ll try again next month. Candlelight Flow is still on.', null, false, 8),
  (null, 3, 'playlist', 'Yin + Sound, the soundtrack', 'Bowls, rain and a little Nils Frahm. For your own practice at home.', 'https://open.spotify.com', true, 150),
  -- Theo
  (null, 4, 'video',    'Hinge 101', 'If your deadlift feels like a back workout, watch this first.', 'https://www.instagram.com/', false, 30),
  (null, 4, 'note',     'Strength 101 moves outside', 'This Saturday we''re meeting at Sloan''s Lake. Sleds, sandbags, sunshine.', null, false, 6),
  (null, 4, 'recipe',   'The 3-ingredient recovery shake', 'Milk, a banana, a scoop of whey. That''s it. Drink it within the hour.', null, true, 140),
  -- Sasha
  (null, 5, 'playlist', 'Pop Sculpt, all bangers', 'Forty-five minutes of pop. Yes, there''s a key change in every song.', 'https://open.spotify.com', false, 18),
  (null, 5, 'note',     'Looking for a sub', 'Pop Sculpt this week needs a sub, I''m at a family thing. Maya, I asked you first!', null, false, 4),
  -- Nia
  (null, 6, 'video',    'Jab, cross, slip', 'The first combo every boxer learns. Practice in the mirror tonight.', 'https://www.tiktok.com/', false, 12),
  (null, 6, 'note',     'Hand wraps 101', 'You don''t need gloves to start. Wraps protect your wrists. I have extras at the front desk.', null, false, 60),
  -- Luca
  (null, 7, 'note',     'Run Club this Saturday', '5K loop around the lake, every pace welcome. Coffee after, on me.', null, false, 22),
  (null, 7, 'recipe',   'Pre-run toast', 'Sourdough, peanut butter, sliced banana, a pinch of salt. Eat it 45 minutes before.', null, false, 90)
) as p(pid, n, kind, title, body, link, prem, hrs);

-- Photo posts (files uploaded by scripts/upload-seed-images.mjs).
insert into public.posts (instructor_id, kind, title, body, media_path, is_premium, created_at)
select pg_temp.i(n), 'photo', title, body, pg_temp.i(n)::text || '/seed-' || file || '.jpg', prem, now() - make_interval(hours => hrs)
from (values
  (1, 'Golden hour at Lumen', 'The light in the studio right before Reformer Flow is unreal. See you at 5:30.', 'post-golden-hour', false, 9),
  (3, 'Morning light', 'Stillwater at 6:45 AM, before anyone else gets here. My favorite part of the day.', 'post-morning-light', false, 28),
  (4, 'New rack day', 'The Forge got new kettlebells and a second rack. Lift Lab just got a lot less crowded.', 'post-new-rack', false, 34),
  (6, 'Fresh bags', 'Six new heavy bags at Knockout. Come break them in.', 'post-new-bags', false, 14),
  (7, 'Snowy loop', 'Fresh snow on the lake path this morning. Run Club is still on, wear layers.', 'post-snowy-loop', false, 16),
  (5, 'Grip sock drop', 'New grip socks at Pointe, in every color. Premium folks, yours are waiting at the desk.', 'post-grip-socks', true, 44)
) as p(n, title, body, file, prem, hrs);

-- ---------------------------------------------------------------------------
-- Repeating classes: one series row each, then 8 weeks of history and 4 weeks ahead.
-- schedule maps weekday (0 = Sunday) to a start time.
-- ---------------------------------------------------------------------------
drop table if exists seed_series, seed_affinity, seed_attended;
create temp table seed_series (
  id uuid, instr int, studio int, title text, style text, schedule jsonb, mins int, every int, description text, playlist text
);

insert into seed_series values
  ('55555555-0000-4000-8000-000000000001', 1, 1, 'Reformer Flow', 'pilates', '{"1":"17:30","3":"17:30"}', 50, 1,
   'A full-body reformer class that moves from footwork to arms to core without stopping. All levels, modifications always. Grip socks required.', null),
  ('55555555-0000-4000-8000-000000000002', 1, 5, 'Barre Burn', 'barre', '{"2":"06:00"}', 50, 1,
   'Small pulses, big shakes. Barre work for legs and glutes with a cardio finisher. Bring grip socks and water.', null),
  ('55555555-0000-4000-8000-000000000003', 1, 1, 'Jumpboard Cardio', 'pilates', '{"4":"12:00"}', 45, 1,
   'Reformer meets cardio. 45 minutes of jumping, low impact on the joints, high impact on the heart rate. Some reformer experience helps.', null),
  ('55555555-0000-4000-8000-000000000004', 1, 5, 'Sculpt + Stretch', 'barre', '{"6":"09:30"}', 50, 1,
   'Light weights and a long stretch to end the week right. Great for beginners and sore bodies.', null),
  ('55555555-0000-4000-8000-000000000005', 2, 2, 'Throwback Ride', 'cycle', '{"2":"18:00","4":"18:00"}', 45, 1,
   'Rhythm ride to 2000s hits. Expect choreography, a lot of singing and zero judgment. Clip-in shoes provided.', 'https://open.spotify.com'),
  ('55555555-0000-4000-8000-000000000006', 2, 2, 'Rhythm 45', 'cycle', '{"1":"06:00","3":"06:00"}', 45, 1,
   'Beat-based ride with climbs and sprints. Intermediate, but go at your own pace.', null),
  ('55555555-0000-4000-8000-000000000007', 2, 4, 'HIIT Express', 'hiit', '{"5":"12:00"}', 30, 1,
   'Thirty minutes of intervals with bodyweight and dumbbells. Quick, sweaty, done before lunch is over.', null),
  ('55555555-0000-4000-8000-000000000008', 2, 2, 'Pop Diva Ride', 'cycle', '{"6":"10:00"}', 45, 1,
   'All-diva playlist, all the key changes. Bring your loudest energy.', 'https://open.spotify.com'),
  ('55555555-0000-4000-8000-000000000009', 3, 3, 'Vinyasa 60', 'yoga', '{"2":"07:00","6":"07:00"}', 60, 1,
   'Breath-led flow with sun salutations, standing balance and a long savasana. All levels.', null),
  ('55555555-0000-4000-8000-000000000010', 3, 3, 'Yin + Sound', 'yoga', '{"4":"19:30"}', 75, 1,
   'Long, supported holds with a live sound bath. Deeply chill, no experience needed. Mats and props provided.', null),
  ('55555555-0000-4000-8000-000000000011', 3, 3, 'Candlelight Flow', 'yoga', '{"0":"18:00"}', 60, 2,
   'Slow evening flow by candlelight, every other Sunday. Gentle, grounding and a little bit romantic.', null),
  ('55555555-0000-4000-8000-000000000012', 3, 8, 'Power Flow', 'yoga', '{"1":"12:00"}', 60, 1,
   'Heated, strong and sweaty. Arm balances offered, never required.', null),
  ('55555555-0000-4000-8000-000000000013', 4, 4, 'Lift Lab', 'strength', '{"1":"17:30","3":"17:30"}', 50, 1,
   'Learn the big lifts: squat, hinge, press. Small group, lots of form coaching. Beginners very welcome.', null),
  ('55555555-0000-4000-8000-000000000014', 4, 4, 'Full Body Strength', 'strength', '{"5":"06:30"}', 50, 1,
   'Strength circuits with dumbbells and kettlebells. Bring a towel and water.', null),
  ('55555555-0000-4000-8000-000000000015', 4, 4, 'Strength 101', 'strength', '{"6":"09:00"}', 60, 1,
   'The absolute basics, taught slowly. If you''ve never touched a barbell, this is your class.', null),
  ('55555555-0000-4000-8000-000000000016', 5, 5, 'Barre Classic', 'barre', '{"1":"09:00","3":"09:00"}', 50, 1,
   'Traditional barre: posture, port de bras, thighs and seat. No dance experience needed.', null),
  ('55555555-0000-4000-8000-000000000017', 5, 5, 'Pop Sculpt', 'dance', '{"4":"12:00"}', 45, 1,
   'Dance-inspired sculpt to pop hits. Light weights, big fun, a little choreography.', null),
  ('55555555-0000-4000-8000-000000000018', 5, 5, 'Weekend Barre', 'barre', '{"6":"11:00"}', 50, 1,
   'Slower Saturday barre with extra stretching. Bring a friend, first class is on the studio.', null),
  ('55555555-0000-4000-8000-000000000019', 6, 6, 'Boxing Basics', 'Boxing', '{"2":"19:00","4":"19:00"}', 60, 1,
   'Stance, footwork and the six punches, then bag rounds. Gloves provided, bring hand wraps if you have them.', null),
  ('55555555-0000-4000-8000-000000000020', 6, 6, 'Fight Club HIIT', 'hiit', '{"6":"08:00"}', 45, 1,
   'Boxing-inspired intervals: bag work, burpees, jump rope. No sparring.', null),
  ('55555555-0000-4000-8000-000000000021', 6, 4, 'Box + Core', 'Boxing', '{"3":"12:00"}', 45, 1,
   'Half bag rounds, half core. A lunch break you''ll actually feel.', null),
  ('55555555-0000-4000-8000-000000000022', 7, 7, 'Lakeside Bootcamp', 'strength', '{"2":"06:00","4":"06:00"}', 45, 1,
   'Outdoor bootcamp around Sloan''s Lake: sprints, sandbags and stairs. Dress for the weather.', null),
  ('55555555-0000-4000-8000-000000000023', 7, 7, 'Run Club Intervals', 'Running', '{"0":"08:00"}', 60, 1,
   'Warm-up jog, track-style intervals on the lake path, cool-down. Every pace welcome.', null);

insert into public.class_series (id, instructor_id, studio_id, title, repeat, schedule, duration_min, starts_on)
select id, pg_temp.i(instr), pg_temp.s(studio), title, case every when 2 then 'biweekly' else 'weekly' end, schedule, mins, pg_temp.day(-70)
from seed_series;

insert into public.classes (instructor_id, studio_id, title, style, starts_at, ends_at, status, description, series_id, playlist_url, created_at)
select pg_temp.i(s.instr), pg_temp.s(s.studio), s.title, s.style,
       pg_temp.at(d, (s.schedule ->> w.dow)::time),
       pg_temp.at(d, (s.schedule ->> w.dow)::time) + make_interval(mins => s.mins),
       'scheduled', s.description, s.id, s.playlist, now() - interval '70 days'
from seed_series s
cross join generate_series(-56, 27) as d
cross join lateral (select extract(dow from pg_temp.day(d))::int::text as dow) w
where s.schedule ? w.dow
  and (s.every = 1 or ((d + 70) / 7) % 2 = 0);

-- One-off classes
insert into public.classes (instructor_id, studio_id, title, style, starts_at, ends_at, status, description)
values
  (pg_temp.i(1), pg_temp.s(1), 'Teaser Clinic', 'pilates', pg_temp.at(10, '10:00'), pg_temp.at(10, '11:30'), 'scheduled',
   'Ninety minutes on the teaser and nothing else. Small group, lots of hands-on help. Some reformer experience needed.'),
  (pg_temp.i(3), pg_temp.s(3), 'Restorative Workshop', 'yoga', pg_temp.at(-12, '14:00'), pg_temp.at(-12, '16:00'), 'scheduled',
   'Two hours of bolsters, blankets and very long holds. You will fall asleep and that is fine.');

-- Class covers, named after the class (Rhythm 45 and Full Body Strength have none and show their studio's).
update public.classes set cover_path = instructor_id::text || '/seed-' || trim(both '-' from regexp_replace(lower(title), '[^a-z0-9]+', '-', 'g')) || '.jpg'
where instructor_id::text like '11111111-%' and title not in ('Rhythm 45', 'Full Body Strength');

-- Maya's recipe goes with Sculpt + Stretch.
update public.classes set recipe_post_id = '77777777-0000-4000-8000-000000000001'
where instructor_id = pg_temp.i(1) and title = 'Sculpt + Stretch';

-- A past cancellation (past changes don't notify anyone).
update public.classes set status = 'cancelled', note = 'Coach out sick, sorry team'
where id = (select id from public.classes where instructor_id = pg_temp.i(4) and title = 'Lift Lab'
            and starts_at between pg_temp.at(-24, '00:00') and pg_temp.at(-17, '00:00') order by starts_at limit 1);

-- ---------------------------------------------------------------------------
-- Who goes to whose classes: how likely (in %) each client is to take a given class.
-- Drives follows, history, bookings and reviews below.
-- ---------------------------------------------------------------------------
create temp table seed_affinity (client int, instr int, pct int);
insert into seed_affinity values
  (1, 1, 45), (1, 2, 25), (1, 3, 15),      -- Kendall
  (2, 1, 20), (2, 4, 25),                  -- Marcus
  (3, 1, 30), (3, 5, 25), (3, 7, 55),      -- Tess
  (4, 1, 12), (4, 4, 50), (4, 2, 20), (4, 6, 25), -- Dev
  (5, 1, 40),                              -- Riley
  (6, 1, 15), (6, 3, 35),                  -- Amara
  (8, 3, 50), (8, 5, 20),                  -- Sofia
  (9, 2, 45), (9, 6, 40),                  -- Ben
  (10, 1, 30), (10, 3, 25),                -- Hana
  (11, 4, 55), (11, 7, 35),                -- Owen
  (12, 5, 45), (12, 1, 15),                -- Zara
  (13, 6, 50), (13, 2, 25),                -- Leo
  (14, 3, 30), (14, 7, 20),                -- Grace
  (15, 2, 35), (15, 4, 20);                -- Mateo

-- Follows: everyone follows the instructors they take, plus a few extras.
insert into public.follows (client_id, instructor_id, created_at)
select pg_temp.c(client), pg_temp.i(instr), now() - make_interval(days => 5 + pg_temp.h(client || '-' || instr) * 2)
from (
  select client, instr from seed_affinity
  union select * from (values (7, 1), (6, 2), (14, 1), (12, 8), (15, 8), (10, 5), (17, 5), (1, 6), (3, 3), (4, 7)) as extra(client, instr)
) f;

-- Past classes people went to ("I went"), skipping cancelled ones.
create temp table seed_attended as
select a.client, cl.id as class_id, cl.instructor_id, cl.studio_id, cl.starts_at
from seed_affinity a
join public.classes cl on cl.instructor_id = pg_temp.i(a.instr)
where cl.starts_at < now() and cl.status <> 'cancelled'
  and pg_temp.h(a.client || '-' || cl.id) < a.pct;

insert into public.attendance (client_id, instructor_id, class_id, studio_id, kind, attended_on, source, created_at)
select pg_temp.c(client), instructor_id, class_id, studio_id, 'class', (starts_at at time zone 'America/Denver')::date, 'client',
       starts_at + interval '2 hours'
from seed_attended;

-- Older history with no class attached (Jules has lapsed), and Theo's private sessions with Dev.
insert into public.attendance (client_id, instructor_id, studio_id, kind, attended_on, source)
values
  (pg_temp.c(7), pg_temp.i(1), pg_temp.s(5), 'class', pg_temp.day(-75), 'client'),
  (pg_temp.c(7), pg_temp.i(1), pg_temp.s(1), 'class', pg_temp.day(-82), 'client'),
  (pg_temp.c(7), pg_temp.i(1), pg_temp.s(1), 'class', pg_temp.day(-96), 'client'),
  (pg_temp.c(4), pg_temp.i(4), pg_temp.s(4), 'private', pg_temp.day(-6), 'instructor'),
  (pg_temp.c(4), pg_temp.i(4), pg_temp.s(4), 'private', pg_temp.day(-20), 'instructor'),
  (pg_temp.c(4), pg_temp.i(4), pg_temp.s(4), 'private', pg_temp.day(-34), 'instructor');

-- Bookings: most past classes people went to were booked ahead, plus upcoming bookings for the next two weeks.
insert into public.class_bookings (client_id, class_id, created_at)
select pg_temp.c(client), class_id, starts_at - interval '2 days'
from seed_attended where pg_temp.h(client || '-' || class_id || '-b') < 75
on conflict do nothing;

insert into public.class_bookings (client_id, class_id, created_at)
select pg_temp.c(a.client), cl.id, now() - make_interval(hours => 1 + pg_temp.h(a.client || '-' || cl.id || '-t'))
from seed_affinity a
join public.classes cl on cl.instructor_id = pg_temp.i(a.instr)
where cl.starts_at between now() and now() + interval '14 days' and cl.status <> 'cancelled'
  and pg_temp.h(a.client || '-' || cl.id || '-f') < least(a.pct * 2, 90)
on conflict do nothing;

-- Make sure Maya's next two Reformer Flows have her member-care regulars booked, so class prep has something to show.
insert into public.class_bookings (client_id, class_id)
select pg_temp.c(n), pg_temp.next_class(1, 'Reformer Flow', k)
from (values (1), (3), (5), (10), (4)) as m(n), (values (1), (2)) as nth(k)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Reviews: about a quarter of the classes people took in the last 45 days.
-- ---------------------------------------------------------------------------
insert into public.class_reviews (class_id, client_id, rating, comment, created_at)
select class_id, pg_temp.c(client),
       case when pg_temp.h(k || 'n') < 5 then null
            when pg_temp.h(k || 's') < 8 then 3 when pg_temp.h(k || 's') < 35 then 4 else 5 end,
       case when pg_temp.h(k || 'n') < 5 or pg_temp.h(k || 'c') < 65 then (array[
         'Best part of my week. I left feeling taller.',
         'Loved the pacing today, hard but never rushed.',
         'That playlist carried me through the last ten minutes.',
         'Great cues. I finally felt the right muscles working.',
         'Thank you for checking in on my modifications.',
         'Tough class in the best way. My legs are still shaking.',
         'Calm, clear and so welcoming for a newer person.',
         'A little crowded today, but you still made it feel personal.',
         'Would love a slightly longer cooldown next time.',
         'The energy in the room was unreal.',
         'Came in stressed, left smiling. Thank you!',
         'Perfect mix of challenge and fun.',
         'Your music taste is elite.',
         'I appreciated the options for every level.',
         'Started a few minutes late, otherwise great.',
         'Best instructor in Denver, not even close.',
         'Felt so good after a long work week.',
         'Hard to hear the cues over the music in the back row.'
       ])[1 + pg_temp.h(k || 'p') % 18] end,
       least(starts_at + make_interval(hours => 2 + pg_temp.h(k || 'h') % 30), now() - interval '10 minutes')
from (select *, client || '-' || class_id as k from seed_attended where starts_at > now() - interval '45 days') a
where pg_temp.h(k || 'r') < 25;

-- Reviews fill in the instructor and stamp updated_at on insert; line updated_at up with when they were written.
alter table public.class_reviews disable trigger class_reviews_fill;
update public.class_reviews set updated_at = created_at where client_id::text like '22222222-%';
alter table public.class_reviews enable trigger class_reviews_fill;

-- ---------------------------------------------------------------------------
-- Member care: private notes instructors keep on their regulars (shows on class prep).
-- ---------------------------------------------------------------------------
insert into public.client_notes (instructor_id, client_id, notes, likes, avoid, needs, exercises, weights, prep_notes, updated_at)
select pg_temp.i(ins), pg_temp.c(cl), notes, likes, avoid, needs, ex, wt, prep, now() - make_interval(days => ago)
from (values
  (1, 1, 'Asked about privates for next month. Works in tech, usually comes straight from the office.',
         'Front row, right side. Jumpboard days. Loud playlists.', 'Being singled out loudly in a packed room.',
         'Prefers a demo over verbal-only cues.', 'Long stretch, elephant, kneeling arm series.',
         'Blue + yellow for long stretch, red for footwork.', 'Save the right front reformer if you can.', 2),
  (1, 3, 'Training for the Colfax half in the spring.', 'Endurance sets, playlists without lyrics.',
         'Max-effort jumps on long-run weeks.', 'Keep intensity moderate, prioritize hips and calves.',
         'Footwork, calf raises, hip openers.', 'Keep loads light on long-run weeks.',
         'Long run this weekend: offer the low-impact jumpboard option.', 5),
  (1, 5, 'Premium since the summer. Brings a friend about once a month.', 'Teaser variations, anything with the box.',
         null, 'Newer to the jumpboard, likes extra setup help.', 'Short box series, teaser prep.',
         'Two red for footwork.', 'Bringing her sister Thursday, first class ever.', 1),
  (1, 10, null, 'Quiet classes, slow tempo.', 'Partner work.', 'Coming back from a wrist sprain: offer forearm options for plank work.',
          'Footwork, bridging, side-lying series.', 'One blue for arms until the wrist is fully back.', 'Check in on the wrist before class.', 3),
  (1, 4, 'Mostly lifts with Theo, drops into reformer for mobility.', 'Hamstring stretches, footwork.',
         null, 'Tight hips from lifting: extra time in the hip openers.', 'Frog, leg circles, mermaid.', 'Heavy springs on footwork, he likes a challenge.', null, 9),
  (1, 2, null, 'Arm work, music from the 90s.', 'Being in the front row.', null, 'Rowing series.', null,
         'Birthday today: shout-out at the end of class if he''s in.', 0),
  (1, 6, 'New this fall, still finding her favorite classes.', 'Encouragement, clear counts.', null,
         'Beginner: show the setup for every exercise.', 'Footwork, hundred with head down.', 'Light springs everywhere for now.', null, 12),
  (1, 12, null, 'Barre crossover moves on the reformer.', null, null, 'Standing side splits, lunges.', null, null, 20),
  (4, 4, 'Training for his first powerlifting meet in March.', 'Heavy singles, numbers on the board.',
         'Long cardio finishers.', null, 'Pause squats, RDLs, bench with a pause.',
         'Squat working sets 205, RDL 185, bench 155.', 'Testing a new squat single this week.', 1),
  (4, 11, 'Cancelled premium, still comes twice a week.', 'Kettlebell work.', 'Overhead pressing heavy.',
          'Old shoulder strain: landmine press instead of overhead.', 'Swings, goblet squats, landmine press.', '24 kg bell for swings.', null, 15),
  (2, 9, 'Rides Tuesdays and Thursdays like clockwork.', 'Climbs, anything Usher.', 'Arm choreography.',
         null, 'Standing climbs.', null, 'Asked for a front-row bike Thursday.', 4),
  (3, 8, 'Thinking about yoga teacher training next year.', 'Long holds, the sound bath.', 'Hot rooms.',
         null, 'Pigeon, supported fish.', null, 'Bring the TT info packet for her.', 6),
  (6, 13, 'Wants to try an amateur bout someday.', 'Combos with slips, fast pads.', null,
          'Wrap the left wrist, old sprain.', 'Jab-cross-slip, double jab drills.', '12 oz gloves.', null, 7),
  (5, 12, null, 'Pop music, the pretzel series.', null, null, 'Pretzel, fold-over.', '2 lb weights for arms.', null, 25)
) as n(ins, cl, notes, likes, avoid, needs, ex, wt, prep, ago);

-- ---------------------------------------------------------------------------
-- Premium subscriptions in every state (normally written by payment webhooks only)
-- ---------------------------------------------------------------------------
insert into public.premium_subscriptions (client_id, instructor_id, status, provider, current_period_end)
values
  (pg_temp.c(1), pg_temp.i(1), 'active', 'stripe', now() + interval '18 days'),
  (pg_temp.c(5), pg_temp.i(1), 'active', 'apple', now() + interval '9 days'),
  (pg_temp.c(10), pg_temp.i(1), 'past_due', 'stripe', now() - interval '2 days'),
  (pg_temp.c(9), pg_temp.i(2), 'active', 'google', now() + interval '24 days'),
  (pg_temp.c(8), pg_temp.i(3), 'active', 'stripe', now() + interval '3 days'),
  (pg_temp.c(11), pg_temp.i(4), 'canceled', 'stripe', now() - interval '12 days');

-- ---------------------------------------------------------------------------
-- Waitlist and spot offers on the next Throwback Ride and Boxing Basics
-- ---------------------------------------------------------------------------
insert into public.class_bookings (client_id, class_id) values
  (pg_temp.c(4), pg_temp.next_class(2, 'Throwback Ride')),
  (pg_temp.c(9), pg_temp.next_class(6, 'Boxing Basics'))
on conflict do nothing;

insert into public.class_waitlist (client_id, class_id, created_at) values
  (pg_temp.c(10), pg_temp.next_class(2, 'Throwback Ride'), now() - interval '5 hours'),
  (pg_temp.c(15), pg_temp.next_class(2, 'Throwback Ride'), now() - interval '3 hours')
on conflict do nothing;
delete from public.class_bookings
where class_id = pg_temp.next_class(2, 'Throwback Ride') and client_id in (pg_temp.c(10), pg_temp.c(15));

-- Dev can't make it and offers his spot (still open). Ben offered his and Leo claimed it.
insert into public.spot_offers (class_id, from_client_id, status, created_at)
values (pg_temp.next_class(2, 'Throwback Ride'), pg_temp.c(4), 'open', now() - interval '1 hour');
insert into public.spot_offers (id, class_id, from_client_id, status, created_at)
values ('99999999-0000-4000-8000-000000000002', pg_temp.next_class(6, 'Boxing Basics'), pg_temp.c(9), 'open', now() - interval '6 hours');
update public.spot_offers set status = 'claimed', claimed_by = pg_temp.c(13) where id = '99999999-0000-4000-8000-000000000002';

-- ---------------------------------------------------------------------------
-- Schedule changes. These run as real updates so the database writes the
-- notifications people would get (booked clients plus followers).
-- ---------------------------------------------------------------------------
select pg_temp.act_as(pg_temp.i(2));
-- Jordan cancels this Saturday's Pop Diva Ride.
update public.classes set status = 'cancelled', note = 'Cancelled this week, back next Saturday with double the key changes.'
where id = pg_temp.next_class(2, 'Pop Diva Ride');
-- Jordan pushes the next Rhythm 45 back 30 minutes.
update public.classes set starts_at = starts_at + interval '30 minutes', ends_at = ends_at + interval '30 minutes'
where id = pg_temp.next_class(2, 'Rhythm 45');

select pg_temp.act_as(pg_temp.i(4));
-- Theo moves Saturday's Strength 101 outside to Sloan's Lake.
update public.classes set studio_id = pg_temp.s(7), note = 'Outside this week, meet by the boathouse.'
where id = pg_temp.next_class(4, 'Strength 101');

-- Sub requests. Asking puts the class in "needs a sub"; the answer comes from the person asked.
select pg_temp.act_as(null);
-- Pending: Sasha asks Maya to cover Pop Sculpt (both teach at Pointe Barre Co.).
insert into public.sub_requests (class_id, from_instructor_id, to_instructor_id, created_at)
values (pg_temp.next_class(5, 'Pop Sculpt'), pg_temp.i(5), pg_temp.i(1), now() - interval '2 hours');
-- Accepted: Jordan asks Theo to cover HIIT Express at The Forge, Theo says yes.
insert into public.sub_requests (id, class_id, from_instructor_id, to_instructor_id, created_at)
values ('99999999-0000-4000-8000-000000000010', pg_temp.next_class(2, 'HIIT Express'), pg_temp.i(2), pg_temp.i(4), now() - interval '1 day');
select pg_temp.act_as(pg_temp.i(4));
update public.sub_requests set status = 'accepted' where id = '99999999-0000-4000-8000-000000000010';
-- Declined: Maya asks Sasha to cover Barre Burn in two weeks, Sasha can't. The class still needs a sub.
select pg_temp.act_as(null);
insert into public.sub_requests (id, class_id, from_instructor_id, to_instructor_id, created_at)
values ('99999999-0000-4000-8000-000000000011', pg_temp.next_class(1, 'Barre Burn', 2), pg_temp.i(1), pg_temp.i(5), now() - interval '3 days');
select pg_temp.act_as(pg_temp.i(5));
update public.sub_requests set status = 'declined' where id = '99999999-0000-4000-8000-000000000011';

-- Class updates posted to everyone booked.
select pg_temp.act_as(null);
insert into public.class_updates (class_id, instructor_id, body, created_at) values
  (pg_temp.next_class(1, 'Reformer Flow'), pg_temp.i(1), 'Running about 10 minutes late, we''ll start at 5:40. Grab a reformer and warm up!', now() - interval '20 minutes'),
  (pg_temp.next_class(6, 'Boxing Basics'), pg_temp.i(6), 'Gloves provided. Bring hand wraps if you have them, I have extras too.', now() - interval '4 hours'),
  (pg_temp.last_class(3, 'Yin + Sound'), pg_temp.i(3), 'Thank you for a beautiful practice tonight. The playlist is on my feed.', now() - interval '4 days');

-- ---------------------------------------------------------------------------
-- Stories (24 hours each) and who has seen them
-- ---------------------------------------------------------------------------
insert into public.stories (id, instructor_id, body, background, class_id, created_at, expires_at)
select sid::uuid, pg_temp.i(n), body, bg, cls, now() - make_interval(mins => mins_ago), now() - make_interval(mins => mins_ago) + interval '24 hours'
from (values
  ('88888888-0000-4000-8000-000000000001', 1, 'Reformer Flow tonight. Two spots left!', 'plum', pg_temp.next_class(1, 'Reformer Flow'), 90),
  ('88888888-0000-4000-8000-000000000002', 1, 'Post-class oats, recipe on my feed', 'mint', null, 300),
  ('88888888-0000-4000-8000-000000000003', 2, 'Saturday ride is off this week. 90s Night invites are out though!', 'lilac', null, 200),
  ('88888888-0000-4000-8000-000000000004', 3, 'Candlelight Flow is still on. Snow outside, candles inside.', 'ink', null, 600),
  ('88888888-0000-4000-8000-000000000005', 6, 'New bags just arrived at Knockout', 'blush', null, 45),
  ('88888888-0000-4000-8000-000000000006', 7, 'Run Club Saturday. Every pace welcome.', 'mint', null, 1000)
) as s(sid, n, body, bg, cls, mins_ago);

-- Photo stories (files uploaded by scripts/upload-seed-images.mjs).
insert into public.stories (instructor_id, media_path, body, background, created_at, expires_at)
values
  (pg_temp.i(2), pg_temp.i(2)::text || '/seed-story-ride.jpg', 'Bikes are tuned, playlist is loaded', 'ink', now() - interval '150 minutes', now() - interval '150 minutes' + interval '24 hours'),
  (pg_temp.i(7), pg_temp.i(7)::text || '/seed-story-lake.jpg', null, 'mint', now() - interval '40 minutes', now() - interval '40 minutes' + interval '24 hours');

-- An expired story from Theo (should not show anywhere).
insert into public.stories (instructor_id, body, background, created_at, expires_at)
values (pg_temp.i(4), 'Deadlift day!', 'ink', now() - interval '30 hours', now() - interval '6 hours');

insert into public.story_views (story_id, viewer_id, viewed_at)
select sid::uuid, pg_temp.c(v), now() - make_interval(mins => m)
from (values
  ('88888888-0000-4000-8000-000000000001', 1, 80), ('88888888-0000-4000-8000-000000000001', 3, 60),
  ('88888888-0000-4000-8000-000000000001', 5, 40), ('88888888-0000-4000-8000-000000000001', 10, 15),
  ('88888888-0000-4000-8000-000000000002', 1, 250), ('88888888-0000-4000-8000-000000000003', 9, 150),
  ('88888888-0000-4000-8000-000000000003', 1, 100), ('88888888-0000-4000-8000-000000000004', 8, 500),
  ('88888888-0000-4000-8000-000000000006', 3, 900), ('88888888-0000-4000-8000-000000000006', 11, 700)
) as v(sid, v, m);

-- ---------------------------------------------------------------------------
-- Events. Created as the instructor (the database fills in the owner), then invites,
-- then each client answers as themselves.
-- ---------------------------------------------------------------------------
-- 1. Luca: Saturday Run Club, 20 spots.
select pg_temp.act_as(pg_temp.i(7));
insert into public.events (id, title, description, starts_at, ends_at, location_name, address, capacity, created_at)
values (pg_temp.ev(1), 'Saturday Run Club + Coffee',
        'Easy 5K loop around the lake, every pace welcome, then coffee on me at the boathouse. Bring a friend if you want, just tell me so I can count heads.',
        pg_temp.at(((6 - extract(dow from pg_temp.day(0))::int + 7) % 7) + case when extract(dow from pg_temp.day(0))::int = 6 then 7 else 0 end, '08:00'),
        pg_temp.at(((6 - extract(dow from pg_temp.day(0))::int + 7) % 7) + case when extract(dow from pg_temp.day(0))::int = 6 then 7 else 0 end, '09:30'),
        'Sloan''s Lake boathouse', '1700 N Sheridan Blvd, Denver', 20, now() - interval '3 days');

-- 2. Jordan: 90s Night, 40 spots, with a link.
select pg_temp.act_as(pg_temp.i(2));
insert into public.events (id, title, description, starts_at, ends_at, location_name, address, link_url, capacity, created_at)
values (pg_temp.ev(2), 'Throwback Ride: 90s Night',
        'A 60 minute ride to nothing but 90s hits. Dress the part. Prizes for best outfit.',
        pg_temp.at(12, '18:30'), pg_temp.at(12, '19:30'), 'Spoke & Spin', '3200 Larimer St, Denver',
        'https://example.com/90s-night', 40, now() - interval '5 days');

-- 3. Maya: a brunch that already happened.
select pg_temp.act_as(pg_temp.i(1));
insert into public.events (id, title, description, starts_at, ends_at, location_name, address, created_at)
values (pg_temp.ev(3), 'Pilates & Mimosas Brunch',
        'A 45 minute mat class on the patio, then brunch. Mimosas optional, good vibes required.',
        pg_temp.at(-9, '10:00'), pg_temp.at(-9, '12:00'), 'Lumen Reformer patio', '1550 Boulder St, Denver', now() - interval '24 days');

-- 4. Priya: Full Moon Yin, which she cancels below.
select pg_temp.act_as(pg_temp.i(3));
insert into public.events (id, title, description, starts_at, ends_at, location_name, address, capacity, created_at)
values (pg_temp.ev(4), 'Full Moon Yin on the Lawn',
        'Yin under the full moon in Wash Park. Bring a mat and a blanket.',
        pg_temp.at(5, '19:00'), pg_temp.at(5, '20:15'), 'Wash Park, south lawn', 'S Downing St & E Virginia Ave, Denver', 30, now() - interval '8 days');

-- 5. Maya: Holiday Reformer Social, only 6 spots (it fills up), time changes below.
select pg_temp.act_as(pg_temp.i(1));
insert into public.events (id, title, description, starts_at, ends_at, location_name, address, capacity, created_at)
values (pg_temp.ev(5), 'Holiday Reformer Social',
        'A festive reformer class, then cocoa and cookies. Ugly sweaters strongly encouraged.',
        pg_temp.at(18, '17:00'), pg_temp.at(18, '19:00'), 'Lumen Reformer', '1550 Boulder St, Denver', 6, now() - interval '2 days');

-- 6. Nia: charity fight night watch party.
select pg_temp.act_as(pg_temp.i(6));
insert into public.events (id, title, description, starts_at, ends_at, location_name, address, link_url, created_at)
values (pg_temp.ev(6), 'Charity Fight Night Watch Party',
        'We''re watching the Golden Gloves finals on the big screen. Suggested $10 donation goes to the youth boxing program.',
        pg_temp.at(9, '19:00'), pg_temp.at(9, '22:00'), 'Knockout Boxing Club', '2600 Welton St, Denver',
        'https://example.com/donate', now() - interval '1 day');

-- Invites (only followers can be invited).
select pg_temp.act_as(null);
insert into public.event_invites (event_id, client_id)
select pg_temp.ev(e), pg_temp.c(cl)
from (values
  (1, 3), (1, 11), (1, 14), (1, 2), (1, 4),
  (2, 1), (2, 4), (2, 9), (2, 13), (2, 15), (2, 6),
  (3, 1), (3, 3), (3, 5), (3, 10), (3, 12), (3, 2),
  (4, 6), (4, 8), (4, 10), (4, 14), (4, 1), (4, 3),
  (5, 1), (5, 3), (5, 5), (5, 10), (5, 4), (5, 12), (5, 2), (5, 6), (5, 14),
  (6, 4), (6, 9), (6, 13), (6, 1)
) as v(e, cl)
where exists (select 1 from public.follows f where f.client_id = pg_temp.c(cl) and f.instructor_id = (select instructor_id from public.events where id = pg_temp.ev(e)));

-- Event covers.
update public.events e set cover_path = e.instructor_id::text || '/seed-' || c.file || '.jpg'
from (values (1, 'event-run-club'), (2, 'event-90s-night'), (3, 'event-brunch'), (4, 'event-full-moon'),
             (5, 'event-holiday-social'), (6, 'event-fight-night')) as c(n, file)
where e.id = pg_temp.ev(c.n);

-- Answers.
select pg_temp.rsvp(1, 3, 'going', 'Bringing my roommate!');
select pg_temp.rsvp(1, 11, 'going');
select pg_temp.rsvp(1, 14, 'maybe', 'Depends on my long run');
select pg_temp.rsvp(1, 4, 'declined', 'Out of town, next time!');
select pg_temp.rsvp(2, 1, 'going', 'Already planning my outfit');
select pg_temp.rsvp(2, 9, 'going');
select pg_temp.rsvp(2, 13, 'going');
select pg_temp.rsvp(2, 15, 'maybe');
select pg_temp.rsvp(2, 6, 'declined');
select pg_temp.rsvp(3, 1, 'going');
select pg_temp.rsvp(3, 3, 'going');
select pg_temp.rsvp(3, 5, 'going', 'Bringing my sister');
select pg_temp.rsvp(3, 10, 'declined');
select pg_temp.rsvp(3, 12, 'going');
select pg_temp.rsvp(4, 8, 'going');
select pg_temp.rsvp(4, 6, 'going');
select pg_temp.rsvp(4, 10, 'maybe');
select pg_temp.rsvp(4, 14, 'declined');
select pg_temp.rsvp(5, 1, 'going', 'Ugly sweater is ready');
select pg_temp.rsvp(5, 3, 'going');
select pg_temp.rsvp(5, 5, 'going');
select pg_temp.rsvp(5, 10, 'going');
select pg_temp.rsvp(5, 4, 'going');
select pg_temp.rsvp(5, 12, 'going');
select pg_temp.rsvp(5, 6, 'maybe', 'Hoping a spot opens up');
select pg_temp.rsvp(5, 14, 'declined');
select pg_temp.rsvp(6, 9, 'going');
select pg_temp.rsvp(6, 13, 'going', 'Can I bring my gloves for a photo?');

-- Priya cancels Full Moon Yin; Maya pushes the Holiday Social back half an hour.
select pg_temp.act_as(pg_temp.i(3));
update public.events set cancelled_at = now() - interval '8 hours' where id = pg_temp.ev(4);
select pg_temp.act_as(pg_temp.i(1));
update public.events set starts_at = starts_at + interval '30 minutes', ends_at = ends_at + interval '30 minutes' where id = pg_temp.ev(5);
select pg_temp.act_as(null);

-- ---------------------------------------------------------------------------
-- Direct messages (some unread)
-- ---------------------------------------------------------------------------
insert into public.conversations (id, instructor_id, client_id)
select ('44444444-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, pg_temp.i(ins), pg_temp.c(cl)
from (values (1, 1, 1), (2, 2, 1), (3, 1, 3), (4, 4, 4), (5, 6, 9), (6, 3, 8), (7, 7, 11), (8, 1, 10), (9, 5, 17)) as v(n, ins, cl);

insert into public.messages (id, conversation_id, sender_id, body, created_at, read_at)
select coalesce(mid::uuid, gen_random_uuid()), ('44444444-0000-4000-8000-' || lpad(conv::text, 12, '0'))::uuid,
       case who when 'i' then (select instructor_id from public.conversations where id = ('44444444-0000-4000-8000-' || lpad(conv::text, 12, '0'))::uuid)
                else (select client_id from public.conversations where id = ('44444444-0000-4000-8000-' || lpad(conv::text, 12, '0'))::uuid) end,
       body, now() - make_interval(mins => ago), case when unread then null else now() - make_interval(mins => greatest(ago - 5, 0)) end
from (values
  (null, 1, 'c', 'Is the Thursday jumpboard class ok for beginners?', 1500, false),
  (null, 1, 'i', 'Totally. I''ll give you modifications, just grab a spot near the front so I can see you.', 1450, false),
  (null, 1, 'c', 'Perfect, see you there!', 1440, false),
  (null, 1, 'c', 'Also, are you doing privates in January? I want to finally nail the teaser.', 35, true),
  (null, 2, 'i', 'Missed you Thursday! Throwback Ride is back tonight.', 2900, false),
  (null, 2, 'c', 'I''ll be there, save me a front bike', 2850, false),
  (null, 3, 'c', 'Can I book a private next week? Long run is Saturday so earlier in the week is better.', 45, true),
  (null, 4, 'i', 'Watched your video from Saturday. Hips are rising before the bar, let''s fix that Thursday.', 300, false),
  (null, 4, 'c', 'Ugh yes. Same time as usual?', 280, false),
  (null, 4, 'i', 'Same time. Bring your belt.', 270, true),
  (null, 5, 'i', 'Huge thanks for passing your spot to Leo. Good karma.', 200, false),
  (null, 6, 'c', 'Do you have the teacher training info yet?', 3000, false),
  (null, 6, 'i', 'I''ll bring a packet to Tuesday''s class!', 2700, false),
  (null, 7, 'c', 'Is Run Club ok if I''m slow? Like really slow.', 400, false),
  (null, 7, 'i', 'Slow is perfect. I run with the back of the group every week.', 380, true),
  (null, 8, 'c', 'Sorry about the payment, my card expired. Updating it tonight!', 600, true),
  ('99999999-0000-4000-8000-000000000020', 9, 'c', 'Your classes are a joke and so are you. Waste of money.', 1200, false)
) as m(mid, conv, who, body, ago, unread);

update public.conversations c set last_message_at = (select max(created_at) from public.messages m where m.conversation_id = c.id)
where c.id::text like '44444444-%';

-- ---------------------------------------------------------------------------
-- A block and reports. Blocking removes the follow both ways.
-- ---------------------------------------------------------------------------
insert into public.blocks (blocker_id, blocked_id, created_at) values (pg_temp.i(5), pg_temp.c(17), now() - interval '19 hours');

insert into public.reports (reporter_id, target_type, target_id, target_user_id, reason, details, status, created_at, reviewed_at)
values
  (pg_temp.i(5), 'message', '99999999-0000-4000-8000-000000000020', pg_temp.c(17), 'harassment',
   'Rude message after he was asked to stop filming other people in class.', 'open', now() - interval '19 hours', null),
  (pg_temp.c(9), 'post', (select id from public.posts where instructor_id = pg_temp.i(4) and title = 'Hinge 101'), pg_temp.i(4), 'other',
   'Tapped this by accident, sorry!', 'dismissed', now() - interval '6 days', now() - interval '5 days');

-- ---------------------------------------------------------------------------
-- Make the timeline believable. The database stamps invites, answers and
-- notifications with "now", so line them up with when they would have happened.
-- ---------------------------------------------------------------------------
alter table public.event_invites disable trigger event_invites_guard;
update public.event_invites i
set invited_at = e.created_at + make_interval(mins => 5),
    responded_at = case when i.status = 'invited' then null
                        else least(e.created_at + make_interval(hours => 1 + pg_temp.h(i.client_id::text || i.event_id::text) % 40), now() - interval '30 minutes') end
from public.events e
where e.id = i.event_id and e.id::text like '66666666-%';
alter table public.event_invites enable trigger event_invites_guard;

alter table public.notifications disable trigger notifications_guard;
update public.notifications n set created_at = coalesce(
    case n.kind
      when 'event_invite' then (select invited_at from public.event_invites i where i.event_id = n.event_id and i.client_id = n.recipient_id)
      when 'event_rsvp' then (select responded_at from public.event_invites i where i.event_id = n.event_id and i.client_id = n.actor_id)
      when 'event_cancelled' then now() - interval '8 hours'
      when 'class_note' then (select max(created_at) from public.class_updates u where u.class_id = n.class_id)
    end,
    now() - make_interval(mins => 30 + pg_temp.h(n.recipient_id::text || n.kind) * 6))
where n.recipient_id in (select id from public.profiles where id::text like '11111111-%' or id::text like '22222222-%');
update public.notifications set read_at = created_at + interval '1 hour'
where created_at < now() - interval '36 hours'
  and recipient_id in (select id from public.profiles where id::text like '11111111-%' or id::text like '22222222-%');
alter table public.notifications enable trigger notifications_guard;

-- Sign the seed back out.
select pg_temp.act_as(null);

-- ---------------------------------------------------------------------------
-- Quick check: what got created
-- ---------------------------------------------------------------------------
select 'instructors' as what, count(*) from public.profiles where id::text like '11111111-%' and role = 'instructor'
union all select 'clients', count(*) from public.profiles where id::text like '22222222-%'
union all select 'classes', count(*) from public.classes where instructor_id::text like '11111111-%'
union all select 'upcoming classes', count(*) from public.classes where instructor_id::text like '11111111-%' and starts_at > now()
union all select 'bookings', count(*) from public.class_bookings where client_id::text like '22222222-%'
union all select 'attendance', count(*) from public.attendance where client_id::text like '22222222-%'
union all select 'reviews', count(*) from public.class_reviews where client_id::text like '22222222-%'
union all select 'posts', count(*) from public.posts where instructor_id::text like '11111111-%'
union all select 'live stories', count(*) from public.stories where instructor_id::text like '11111111-%' and expires_at > now()
union all select 'events', count(*) from public.events where id::text like '66666666-%'
union all select 'event invites', count(*) from public.event_invites where event_id::text like '66666666-%'
union all select 'notifications', count(*) from public.notifications where recipient_id::text like '11111111-%' or recipient_id::text like '22222222-%'
union all select 'messages', count(*) from public.messages where conversation_id::text like '44444444-%';
