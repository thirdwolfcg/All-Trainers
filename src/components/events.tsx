import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { timeLabel } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { useToast } from '@/lib/toast';
import type { Rsvp, ZomiEvent } from '@/lib/types';

import { CoverHero } from './cover-picker';
import { Avatar, Button, Card, Chip, Icon, SectionHeader, Text } from './ui';

const DAY = 86400000;
export const RSVP_LABEL: Record<Rsvp, string> = { going: 'Going', maybe: 'Maybe', declined: "Can't go", invited: 'No answer yet' };

export const eventEnd = (e: ZomiEvent) => new Date(e.endsAt ?? new Date(e.startsAt).getTime() + 3 * 3600000).getTime();
export const isPastEvent = (e: ZomiEvent) => eventEnd(e) < Date.now();

/** "8 going · 7 spots left" or "Full" */
export function spotsLine(e: ZomiEvent) {
  const going = `${e.goingCount} going`;
  if (!e.capacity) return going;
  const left = e.capacity - e.goingCount;
  return left > 0 ? `${going} · ${left} ${left === 1 ? 'spot' : 'spots'} left` : `${going} · Full`;
}

/** A date block (NOV / 29) for event rows and cards. */
function DateBlock({ iso, muted }: { iso: string; muted?: boolean }) {
  const d = new Date(iso);
  return (
    <View style={[styles.date, muted && { backgroundColor: Colors.surface }]}>
      <Text variant="eyebrow" color={muted ? 'textSecondary' : 'primary'}>
        {d.toLocaleDateString('en-US', { month: 'short' })}
      </Text>
      <Text variant="title" color={muted ? 'textSecondary' : 'primaryDeep'}>
        {d.getDate()}
      </Text>
    </View>
  );
}

/** One event as a tappable row. Instructors see the answers so far; clients see their own answer. */
export function EventRow({ event }: { event: ZomiEvent }) {
  const store = useStore();
  const mine = event.instructorId === store.meId;
  const invites = store.invitesFor(event.id);
  const my = store.myInvite(event.id);
  const host = store.instructor(event.instructorId);
  const past = isPastEvent(event);
  const start = new Date(event.startsAt);
  const counts = mine
    ? `${invites.filter((i) => i.status === 'going').length} going · ${invites.filter((i) => i.status === 'maybe').length} maybe · ${invites.filter((i) => i.status === 'invited').length} no answer`
    : undefined;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/event/[id]', params: { id: event.id } })}
      style={styles.row}
      accessibilityRole="button"
      accessibilityLabel={`${event.title}, ${start.toDateString()}`}>
      <DateBlock iso={event.startsAt} muted={past || event.cancelled} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" style={event.cancelled ? { textDecorationLine: 'line-through' } : undefined}>
          {event.title}
        </Text>
        <Text variant="small" color="textSecondary" numberOfLines={1}>
          {start.toLocaleDateString('en-US', { weekday: 'short' })} {timeLabel(start)}
          {event.locationName ? ` · ${event.locationName}` : ''}
          {!mine && host ? ` · ${host.name.split(' ')[0]}` : ''}
        </Text>
        {event.cancelled ? (
          <Text variant="smallStrong" color="blushDeep">
            Cancelled
          </Text>
        ) : mine ? (
          <Text variant="smallStrong" color="primary">
            {counts}
          </Text>
        ) : my ? (
          <Text variant="smallStrong" color={my.status === 'invited' ? 'primary' : my.status === 'going' ? 'mintDeep' : 'textSecondary'}>
            {my.status === 'invited' ? 'Tap to answer ›' : past && my.status === 'going' ? 'You went' : RSVP_LABEL[my.status]}
          </Text>
        ) : null}
      </View>
      <Icon name="chevron-forward" size={18} color="textMuted" />
    </Pressable>
  );
}

/** Instructor Home: upcoming events and a button to make one. */
export function MyEvents({ hideEmpty, hideCreate }: { hideEmpty?: boolean; /** When create lives in the dashboard FAB. */ hideCreate?: boolean }) {
  const store = useStore();
  const [showPast, setShowPast] = useState(false);
  const mine = store.events.filter((e) => e.instructorId === store.meId);
  const upcoming = mine.filter((e) => !isPastEvent(e));
  const past = mine.filter(isPastEvent).reverse();
  if (hideEmpty && !upcoming.length) return null;
  return (
    <View style={{ marginBottom: Spacing.xl }}>
      <SectionHeader title="Your events" action={hideCreate ? undefined : 'New event'} onAction={hideCreate ? undefined : () => router.push('/event/new')} />
      {upcoming.length ? (
        upcoming.map((e) => <EventRow key={e.id} event={e} />)
      ) : (
        <Card tone="gray" style={{ gap: Spacing.sm }}>
          <Text variant="bodyStrong">Get your people together outside class.</Text>
          <Text variant="small" color="textSecondary">
            A run club, a pop up, brunch after Saturday&apos;s class. Invite clients and see who&apos;s coming.
          </Text>
          {hideCreate ? null : (
            <Button
              size="sm"
              icon="add"
              label="Create an event"
              onPress={() => router.push('/event/new')}
              style={{ alignSelf: 'flex-start', marginTop: Spacing.xs }}
            />
          )}
        </Card>
      )}
      {past.length ? (
        <>
          <Text variant="smallStrong" color="primary" accessibilityRole="button" onPress={() => setShowPast(!showPast)} style={{ marginTop: Spacing.md }}>
            {showPast ? 'Hide past events' : `Past events (${past.length}) ›`}
          </Text>
          {showPast ? past.map((e) => <EventRow key={e.id} event={e} />) : null}
        </>
      ) : null}
    </View>
  );
}

/** Client Home: invites waiting for an answer, then upcoming events they said yes or maybe to. */
export function MyInvites() {
  const store = useStore();
  const toast = useToast();
  const upcoming = store.events.filter((e) => e.instructorId !== store.meId && !isPastEvent(e) && !e.cancelled);
  const waiting = upcoming.filter((e) => store.myInvite(e.id)?.status === 'invited');
  const planned = upcoming.filter((e) => ['going', 'maybe'].includes(store.myInvite(e.id)?.status ?? ''));
  if (!waiting.length && !planned.length) return null;
  return (
    <View style={{ marginBottom: Spacing.xl, gap: Spacing.md }}>
      {waiting.map((e) => {
        const host = store.instructor(e.instructorId);
        const start = new Date(e.startsAt);
        const full = !!e.capacity && e.goingCount >= e.capacity;
        const answer = (s: 'going' | 'maybe' | 'declined') => {
          const problem = store.rsvp(e.id, s);
          toast(
            problem ??
              (s === 'going'
                ? `You're in! ${host?.name.split(' ')[0] ?? 'They'} will see you there.`
                : s === 'maybe'
                  ? 'Marked maybe.'
                  : 'Got it. Thanks for letting them know.'),
          );
        };
        return (
          <Card key={e.id} tone="purple" style={{ gap: Spacing.md }}>
            <CoverHero uri={e.coverUrl} label={`${e.title} cover`} />
            <Pressable
              onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })}
              style={{ flexDirection: 'row', gap: Spacing.md }}
              accessibilityRole="link">
              <Avatar name={host?.name ?? '?'} size={44} uri={store.photoOf(e.instructorId)} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="eyebrow" color="primaryDeep">
                  {host?.name.split(' ')[0] ?? 'An instructor'} invited you
                </Text>
                <Text variant="heading">{e.title}</Text>
                <Text variant="small" color="textSecondary">
                  {start.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} · {timeLabel(start)}
                  {e.locationName ? ` · ${e.locationName}` : ''}
                </Text>
                <Text variant="small" color="textSecondary">
                  {spotsLine(e)}
                </Text>
              </View>
            </Pressable>
            <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
              <Button size="sm" label={full ? 'Full' : 'Going'} disabled={full} onPress={() => answer('going')} style={{ flex: 1 }} />
              <Button size="sm" kind="outline" label="Maybe" onPress={() => answer('maybe')} style={{ flex: 1 }} />
              <Button size="sm" kind="outline" label="Can't" accessibilityLabel="Can't go" onPress={() => answer('declined')} style={{ flex: 1 }} />
            </View>
          </Card>
        );
      })}
      {planned.length ? (
        <View>
          <SectionHeader title="Your plans" />
          {planned.map((e) => (
            <EventRow key={e.id} event={e} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

type Group = 'all' | 'premium' | 'regulars' | 'recent';

/** Pick clients to invite. Quick picks for premium, regulars and recent; search; already invited people are marked. */
export function InviteSheet({ eventId, open, onClose }: { eventId: string; open: boolean; onClose: () => void }) {
  const store = useStore();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const invited = new Set(store.invitesFor(eventId).map((i) => i.clientId));
  const people = store.clients.filter((c) => c.id !== store.meId && !store.blocked.has(c.id));

  const groups = useMemo(() => {
    const now = Date.now();
    const mine = store.attendance.filter((a) => a.instructorId === store.meId);
    const visits = (id: string, days: number) => mine.filter((a) => a.clientId === id && now - new Date(a.date).getTime() < days * DAY).length;
    return {
      all: people.map((p) => p.id),
      premium: people.filter((p) => p.isPremium).map((p) => p.id),
      regulars: people.filter((p) => visits(p.id, 60) >= 3).map((p) => p.id),
      recent: people.filter((p) => visits(p.id, 30) >= 1).map((p) => p.id),
    } satisfies Record<Group, string[]>;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.clients, store.attendance, store.meId]);

  const q = query.trim().toLowerCase();
  const shown = people.filter((p) => !q || p.name.toLowerCase().includes(q));
  const pickGroup = (ids: string[]) => setPicked(new Set([...picked, ...ids.filter((id) => !invited.has(id))]));
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };
  const close = () => {
    setPicked(new Set());
    setQuery('');
    onClose();
  };

  const quick: { key: Group; label: string }[] = [
    { key: 'all', label: `Everyone (${groups.all.length})` },
    { key: 'regulars', label: `Regulars (${groups.regulars.length})` },
    { key: 'recent', label: `Came this month (${groups.recent.length})` },
    { key: 'premium', label: `Premium (${groups.premium.length})` },
  ];

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
        <View style={styles.inner}>
          <Text variant="title">Invite people</Text>
          <Text variant="small" color="textSecondary" style={{ marginBottom: Spacing.md }}>
            You can invite anyone who follows you. They get it on their Home and can answer Going, Maybe or Can&apos;t go.
          </Text>
          {people.length ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.sm, paddingBottom: Spacing.md }}>
                {quick.map((g) => (
                  <Chip key={g.key} label={g.label} onPress={() => pickGroup(groups[g.key])} />
                ))}
              </ScrollView>
              <View style={styles.search}>
                <Icon name="search" size={16} color="textSecondary" />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search your clients"
                  placeholderTextColor={Colors.textMuted}
                  style={styles.searchInput}
                  autoCapitalize="none"
                  accessibilityLabel="Search your clients"
                />
              </View>
              <ScrollView style={{ maxHeight: 340 }} keyboardShouldPersistTaps="handled">
                {shown.map((p) => {
                  const already = invited.has(p.id);
                  const on = picked.has(p.id);
                  return (
                    <Pressable
                      key={p.id}
                      disabled={already}
                      onPress={() => toggle(p.id)}
                      style={styles.person}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on || already, disabled: already }}
                      accessibilityLabel={p.name}>
                      <Avatar name={p.name} size={36} uri={store.photoOf(p.id)} />
                      <Text variant="body" style={{ flex: 1 }}>
                        {p.name}
                      </Text>
                      {already ? (
                        <Text variant="small" color="textSecondary">
                          Invited
                        </Text>
                      ) : (
                        <Icon name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? 'primary' : 'textMuted'} />
                      )}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : (
            <Text variant="body" color="textSecondary">
              Nobody follows you yet. Share your QR code at class and people can follow you in one tap.
            </Text>
          )}
          <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.lg }}>
            <Button kind="outline" label={picked.size ? 'Cancel' : 'Done'} onPress={close} style={{ flex: 1 }} />
            <Button
              label={picked.size ? `Invite ${picked.size}` : 'Invite'}
              disabled={!picked.size}
              onPress={() => {
                store.inviteToEvent(eventId, [...picked]);
                toast(`Invited ${picked.size} ${picked.size === 1 ? 'person' : 'people'}.`);
                close();
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  date: { width: 52, height: 56, borderRadius: Radius.sm, backgroundColor: Colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(28, 26, 34, 0.35)' },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radius.lg * 2,
    borderTopRightRadius: Radius.lg * 2,
    paddingTop: Spacing.xl,
    maxHeight: '92%',
  },
  inner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.xl },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 15, color: Colors.text },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm, paddingHorizontal: 4 },
});
