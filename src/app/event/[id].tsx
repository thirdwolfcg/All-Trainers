import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { InviteSheet, RSVP_LABEL, isPastEvent, spotsLine } from '@/components/events';
import { CoverHero } from '@/components/cover-picker';
import { SafetyMenu } from '@/components/safety-menu';
import { Screen } from '@/components/screen';
import { Avatar, Button, Card, Chip, EmptyState, Field, Icon, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { dayLabel, relativeTime, timeLabel } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { useToast } from '@/lib/toast';
import type { Rsvp, ZomiEvent } from '@/lib/types';

const ORDER: Rsvp[] = ['going', 'maybe', 'invited', 'declined'];
const HEADINGS: Record<Rsvp, string> = { going: 'Going', maybe: 'Maybe', invited: 'No answer yet', declined: "Can't go" };

export default function EventDetail() {
  const { id, invite } = useLocalSearchParams<{ id: string; invite?: string }>();
  const store = useStore();
  const event = store.events.find((e) => e.id === id);
  const [inviting, setInviting] = useState(invite === '1');

  if (!event) {
    return (
      <Screen nav padTop={false}>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState icon="calendar-outline" title="Event not found" body="It may have been deleted, or the invite was taken back." />
      </Screen>
    );
  }

  const mine = event.instructorId === store.meId;
  const host = store.instructor(event.instructorId);
  const start = new Date(event.startsAt);
  const end = event.endsAt ? new Date(event.endsAt) : undefined;
  const past = isPastEvent(event);

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: mine
            ? undefined
            : () => <SafetyMenu targetType="event" targetId={event.id} personId={event.instructorId} personName={host?.name} size={20} />,
        }}
      />
      <Screen padTop={false}>
        <CoverHero uri={event.coverUrl} label={`${event.title} cover`} />
        {event.cancelled ? (
          <Card tone="gray" style={{ marginBottom: Spacing.lg, flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' }}>
            <Icon name="close-circle-outline" size={20} color="blushDeep" />
            <Text variant="bodyStrong" color="blushDeep" style={{ flex: 1 }}>
              This event was cancelled.
            </Text>
          </Card>
        ) : null}
        <Text variant="eyebrow" color="primary">
          {past ? 'Past event' : 'Event'} · {dayLabel(start)}
        </Text>
        <Text variant="display" style={{ marginBottom: Spacing.lg }}>
          {event.title}
        </Text>

        <View style={styles.facts}>
          <Fact
            icon="time-outline"
            title={`${start.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}`}
            sub={end ? `${timeLabel(start)} to ${timeLabel(end)}` : timeLabel(start)}
          />
          {event.locationName || event.address ? (
            <Fact
              icon="location-outline"
              title={event.locationName ?? event.address ?? ''}
              sub={event.locationName ? event.address : undefined}
              action={
                event.address
                  ? {
                      label: 'Directions',
                      onPress: () => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.address ?? '')}`),
                    }
                  : undefined
              }
            />
          ) : null}
          <Fact icon="people-outline" title={spotsLine(event)} sub={event.capacity ? `Guest limit ${event.capacity}` : 'No guest limit'} />
        </View>

        {!mine && host ? (
          <Pressable onPress={() => router.push({ pathname: '/instructor/[id]', params: { id: host.id } })} style={styles.host} accessibilityRole="link">
            <Avatar name={host.name} size={40} uri={store.photoOf(host.id)} />
            <View style={{ flex: 1 }}>
              <Text variant="eyebrow" color="textSecondary">
                Hosted by
              </Text>
              <Text variant="heading">{host.name}</Text>
            </View>
            <Icon name="chevron-forward" size={18} color="textMuted" />
          </Pressable>
        ) : null}

        {event.description ? (
          <Text variant="body" style={{ marginVertical: Spacing.lg }}>
            {event.description}
          </Text>
        ) : null}
        {event.linkUrl ? (
          <Button
            kind="outline"
            icon="link-outline"
            label="Open the link"
            onPress={() => Linking.openURL(event.linkUrl!)}
            style={{ alignSelf: 'flex-start', marginBottom: Spacing.lg }}
          />
        ) : null}

        {mine ? <HostPanel event={event} past={past} onInvite={() => setInviting(true)} /> : <GuestPanel event={event} past={past} />}
      </Screen>
      {mine ? <InviteSheet eventId={event.id} open={inviting} onClose={() => setInviting(false)} /> : null}
    </>
  );
}

function Fact({
  icon,
  title,
  sub,
  action,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  title: string;
  sub?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={18} color="primary" />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        {sub ? (
          <Text variant="small" color="textSecondary">
            {sub}
          </Text>
        ) : null}
      </View>
      {action ? (
        <Text variant="smallStrong" color="primary" accessibilityRole="button" onPress={action.onPress}>
          {action.label} ›
        </Text>
      ) : null}
    </View>
  );
}

/** For the invited client: answer, change the answer, add a note for the instructor. */
function GuestPanel({ event, past }: { event: ZomiEvent; past: boolean }) {
  const store = useStore();
  const toast = useToast();
  const my = store.myInvite(event.id);
  const first = store.instructor(event.instructorId)?.name.split(' ')[0] ?? 'them';
  const [note, setNote] = useState(my?.note ?? '');
  const [editingNote, setEditingNote] = useState(false);
  if (!my) return null;
  const full = !!event.capacity && event.goingCount >= event.capacity && my.status !== 'going';
  const answer = (s: Exclude<Rsvp, 'invited'>, withNote = my.note) => {
    const problem = store.rsvp(event.id, s, withNote);
    if (problem) toast(problem);
    else if (s !== my.status)
      toast(s === 'going' ? `You're in! ${first} will see you there.` : s === 'maybe' ? 'Marked maybe.' : `Got it. ${first} will know.`);
  };

  if (past || event.cancelled) {
    return (
      <Card tone="gray" style={{ gap: 4 }}>
        <Text variant="eyebrow" color="textSecondary">
          Your answer
        </Text>
        <Text variant="bodyStrong">{RSVP_LABEL[my.status]}</Text>
      </Card>
    );
  }

  return (
    <Card tone="purple" style={{ gap: Spacing.md }}>
      <Text variant="heading">{my.status === 'invited' ? 'Are you coming?' : 'Your answer'}</Text>
      <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
        {(['going', 'maybe', 'declined'] as const).map((s) => (
          <Chip
            key={s}
            label={s === 'going' && full ? 'Full' : RSVP_LABEL[s]}
            selected={my.status === s}
            onPress={s === 'going' && full ? undefined : () => answer(s)}
          />
        ))}
      </View>
      {full ? (
        <Text variant="small" color="textSecondary">
          It&apos;s full right now. Say Maybe and you&apos;ll be able to switch if a spot opens up.
        </Text>
      ) : null}
      {my.status !== 'invited' ? (
        editingNote ? (
          <>
            <Field
              label={`Note for ${first}`}
              value={note}
              onChangeText={setNote}
              placeholder="Bringing a friend, running a little late…"
              maxLength={280}
              autoFocus
            />
            <Button
              size="sm"
              label="Save note"
              onPress={() => {
                answer(my.status as Exclude<Rsvp, 'invited'>, note);
                setEditingNote(false);
                toast('Note saved.');
              }}
              style={{ alignSelf: 'flex-start' }}
            />
          </>
        ) : (
          <Text variant="smallStrong" color="primary" accessibilityRole="button" onPress={() => setEditingNote(true)}>
            {my.note ? `Your note: “${my.note}” · Edit ›` : `Add a note for ${first} ›`}
          </Text>
        )
      ) : null}
    </Card>
  );
}

/** For the instructor: answers at a glance, the guest list, invite more, message groups, edit or cancel. */
function HostPanel({ event, past, onInvite }: { event: ZomiEvent; past: boolean; onInvite: () => void }) {
  const store = useStore();
  const toast = useToast();
  const invites = store.invitesFor(event.id);
  const [messaging, setMessaging] = useState<Rsvp[] | null>(null);
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState<'cancel' | 'delete' | null>(null);
  const by = (s: Rsvp) => invites.filter((i) => i.status === s);
  const nameOf = (cid: string) => store.clients.find((c) => c.id === cid)?.name ?? store.nameOf(cid) ?? 'A regular';

  const audiences: { key: string; label: string; who: Rsvp[] }[] = [
    { key: 'going', label: `Going (${by('going').length})`, who: ['going'] },
    { key: 'gm', label: `Going + maybe (${by('going').length + by('maybe').length})`, who: ['going', 'maybe'] },
    { key: 'none', label: `No answer (${by('invited').length})`, who: ['invited'] },
  ];
  const recipients = messaging ? invites.filter((i) => messaging.includes(i.status)).map((i) => i.clientId) : [];

  return (
    <View style={{ gap: Spacing.lg }}>
      <View style={styles.stats}>
        {(['going', 'maybe', 'invited', 'declined'] as const).map((s) => (
          <View key={s} style={styles.stat}>
            <Text variant="title" color={s === 'going' ? 'primaryDeep' : 'text'}>
              {by(s).length}
            </Text>
            <Text variant="small" color="textSecondary" align="center">
              {s === 'invited' ? 'No answer' : RSVP_LABEL[s]}
            </Text>
          </View>
        ))}
      </View>

      {!past && !event.cancelled ? (
        <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
          <Button icon="person-add-outline" label="Invite" accessibilityLabel="Invite people" onPress={onInvite} style={{ flex: 1 }} />
          <Button
            kind="outline"
            icon="chatbubbles-outline"
            label="Message"
            onPress={() => setMessaging(messaging ? null : ['going', 'maybe'])}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}

      {messaging ? (
        <Card tone="gray" style={{ gap: Spacing.md }}>
          <Text variant="heading">Message your guests</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm }}>
            {audiences.map((a) => (
              <Chip key={a.key} label={a.label} selected={messaging.join() === a.who.join()} onPress={() => setMessaging(a.who)} />
            ))}
          </View>
          <Field
            label="Message"
            value={text}
            onChangeText={setText}
            placeholder={
              messaging.join() === 'invited'
                ? `Hey! Are you coming to ${event.title}? Let me know so I can plan.`
                : `Quick update for ${event.title}: we're meeting by the boathouse doors.`
            }
            multiline
            maxLength={1000}
            style={{ minHeight: 80, paddingTop: 12, textAlignVertical: 'top' }}
            hint="Each person gets it in their own chat with you."
          />
          <Button
            label={recipients.length ? `Send to ${recipients.length}` : 'Nobody in this group yet'}
            icon="send"
            disabled={!recipients.length || !text.trim()}
            onPress={() => {
              store.messageClients(recipients, text);
              toast(`Sent to ${recipients.length} ${recipients.length === 1 ? 'person' : 'people'}.`);
              setText('');
              setMessaging(null);
            }}
          />
        </Card>
      ) : null}

      {invites.length ? (
        ORDER.filter((s) => by(s).length).map((s) => (
          <View key={s}>
            <Text variant="eyebrow" color="textSecondary" style={{ marginBottom: Spacing.xs }}>
              {HEADINGS[s]} · {by(s).length}
            </Text>
            {by(s).map((i) => {
              const name = nameOf(i.clientId);
              const known = store.clients.some((c) => c.id === i.clientId);
              return (
                <View key={i.clientId} style={styles.guest}>
                  <Pressable
                    style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, flex: 1 }}
                    onPress={known ? () => router.push({ pathname: '/client/[id]', params: { id: i.clientId } }) : undefined}
                    accessibilityRole={known ? 'link' : undefined}>
                    <Avatar name={name} size={36} uri={store.photoOf(i.clientId)} />
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong">{name}</Text>
                      {i.note ? (
                        <Text variant="small" color="textSecondary">
                          “{i.note}”
                        </Text>
                      ) : (
                        <Text variant="small" color="textMuted">
                          {i.respondedAt ? `Answered ${relativeTime(i.respondedAt)}` : `Invited ${relativeTime(i.invitedAt)}`}
                        </Text>
                      )}
                    </View>
                  </Pressable>
                  <Pressable
                    hitSlop={8}
                    onPress={() => {
                      const conv = store.conversationWith(store.meId, i.clientId);
                      router.push({ pathname: '/chat/[id]', params: { id: conv.id } });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Message ${name}`}>
                    <Icon name="chatbubble-outline" size={20} color="primary" />
                  </Pressable>
                  {!past ? (
                    <Pressable
                      hitSlop={8}
                      onPress={() => {
                        store.uninvite(event.id, i.clientId);
                        toast(`Took back ${name.split(' ')[0]}'s invite.`);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${name} from the guest list`}>
                      <Icon name="close" size={20} color="textMuted" />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))
      ) : (
        <Text variant="body" color="textSecondary">
          Nobody&apos;s invited yet. Tap Invite to pick from your regulars.
        </Text>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.lg, marginTop: Spacing.lg }}>
        {!past && !event.cancelled ? (
          <>
            <Text
              variant="smallStrong"
              color="primary"
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/event/new', params: { edit: event.id } })}>
              Edit event
            </Text>
            <Text variant="smallStrong" color="blushDeep" accessibilityRole="button" onPress={() => setConfirm('cancel')}>
              Cancel event
            </Text>
          </>
        ) : null}
        <Text variant="smallStrong" color="blushDeep" accessibilityRole="button" onPress={() => setConfirm('delete')}>
          Delete
        </Text>
      </View>
      {confirm ? (
        <Card tone="gray" style={{ gap: Spacing.md }}>
          <Text variant="bodyStrong">
            {confirm === 'cancel'
              ? `Cancel ${event.title}? Everyone invited gets a notification that it's cancelled. You can add a personal message right after.`
              : `Delete ${event.title}? It disappears for everyone you invited, along with the guest list. This can't be undone.`}
          </Text>
          <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
            <Button size="sm" kind="outline" label="Keep it" onPress={() => setConfirm(null)} style={{ flex: 1 }} />
            <Button
              size="sm"
              label={confirm === 'cancel' ? 'Cancel event' : 'Delete'}
              onPress={() => {
                if (confirm === 'cancel') {
                  store.cancelEvent(event.id);
                  toast('Event cancelled.');
                  setConfirm(null);
                  if (by('going').length + by('maybe').length) setMessaging(['going', 'maybe']);
                } else {
                  store.deleteEvent(event.id);
                  toast('Event deleted.');
                  router.back();
                }
              }}
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  facts: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: Colors.border },
  fact: {
    flexDirection: 'row',
    gap: Spacing.md,
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  host: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  stats: { flexDirection: 'row', gap: Spacing.sm },
  stat: { flex: 1, alignItems: 'center', paddingVertical: Spacing.md, borderRadius: 4, backgroundColor: Colors.surface },
  guest: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm },
});
