import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { addDays, isSameDay, startOfDay } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { styleLabel, type ClassSession, type Style, type ZomiEvent } from '@/lib/types';

import { eventEnd } from './events';
import { InstructorClassActions } from './instructor-class-actions';
import { RatingSummary } from './reviews';
import { Text } from './ui';

/** Soft divider colors matching the redesign cards (pastel, not deep fills). */
const STYLE_ACCENTS: Record<string, string> = {
  pilates: '#C9B8E8',
  yoga: '#A8C5B5',
  cycle: '#A8B8D9',
  barre: '#E5B8C9',
  strength: '#D4B896',
  hiit: '#E0C49A',
  dance: '#E5B8C9',
};

const CARD_RADIUS = 14;

function styleAccent(style: Style) {
  return STYLE_ACCENTS[style] ?? '#C9B8E8';
}

function clock(d: Date) {
  const h = d.getHours() % 12 || 12;
  const m = d.getMinutes().toString().padStart(2, '0');
  return { time: `${h}:${m}`, meridiem: d.getHours() < 12 ? 'AM' : 'PM' };
}

/** "Today · Dec 2" / "Thu · Dec 4" */
function agendaHeading(d: Date, now = new Date()) {
  const datePart = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (isSameDay(d, now)) return `Today · ${datePart}`;
  if (isSameDay(d, addDays(startOfDay(now), 1))) return `Tomorrow · ${datePart}`;
  const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
  return `${weekday} · ${datePart}`;
}

function classStatusTag(session: ClassSession, store: ReturnType<typeof useStore>) {
  if (session.status === 'cancelled') return session.note ?? 'Cancelled';
  if (session.status === 'sub_needed') return 'Sub needed';
  if (session.status === 'subbed') {
    const sub = session.subInstructorId ? store.instructor(session.subInstructorId) : undefined;
    if (!sub) return 'Subbed';
    if (store.meId === sub.id) return "You're covering";
    return `${sub.name.split(' ')[0]} subbing`;
  }
  return null;
}

function CompactClassRow({ session, showActions }: { session: ClassSession; showActions: boolean }) {
  const store = useStore();
  const [now] = useState(() => Date.now());
  const studio = store.studio(session.studioId);
  const start = new Date(session.startsAt);
  const { time, meridiem } = clock(start);
  const cancelled = session.status === 'cancelled';
  const bookerIds = store.bookersOf(session.id);
  const booked = bookerIds.length;
  const prepFocus = bookerIds.filter((id) => {
    const c = store.clients.find((x) => x.id === id);
    return c && (c.prepNotes?.trim() || c.needs?.trim() || c.avoid?.trim());
  }).length;
  const status = classStatusTag(session, store);
  const past = start.getTime() <= now;
  const reviews = past ? store.reviewsFor(session.id) : [];

  if (!studio) return null;

  const openDetails = () => router.push({ pathname: '/class/[id]', params: { id: session.id } });

  return (
    <View style={styles.itemWrap}>
      <View style={[styles.card, cancelled && { opacity: 0.55 }]}>
        <Pressable
          onPress={openDetails}
          style={({ pressed }) => [styles.cardMain, pressed && { opacity: 0.75 }]}
          accessibilityRole="button"
          accessibilityLabel={`${session.title}, ${time} ${meridiem}, ${session.durationMin} minutes`}>
          <View style={styles.timeCol}>
            <Text variant="bodyStrong" style={styles.time}>
              {time}
            </Text>
            <Text variant="caption" color="textSecondary">
              {meridiem}
            </Text>
            <Text variant="caption" color="textSecondary" style={styles.duration}>
              {session.durationMin} min
            </Text>
          </View>
          <View style={[styles.divider, { backgroundColor: styleAccent(session.style) }]} />
          <View style={styles.body}>
            <Text variant="bodyStrong" style={cancelled ? styles.struck : undefined} numberOfLines={2}>
              {session.title}
            </Text>
            <Text variant="small" color="textSecondary" numberOfLines={2}>
              {studio.name}
            </Text>
            <View style={styles.tags}>
              <Text variant="smallStrong" color="primary">
                {styleLabel(session.style)}
              </Text>
              {status ? (
                <Text variant="smallStrong" color="warnDeep">
                  {status}
                </Text>
              ) : null}
              {booked > 0 && !status ? (
                <Text variant="smallStrong" color="textSecondary">
                  {booked} booked{prepFocus ? ` · ${prepFocus} to prep` : ''}
                </Text>
              ) : null}
            </View>
          </View>
        </Pressable>
        {showActions ? (
          <View style={styles.menuSlot}>
            <InstructorClassActions session={session} variant="menu" />
          </View>
        ) : null}
      </View>
      {reviews.length ? (
        <Pressable
          onPress={openDetails}
          style={styles.reviews}
          accessibilityRole="link"
          accessibilityLabel={`See reviews for ${session.title}`}>
          <RatingSummary reviews={reviews} compact />
        </Pressable>
      ) : null}
    </View>
  );
}

function CompactEventRow({ event }: { event: ZomiEvent }) {
  const store = useStore();
  const start = new Date(event.startsAt);
  const { time, meridiem } = clock(start);
  const durationMin = Math.max(1, Math.round((eventEnd(event) - start.getTime()) / 60000));
  const mine = event.instructorId === store.meId;
  const invites = mine ? store.invitesFor(event.id) : [];
  const going = invites.filter((i) => i.status === 'going').length;
  const maybe = invites.filter((i) => i.status === 'maybe').length;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/event/[id]', params: { id: event.id } })}
      style={({ pressed }) => [styles.card, styles.cardMain, event.cancelled && { opacity: 0.55 }, pressed && { opacity: 0.75 }]}
      accessibilityRole="button"
      accessibilityLabel={`${event.title}, ${time} ${meridiem}`}>
      <View style={styles.timeCol}>
        <Text variant="bodyStrong" style={styles.time}>
          {time}
        </Text>
        <Text variant="caption" color="textSecondary">
          {meridiem}
        </Text>
        <Text variant="caption" color="textSecondary" style={styles.duration}>
          {durationMin} min
        </Text>
      </View>
      <View style={[styles.divider, { backgroundColor: '#C9B8E8' }]} />
      <View style={styles.body}>
        <Text variant="bodyStrong" style={event.cancelled ? styles.struck : undefined} numberOfLines={2}>
          {event.title}
        </Text>
        {event.locationName ? (
          <Text variant="small" color="textSecondary" numberOfLines={2}>
            {event.locationName}
          </Text>
        ) : null}
        <View style={styles.tags}>
          <Text variant="smallStrong" color="primary">
            Event
          </Text>
          {event.cancelled ? (
            <Text variant="smallStrong" color="warnDeep">
              Cancelled
            </Text>
          ) : mine ? (
            <Text variant="smallStrong" color="textSecondary">
              {going} going{maybe ? ` · ${maybe} maybe` : ''}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

/** Day agenda: Figma-style header + white bordered cards. */
export function DayAgenda({
  day,
  classes,
  events,
  meId,
}: {
  day: Date;
  classes: ClassSession[];
  events: ZomiEvent[];
  meId: string;
}) {
  const items = [
    ...classes.map((c) => ({ kind: 'class' as const, at: c.startsAt, class: c })),
    ...events.map((e) => ({ kind: 'event' as const, at: e.startsAt, event: e })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const totalMin =
    classes.reduce((sum, c) => sum + c.durationMin, 0) +
    events.reduce((sum, e) => sum + Math.max(1, Math.round((eventEnd(e) - new Date(e.startsAt).getTime()) / 60000)), 0);
  const classCount = classes.length;
  const eventCount = events.length;
  const countLabel =
    classCount && eventCount
      ? `${classCount} ${classCount === 1 ? 'class' : 'classes'} · ${eventCount} ${eventCount === 1 ? 'event' : 'events'}`
      : eventCount && !classCount
        ? `${eventCount} ${eventCount === 1 ? 'event' : 'events'}`
        : `${classCount} ${classCount === 1 ? 'class' : 'classes'}`;

  if (!items.length) {
    return (
      <View style={styles.empty}>
        <Text variant="bodyStrong">{agendaHeading(day)}</Text>
        <Text variant="small" color="textSecondary">
          Nothing this day. Pick another day, or tap Create to add something.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text variant="bodyStrong" style={{ flexShrink: 1 }}>
          {agendaHeading(day)}
        </Text>
        <Text variant="small" color="textSecondary">
          {countLabel} · {totalMin} min
        </Text>
      </View>
      <View style={styles.list}>
        {items.map((item) =>
          item.kind === 'class' ? (
            <CompactClassRow
              key={item.class.id}
              session={item.class}
              showActions={item.class.instructorId === meId && new Date(item.class.startsAt) > new Date()}
            />
          ) : (
            <CompactEventRow key={item.event.id} event={item.event} />
          ),
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: Spacing.xl,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  list: {
    gap: Spacing.sm,
  },
  empty: {
    marginBottom: Spacing.xl,
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
  },
  itemWrap: {
    gap: Spacing.xs,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: Colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderStrong,
    borderRadius: CARD_RADIUS,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    gap: Spacing.xs,
  },
  cardMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    minWidth: 0,
  },
  timeCol: {
    width: 48,
    alignItems: 'flex-start',
    paddingTop: 1,
  },
  time: {
    fontSize: 16,
    lineHeight: 20,
  },
  duration: {
    marginTop: 2,
  },
  divider: {
    width: 3,
    alignSelf: 'stretch',
    borderRadius: 2,
    minHeight: 48,
  },
  body: {
    flex: 1,
    gap: 3,
    minWidth: 0,
    paddingRight: 2,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 2,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  menuSlot: {
    justifyContent: 'flex-start',
    alignSelf: 'flex-start',
    marginTop: -2,
    marginRight: -4,
  },
  reviews: {
    paddingLeft: Spacing.md,
    paddingBottom: Spacing.xs,
  },
});
