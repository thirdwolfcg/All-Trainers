import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { dayLabel, timeLabel } from '@/lib/dates';
import { useStore, type Store } from '@/lib/store';
import type { AppNotification } from '@/lib/types';

import { Card, Icon, Text } from './ui';

type IconName = React.ComponentProps<typeof Icon>['name'];
type Described = { icon: IconName; urgent: boolean; title: string; body: string; go?: () => void; when?: string };

const first = (name?: string) => name?.split(' ')[0] ?? 'Your instructor';
const at = (iso?: string) => (iso ? `${dayLabel(new Date(iso))} ${timeLabel(new Date(iso))}` : '');

/** Turn a notification into words. Works from the live class or event so names and times are current. */
export function describe(n: AppNotification, store: Store): Described | null {
  const cls = n.classId ? store.classes.find((c) => c.id === n.classId) : undefined;
  const ev = n.eventId ? store.event(n.eventId) : undefined;
  const actor = n.actorId ? (store.instructor(n.actorId)?.name ?? store.clients.find((c) => c.id === n.actorId)?.name ?? store.nameOf(n.actorId)) : undefined;
  const goClass = cls ? () => router.push({ pathname: '/class/[id]', params: { id: cls.id } }) : undefined;
  const goEvent = ev ? () => router.push({ pathname: '/event/[id]', params: { id: ev.id } }) : undefined;
  const owner = cls ? store.instructor(cls.instructorId) : undefined;
  const studio = cls ? store.studio(cls.studioId)?.name : undefined;
  const classLine = cls ? `${at(cls.startsAt)}${studio ? ` at ${studio}` : ''}` : 'This class was removed.';

  switch (n.kind) {
    case 'class_cancelled':
      return {
        icon: 'close-circle',
        urgent: true,
        title: `${first(owner?.name)} cancelled ${cls?.title ?? 'a class'}`,
        body: classLine,
        go: goClass,
        when: cls?.startsAt,
      };
    case 'class_restored':
      return { icon: 'checkmark-circle', urgent: true, title: `${cls?.title ?? 'A class'} is back on`, body: classLine, go: goClass, when: cls?.startsAt };
    case 'class_changed': {
      const bits: string[] = [];
      if (n.data.to_starts_at) bits.push(`now ${at(n.data.to_starts_at)} (was ${timeLabel(new Date(n.data.from_starts_at ?? n.data.to_starts_at))})`);
      if (n.data.to_studio !== undefined) bits.push(`now at ${n.data.to_studio ?? 'a new studio'}${n.data.from_studio ? ` (was ${n.data.from_studio})` : ''}`);
      return {
        icon: 'time',
        urgent: true,
        title: `${first(owner?.name)} moved ${cls?.title ?? 'a class'}`,
        body: bits.join(', and ') || classLine,
        go: goClass,
        when: cls?.startsAt,
      };
    }
    case 'class_sub': {
      const sub = store.instructor(n.data.sub_id ?? '')?.name;
      return {
        icon: 'swap-horizontal',
        urgent: true,
        title: `${first(sub)} is teaching ${first(owner?.name)}'s ${cls?.title ?? 'class'}`,
        body: classLine,
        go: goClass,
        when: cls?.startsAt,
      };
    }
    case 'sub_pickup': {
      const sub = store.instructor(n.data.sub_id ?? '')?.name;
      return {
        icon: 'sparkles',
        urgent: true,
        title: `${first(sub)} picked up an extra class`,
        body: `${cls?.title ?? 'A class'}, ${classLine}, covering for ${first(owner?.name)}`,
        go: goClass,
        when: cls?.startsAt,
      };
    }
    case 'class_note':
      return {
        icon: 'megaphone',
        urgent: true,
        title: `${first(actor)} about ${cls?.title ?? 'your class'}`,
        body: `“${n.data.body ?? ''}”`,
        go: goClass,
        when: cls?.startsAt,
      };
    case 'event_invite':
      return {
        icon: 'mail-open',
        urgent: false,
        title: `${first(actor)} invited you to ${ev?.title ?? 'an event'}`,
        body: ev ? at(ev.startsAt) : '',
        go: goEvent,
        when: ev?.startsAt,
      };
    case 'event_cancelled':
      return {
        icon: 'close-circle',
        urgent: true,
        title: `${ev?.title ?? 'An event'} is cancelled`,
        body: ev ? `Was ${at(ev.startsAt)}` : '',
        go: goEvent,
        when: ev?.startsAt,
      };
    case 'event_changed': {
      const bits: string[] = [];
      if (n.data.to_starts_at) bits.push(`now ${at(n.data.to_starts_at)} (was ${timeLabel(new Date(n.data.from_starts_at ?? n.data.to_starts_at))})`);
      if (n.data.to_place !== undefined) bits.push(`now at ${n.data.to_place ?? 'a new spot'}`);
      return { icon: 'time', urgent: true, title: `${ev?.title ?? 'An event'} changed`, body: bits.join(', and '), go: goEvent, when: ev?.startsAt };
    }
    case 'event_rsvp': {
      const what = n.data.status === 'going' ? 'is going to' : n.data.status === 'maybe' ? 'might come to' : "can't make";
      return {
        icon: n.data.status === 'going' ? 'checkmark-circle' : n.data.status === 'maybe' ? 'help-circle' : 'remove-circle',
        urgent: false,
        title: `${actor ?? 'Someone'} ${what} ${ev?.title ?? 'your event'}`,
        body: n.data.note ? `“${n.data.note}”` : '',
        go: goEvent,
      };
    }
    default:
      return null;
  }
}

/** Bell with an unread count, for the Home header. */
export function NotificationBell({ small, bare }: { small?: boolean; /** Icon-only, no border — for dense header action rows. */ bare?: boolean }) {
  const store = useStore();
  const n = store.unreadCount;
  const size = bare ? 20 : small ? 18 : 22;
  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      style={[styles.bell, small && styles.small, bare && styles.bare]}
      accessibilityRole="button"
      accessibilityLabel={n ? `Updates, ${n} new` : 'Updates'}
      hitSlop={bare ? 10 : 8}>
      <Icon name={n ? 'notifications' : 'notifications-outline'} size={size} color="primary" />
      {n ? (
        <View style={[styles.badge, bare && styles.bareBadge]}>
          <Text variant="smallStrong" style={{ color: '#fff', fontSize: bare ? 10 : 11, lineHeight: bare ? 12 : 14 }}>
            {n > 9 ? '9+' : n}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** One notification as a row. Tapping marks it read and opens the class or event. */
export function NotificationRow({ n, d }: { n: AppNotification; d: Described }) {
  const store = useStore();
  const unread = !n.readAt;
  return (
    <Pressable
      onPress={() => {
        store.markNotificationsRead([n.id]);
        d.go?.();
      }}
      style={[styles.row, unread && styles.unread]}
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'New. ' : ''}${d.title}. ${d.body}`}>
      <View style={[styles.icon, d.urgent && unread && { backgroundColor: Colors.primarySoft }]}>
        <Icon name={d.icon} size={18} color={d.icon === 'close-circle' ? 'blushDeep' : 'primary'} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{d.title}</Text>
        {d.body ? (
          <Text variant="small" color="textSecondary">
            {d.body}
          </Text>
        ) : null}
      </View>
      {unread ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

/**
 * Home: the changes you haven't seen yet that affect something coming up.
 * This is the whole point: no more hoping you catch the Instagram story.
 */
export function HeadsUp() {
  const store = useStore();
  const now = Date.now();
  const items = store.notifications
    .filter((n) => !n.readAt)
    .map((n) => ({ n, d: describe(n, store) }))
    .filter((x): x is { n: AppNotification; d: Described } => !!x.d && x.d.urgent && (!x.d.when || new Date(x.d.when).getTime() > now - 3600000));
  if (!items.length) return null;
  return (
    <Card tone="gray" style={{ gap: Spacing.xs, marginBottom: Spacing.xl, paddingVertical: Spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.xs }}>
        <Text variant="eyebrow" color="primary">
          Heads up · {items.length} {items.length === 1 ? 'change' : 'changes'}
        </Text>
        <Text variant="smallStrong" color="textSecondary" accessibilityRole="button" onPress={() => store.markNotificationsRead(items.map((x) => x.n.id))}>
          Got it
        </Text>
      </View>
      {items.slice(0, 3).map(({ n, d }) => (
        <NotificationRow key={n.id} n={n} d={d} />
      ))}
      {items.length > 3 ? (
        <Text variant="smallStrong" color="primary" accessibilityRole="link" onPress={() => router.push('/notifications')}>
          See all {items.length} ›
        </Text>
      ) : null}
    </Card>
  );
}

/** On a class page: what changed recently, so people who open it from Instagram still see the latest. */
export function ClassChangeNote({ classId }: { classId: string }) {
  const store = useStore();
  const n = store.notifications.find((x) => x.classId === classId && x.kind === 'class_changed');
  if (!n) return null;
  const bits: string[] = [];
  if (n.data.from_starts_at) bits.push(`was ${timeLabel(new Date(n.data.from_starts_at))}`);
  if (n.data.from_studio) bits.push(`was at ${n.data.from_studio}`);
  if (!bits.length) return null;
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={styles.change}>
        <Icon name="time-outline" size={14} color="primaryDeep" />
        <Text variant="smallStrong" color="primaryDeep">
          Updated · {bits.join(', ')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bell: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { width: 34, height: 34, borderRadius: 17 },
  bare: { width: 32, height: 32, borderWidth: 0, borderRadius: 0, backgroundColor: 'transparent' },
  bareBadge: { top: -2, right: -2, minWidth: 14, height: 14, paddingHorizontal: 3 },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.background,
  },
  row: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start', paddingVertical: Spacing.md, paddingHorizontal: Spacing.sm, borderRadius: Radius.sm },
  unread: { backgroundColor: Colors.background },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surface },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary, marginTop: 8 },
  change: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Colors.primarySoft,
  },
});
