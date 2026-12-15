import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Linking, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { addToCalendar } from '@/lib/calendar';
import { relativeTime } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { useMe } from '@/lib/me';
import { useToast } from '@/lib/toast';
import { styleLabel, type ClassSession, type Instructor, type Post } from '@/lib/types';

import { BookingSheet } from './booking-sheet';
import { CoverThumb } from './cover-picker';
import { ConfirmSheet } from './confirm-sheet';
import { Avatar, Button, Chip, Icon, Row, Text, type IconName } from './ui';
import { SafetyMenu } from './safety-menu';
import { isPinterestUrl, linkButton } from '@/lib/links';

function clock(d: Date) {
  const h = d.getHours() % 12 || 12;
  const m = d.getMinutes().toString().padStart(2, '0');
  return { time: `${h}:${m}`, meridiem: d.getHours() < 12 ? 'AM' : 'PM' };
}

/** Follow or unfollow with a confirmation message, and Undo after an unfollow. */
export function useFollowToggle() {
  const store = useStore();
  const toast = useToast();
  return (instructor: Instructor) => {
    const first = instructor.name.split(' ')[0];
    const wasFollowing = store.following.has(instructor.id);
    store.toggleFollow(instructor.id);
    if (wasFollowing) {
      toast(`Unfollowed ${first}`, { label: 'Undo', onPress: () => store.toggleFollow(instructor.id) });
    } else {
      toast(`Following ${first}. Their classes show up on your home screen now.`);
    }
  };
}

/** Waitlist, open spots and "offer my spot" for a client on an upcoming class. */
function SpotRow({ session }: { session: ClassSession }) {
  const store = useStore();
  const toast = useToast();
  const me = useMe();
  const [confirmOffer, setConfirmOffer] = useState(false);
  const instructor = store.instructor(session.instructorId);
  const hasStarted = new Date(session.startsAt).getTime() <= Date.now();
  if (store.role !== 'client' || hasStarted || session.status === 'cancelled' || !instructor) return null;

  const booked = store.booked.has(session.id);
  const offers = store.spotOffers.filter((o) => o.classId === session.id && o.status === 'open');
  const mine = offers.find((o) => o.fromClientId === store.meId);
  const theirs = offers.find((o) => o.fromClientId !== store.meId);
  const waiting = store.waitlist.has(session.id);
  const first = instructor.name.split(' ')[0];

  return (
    <View style={styles.spot}>
      {mine ? (
        <View style={styles.spotBanner}>
          <Icon name="swap-horizontal" size={16} color="primaryDeep" />
          <Text variant="small" style={{ flex: 1 }}>
            You offered your spot. We&apos;ll tell you when someone claims it.
          </Text>
          <Text variant="smallStrong" color="primary" accessibilityRole="button" onPress={() => store.cancelOffer(mine.id)}>
            Take it back
          </Text>
        </View>
      ) : !booked && theirs ? (
        <View style={styles.spotBanner}>
          <Icon name="sparkles" size={16} color="primaryDeep" />
          <Text variant="small" style={{ flex: 1 }}>
            <Text variant="smallStrong">Spot open!</Text> {theirs.fromName} can&apos;t make it.
          </Text>
          <Button
            size="sm"
            label="Claim it"
            onPress={() => {
              store.claimSpot(theirs.id);
              toast(`It's yours! ${theirs.fromName} will move the booking to your name. ${session.title} is on your week.`);
            }}
          />
        </View>
      ) : booked ? (
        <Pressable onPress={() => setConfirmOffer(true)} accessibilityRole="button" style={styles.spotLink}>
          <Text variant="smallStrong" color="primary">
            Can&apos;t make it? Offer your spot ›
          </Text>
          <Chip label="Premium" icon="diamond-outline" tone="plum" />
        </Pressable>
      ) : (
        <Pressable
          onPress={() => {
            store.toggleWaitlist(session.id);
            toast(waiting ? 'Off the waitlist.' : `You're on the waitlist. If someone offers their spot in ${session.title}, you'll hear first.`);
          }}
          accessibilityRole="button"
          style={styles.spotLink}>
          <Icon name={waiting ? 'notifications' : 'notifications-outline'} size={14} color="primary" />
          <Text variant="smallStrong" color="primary">
            {waiting ? "You're on the waitlist · Leave" : 'Class full? Get alerted if a spot opens ›'}
          </Text>
        </Pressable>
      )}

      <ConfirmSheet
        open={confirmOffer}
        title="Offer your spot?"
        body={`We'll tell people waiting for this class and ${first}'s followers. When someone claims it, move your booking to their name with the studio (or where you booked) so you skip the late cancel fee.`}
        confirmLabel="Offer my spot"
        cancelLabel="Keep my spot"
        onConfirm={() => {
          store.offerSpot(session.id, me.name);
          toast('Your spot is up for grabs. We’ll let you know when someone claims it.');
        }}
        onClose={() => setConfirmOffer(false)}
      />
    </View>
  );
}

/** Book it, Add to cal, or I went, depending on whether the class has started. Used on cards and the class page. */
export function ClassActions({ session, size = 'sm' }: { session: ClassSession; size?: 'sm' | 'md' }) {
  const store = useStore();
  const toast = useToast();
  const [booking, setBooking] = useState(false);
  const instructor = store.instructor(session.instructorId);
  const studio = store.studio(session.studioId);
  if (!instructor || !studio || store.role !== 'client' || session.status === 'cancelled') return null;

  const hasStarted = new Date(session.startsAt).getTime() <= Date.now();
  const went = store.attended(session.id);
  const first = instructor.name.split(' ')[0];

  return (
    <View style={styles.actions}>
      {hasStarted ? (
        <Button
          size={size}
          kind={went ? 'soft' : 'outline'}
          icon={went ? 'checkmark-circle' : 'checkmark-circle-outline'}
          label={went ? 'You went' : 'I went'}
          onPress={() => {
            store.toggleAttended(session);
            if (!went) {
              const total = store.attendance.filter((a) => a.clientId === store.meId && a.instructorId === instructor.id).length + 1;
              toast(`Logged. That's ${total} with ${first}.`, { label: 'Undo', onPress: () => store.toggleAttended(session) });
            }
          }}
        />
      ) : store.booked.has(session.id) ? (
        <>
          <Button
            size={size}
            kind="primary"
            icon="checkmark-circle"
            label="I'm booked"
            accessibilityLabel={`You're booked for ${session.title}. Tap to undo.`}
            onPress={() => {
              store.toggleBooked(session.id);
              toast(`Took ${session.title} off your week.`, { label: 'Undo', onPress: () => store.toggleBooked(session.id) });
            }}
          />
          <Button
            size={size}
            kind="outline"
            label="Add to cal"
            onPress={async () => {
              await addToCalendar(session, instructor, studio);
              toast(Platform.OS === 'web' ? 'Calendar file downloaded. Open it to add the class.' : 'Opening your calendar…');
            }}
          />
        </>
      ) : (
        <>
          <Button size={size} kind="ink" label="Book it" onPress={() => setBooking(true)} />
          <Button
            size={size}
            kind="outline"
            icon="checkmark"
            label="Booked it"
            accessibilityLabel={`I already booked ${session.title}`}
            onPress={() => {
              store.toggleBooked(session.id);
              toast(`${session.title} is on your week. See you there!`, { label: 'Undo', onPress: () => store.toggleBooked(session.id) });
            }}
          />
        </>
      )}
      <SpotRow session={session} />
      {booking ? (
        <BookingSheet
          open={booking}
          onClose={() => setBooking(false)}
          session={session}
          instructor={instructor}
          studio={studio}
          onOpened={() =>
            toast('Got your spot? Add it to your week.', {
              label: 'Booked it',
              onPress: () => {
                if (!store.booked.has(session.id)) store.toggleBooked(session.id);
              },
            })
          }
        />
      ) : null}
    </View>
  );
}

function subLabel(session: ClassSession, ownerName: string, store: ReturnType<typeof useStore>) {
  if (session.status !== 'subbed') {
    if (store.role === 'instructor' && store.meId === session.instructorId) return 'Looking for a sub';
    return session.note ?? 'Might have a sub';
  }
  const sub = session.subInstructorId ? store.instructor(session.subInstructorId) : undefined;
  if (!sub) return 'Sub locked in';
  if (store.role === 'instructor' && store.meId === sub.id) return `You're covering for ${ownerName.split(' ')[0]}`;
  return `${sub.name.split(' ')[0]} is subbing`;
}

/* ---------- One class in a schedule ---------- */

export function ClassCard({ session, showInstructor = true }: { session: ClassSession; showInstructor?: boolean }) {
  const store = useStore();
  const instructor = store.instructor(session.instructorId);
  const studio = store.studio(session.studioId);
  if (!instructor || !studio) return null;

  const start = new Date(session.startsAt);
  const { time, meridiem } = clock(start);
  const cancelled = session.status === 'cancelled';

  const isBooked = store.role === 'client' && store.booked.has(session.id) && !cancelled;

  return (
    <Row
      onPress={() => router.push({ pathname: '/class/[id]', params: { id: session.id } })}
      style={[styles.classRow, cancelled && { opacity: 0.55 }, isBooked && styles.bookedRow]}>
      <View style={styles.timeCol}>
        <Text variant="title" style={cancelled && styles.struck}>
          {time}
        </Text>
        <Text variant="eyebrow" color="textSecondary">
          {meridiem} · {session.durationMin}M
        </Text>
      </View>

      <View style={{ flex: 1, gap: 4 }}>
        {isBooked ? (
          <Text variant="eyebrow" color="primary">
            ✓ You&apos;re booked
          </Text>
        ) : null}
        <Text variant="heading" style={cancelled && styles.struck}>
          {session.title}
        </Text>
        <Text variant="small" color="textSecondary">
          {showInstructor ? (
            <>
              with{' '}
              <Text variant="smallStrong" color="primary" onPress={() => router.push({ pathname: '/instructor/[id]', params: { id: instructor.id } })}>
                {instructor.name}
              </Text>{' '}
              at{' '}
            </>
          ) : null}
          {studio.name} · {styleLabel(session.style)}
        </Text>
        {session.description && !cancelled ? (
          <Text variant="small" color="textSecondary" numberOfLines={2}>
            {session.description}
          </Text>
        ) : null}
        {!cancelled ? (
          <Text
            variant="smallStrong"
            color="primary"
            accessibilityRole="link"
            accessibilityLabel={`Class details for ${session.title}`}
            onPress={() => router.push({ pathname: '/class/[id]', params: { id: session.id } })}>
            Class details ›
          </Text>
        ) : null}

        {session.status !== 'scheduled' ? (
          <View style={{ flexDirection: 'row', marginTop: 4 }}>
            <Chip
              tone={session.status === 'subbed' ? 'mint' : 'warn'}
              icon={cancelled ? 'close-circle-outline' : 'swap-horizontal'}
              label={cancelled ? (session.note ?? 'Cancelled') : subLabel(session, instructor.name, store)}
            />
          </View>
        ) : null}

        <ClassActions session={session} />
      </View>
      <CoverThumb uri={store.coverFor(session)} />
    </Row>
  );
}

/* ---------- Instructor result row ---------- */

export function InstructorRow({ instructor }: { instructor: Instructor }) {
  const store = useStore();
  const toggleFollow = useFollowToggle();
  const isFollowing = store.following.has(instructor.id);
  const upcoming = store.classes.filter(
    (c) => c.instructorId === instructor.id && c.status !== 'cancelled' && new Date(c.startsAt).getTime() > Date.now(),
  ).length;

  return (
    <Row onPress={() => router.push({ pathname: '/instructor/[id]', params: { id: instructor.id } })} style={styles.instructorRow}>
      <Avatar name={instructor.name} size={52} uri={store.photoOf(instructor.id)} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.inline}>
          <Text variant="heading">{instructor.name}</Text>
          {instructor.isFounding ? <Icon name="sparkles" size={13} color="primary" /> : null}
        </View>
        <Text variant="small" color="textSecondary">
          {instructor.styles.map(styleLabel).join(' · ')} · {instructor.neighborhood}
        </Text>
        <Text variant="small" color="textSecondary">
          {upcoming} {upcoming === 1 ? 'class' : 'classes'} this week
        </Text>
      </View>
      <Button
        size="sm"
        kind={isFollowing ? 'soft' : 'primary'}
        label={isFollowing ? 'Following' : 'Follow'}
        onPress={() => toggleFollow(instructor)}
        accessibilityLabel={isFollowing ? `Unfollow ${instructor.name}` : `Follow ${instructor.name}`}
      />
    </Row>
  );
}

/* ---------- Feed post ---------- */

export const postIcons: Record<Post['kind'], IconName> = {
  photo: 'image-outline',
  video: 'play-circle-outline',
  recipe: 'restaurant-outline',
  playlist: 'musical-notes-outline',
  note: 'chatbubble-ellipses-outline',
};

export const postKindLabel: Record<Post['kind'], string> = {
  photo: 'Photo',
  video: 'Video',
  recipe: 'Recipe',
  playlist: 'Playlist',
  note: 'Update',
};

/** A photo post with a Pinterest link is a pin. Everything else goes by its kind. */
export function postLabel(post: Pick<Post, 'kind' | 'linkUrl'>) {
  return post.kind === 'photo' && isPinterestUrl(post.linkUrl) ? 'Pin' : postKindLabel[post.kind];
}

export function postIcon(post: Pick<Post, 'kind' | 'linkUrl'>): IconName {
  return post.kind === 'photo' && isPinterestUrl(post.linkUrl) ? 'logo-pinterest' : postIcons[post.kind];
}

/** Owner ⋯ menu: delete (with undo toast). Edit is not available in the app yet. */
function PostOwnerMenu({ post }: { post: Post }) {
  const store = useStore();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const remove = () => {
    setOpen(false);
    const removed = store.deletePost(post.id);
    if (removed) toast('Post deleted.', { label: 'Undo', onPress: () => store.restorePost(removed) });
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${post.title}`}
        style={styles.postMenuTrigger}>
        <Icon name="ellipsis-horizontal" size={18} color="textSecondary" />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.postMenuBackdrop} onPress={() => setOpen(false)} accessibilityLabel="Close" />
        <View style={[styles.postMenuSheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm }]}>
          <Text variant="eyebrow" color="textSecondary" style={{ marginBottom: Spacing.sm }}>
            {post.title}
          </Text>
          <Pressable
            onPress={remove}
            accessibilityRole="button"
            accessibilityLabel={`Delete post ${post.title}`}
            style={({ pressed }) => [styles.postMenuItem, pressed && { opacity: 0.7 }]}>
            <Icon name="trash-outline" size={20} color="blushDeep" />
            <Text variant="bodyStrong" color="blushDeep" style={{ flex: 1 }}>
              Delete
            </Text>
          </Pressable>
          <Button kind="outline" label="Close" onPress={() => setOpen(false)} style={{ marginTop: Spacing.md }} />
        </View>
      </Modal>
    </>
  );
}

/** Soft art backgrounds for week post cards without a photo. */
export const KIND_ART: Record<Post['kind'], string> = {
  recipe: '#E2F2EA',
  playlist: '#EFEAF7',
  note: '#F4F2F7',
  video: '#E6ECF7',
  photo: '#F4F2F7',
};

function weekRelative(iso: string) {
  const t = relativeTime(iso);
  if (t === 'just now') return 'just now';
  if (t.endsWith('m')) return `${t.slice(0, -1)} min ago`;
  if (t.endsWith('h')) return `${t.slice(0, -1)} hr ago`;
  if (t.endsWith('d')) {
    const n = t.slice(0, -1);
    return n === '1' ? '1 day ago' : `${n} days ago`;
  }
  return t;
}

export function PostCard({
  post,
  showAuthor = false,
  variant = 'full',
}: {
  post: Post;
  showAuthor?: boolean;
  /** Compact = illustrated feed cards; full = older list layout / profiles. */
  variant?: 'full' | 'compact';
}) {
  const store = useStore();
  const instructor = store.instructor(post.instructorId);
  if (!instructor) return null;

  const isOwner = store.role === 'instructor' && store.meId === post.instructorId;
  const openPost = () => router.push({ pathname: '/post/[id]', params: { id: post.id } });
  const menu = isOwner ? (
    <PostOwnerMenu post={post} />
  ) : post.instructorId !== store.meId ? (
    <SafetyMenu targetType="post" targetId={post.id} personId={instructor.id} personName={instructor.name} size={18} />
  ) : null;

  if (variant === 'compact') {
    return (
      <View style={styles.weekCard}>
        {showAuthor ? (
          <Pressable
            style={styles.weekAuthor}
            onPress={() => router.push({ pathname: '/instructor/[id]', params: { id: instructor.id } })}
            accessibilityRole="link"
            accessibilityLabel={`${instructor.name}'s profile`}>
            <Avatar name={instructor.name} size={28} uri={store.photoOf(instructor.id)} />
            <Text variant="smallStrong" color="primary" style={{ flex: 1 }} numberOfLines={1}>
              {instructor.name}
            </Text>
          </Pressable>
        ) : null}

        <Pressable onPress={openPost} accessibilityRole="button" accessibilityLabel={`${post.title}, ${postLabel(post)}`}>
          {post.imageUrl ? (
            <Image source={{ uri: post.imageUrl }} style={styles.weekHero} resizeMode="cover" accessibilityLabel={`Photo for ${post.title}`} />
          ) : (
            <View style={[styles.weekHero, styles.weekHeroFallback, { backgroundColor: KIND_ART[post.kind] }]} accessibilityLabel={`${postLabel(post)} post`}>
              <Icon name={postIcon(post)} size={40} color="primary" />
            </View>
          )}
        </Pressable>

        <View style={styles.weekMeta}>
          <View style={styles.weekMetaLeft}>
            <Icon name={postIcon(post)} size={14} color="primary" />
            <Text variant="eyebrow" color="textSecondary">
              {postLabel(post)}
            </Text>
            <Text variant="small" color="textMuted">
              ·
            </Text>
            <Text variant="small" color="textSecondary">
              {weekRelative(post.createdAt)}
            </Text>
          </View>
          {menu}
        </View>

        <Pressable onPress={openPost} style={styles.weekCopy} accessibilityRole="button">
          <Text variant="heading" numberOfLines={2}>
            {post.title}
          </Text>
          {post.body ? (
            <Text variant="small" color="textSecondary" numberOfLines={2}>
              {post.body}
            </Text>
          ) : null}
        </Pressable>

        <View style={styles.weekFooter}>
          <View style={styles.weekDot} />
          <Text variant="small" color="textSecondary">
            {showAuthor ? `From ${instructor.name.split(' ')[0]}` : 'Shared with your community'}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <Row style={{ gap: Spacing.sm }}>
      {showAuthor ? (
        <Pressable style={styles.inline} onPress={() => router.push({ pathname: '/instructor/[id]', params: { id: instructor.id } })} accessibilityRole="link">
          <Avatar name={instructor.name} size={24} uri={store.photoOf(instructor.id)} />
          <Text variant="smallStrong" color="primary">
            {instructor.name}
          </Text>
        </Pressable>
      ) : null}
      <View style={styles.inline}>
        <Icon name={postIcon(post)} size={14} color="primary" />
        <Text variant="eyebrow" color="textSecondary">
          {postLabel(post)} · {relativeTime(post.createdAt)}
        </Text>
        <View style={{ flex: 1 }} />
        {menu}
      </View>

      <Pressable onPress={openPost} accessibilityRole="button" accessibilityLabel={`Open ${post.title}`}>
        <Text variant="heading">{post.title}</Text>
      </Pressable>
      {post.imageUrl ? (
        <Pressable onPress={openPost} accessibilityRole="button" accessibilityLabel={`Photo for ${post.title}`}>
          <Image source={{ uri: post.imageUrl }} style={styles.postImage} resizeMode="cover" />
        </Pressable>
      ) : null}
      <Pressable onPress={openPost} accessibilityRole="button">
        <Text variant="body" color="textSecondary" numberOfLines={4}>
          {post.body}
        </Text>
      </Pressable>
      {post.linkUrl ? (
        <Button
          size="sm"
          kind="outline"
          icon={linkButton(post.linkUrl, post.kind).icon}
          label={linkButton(post.linkUrl, post.kind).label}
          onPress={() => Linking.openURL(post.linkUrl!)}
          style={{ alignSelf: 'flex-start', marginTop: 4 }}
        />
      ) : null}
    </Row>
  );
}

const styles = StyleSheet.create({
  classRow: { flexDirection: 'row', gap: Spacing.lg, alignItems: 'flex-start' },
  timeCol: { width: 64, gap: 2 },
  struck: { textDecorationLine: 'line-through' },
  spot: { marginTop: Spacing.sm },
  spotLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 },
  spotBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
  },
  bookedRow: { borderLeftWidth: 3, borderLeftColor: Colors.primary, paddingLeft: Spacing.md, backgroundColor: Colors.primarySoft },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.sm },
  instructorRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  postImage: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.sm, backgroundColor: Colors.surface },
  weekCard: {
    backgroundColor: Colors.background,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderStrong,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.md,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  weekAuthor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  weekHero: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 16,
    backgroundColor: Colors.surface,
  },
  weekHeroFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  weekMetaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  weekCopy: {
    gap: 6,
  },
  weekFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  weekDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.mintDeep,
  },
  postMenuTrigger: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postMenuBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(28, 26, 34, 0.35)' },
  postMenuSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  postMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
});
