/**
 * Sample data so the app can be clicked through before Supabase is connected.
 * Every person and studio here is made up. Dates are generated relative to
 * today so the schedule always looks current.
 */
import { addDays, startOfDay } from '@/lib/dates';
import { seedAvatar, seedClassCover, seedEventCover, seedPhoto, seedStudioCover } from './seed-art';
import type {
  AppNotification,
  AttendanceEntry,
  SubRequest,
  Birthday,
  ClassSession,
  Client,
  Conversation,
  EventInvite,
  Instructor,
  Post,
  Review,
  Rsvp,
  Story,
  Studio,
  Style,
  ZomiEvent,
} from '@/lib/types';

export const ME_CLIENT_ID = 'me';
export const ME_INSTRUCTOR_ID = 'maya';

// Booking links point at each platform's home page in this demo. Instructors
// paste the studio's real page on each platform when they add the studio.
const CLASSPASS = 'https://classpass.com';
const MINDBODY = 'https://www.mindbodyonline.com/explore';

export const studios: Studio[] = [
  {
    id: 'lumen',
    name: 'Lumen Reformer',
    neighborhood: 'LoHi',
    address: '1550 Boulder St',
    bookingLinks: [
      { platform: 'studio', url: 'https://example.com/lumen', label: 'Lumen app' },
      { platform: 'mindbody', url: MINDBODY },
      { platform: 'classpass', url: CLASSPASS },
    ],
  },
  {
    id: 'spoke',
    name: 'Spoke & Spin',
    neighborhood: 'RiNo',
    address: '3200 Larimer St',
    bookingLinks: [
      { platform: 'studio', url: 'https://example.com/spoke', label: 'Spoke & Spin app' },
      { platform: 'classpass', url: CLASSPASS },
    ],
  },
  {
    id: 'still',
    name: 'Stillwater Yoga',
    neighborhood: 'Wash Park',
    address: '700 S Downing St',
    bookingLinks: [{ platform: 'mindbody', url: MINDBODY }],
  },
  {
    id: 'forge',
    name: 'The Forge',
    neighborhood: 'Highlands',
    address: '3400 W 32nd Ave',
    bookingLinks: [{ platform: 'studio', url: 'https://example.com/forge', label: 'The Forge website' }],
  },
  {
    id: 'pointe',
    name: 'Pointe Barre Co.',
    neighborhood: 'Cherry Creek',
    address: '250 Columbine St',
    bookingLinks: [
      { platform: 'mindbody', url: MINDBODY },
      { platform: 'classpass', url: CLASSPASS },
    ],
  },
];

export const instructors: Instructor[] = [
  {
    id: 'maya',
    name: 'Maya Chen',
    handle: 'mayamoves',
    bio: 'Reformer girlie with a soft spot for slow burns and loud playlists. Teaching all over Denver, come find me.',
    styles: ['pilates', 'barre'],
    neighborhood: 'LoHi',
    isFounding: true,
    instagram: 'mayamoves',
    tiktok: 'mayamoves',
  },
  {
    id: 'jordan',
    name: 'Jordan Ellis',
    handle: 'jordanrides',
    bio: 'Rhythm rides, 2000s throwbacks and zero judgment. If you leave dry, I did it wrong.',
    styles: ['cycle', 'hiit'],
    neighborhood: 'RiNo',
    isFounding: true,
    instagram: 'jordanrides',
  },
  {
    id: 'priya',
    name: 'Priya Raman',
    handle: 'priya.flows',
    bio: 'Vinyasa and yin. Breath first, shapes second. Ask me about the Sunday candlelight flow.',
    styles: ['yoga'],
    neighborhood: 'Wash Park',
    isFounding: true,
    instagram: 'priya.flows',
    tiktok: 'priyaflows',
  },
  {
    id: 'theo',
    name: 'Theo Marquez',
    handle: 'theolifts',
    bio: 'Strength coach. Form over ego, always. Privates available for lifting basics.',
    styles: ['strength', 'hiit'],
    neighborhood: 'Highlands',
    isFounding: false,
  },
  {
    id: 'sasha',
    name: 'Sasha Bloom',
    handle: 'sashabarre',
    bio: 'Barre and sculpt. Tiny movements, big shakes. Former dancer, current pop music evangelist.',
    styles: ['barre', 'dance'],
    neighborhood: 'Cherry Creek',
    isFounding: false,
    tiktok: 'sashabarre',
  },
];

// Preview mode shows the same artwork as the seeded test accounts.
studios.forEach((st) => (st.coverUrl ??= seedStudioCover(st.name)));
instructors.forEach((ins) => (ins.photoUrl ??= seedAvatar(ins.name)));

type Slot = {
  instructorId: string;
  studioId: string;
  title: string;
  style: Style;
  dayOffset: number;
  hour: number;
  minute?: number;
  duration?: number;
  status?: ClassSession['status'];
  note?: string;
};

/** What each class is about, by title. */
const descriptions: Record<string, string> = {
  'Reformer Flow':
    'A full-body reformer class that moves from footwork to arms to core without stopping. All levels, modifications always. Grip socks required.',
  'Barre Burn': 'Small pulses, big shakes. Barre work for legs and glutes with a cardio finisher. Bring grip socks and water.',
  'Jumpboard Cardio': 'Reformer meets cardio. 45 minutes of jumping, low impact on the joints, high impact on the heart rate. Some reformer experience helps.',
  'Sculpt + Stretch': 'Light weights and a long stretch to end the week right. Great for beginners and sore bodies.',
  'Throwback Ride': 'Rhythm ride to 2000s hits. Expect choreography, a lot of singing and zero judgment. Clip-in shoes provided.',
  'Rhythm 45': 'Beat-based ride with climbs and sprints. Intermediate, but go at your own pace.',
  'HIIT Express': 'Thirty minutes of intervals with bodyweight and dumbbells. Quick, sweaty, done before lunch is over.',
  'Pop Diva Ride': 'All-diva playlist, all the key changes. Bring your loudest energy.',
  'Vinyasa 60': 'Breath-led flow with sun salutations, standing balance and a long savasana. All levels.',
  'Yin + Sound': 'Long, supported holds with a live sound bath. Deeply chill, no experience needed. Mats and props provided.',
  'Candlelight Flow': 'Slow evening flow by candlelight. Gentle, grounding and a little bit romantic.',
  'Lift Lab': 'Learn the big lifts: squat, hinge, press. Small group, lots of form coaching. Beginners very welcome.',
  'Full Body Strength': 'Strength circuits with dumbbells and kettlebells. Bring a towel and water.',
  'Barre Classic': 'Traditional barre: posture, port de bras, thighs and seat. No dance experience needed.',
  'Pop Sculpt': 'Dance-inspired sculpt to pop hits. Light weights, big fun, a little choreography.',
};

const slots: Slot[] = [
  { instructorId: 'maya', studioId: 'lumen', title: 'Reformer Flow', style: 'pilates', dayOffset: 0, hour: 17, minute: 30 },
  { instructorId: 'maya', studioId: 'pointe', title: 'Barre Burn', style: 'barre', dayOffset: 1, hour: 6 },
  { instructorId: 'maya', studioId: 'lumen', title: 'Jumpboard Cardio', style: 'pilates', dayOffset: 2, hour: 12, duration: 45 },
  { instructorId: 'maya', studioId: 'lumen', title: 'Reformer Flow', style: 'pilates', dayOffset: 4, hour: 18 },
  { instructorId: 'maya', studioId: 'pointe', title: 'Sculpt + Stretch', style: 'barre', dayOffset: 5, hour: 9, minute: 30 },
  { instructorId: 'jordan', studioId: 'spoke', title: 'Throwback Ride', style: 'cycle', dayOffset: 0, hour: 18, duration: 45 },
  { instructorId: 'jordan', studioId: 'spoke', title: 'Rhythm 45', style: 'cycle', dayOffset: 2, hour: 6, duration: 45 },
  { instructorId: 'jordan', studioId: 'forge', title: 'HIIT Express', style: 'hiit', dayOffset: 3, hour: 12, duration: 30 },
  {
    instructorId: 'jordan',
    studioId: 'spoke',
    title: 'Pop Diva Ride',
    style: 'cycle',
    dayOffset: 5,
    hour: 10,
    duration: 45,
    status: 'cancelled',
    note: 'Cancelled, see you next week',
  },
  { instructorId: 'priya', studioId: 'still', title: 'Vinyasa 60', style: 'yoga', dayOffset: 1, hour: 7 },
  { instructorId: 'priya', studioId: 'still', title: 'Yin + Sound', style: 'yoga', dayOffset: 3, hour: 19, minute: 30, duration: 75 },
  { instructorId: 'priya', studioId: 'still', title: 'Candlelight Flow', style: 'yoga', dayOffset: 6, hour: 18 },
  { instructorId: 'theo', studioId: 'forge', title: 'Lift Lab', style: 'strength', dayOffset: 1, hour: 17, minute: 30 },
  { instructorId: 'theo', studioId: 'forge', title: 'Full Body Strength', style: 'strength', dayOffset: 4, hour: 6, minute: 30 },
  { instructorId: 'sasha', studioId: 'pointe', title: 'Barre Classic', style: 'barre', dayOffset: 2, hour: 9 },
  { instructorId: 'sasha', studioId: 'pointe', title: 'Pop Sculpt', style: 'dance', dayOffset: 4, hour: 12, duration: 45, status: 'sub_needed' }, // Sasha asked Maya to cover
  // Classes that already happened, so there is something to rate and review. Kept last so the ids above don't shift.
  { instructorId: 'maya', studioId: 'lumen', title: 'Reformer Flow', style: 'pilates', dayOffset: -2, hour: 17, minute: 30 },
  { instructorId: 'jordan', studioId: 'spoke', title: 'Throwback Ride', style: 'cycle', dayOffset: -1, hour: 18, duration: 45 },
  { instructorId: 'maya', studioId: 'pointe', title: 'Barre Burn', style: 'barre', dayOffset: -4, hour: 6 },
];

export function buildClasses(now = new Date()): ClassSession[] {
  const today = startOfDay(now);
  return slots.map((s, i) => {
    const d = addDays(today, s.dayOffset);
    d.setHours(s.hour, s.minute ?? 0, 0, 0);
    return {
      id: `c${i + 1}`,
      instructorId: s.instructorId,
      studioId: s.studioId,
      title: s.title,
      style: s.style,
      startsAt: d.toISOString(),
      durationMin: s.duration ?? 50,
      status: s.status ?? 'scheduled',
      note: s.note,
      description: descriptions[s.title],
      coverUrl: seedClassCover(s.title),
      // A couple of classes come with extras so the class page shows them off.
      ...(s.title === 'Reformer Flow' ? { playlistUrl: 'https://open.spotify.com', recipePostId: 'p2' } : {}),
      ...(s.title === 'Throwback Ride' ? { playlistUrl: 'https://open.spotify.com' } : {}),
      // Maya picked up Priya's Yin + Sound, so the sub pickup alert has something to point at.
      ...(i === 10 ? { subInstructorId: 'maya', status: 'subbed' as const } : {}),
    };
  });
}

function daysAgo(n: number, now = new Date()) {
  return addDays(startOfDay(now), -n).toISOString();
}

export function buildPosts(now = new Date()): Post[] {
  const hrs = (n: number) => new Date(now.getTime() - n * 3600000).toISOString();
  return [
    {
      id: 'p1',
      instructorId: 'maya',
      kind: 'note',
      title: 'Schedule drop',
      body: 'New Wednesday jumpboard class at Lumen starting this week. 45 minutes, bring water and your best attitude.',
      isPremium: false,
      createdAt: hrs(3),
    },
    {
      id: 'p2',
      instructorId: 'maya',
      kind: 'recipe',
      title: 'Post-reformer protein oats',
      body: 'Rolled oats, a scoop of vanilla protein, cinnamon, almond milk, top with berries. Five minutes, no excuses.',
      isPremium: false,
      createdAt: hrs(26),
    },
    {
      id: 'p3',
      instructorId: 'maya',
      kind: 'playlist',
      title: "This week's class playlist",
      body: 'All the songs from Reformer Flow, in order.',
      linkUrl: 'https://open.spotify.com',
      isPremium: true,
      createdAt: hrs(30),
    },
    {
      id: 'p4',
      instructorId: 'maya',
      kind: 'note',
      title: 'Form check: footwork',
      body: 'A 3 minute breakdown of footwork on the reformer, plus the cue I give when your knees start drifting.',
      isPremium: true,
      createdAt: hrs(72),
    },
    {
      id: 'p8',
      instructorId: 'maya',
      kind: 'photo',
      title: 'Meal prep for a five-class week',
      body: 'Saved this board for Sunday prep. Grain bowls, overnight oats, and snacks that survive a gym bag.',
      linkUrl: 'https://www.pinterest.com/search/pins/?q=meal%20prep%20bowls',
      imageUrl: seedPhoto('post-photos', 'maya', 'post-golden-hour.jpg'),
      isPremium: false,
      createdAt: hrs(8),
    },
    {
      id: 'p9',
      instructorId: 'maya',
      kind: 'photo',
      title: 'Grip sock and leggings combos',
      body: 'People keep asking what to wear to reformer. This pin says it better than I can.',
      linkUrl: 'https://www.pinterest.com/search/pins/?q=pilates%20outfit',
      imageUrl: seedPhoto('covers', 'maya', 'studio-lumen.jpg'),
      isPremium: false,
      createdAt: hrs(50),
    },
    {
      id: 'p5',
      instructorId: 'jordan',
      kind: 'playlist',
      title: 'Throwback Ride setlist',
      body: 'Britney, Usher, a little Nelly. You know what it is.',
      linkUrl: 'https://open.spotify.com',
      isPremium: true,
      createdAt: hrs(5),
    },
    {
      id: 'p6',
      instructorId: 'jordan',
      kind: 'note',
      title: 'Saturday ride is off',
      body: 'Pop Diva Ride is cancelled this week. Back next Saturday with double the key changes.',
      isPremium: false,
      createdAt: hrs(20),
    },
    {
      id: 'p7',
      instructorId: 'priya',
      kind: 'recipe',
      title: 'Golden milk for yin nights',
      body: 'Warm oat milk, turmeric, ginger, black pepper, a drizzle of honey.',
      isPremium: false,
      createdAt: hrs(40),
    },
  ];
}

function bdayIn(days: number, now = new Date()): Birthday {
  const d = addDays(now, days);
  return { month: d.getMonth() + 1, day: d.getDate() };
}

/** Sample class reviews: other clients rated Maya's past classes, and Lo rated one (her Throwback Ride is still waiting). */
export function buildReviews(classes: ClassSession[], now = new Date()): Review[] {
  const past = (who: string, title: string) => classes.find((c) => c.instructorId === who && c.title === title && new Date(c.startsAt) < now);
  const flow = past('maya', 'Reformer Flow');
  const barre = past('maya', 'Barre Burn');
  const at = (c: ClassSession | undefined, hrs: number) => new Date(new Date(c?.startsAt ?? now).getTime() + hrs * 3600000).toISOString();
  const r = (id: string, c: ClassSession | undefined, clientId: string, rating: number | undefined, comment: string | undefined, hrs: number): Review | null =>
    c ? { id, classId: c.id, clientId, instructorId: c.instructorId, rating, comment, createdAt: at(c, hrs), updatedAt: at(c, hrs) } : null;
  return [
    r('rv1', flow, 'me', 5, 'That playlist!! And the cues on the long stretch were so clear.', 2),
    r('rv2', flow, 'k1', 5, 'Best Reformer Flow in Denver, no notes.', 1),
    r('rv3', flow, 'k2', 4, 'Loved it. A little fast for me on the footwork, maybe one easier option?', 3),
    r('rv4', barre, 'k1', 5, undefined, 4),
    r('rv5', barre, 'k3', 4, 'Early but worth it.', 5),
  ].filter((x): x is Review => !!x);
}

/** Sample events: Maya's run club (Lo hasn't answered), Jordan's 90s night (Lo's going), and Maya's brunch last week. */
export function buildEvents(now = new Date()): { events: ZomiEvent[]; invites: EventInvite[] } {
  const at = (days: number, h: number, m = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const events: ZomiEvent[] = [
    {
      id: 'ev1',
      instructorId: 'maya',
      title: 'Sunday Run Club + Coffee',
      description:
        'Easy 5K loop around Wash Park, every pace welcome, then coffee on me at Steam. Bring a friend if you want, just tell me so I can count heads.',
      startsAt: at(7, 8),
      endsAt: at(7, 9, 30),
      locationName: 'Wash Park boathouse',
      address: '701 S Franklin St, Denver',
      capacity: 15,
      goingCount: 2,
      createdAt: at(-2, 19),
    },
    {
      id: 'ev2',
      instructorId: 'jordan',
      title: 'Throwback Ride: 90s Night',
      description: 'A 60 minute ride to nothing but 90s hits. Dress the part. Prizes for best outfit.',
      startsAt: at(12, 18, 30),
      endsAt: at(12, 19, 30),
      locationName: 'Ride Denver',
      address: '1550 Platte St, Denver',
      linkUrl: 'https://example.com/90s-night',
      capacity: 40,
      goingCount: 23,
      createdAt: at(-4, 12),
    },
    {
      id: 'ev3',
      instructorId: 'maya',
      title: 'Pilates & Mimosas Brunch',
      description: 'A 45 minute mat class on the patio, then brunch.',
      startsAt: at(-6, 10),
      endsAt: at(-6, 12),
      locationName: 'Lumen Reformer patio',
      goingCount: 3,
      createdAt: at(-20, 9),
    },
  ];
  const inv = (eventId: string, clientId: string, status: Rsvp, daysAgo: number, note?: string): EventInvite => ({
    eventId,
    clientId,
    status,
    note,
    invitedAt: at(-daysAgo, 19),
    respondedAt: status === 'invited' ? undefined : at(-daysAgo + 1, 8),
  });
  const invites: EventInvite[] = [
    inv('ev1', 'me', 'invited', 2),
    inv('ev1', 'k1', 'going', 2, 'Bringing my sister!'),
    inv('ev1', 'k3', 'going', 2),
    inv('ev1', 'k2', 'maybe', 2, 'Depends on my long run'),
    inv('ev1', 'k4', 'declined', 2, 'Out of town, next time!'),
    inv('ev1', 'k5', 'invited', 2),
    inv('ev2', 'me', 'going', 4),
    inv('ev3', 'me', 'going', 20),
    inv('ev3', 'k1', 'going', 20),
    inv('ev3', 'k6', 'going', 20),
    inv('ev3', 'k7', 'declined', 20),
  ];
  events.forEach((e) => (e.coverUrl ??= seedEventCover(e.title)));
  return { events, invites };
}

/** Sample notifications: what Lo (client) and Maya (instructor) would have heard about this week, without anyone posting a story. */
export function buildNotifications(classes: ClassSession[], events: ZomiEvent[], now = new Date()): AppNotification[] {
  const ago = (h: number) => new Date(now.getTime() - h * 3600000).toISOString();
  const cls = (id: string) => classes.find((c) => c.id === id);
  const ev = (id: string) => events.find((e) => e.id === id);
  const moved = cls('c7');
  const party = ev('ev2');
  const list: (AppNotification | null)[] = [
    cls('c9') ? { id: 'n1', recipientId: 'me', kind: 'class_cancelled', actorId: 'jordan', classId: 'c9', data: {}, createdAt: ago(2) } : null,
    moved
      ? {
          id: 'n2',
          recipientId: 'me',
          kind: 'class_changed',
          actorId: 'jordan',
          classId: 'c7',
          data: { from_starts_at: new Date(new Date(moved.startsAt).getTime() + 30 * 60000).toISOString(), to_starts_at: moved.startsAt },
          createdAt: ago(5),
        }
      : null,
    cls('c11')
      ? { id: 'n3', recipientId: 'me', kind: 'class_sub', actorId: 'maya', classId: 'c11', data: { sub_id: 'maya', instructor_id: 'priya' }, createdAt: ago(9) }
      : null,
    party
      ? {
          id: 'n4',
          recipientId: 'me',
          kind: 'event_changed',
          actorId: 'jordan',
          eventId: 'ev2',
          data: { from_starts_at: new Date(new Date(party.startsAt).getTime() - 30 * 60000).toISOString(), to_starts_at: party.startsAt },
          createdAt: ago(26),
          readAt: ago(20),
        }
      : null,
    { id: 'n5', recipientId: 'me', kind: 'event_invite', actorId: 'maya', eventId: 'ev1', data: {}, createdAt: ago(46), readAt: ago(40) },
    {
      id: 'n6',
      recipientId: 'maya',
      kind: 'event_rsvp',
      actorId: 'k1',
      eventId: 'ev1',
      data: { status: 'going', note: 'Bringing my sister!' },
      createdAt: ago(3),
    },
    {
      id: 'n7',
      recipientId: 'maya',
      kind: 'event_rsvp',
      actorId: 'k2',
      eventId: 'ev1',
      data: { status: 'maybe', note: 'Depends on my long run' },
      createdAt: ago(8),
    },
    { id: 'n8', recipientId: 'maya', kind: 'event_rsvp', actorId: 'k4', eventId: 'ev1', data: { status: 'declined' }, createdAt: ago(30), readAt: ago(28) },
  ];
  return list.filter((n): n is AppNotification => !!n);
}

/** Sample stories, posted over the last few hours (they'd vanish after 24). */
export function buildStories(classes: ClassSession[], now = new Date()): Story[] {
  const hrs = (n: number) => new Date(now.getTime() - n * 3600000);
  const story = (id: string, instructorId: string, agoHrs: number, text: string, background: Story['background'], classId?: string): Story => ({
    id,
    instructorId,
    text,
    background,
    classId,
    createdAt: hrs(agoHrs).toISOString(),
    expiresAt: new Date(hrs(agoHrs).getTime() + 24 * 3600000).toISOString(),
  });
  const next = (who: string) => classes.find((c) => c.instructorId === who && new Date(c.startsAt) > now)?.id;
  return [
    story('st1', 'maya', 2, 'Two spots left in tonight’s Reformer Flow. Who’s coming? 🔥', 'plum', next('maya')),
    story('st2', 'maya', 1, 'New playlist is up. It’s giving 2009 dance floor.', 'lilac'),
    story('st3', 'jordan', 4, 'Throwback Ride sold out in 10 min. Waitlist is open!', 'ink', next('jordan')),
    story('st4', 'priya', 6, 'Yin tonight. Bring socks and an open mind.', 'mint', next('priya')),
    story('st5', 'sasha', 3, 'Who’s ready for Pop Sculpt Saturday?', 'blush', next('sasha')),
  ];
}

export function buildMayaClients(now = new Date()): Client[] {
  return buildMayaClientsRaw(now).map((c) => ({ ...c, photoUrl: c.photoUrl ?? (c.id === 'me' ? undefined : seedAvatar(c.name)) }));
}

function buildMayaClientsRaw(now: Date): Client[] {
  return [
    {
      id: 'me',
      name: 'Lo S.',
      birthday: bdayIn(48, now),
      followedAt: daysAgo(60, now),
      isPremium: true,
      likes: 'Jumpboard, upbeat playlists, being called out for form.',
      avoid: 'Overhead presses, deep left rotation.',
      needs: 'Left shoulder — offer a light spring and skip loaded reach.',
      exercises: 'Feet in straps · mermaid on right · seated arm work with 5s.',
      weights: 'Yellow springs on feet · 5 lb hand weights for arms.',
      prepNotes: 'Warm left shoulder before footwork. Keep a light spring option ready.',
      preferences: 'Ask how the shoulder felt this week.',
    },
    {
      id: 'k1',
      name: 'Kendall Brooks',
      birthday: bdayIn(2, now),
      followedAt: daysAgo(120, now),
      isPremium: true,
      likes: 'Front row, right side. Quiet cues over loud ones.',
      avoid: 'Being singled out loudly in a packed room.',
      needs: 'Prefers demos over verbal-only cues.',
      exercises: 'Long stretch · elephant · kneeling arm series.',
      weights: 'Blue + yellow for long stretch. Bodyweight steady at 128.',
      prepNotes: 'Save the right front reformer if you can. Birthday week — acknowledge it.',
    },
    {
      id: 'k2',
      name: 'Marcus Ortiz',
      birthday: bdayIn(0, now),
      followedAt: daysAgo(30, now),
      isPremium: false,
      likes: 'Heavy springs, short rests, hip-hop.',
      avoid: 'Slow restorative blocks longer than 3 minutes.',
      needs: 'Push him — he under-loads unless you cue up.',
      exercises: 'Pull straps · short box abs · standing hip work.',
      weights: 'Working toward red springs on pull straps.',
    },
    {
      id: 'k3',
      name: 'Tess Nguyen',
      birthday: bdayIn(19, now),
      followedAt: daysAgo(200, now),
      isPremium: false,
      likes: 'Endurance sets, playlist without lyrics.',
      avoid: 'Max-effort jumps on long-run weeks.',
      needs: 'Keep intensity moderate; prioritize hips and calves.',
      exercises: 'Footwork · calf raises · hip openers · gentle jumpboard.',
      weights: 'Keep loads light on long-run weeks.',
      prepNotes: 'Half marathon in 3 weeks — prioritize mobility over intensity.',
      preferences: 'Training for a half marathon.',
    },
    { id: 'k4', name: 'Dev Patel', birthday: bdayIn(6, now), followedAt: daysAgo(14, now), isPremium: false },
    {
      id: 'k5',
      name: 'Riley Kim',
      birthday: bdayIn(140, now),
      followedAt: daysAgo(90, now),
      isPremium: true,
      likes: 'Core finishers and a high-five after class.',
      exercises: 'Teaser progressions · side overs · standing series.',
      weights: '8 lb dumbbells for standing series.',
    },
    { id: 'k6', name: 'Amara Okafor', followedAt: daysAgo(5, now), isPremium: false },
    {
      id: 'k7',
      name: 'Jules Romero',
      birthday: bdayIn(220, now),
      followedAt: daysAgo(300, now),
      isPremium: false,
      likes: 'Slow flows, lavender spray if you have it.',
      avoid: 'Anything that spikes heart rate hard.',
      needs: 'Offer seated options; check energy after travel.',
      exercises: 'Cat stretch · mermaid · supine twist.',
      prepNotes: 'First class back after travel — check in on jet lag.',
    },
  ];
}

/** Past classes for the tracker. */
export function buildAttendance(now = new Date()): AttendanceEntry[] {
  const rows: [string, string, string, number][] = [
    // clientId, instructorId, studioId, daysAgo
    ['me', 'maya', 'lumen', 2],
    ['me', 'maya', 'lumen', 5],
    ['me', 'maya', 'pointe', 9],
    ['me', 'maya', 'lumen', 12],
    ['me', 'maya', 'lumen', 16],
    ['me', 'maya', 'pointe', 23],
    ['me', 'maya', 'lumen', 30],
    ['me', 'maya', 'lumen', 37],
    ['me', 'jordan', 'spoke', 3],
    ['me', 'jordan', 'spoke', 10],
    ['me', 'jordan', 'forge', 17],
    ['me', 'jordan', 'spoke', 24],
    ['me', 'priya', 'still', 7],
    ['me', 'priya', 'still', 21],
    ['k1', 'maya', 'lumen', 1],
    ['k1', 'maya', 'lumen', 4],
    ['k1', 'maya', 'pointe', 8],
    ['k1', 'maya', 'lumen', 11],
    ['k1', 'maya', 'lumen', 15],
    ['k1', 'maya', 'lumen', 18],
    ['k1', 'maya', 'lumen', 22],
    ['k1', 'maya', 'lumen', 29],
    ['k1', 'maya', 'pointe', 36],
    ['k1', 'maya', 'lumen', 43],
    ['k1', 'maya', 'lumen', 50],
    ['k1', 'maya', 'lumen', 57],
    ['k2', 'maya', 'lumen', 6],
    ['k2', 'maya', 'lumen', 13],
    ['k3', 'maya', 'pointe', 3],
    ['k3', 'maya', 'pointe', 10],
    ['k3', 'maya', 'lumen', 31],
    ['k3', 'maya', 'lumen', 45],
    ['k3', 'maya', 'lumen', 64],
    ['k4', 'maya', 'lumen', 2],
    ['k5', 'maya', 'lumen', 9],
    ['k5', 'maya', 'lumen', 16],
    ['k5', 'maya', 'lumen', 23],
    ['k7', 'maya', 'pointe', 75],
  ];
  // Lo's two most recent classes are tied to the past sample classes (c17 Reformer Flow, c18 Throwback Ride), so she can rate them.
  const linked: Record<string, string> = { 'me-maya-2': 'c17', 'me-jordan-1': 'c18' };
  rows.push(['me', 'jordan', 'spoke', 1]);
  return rows.map(([clientId, instructorId, studioId, ago], i) => ({
    id: `a${i + 1}`,
    clientId,
    instructorId,
    studioId,
    classId: linked[`${clientId}-${instructorId}-${ago}`],
    date: daysAgo(ago, now),
    source: 'client' as const,
  }));
}

export function buildConversations(now = new Date()): Conversation[] {
  const mins = (n: number) => new Date(now.getTime() - n * 60000).toISOString();
  return [
    {
      id: 'conv-maya-me',
      instructorId: 'maya',
      clientId: 'me',
      messages: [
        { id: 'm1', senderId: 'me', body: 'Is the Wednesday jumpboard class ok for beginners?', sentAt: mins(180) },
        { id: 'm2', senderId: 'maya', body: "100%. I'll give you modifications, just grab a spot near the front so I can see you.", sentAt: mins(150) },
        { id: 'm3', senderId: 'me', body: 'Perfect, see you there!', sentAt: mins(140) },
      ],
    },
    {
      id: 'conv-jordan-me',
      instructorId: 'jordan',
      clientId: 'me',
      messages: [{ id: 'm4', senderId: 'jordan', body: 'Missed you Thursday! Throwback Ride is back tonight.', sentAt: mins(60 * 26) }],
    },
    {
      id: 'conv-maya-k1',
      instructorId: 'maya',
      clientId: 'k1',
      messages: [{ id: 'm5', senderId: 'k1', body: 'Can I book a private next week?', sentAt: mins(45) }],
    },
  ];
}

/** Sasha also teaches at Pointe Barre Co., so she can ask Maya to cover her class there. */
export function buildSubRequests(now = new Date()): SubRequest[] {
  return [
    {
      id: 'sr1',
      classId: 'c16', // Sasha's Pop Sculpt at Pointe Barre Co.
      fromInstructorId: 'sasha',
      toInstructorId: 'maya',
      status: 'pending',
      createdAt: new Date(now.getTime() - 2 * 3600000).toISOString(),
    },
  ];
}
