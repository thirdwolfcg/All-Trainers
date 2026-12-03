/**
 * Live data for signed-in accounts: loads everything the screens need from
 * Supabase and maps it to the app's types. The store keeps working the same
 * way; for real accounts each action also writes here (see store.tsx).
 *
 * Row level security decides what each person can see, so these queries ask
 * for "everything" and get back only what the signed-in person is allowed.
 */
import { supabase } from './supabase';
import type {
  AttendanceEntry,
  BookingLink,
  ClassSession,
  ClassUpdate,
  Client,
  Conversation,
  Instructor,
  Post,
  Role,
  SpotOffer,
  ReportReason,
  ReportTarget,
  Review,
  Rsvp,
  EventInvite,
  ZomiEvent,
  AppNotification,
  NotificationKind,
  Story,
  Studio,
  SubRequest,
} from './types';
import { clientName } from './names';

/** Random v4 UUID, so new rows have their real id before the insert finishes. */
export function uuid(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string; getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const POST_PHOTOS_BUCKET = 'post-photos';
export const COVERS_BUCKET = 'covers';

/** Public URL for a cover image path (or a full URL, used by preview mode). */
export function coverUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//.test(path)) return path;
  return supabase.storage.from(COVERS_BUCKET).getPublicUrl(path).data.publicUrl;
}

/**
 * Cover paths for studios, classes and events, by id. Loaded separately so a
 * database without migration 0022 (no cover_path column yet) just has no covers.
 */
async function loadCovers(table: 'studios' | 'classes' | 'events'): Promise<Record<string, string>> {
  const r = await supabase.from(table).select('id, cover_path').not('cover_path', 'is', null).limit(5000);
  if (r.error) return {};
  const out: Record<string, string> = {};
  ((r.data ?? []) as unknown as { id: string; cover_path: string }[]).forEach((row) => (out[row.id] = row.cover_path));
  return out;
}
export const AVATARS_BUCKET = 'avatars';

/** Public URL for a profile photo path. A changed photo gets a new path, so caches never show an old one. */
export function avatarUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  return supabase.storage.from(AVATARS_BUCKET).getPublicUrl(path).data.publicUrl;
}

export function photoUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//.test(path)) return path;
  return supabase.storage.from(POST_PHOTOS_BUCKET).getPublicUrl(path).data.publicUrl;
}

export type LiveData = {
  instructors: Instructor[];
  studios: Studio[];
  classes: ClassSession[];
  posts: Post[];
  following: Set<string>;
  premium: Set<string>;
  booked: Set<string>;
  bookers: Record<string, string[]>;
  classUpdates: ClassUpdate[];
  waitlist: Set<string>;
  spotOffers: SpotOffer[];
  attendance: AttendanceEntry[];
  clients: Client[];
  subRequests: SubRequest[];
  conversations: Conversation[];
  /** People I've blocked. */
  blocked: Set<string>;
  stories: Story[];
  /** Stories I've seen. */
  seenStories: Set<string>;
  /** For my own stories: how many people have seen each. */
  storyViewCounts: Record<string, number>;
  /** Display names for everyone we've seen, for messages and spot offers. */
  names: Record<string, string>;
  /** Profile photo URLs by person. */
  photos: Record<string, string>;
  /** My reviews, and reviews of classes I taught. */
  reviews: Review[];
  /** Events I made or was invited to, and their invites (instructors see all of theirs; clients only their own). */
  events: ZomiEvent[];
  invites: EventInvite[];
  /** My notifications, newest first. */
  notifications: AppNotification[];
};

type Rows<T> = { data: T[] | null; error: { message: string } | null };
const rows = <T>(r: Rows<T>, what: string): T[] => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data ?? [];
};

export async function loadLive(me: string, role: Role): Promise<LiveData> {
  const since = new Date(Date.now() - 100 * 86400000).toISOString();
  const until = new Date(Date.now() + 400 * 86400000).toISOString();

  const [
    profilesR,
    studiosR,
    linksR,
    classesR,
    postsR,
    followsR,
    premiumR,
    bookingsR,
    updatesR,
    waitR,
    offersR,
    attR,
    subsR,
    convR,
    blocksR,
    storiesR,
    viewsR,
    reviewsR,
    eventsR,
    invitesR,
    notesR,
  ] = await Promise.all([
    supabase.from('profiles').select('id, role, display_name, handle, bio, styles, neighborhood, instagram_handle, tiktok_handle, avatar_path'),
    supabase.from('studios').select('id, name, neighborhood, address'),
    supabase.from('studio_booking_links').select('studio_id, platform, url, label'),
    supabase
      .from('classes')
      .select(
        'id, instructor_id, studio_id, title, style, starts_at, ends_at, booking_url, status, note, description, sub_instructor_id, series_id, playlist_url, recipe_post_id',
      )
      .gte('starts_at', since)
      .lte('starts_at', until)
      .order('starts_at')
      .limit(5000),
    supabase
      .from('posts')
      .select('id, instructor_id, kind, title, body, media_path, link_url, is_premium, created_at')
      .order('created_at', { ascending: false })
      .limit(500),
    supabase.from('follows').select('client_id, instructor_id'),
    supabase.from('premium_subscriptions').select('client_id, instructor_id, status, current_period_end'),
    supabase.from('class_bookings').select('client_id, class_id'),
    supabase.from('class_updates').select('id, class_id, instructor_id, body, created_at').order('created_at', { ascending: false }),
    supabase.from('class_waitlist').select('client_id, class_id'),
    supabase.from('spot_offers').select('id, class_id, from_client_id, status, claimed_by, created_at').order('created_at', { ascending: false }),
    supabase.from('attendance').select('id, client_id, instructor_id, class_id, studio_id, attended_on, source'),
    supabase.from('sub_requests').select('id, class_id, from_instructor_id, to_instructor_id, status, created_at'),
    supabase.from('conversations').select('id, instructor_id, client_id, last_message_at'),
    supabase.from('blocks').select('blocked_id'),
    supabase
      .from('stories')
      .select('id, instructor_id, media_path, body, background, class_id, created_at, expires_at')
      .gt('expires_at', new Date().toISOString())
      .order('created_at'),
    supabase.from('story_views').select('story_id, viewer_id'),
    supabase
      .from('class_reviews')
      .select('id, class_id, client_id, instructor_id, rating, comment, created_at, updated_at')
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase
      .from('events')
      .select('id, instructor_id, title, description, starts_at, ends_at, location_name, address, link_url, capacity, going_count, cancelled_at, created_at')
      .gte('starts_at', since)
      .order('starts_at')
      .limit(500),
    supabase.from('event_invites').select('event_id, client_id, status, note, invited_at, responded_at').limit(5000),
    supabase
      .from('notifications')
      .select('id, recipient_id, kind, actor_id, class_id, event_id, data, created_at, read_at')
      .order('created_at', { ascending: false })
      .limit(150),
  ]);

  const profiles = rows(profilesR, 'profiles');
  const names: Record<string, string> = {};
  const photos: Record<string, string> = {};
  profiles.forEach((p) => {
    names[p.id] = p.display_name;
    const url = avatarUrl(p.avatar_path);
    if (url) photos[p.id] = url;
  });

  const instructors: Instructor[] = profiles
    .filter((p) => p.role === 'instructor')
    .map((p) => ({
      id: p.id,
      name: p.display_name,
      handle: p.handle ?? '',
      bio: p.bio ?? '',
      styles: p.styles ?? [],
      neighborhood: p.neighborhood ?? '',
      isFounding: true,
      instagram: p.instagram_handle ?? undefined,
      tiktok: p.tiktok_handle ?? undefined,
      photoUrl: photos[p.id],
    }));

  const linksByStudio: Record<string, BookingLink[]> = {};
  rows(linksR, 'booking links').forEach((l) => {
    (linksByStudio[l.studio_id] ??= []).push({ platform: l.platform, url: l.url, label: l.label ?? undefined });
  });
  const studios: Studio[] = rows(studiosR, 'studios').map((s) => ({
    id: s.id,
    name: s.name,
    neighborhood: s.neighborhood ?? '',
    address: s.address ?? '',
    bookingLinks: linksByStudio[s.id] ?? [],
  }));

  const classes: ClassSession[] = rows(classesR, 'classes').map((c) => ({
    id: c.id,
    instructorId: c.instructor_id,
    studioId: c.studio_id ?? '',
    title: c.title,
    style: c.style ?? 'pilates',
    startsAt: new Date(c.starts_at).toISOString(),
    durationMin: Math.max(1, Math.round((new Date(c.ends_at).getTime() - new Date(c.starts_at).getTime()) / 60000)),
    status: c.status,
    note: c.note ?? undefined,
    description: c.description ?? undefined,
    bookingUrl: c.booking_url ?? undefined,
    subInstructorId: c.sub_instructor_id ?? undefined,
    seriesId: c.series_id ?? undefined,
    playlistUrl: c.playlist_url ?? undefined,
    recipePostId: c.recipe_post_id ?? undefined,
  }));

  const posts: Post[] = rows(postsR, 'posts').map((p) => ({
    id: p.id,
    instructorId: p.instructor_id,
    kind: p.kind,
    title: p.title ?? '',
    body: p.body ?? '',
    linkUrl: p.link_url ?? undefined,
    imageUrl: photoUrl(p.media_path),
    isPremium: p.is_premium,
    createdAt: new Date(p.created_at).toISOString(),
  }));

  const follows = rows(followsR, 'follows');
  const following = new Set(follows.filter((f) => f.client_id === me).map((f) => f.instructor_id));
  const now = Date.now();
  const premium = new Set(
    rows(premiumR, 'premium')
      .filter((p) => p.client_id === me && p.status === 'active' && (!p.current_period_end || new Date(p.current_period_end).getTime() > now))
      .map((p) => p.instructor_id),
  );

  const bookings = rows(bookingsR, 'bookings');
  const booked = new Set(bookings.filter((b) => b.client_id === me).map((b) => b.class_id));
  const bookers: Record<string, string[]> = {};
  bookings.forEach((b) => (bookers[b.class_id] ??= []).push(b.client_id));

  const classUpdates: ClassUpdate[] = rows(updatesR, 'class updates').map((u) => ({
    id: u.id,
    classId: u.class_id,
    instructorId: u.instructor_id,
    body: u.body,
    createdAt: new Date(u.created_at).toISOString(),
  }));

  const waitlist = new Set(
    rows(waitR, 'waitlist')
      .filter((w) => w.client_id === me)
      .map((w) => w.class_id),
  );

  const spotOffers: SpotOffer[] = rows(offersR, 'spot offers').map((o) => ({
    id: o.id,
    classId: o.class_id,
    fromClientId: o.from_client_id,
    fromName: clientName(names[o.from_client_id] ?? 'Someone'),
    status: o.status,
    claimedBy: o.claimed_by ?? undefined,
    createdAt: new Date(o.created_at).toISOString(),
  }));

  const attendance: AttendanceEntry[] = rows(attR, 'attendance').map((a) => ({
    id: a.id,
    clientId: a.client_id,
    instructorId: a.instructor_id,
    studioId: a.studio_id ?? '',
    classId: a.class_id ?? undefined,
    date: a.attended_on,
    source: a.source,
  }));

  const subRequests: SubRequest[] = rows(subsR, 'sub requests').map((r) => ({
    id: r.id,
    classId: r.class_id,
    fromInstructorId: r.from_instructor_id,
    toInstructorId: r.to_instructor_id,
    status: r.status,
    createdAt: new Date(r.created_at).toISOString(),
  }));

  const convRows = rows(convR, 'conversations');
  const msgRows = convRows.length
    ? rows(
        await supabase
          .from('messages')
          .select('id, conversation_id, sender_id, body, created_at')
          .in(
            'conversation_id',
            convRows.map((c) => c.id),
          )
          .order('created_at'),
        'messages',
      )
    : [];
  const conversations: Conversation[] = convRows.map((c) => ({
    id: c.id,
    instructorId: c.instructor_id,
    clientId: c.client_id,
    messages: msgRows
      .filter((m) => m.conversation_id === c.id)
      .map((m) => ({ id: m.id, senderId: m.sender_id, body: m.body, sentAt: new Date(m.created_at).toISOString() })),
  }));

  let clients: Client[] = [];
  if (role === 'instructor') {
    type CareRow = {
      client_id: string;
      notes?: string | null;
      preferences?: string | null;
      likes?: string | null;
      avoid?: string | null;
      needs?: string | null;
      exercises?: string | null;
      weights?: string | null;
      prep_notes?: string | null;
    };
    const listP = supabase.rpc('instructor_client_list');
    // Prefer full member-care columns; fall back if newer migrations aren't applied yet.
    // Columns come from migrations 0020/0021 — select strings aren't in generated DB types.
    const careSelects = [
      'client_id, notes, preferences, likes, avoid, needs, exercises, weights, prep_notes',
      'client_id, notes, preferences, likes, weights, prep_notes',
      'client_id, notes, preferences',
    ];
    let notesRows: CareRow[] = [];
    let lastErr: { message: string } | null = null;
    for (const sel of careSelects) {
      const notesR = await supabase.from('client_notes').select(sel as 'client_id');
      if (!notesR.error) {
        notesRows = (notesR.data as unknown as CareRow[]) ?? [];
        lastErr = null;
        break;
      }
      lastErr = notesR.error;
    }
    if (lastErr) throw new Error(`client notes: ${lastErr.message}`);
    const listR = await listP;
    const care: Record<string, CareRow> = {};
    notesRows.forEach((n) => {
      care[n.client_id] = n;
    });
    clients = rows(listR as Rows<Record<string, never>>, 'client list').map((c: Record<string, never>) => {
      const n = care[c.client_id];
      return {
        id: c.client_id,
        name: c.display_name,
        birthday: c.birthday_month && c.birthday_day ? { month: c.birthday_month, day: c.birthday_day } : undefined,
        followedAt: new Date(c.followed_at).toISOString(),
        isPremium: !!c.is_premium,
        preferences: (n?.notes ?? n?.preferences) || undefined,
        likes: n?.likes || undefined,
        avoid: n?.avoid || undefined,
        needs: n?.needs || undefined,
        exercises: n?.exercises || undefined,
        weights: n?.weights || undefined,
        prepNotes: n?.prep_notes || undefined,
        photoUrl: avatarUrl(c.avatar_path),
      };
    });
  }

  const [studioCovers, classCovers, eventCovers] = await Promise.all([loadCovers('studios'), loadCovers('classes'), loadCovers('events')]);
  studios.forEach((st) => (st.coverUrl = coverUrl(studioCovers[st.id])));
  classes.forEach((c) => {
    if (classCovers[c.id]) {
      c.coverPath = classCovers[c.id];
      c.coverUrl = coverUrl(classCovers[c.id]);
    }
  });

  return {
    instructors,
    studios,
    classes,
    posts,
    following,
    premium,
    booked,
    bookers,
    classUpdates,
    waitlist,
    spotOffers,
    attendance,
    clients,
    subRequests,
    conversations,
    names,
    blocked: new Set(rows(blocksR, 'blocks').map((b) => b.blocked_id)),
    ...storiesFrom(rows(storiesR, 'stories'), rows(viewsR, 'story views'), me),
    photos,
    reviews: rows(reviewsR, 'reviews').map((r) => ({
      id: r.id,
      classId: r.class_id,
      clientId: r.client_id,
      instructorId: r.instructor_id,
      rating: r.rating ?? undefined,
      comment: r.comment ?? undefined,
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
    })),
    events: rows(eventsR, 'events').map((e) => ({
      id: e.id,
      instructorId: e.instructor_id,
      title: e.title,
      description: e.description ?? undefined,
      startsAt: new Date(e.starts_at).toISOString(),
      endsAt: e.ends_at ? new Date(e.ends_at).toISOString() : undefined,
      locationName: e.location_name ?? undefined,
      address: e.address ?? undefined,
      linkUrl: e.link_url ?? undefined,
      capacity: e.capacity ?? undefined,
      goingCount: e.going_count ?? 0,
      cancelled: !!e.cancelled_at,
      createdAt: new Date(e.created_at).toISOString(),
      coverPath: eventCovers[e.id],
      coverUrl: coverUrl(eventCovers[e.id]),
    })),
    invites: rows(invitesR, 'event invites').map((i) => ({
      eventId: i.event_id,
      clientId: i.client_id,
      status: i.status as Rsvp,
      note: i.note ?? undefined,
      invitedAt: new Date(i.invited_at).toISOString(),
      respondedAt: i.responded_at ? new Date(i.responded_at).toISOString() : undefined,
    })),
    notifications: rows(notesR, 'notifications').map((n) => ({
      id: n.id,
      recipientId: n.recipient_id,
      kind: n.kind as NotificationKind,
      actorId: n.actor_id ?? undefined,
      classId: n.class_id ?? undefined,
      eventId: n.event_id ?? undefined,
      data: (n.data ?? {}) as AppNotification['data'],
      createdAt: new Date(n.created_at).toISOString(),
      readAt: n.read_at ? new Date(n.read_at).toISOString() : undefined,
    })),
  };
}

/* ---------- stories ---------- */

type StoryRow = {
  id: string;
  instructor_id: string;
  media_path: string | null;
  body: string | null;
  background: Story['background'];
  class_id: string | null;
  created_at: string;
  expires_at: string;
};

function storiesFrom(storyRows: StoryRow[], viewRows: { story_id: string; viewer_id: string }[], me: string) {
  const stories: Story[] = storyRows.map((s) => ({
    id: s.id,
    instructorId: s.instructor_id,
    imageUrl: photoUrl(s.media_path),
    text: s.body ?? undefined,
    background: s.background,
    classId: s.class_id ?? undefined,
    createdAt: new Date(s.created_at).toISOString(),
    expiresAt: new Date(s.expires_at).toISOString(),
  }));
  const mine = new Set(stories.filter((s) => s.instructorId === me).map((s) => s.id));
  const seenStories = new Set(viewRows.filter((v) => v.viewer_id === me).map((v) => v.story_id));
  const storyViewCounts: Record<string, number> = {};
  viewRows.forEach((v) => {
    if (mine.has(v.story_id)) storyViewCounts[v.story_id] = (storyViewCounts[v.story_id] ?? 0) + 1;
  });
  return { stories, seenStories, storyViewCounts };
}

/* ---------- photos ---------- */

function guessImageType(uri: string): string {
  const lower = uri.toLowerCase();
  if (lower.includes('.png')) return 'image/png';
  if (lower.includes('.webp')) return 'image/webp';
  if (lower.includes('.gif')) return 'image/gif';
  if (lower.includes('.heic') || lower.includes('.heif')) return 'image/heic';
  return 'image/jpeg';
}

/**
 * Read a local/picked image into bytes. React Native's Blob often has no
 * arrayBuffer(), so we prefer Response.arrayBuffer / XHR over blob.arrayBuffer.
 */
async function readImageBytes(uri: string): Promise<{ body: ArrayBuffer; type: string }> {
  try {
    const res = await fetch(uri);
    const headerType = res.headers.get('content-type') || '';
    if (typeof res.arrayBuffer === 'function') {
      const body = await res.arrayBuffer();
      const type = headerType.startsWith('image/') ? headerType : guessImageType(uri);
      return { body, type };
    }
    const blob = await res.blob();
    const type = blob.type?.startsWith('image/') ? blob.type : headerType.startsWith('image/') ? headerType : guessImageType(uri);
    if (typeof blob.arrayBuffer === 'function') {
      return { body: await blob.arrayBuffer(), type };
    }
  } catch {
    // Fall through to XHR — common for file:// / ph:// URIs on native.
  }

  const body = await new Promise<ArrayBuffer>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', uri, true);
    xhr.responseType = 'arraybuffer';
    xhr.onload = () => {
      if (xhr.status === 200 || xhr.status === 0) resolve(xhr.response as ArrayBuffer);
      else reject(new Error('Could not read that photo.'));
    };
    xhr.onerror = () => reject(new Error('Could not read that photo.'));
    xhr.send();
  });
  return { body, type: guessImageType(uri) };
}

async function uploadImage(
  bucket: string,
  me: string,
  uri: string,
  maxBytes: number,
): Promise<{ path?: string; error?: string }> {
  try {
    const { body, type } = await readImageBytes(uri);
    if (!type.startsWith('image/')) return { error: 'That file isn’t a photo.' };
    if (body.byteLength > maxBytes) {
      const mb = Math.round(maxBytes / (1024 * 1024));
      return { error: `That photo is over ${mb} MB. Try a smaller one.` };
    }
    const ext = type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
    const path = `${me}/${uuid()}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: type, upsert: false });
    return error ? { error: error.message } : { path };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Upload failed.' };
  }
}

/** Uploads a picked photo to post-photos/<me>/<random>.<ext> and returns the storage path. */
export async function uploadPostPhoto(me: string, uri: string): Promise<{ path?: string; error?: string }> {
  return uploadImage(POST_PHOTOS_BUCKET, me, uri, 5 * 1024 * 1024);
}

/** Uploads a new profile photo to avatars/<me>/<random>.<ext> and returns the storage path. */
export async function uploadAvatar(me: string, uri: string): Promise<{ path?: string; error?: string }> {
  return uploadImage(AVATARS_BUCKET, me, uri, 3 * 1024 * 1024);
}

/**
 * Upload a cover image to covers/<me>/<random>.<ext> and return its storage path.
 * React Native's Blob has no arrayBuffer() (browsers do), so phones read the file with FileReader.
 */
export async function uploadCover(me: string, uri: string, mimeHint?: string | null): Promise<{ path?: string; error?: string }> {
  try {
    const blob = await (await fetch(uri)).blob();
    const type = mimeHint || blob.type || 'image/jpeg';
    if (!type.startsWith('image/')) return { error: 'That file isn’t a photo.' };
    const body: ArrayBuffer =
      typeof (blob as Blob & { arrayBuffer?: unknown }).arrayBuffer === 'function'
        ? await blob.arrayBuffer()
        : await new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as ArrayBuffer);
            reader.onerror = () => reject(new Error('Couldn’t read that photo.'));
            reader.readAsArrayBuffer(blob);
          });
    if (body.byteLength > 5 * 1024 * 1024) return { error: 'That photo is over 5 MB. Try a smaller one.' };
    const ext = type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
    const path = `${me}/${uuid()}.${ext}`;
    const { error } = await supabase.storage.from(COVERS_BUCKET).upload(path, body, { contentType: type, upsert: false });
    return error ? { error: error.message } : { path };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Upload failed.' };
  }
}

/* ---------- writes ---------- */

const toRow = (c: ClassSession) => ({
  id: c.id,
  instructor_id: c.instructorId,
  studio_id: c.studioId || null,
  title: c.title,
  style: c.style,
  starts_at: c.startsAt,
  ends_at: new Date(new Date(c.startsAt).getTime() + c.durationMin * 60000).toISOString(),
  booking_url: c.bookingUrl ?? null,
  status: c.status,
  note: c.note ?? null,
  description: c.description ?? null,
  series_id: c.seriesId ?? null,
  playlist_url: c.playlistUrl ?? null,
  recipe_post_id: c.recipePostId ?? null,
  // Only sent when set or removed, so saving still works before migration 0022 adds the column.
  ...(c.coverPath === undefined ? {} : { cover_path: c.coverPath }),
});

export type SeriesInfo = {
  repeat: 'weekly' | 'biweekly';
  /** weekday (0 = Sunday) to "HH:MM" */
  schedule: Record<number, string>;
  durationMin: number;
  startsOn: string; // YYYY-MM-DD
  endsOn?: string;
};

type Err = string | undefined;
const err = (r: { error: { message: string } | null }): Err => r.error?.message;

export const db = {
  async addStudio(id: string, me: string, name: string, neighborhood: string): Promise<Err> {
    return err(await supabase.from('studios').insert({ id, name, neighborhood: neighborhood || null, created_by: me }));
  },
  async addClasses(cs: ClassSession[], series?: { id: string; me: string; studioId: string; title: string } & SeriesInfo): Promise<Err> {
    if (series) {
      const e = err(
        await supabase.from('class_series').insert({
          id: series.id,
          instructor_id: series.me,
          studio_id: series.studioId || null,
          title: series.title,
          repeat: series.repeat,
          schedule: series.schedule,
          duration_min: series.durationMin,
          starts_on: series.startsOn,
          ends_on: series.endsOn ?? null,
        }),
      );
      if (e) return e;
    }
    return err(await supabase.from('classes').insert(cs.map(toRow)));
  },
  async updateClass(c: ClassSession): Promise<Err> {
    const { id, instructor_id: _i, ...rest } = toRow(c);
    return err(await supabase.from('classes').update(rest).eq('id', id));
  },
  async deleteClasses(ids: string[]): Promise<Err> {
    return err(await supabase.from('classes').delete().in('id', ids));
  },
  async setClassStatus(id: string, status: ClassSession['status'], clearNote = false): Promise<Err> {
    return err(
      await supabase
        .from('classes')
        .update(clearNote ? { status, note: null } : { status })
        .eq('id', id),
    );
  },
  async addPost(p: Post, mediaPath?: string): Promise<Err> {
    return err(
      await supabase.from('posts').insert({
        id: p.id,
        instructor_id: p.instructorId,
        kind: p.kind,
        title: p.title || null,
        body: p.body || null,
        link_url: p.linkUrl ?? null,
        media_path: mediaPath ?? null,
        is_premium: p.isPremium,
        created_at: p.createdAt,
      }),
    );
  },
  async deletePost(id: string): Promise<Err> {
    return err(await supabase.from('posts').delete().eq('id', id));
  },
  async follow(me: string, instructorId: string, on: boolean): Promise<Err> {
    return on
      ? err(await supabase.from('follows').insert({ client_id: me, instructor_id: instructorId }))
      : err(await supabase.from('follows').delete().eq('client_id', me).eq('instructor_id', instructorId));
  },
  async book(me: string, classId: string, on: boolean): Promise<Err> {
    return on
      ? err(await supabase.from('class_bookings').insert({ client_id: me, class_id: classId }))
      : err(await supabase.from('class_bookings').delete().eq('client_id', me).eq('class_id', classId));
  },
  async waitlist(me: string, classId: string, on: boolean): Promise<Err> {
    return on
      ? err(await supabase.from('class_waitlist').insert({ client_id: me, class_id: classId }))
      : err(await supabase.from('class_waitlist').delete().eq('client_id', me).eq('class_id', classId));
  },
  async classUpdate(u: ClassUpdate): Promise<Err> {
    return err(
      await supabase.from('class_updates').insert({ id: u.id, class_id: u.classId, instructor_id: u.instructorId, body: u.body, created_at: u.createdAt }),
    );
  },
  async offerSpot(id: string, me: string, classId: string): Promise<Err> {
    return err(await supabase.from('spot_offers').insert({ id, class_id: classId, from_client_id: me, status: 'open' }));
  },
  async cancelOffer(id: string): Promise<Err> {
    return err(await supabase.from('spot_offers').update({ status: 'cancelled' }).eq('id', id));
  },
  async claimSpot(id: string, me: string): Promise<Err> {
    return err(await supabase.from('spot_offers').update({ status: 'claimed', claimed_by: me }).eq('id', id));
  },
  async attend(a: AttendanceEntry, on: boolean): Promise<Err> {
    if (!on) return err(await supabase.from('attendance').delete().eq('id', a.id));
    return err(
      await supabase.from('attendance').insert({
        id: a.id,
        client_id: a.clientId,
        instructor_id: a.instructorId,
        class_id: a.classId ?? null,
        studio_id: a.studioId || null,
        attended_on: a.date.slice(0, 10),
        source: a.source,
      }),
    );
  },
  async updateProfile(me: string, patch: Partial<Instructor>): Promise<Err> {
    const row: Record<string, unknown> = {};
    if (patch.name !== undefined) row.display_name = patch.name;
    if (patch.handle !== undefined) row.handle = patch.handle || null;
    if (patch.bio !== undefined) row.bio = patch.bio || null;
    if (patch.styles !== undefined) row.styles = patch.styles;
    if (patch.neighborhood !== undefined) row.neighborhood = patch.neighborhood || null;
    if (patch.instagram !== undefined) row.instagram_handle = patch.instagram || null;
    if (patch.tiktok !== undefined) row.tiktok_handle = patch.tiktok || null;
    if (!Object.keys(row).length) return undefined;
    return err(await supabase.from('profiles').update(row).eq('id', me));
  },
  async saveNotes(me: string, clientId: string, notes: string): Promise<Err> {
    return this.saveMemberCare(me, clientId, { preferences: notes });
  },
  /** Upsert instructor-private member care for class prep. */
  async saveMemberCare(
    me: string,
    clientId: string,
    care: {
      preferences?: string;
      likes?: string;
      avoid?: string;
      needs?: string;
      exercises?: string;
      weights?: string;
      prepNotes?: string;
    },
  ): Promise<Err> {
    const row: Record<string, unknown> = {
      instructor_id: me,
      client_id: clientId,
      updated_at: new Date().toISOString(),
    };
    if (care.preferences !== undefined) row.notes = care.preferences || null;
    if (care.likes !== undefined) row.likes = care.likes || null;
    if (care.avoid !== undefined) row.avoid = care.avoid || null;
    if (care.needs !== undefined) row.needs = care.needs || null;
    if (care.exercises !== undefined) row.exercises = care.exercises || null;
    if (care.weights !== undefined) row.weights = care.weights || null;
    if (care.prepNotes !== undefined) row.prep_notes = care.prepNotes || null;
    return err(await supabase.from('client_notes').upsert(row, { onConflict: 'instructor_id,client_id' }));
  },
  async requestSub(r: SubRequest): Promise<Err> {
    return err(
      await supabase
        .from('sub_requests')
        .insert({ id: r.id, class_id: r.classId, from_instructor_id: r.fromInstructorId, to_instructor_id: r.toInstructorId, status: 'pending' }),
    );
  },
  async setSubStatus(id: string, status: SubRequest['status']): Promise<Err> {
    return err(await supabase.from('sub_requests').update({ status }).eq('id', id));
  },
  async startConversation(c: Conversation): Promise<Err> {
    return err(await supabase.from('conversations').insert({ id: c.id, instructor_id: c.instructorId, client_id: c.clientId }));
  },
  async addStory(s: Story, mediaPath?: string): Promise<Err> {
    return err(
      await supabase.from('stories').insert({
        id: s.id,
        instructor_id: s.instructorId,
        media_path: mediaPath ?? null,
        body: s.text || null,
        background: s.background,
        class_id: s.classId ?? null,
        created_at: s.createdAt,
        expires_at: s.expiresAt,
      }),
    );
  },
  async deleteStory(id: string): Promise<Err> {
    return err(await supabase.from('stories').delete().eq('id', id));
  },
  async viewStory(id: string, me: string): Promise<Err> {
    const r = await supabase.from('story_views').insert({ story_id: id, viewer_id: me });
    // Seeing a story twice is fine.
    if (r.error?.message.includes('duplicate')) return undefined;
    return err(r);
  },
  async saveReview(r: Review): Promise<Err> {
    return err(
      await supabase
        .from('class_reviews')
        .upsert(
          { id: r.id, class_id: r.classId, client_id: r.clientId, rating: r.rating ?? null, comment: r.comment || null },
          { onConflict: 'class_id,client_id' },
        ),
    );
  },
  async deleteReview(classId: string, me: string): Promise<Err> {
    return err(await supabase.from('class_reviews').delete().eq('class_id', classId).eq('client_id', me));
  },
  async markNotificationsRead(ids: string[]): Promise<Err> {
    if (!ids.length) return undefined;
    return err(await supabase.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids));
  },
  async clearNotification(id: string): Promise<Err> {
    return err(await supabase.from('notifications').delete().eq('id', id));
  },
  async saveEvent(e: ZomiEvent): Promise<Err> {
    return err(
      await supabase.from('events').upsert({
        id: e.id,
        title: e.title,
        description: e.description || null,
        starts_at: e.startsAt,
        ends_at: e.endsAt ?? null,
        location_name: e.locationName || null,
        address: e.address || null,
        link_url: e.linkUrl || null,
        capacity: e.capacity ?? null,
        ...(e.coverPath === undefined ? {} : { cover_path: e.coverPath }),
      }),
    );
  },
  async cancelEvent(id: string): Promise<Err> {
    return err(await supabase.from('events').update({ cancelled_at: new Date().toISOString() }).eq('id', id));
  },
  async deleteEvent(id: string): Promise<Err> {
    return err(await supabase.from('events').delete().eq('id', id));
  },
  async invite(eventId: string, clientIds: string[]): Promise<Err> {
    if (!clientIds.length) return undefined;
    return err(
      await supabase.from('event_invites').upsert(
        clientIds.map((c) => ({ event_id: eventId, client_id: c })),
        { onConflict: 'event_id,client_id', ignoreDuplicates: true },
      ),
    );
  },
  async uninvite(eventId: string, clientId: string): Promise<Err> {
    return err(await supabase.from('event_invites').delete().eq('event_id', eventId).eq('client_id', clientId));
  },
  async rsvp(eventId: string, me: string, status: Rsvp, note?: string): Promise<Err> {
    const r = await supabase
      .from('event_invites')
      .update({ status, note: note || null })
      .eq('event_id', eventId)
      .eq('client_id', me);
    if (r.error?.message.includes('event_full')) return 'That event just filled up.';
    if (r.error?.message.includes('event_cancelled')) return 'That event was cancelled.';
    return err(r);
  },
  /** Point my profile at a new photo (or none), then remove the old file. */
  async setAvatar(me: string, path: string | null, oldPath?: string | null): Promise<Err> {
    const e = err(await supabase.from('profiles').update({ avatar_path: path }).eq('id', me));
    if (!e && oldPath && oldPath !== path) await supabase.storage.from(AVATARS_BUCKET).remove([oldPath]);
    return e;
  },
  async block(me: string, other: string, on: boolean): Promise<Err> {
    return on
      ? err(await supabase.from('blocks').insert({ blocker_id: me, blocked_id: other }))
      : err(await supabase.from('blocks').delete().eq('blocker_id', me).eq('blocked_id', other));
  },
  async report(me: string, r: { targetType: ReportTarget; targetId: string; targetUserId?: string; reason: ReportReason; details?: string }): Promise<Err> {
    const res = await supabase.from('reports').insert({
      reporter_id: me,
      target_type: r.targetType,
      target_id: r.targetId,
      target_user_id: r.targetUserId ?? null,
      reason: r.reason,
      details: r.details || null,
    });
    // Reporting the same thing twice is fine: the first report already counts.
    if (res.error?.message.includes('duplicate')) return undefined;
    return err(res);
  },
  async sendMessage(id: string, conversationId: string, me: string, body: string): Promise<Err> {
    return err(await supabase.from('messages').insert({ id, conversation_id: conversationId, sender_id: me, body }));
  },
};
