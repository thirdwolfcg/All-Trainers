/**
 * The seed artwork (supabase/seed-images, uploaded by scripts/upload-seed-images.mjs)
 * as public URLs, so preview mode shows the same portraits and covers as the
 * seeded test accounts. Until the images are uploaded these URLs fail to load
 * and the app falls back to initials and no cover.
 */

const BASE = `${process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public`;

const pad = (n: number) => String(n).padStart(12, '0');
const instructor = (n: number) => `11111111-0000-4000-8000-${pad(n)}`;
const client = (n: number) => `22222222-0000-4000-8000-${pad(n)}`;

/** Seed account ids by first name (lowercase). */
const IDS: Record<string, string> = {
  maya: instructor(1),
  jordan: instructor(2),
  priya: instructor(3),
  theo: instructor(4),
  sasha: instructor(5),
  nia: instructor(6),
  luca: instructor(7),
  remy: instructor(8),
  kendall: client(1),
  marcus: client(2),
  tess: client(3),
  dev: client(4),
  riley: client(5),
  amara: client(6),
  jules: client(7),
  sofia: client(8),
  ben: client(9),
  hana: client(10),
  owen: client(11),
  zara: client(12),
  leo: client(13),
  grace: client(14),
  mateo: client(15),
  casey: client(16),
  brandon: client(17),
};

const url = (bucket: string, owner: string, file: string) =>
  IDS[owner] && BASE.startsWith('http') ? `${BASE}/${bucket}/${IDS[owner]}/seed-${file}` : undefined;

/** Portrait for a person in preview mode, by full or first name. */
export function seedAvatar(name: string): string | undefined {
  return url('avatars', name.split(' ')[0].toLowerCase(), 'avatar.png');
}

/** Class title -> [owner, file] (classes without one use their studio's cover). */
const CLASS_COVERS: Record<string, [string, string]> = {
  'Reformer Flow': ['maya', 'reformer-flow'],
  'Barre Burn': ['maya', 'barre-burn'],
  'Jumpboard Cardio': ['maya', 'jumpboard-cardio'],
  'Sculpt + Stretch': ['maya', 'sculpt-stretch'],
  'Teaser Clinic': ['maya', 'teaser-clinic'],
  'Throwback Ride': ['jordan', 'throwback-ride'],
  'HIIT Express': ['jordan', 'hiit-express'],
  'Pop Diva Ride': ['jordan', 'pop-diva-ride'],
  'Vinyasa 60': ['priya', 'vinyasa-60'],
  'Yin + Sound': ['priya', 'yin-sound'],
  'Candlelight Flow': ['priya', 'candlelight-flow'],
  'Power Flow': ['priya', 'power-flow'],
  'Restorative Workshop': ['priya', 'restorative-workshop'],
  'Lift Lab': ['theo', 'lift-lab'],
  'Strength 101': ['theo', 'strength-101'],
  'Barre Classic': ['sasha', 'barre-classic'],
  'Pop Sculpt': ['sasha', 'pop-sculpt'],
  'Weekend Barre': ['sasha', 'weekend-barre'],
  'Boxing Basics': ['nia', 'boxing-basics'],
  'Fight Club HIIT': ['nia', 'fight-club-hiit'],
  'Box + Core': ['nia', 'box-core'],
  'Lakeside Bootcamp': ['luca', 'lakeside-bootcamp'],
  'Run Club Intervals': ['luca', 'run-club-intervals'],
};
export function seedClassCover(title: string): string | undefined {
  const c = CLASS_COVERS[title];
  return c ? url('covers', c[0], `${c[1]}.jpg`) : undefined;
}

const STUDIO_COVERS: Record<string, [string, string]> = {
  'Lumen Reformer': ['maya', 'studio-lumen'],
  'Spoke & Spin': ['jordan', 'studio-spoke'],
  'Stillwater Yoga': ['priya', 'studio-stillwater'],
  'The Forge': ['theo', 'studio-forge'],
  'Pointe Barre Co.': ['sasha', 'studio-pointe'],
  'Knockout Boxing Club': ['nia', 'studio-knockout'],
  "Sloan's Lake Park": ['luca', 'studio-sloans-lake'],
  'Ember Hot Yoga': ['priya', 'studio-ember'],
};
export function seedStudioCover(name: string): string | undefined {
  const c = STUDIO_COVERS[name];
  return c ? url('covers', c[0], `${c[1]}.jpg`) : undefined;
}

/** Event covers matched by a word in the title. */
const EVENT_COVERS: [RegExp, string, string][] = [
  [/run club/i, 'luca', 'event-run-club'],
  [/90s/i, 'jordan', 'event-90s-night'],
  [/brunch|mimosa/i, 'maya', 'event-brunch'],
  [/moon/i, 'priya', 'event-full-moon'],
  [/holiday/i, 'maya', 'event-holiday-social'],
  [/fight/i, 'nia', 'event-fight-night'],
];
export function seedEventCover(title: string): string | undefined {
  const c = EVENT_COVERS.find(([re]) => re.test(title));
  return c ? url('covers', c[1], `${c[2]}.jpg`) : undefined;
}

/** A seeded photo for posts in preview mode (post-photos or covers bucket). */
export function seedPhoto(bucket: 'post-photos' | 'covers', owner: string, file: string): string | undefined {
  return url(bucket, owner, file);
}
