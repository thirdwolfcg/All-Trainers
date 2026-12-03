export type Role = 'client' | 'instructor';

/** A client's private feedback on a class they took: 1 to 5 stars, a comment, or both. Only they and the instructor who taught it see it. */
export type Review = {
  id: string;
  classId: string;
  clientId: string;
  /** Who taught it (the sub, if there was one). */
  instructorId: string;
  rating?: number;
  comment?: string;
  createdAt: string;
  updatedAt: string;
};

export type StoryBackground = 'plum' | 'lilac' | 'ink' | 'blush' | 'mint';

/** A story disappears 24 hours after it's posted. Either a photo or a line of text on a color, optionally linked to a class. */
export type Story = {
  id: string;
  instructorId: string;
  imageUrl?: string;
  text?: string;
  background: StoryBackground;
  classId?: string;
  createdAt: string; // ISO
  expiresAt: string; // ISO
};

export type ReportTarget = 'post' | 'profile' | 'message' | 'class' | 'story' | 'review' | 'event';

/** An event an instructor invites clients to: a run club, a pop up, a workshop, a brunch. */
export type ZomiEvent = {
  id: string;
  instructorId: string;
  title: string;
  description?: string;
  startsAt: string; // ISO
  endsAt?: string; // ISO
  locationName?: string;
  address?: string;
  linkUrl?: string;
  /** Most people who can say Going. */
  capacity?: number;
  goingCount: number;
  cancelled?: boolean;
  createdAt: string;
  /** Storage path of the event cover (null when removed); coverUrl is what to show. */
  coverPath?: string | null;
  coverUrl?: string;
};

export type Rsvp = 'invited' | 'going' | 'maybe' | 'declined';

export type NotificationKind =
  | 'class_cancelled'
  | 'class_restored'
  | 'class_changed'
  | 'class_sub'
  | 'sub_pickup'
  | 'class_note'
  | 'event_invite'
  | 'event_cancelled'
  | 'event_changed'
  | 'event_rsvp';

/** Written by the database whenever a class or event changes, so the right people hear about it without anyone posting. */
export type AppNotification = {
  id: string;
  recipientId: string;
  kind: NotificationKind;
  actorId?: string;
  classId?: string;
  eventId?: string;
  data: {
    from_starts_at?: string;
    to_starts_at?: string;
    from_studio?: string | null;
    to_studio?: string | null;
    from_place?: string | null;
    to_place?: string | null;
    sub_id?: string;
    instructor_id?: string;
    body?: string;
    status?: Rsvp;
    note?: string | null;
  };
  createdAt: string;
  readAt?: string;
};

export type EventInvite = {
  eventId: string;
  clientId: string;
  status: Rsvp;
  note?: string;
  invitedAt: string;
  respondedAt?: string;
};
export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'impersonation' | 'safety' | 'other';

export const KNOWN_STYLES = ['pilates', 'yoga', 'cycle', 'barre', 'strength', 'hiit', 'dance'] as const;
/** One of the built-in styles, or a style an instructor typed in themselves (stored as its display name, e.g. "Aerial Yoga"). */
export type Style = (typeof KNOWN_STYLES)[number] | (string & {});

export const StyleLabels: Record<string, string> = {
  pilates: 'Pilates',
  yoga: 'Yoga',
  cycle: 'Cycle',
  barre: 'Barre',
  strength: 'Strength',
  hiit: 'HIIT',
  dance: 'Dance',
};

export const styleLabel = (s: Style) => StyleLabels[s] ?? s;

export type Instructor = {
  id: string;
  name: string;
  handle: string;
  bio: string;
  styles: Style[];
  neighborhood: string;
  isFounding: boolean;
  /** Handles without the @ */
  instagram?: string;
  tiktok?: string;
  /** Profile photo URL, when they've added one. */
  photoUrl?: string;
};

export type BookingPlatform = 'studio' | 'mindbody' | 'classpass' | 'other';

export type BookingLink = {
  platform: BookingPlatform;
  url: string;
  /** Shown instead of the default name, e.g. "Lumen app" */
  label?: string;
};

export type Studio = {
  id: string;
  name: string;
  neighborhood: string;
  address: string;
  /** Where clients can book this studio's classes. Entered once, shared by every instructor who teaches there. */
  bookingLinks: BookingLink[];
  /** Cover image, used for the studio's classes that don't have their own. */
  coverUrl?: string;
};

export type ClassStatus = 'scheduled' | 'cancelled' | 'sub_needed' | 'subbed';

export type ClassSession = {
  id: string;
  instructorId: string;
  studioId: string;
  title: string;
  style: Style;
  startsAt: string; // ISO
  durationMin: number;
  status: ClassStatus;
  note?: string;
  /** What the class is about: vibe, level, what to bring. */
  description?: string;
  /** Optional deep link to this exact class, shown first when present. */
  bookingUrl?: string;
  /** The instructor covering this class once a sub is confirmed. */
  subInstructorId?: string;
  /** Classes made together as a repeating series share this id. */
  seriesId?: string;
  /** The class playlist (Spotify, Apple Music…). */
  playlistUrl?: string;
  /** One of the instructor's recipe posts, attached to the class. */
  recipePostId?: string;
  /** Storage path of the class cover (null when removed); coverUrl is what to show. */
  coverPath?: string | null;
  coverUrl?: string;
};

export type SubRequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export type SubRequest = {
  id: string;
  classId: string;
  fromInstructorId: string;
  toInstructorId: string;
  status: SubRequestStatus;
  createdAt: string; // ISO
};

export type PostKind = 'photo' | 'video' | 'recipe' | 'playlist' | 'note';

export type Post = {
  id: string;
  instructorId: string;
  kind: PostKind;
  title: string;
  body: string;
  linkUrl?: string;
  /** Local or storage URL of an attached photo. */
  imageUrl?: string;
  isPremium: boolean;
  createdAt: string; // ISO
};

export type Birthday = { month: number; day: number };

/**
 * A follower on the instructor's Members roster. Care fields are private to
 * that instructor — used to prep group class with an individual focus.
 */
export type Client = {
  id: string;
  name: string;
  birthday?: Birthday;
  followedAt: string; // ISO
  isPremium: boolean;
  /** Freeform private notes (goals, life context, anything else). */
  preferences?: string;
  /** What they love — music, moves, cues, vibe, spot in the room. */
  likes?: string;
  /** What to skip or soften — dislikes, irritations, no-gos. */
  avoid?: string;
  /** Modifications, props, pacing, injuries, access needs. */
  needs?: string;
  /** Go-to or recommended exercises / variations for them. */
  exercises?: string;
  /** Working loads: springs, dumbbells, bodyweight, progression notes. */
  weights?: string;
  /** What to set up or remember before their next class with you. */
  prepNotes?: string;
  photoUrl?: string;
};

export type AttendanceEntry = {
  id: string;
  clientId: string;
  instructorId: string;
  studioId: string;
  classId?: string;
  date: string; // ISO date
  source: 'client' | 'instructor';
};

export type Message = {
  id: string;
  senderId: string;
  body: string;
  sentAt: string; // ISO
};

export type Conversation = {
  id: string;
  instructorId: string;
  clientId: string;
  messages: Message[];
};

/** A note from the instructor to everyone booked into a class ("Heat's out, bring layers"). */
export type ClassUpdate = {
  id: string;
  classId: string;
  instructorId: string;
  body: string;
  createdAt: string; // ISO
};

/** A booked client offering their spot to someone else on the app. */
export type SpotOffer = {
  id: string;
  classId: string;
  fromClientId: string;
  fromName: string;
  status: 'open' | 'claimed' | 'cancelled';
  claimedBy?: string;
  createdAt: string; // ISO
};
