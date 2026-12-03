import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { daysUntilBirthday } from '@/lib/dates';
import { classFocusChips, hasMemberCare, needsAttention, sortForClassPrep } from '@/lib/member-care';
import { clientName } from '@/lib/names';
import { useStore } from '@/lib/store';
import type { ClassSession, Client } from '@/lib/types';

import { Avatar, Chip, EmptyState, Icon, Text } from './ui';

type PrepPerson = {
  id: string;
  name: string;
  client?: Client;
  source: 'booked' | 'roster';
};

/**
 * Instructor class management: who's marked booked, plus per-person likes,
 * avoids, needs, exercises, and weights so you can lead the room with
 * individual focus.
 */
export function ClassPrepPanel({ session }: { session: ClassSession }) {
  const store = useStore();
  const [expanded, setExpanded] = useState<string | null>(null);

  const bookedIds = store.bookersOf(session.id).filter((id) => !store.isBlocked(id));
  const { clients, attendance, meId } = store;

  const bookedPeople: PrepPerson[] = useMemo(() => {
    return bookedIds
      .map((id) => {
        const client = clients.find((c) => c.id === id);
        return {
          id,
          name: client?.name ?? store.nameOf(id) ?? 'Member',
          client,
          source: 'booked' as const,
        };
      })
      .sort((a, b) => {
        if (a.client && b.client) return sortForClassPrep(a.client, b.client);
        if (a.client && !b.client) return -1;
        if (!a.client && b.client) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [bookedIds, clients, store]);

  // When few/no in-app bookings, still surface roster people worth prepping for this studio.
  const rosterSuggestions: PrepPerson[] = useMemo(() => {
    if (bookedPeople.length >= 3) return [];
    const booked = new Set(bookedIds);
    const studioRegulars = new Map<string, number>();
    attendance
      .filter((a) => a.instructorId === meId && a.studioId === session.studioId)
      .forEach((a) => studioRegulars.set(a.clientId, (studioRegulars.get(a.clientId) ?? 0) + 1));

    return clients
      .filter((c) => !booked.has(c.id) && (needsAttention(c) || hasMemberCare(c)))
      .sort((a, b) => {
        const attn = (needsAttention(b) ? 2 : 0) - (needsAttention(a) ? 2 : 0);
        if (attn) return attn;
        return (studioRegulars.get(b.id) ?? 0) - (studioRegulars.get(a.id) ?? 0);
      })
      .slice(0, 4)
      .map((c) => ({ id: c.id, name: c.name, client: c, source: 'roster' as const }));
  }, [bookedPeople.length, bookedIds, clients, attendance, meId, session.studioId]);

  const careMembers = [...bookedPeople, ...rosterSuggestions].map((p) => p.client).filter(Boolean) as Client[];
  const focus = classFocusChips(careMembers);
  const attentionCount = careMembers.filter(needsAttention).length;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="eyebrow" color="primary">
            Class prep
          </Text>
          <Text variant="heading">Lead the room, know the people</Text>
          <Text variant="small" color="textSecondary">
            {bookedPeople.length
              ? `${bookedPeople.length} marked booked in Zomi${attentionCount ? ` · ${attentionCount} need a personal touch` : ''}. Private to you.`
              : 'Nobody marked booked in Zomi yet — the studio may still be full. Prep from your roster below.'}
          </Text>
        </View>
      </View>

      {focus.length ? (
        <View style={styles.focusRow}>
          {focus.map((c) => (
            <Chip key={c.key} label={c.label} tone={c.tone} />
          ))}
        </View>
      ) : null}

      {bookedPeople.length ? (
        <View style={styles.list}>
          {bookedPeople.map((person) => (
            <PrepCard
              key={person.id}
              person={person}
              open={expanded === person.id}
              onToggle={() => setExpanded((id) => (id === person.id ? null : person.id))}
            />
          ))}
        </View>
      ) : (
        <EmptyState
          icon="people-outline"
          title="No in-app bookings yet"
          body="When followers mark this class booked, their likes, needs, and weights land here."
        />
      )}

      {rosterSuggestions.length ? (
        <View style={{ marginTop: Spacing.lg, gap: Spacing.sm }}>
          <Text variant="eyebrow" color="textSecondary">
            Worth prepping from your roster
          </Text>
          <Text variant="small" color="textSecondary">
            Regulars or people with open prep notes — useful if they walk in from the studio list.
          </Text>
          <View style={styles.list}>
            {rosterSuggestions.map((person) => (
              <PrepCard
                key={person.id}
                person={person}
                open={expanded === person.id}
                onToggle={() => setExpanded((id) => (id === person.id ? null : person.id))}
                subtle
              />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function PrepCard({
  person,
  open,
  onToggle,
  subtle,
}: {
  person: PrepPerson;
  open: boolean;
  onToggle: () => void;
  subtle?: boolean;
}) {
  const store = useStore();
  const c = person.client;
  const first = person.name.split(' ')[0];
  const bday = c?.birthday ? daysUntilBirthday(c.birthday) : null;
  const canOpenProfile = !!c;

  const lines: { label: string; value: string; tone?: 'warn' | 'plum' | 'default' }[] = [];
  if (c?.prepNotes?.trim()) lines.push({ label: 'Prep', value: c.prepNotes.trim(), tone: 'plum' });
  if (c?.needs?.trim()) lines.push({ label: 'Needs', value: c.needs.trim(), tone: 'warn' });
  if (c?.avoid?.trim()) lines.push({ label: 'Avoid', value: c.avoid.trim(), tone: 'warn' });
  if (c?.likes?.trim()) lines.push({ label: 'Likes', value: c.likes.trim() });
  if (c?.exercises?.trim()) lines.push({ label: 'Exercises', value: c.exercises.trim() });
  if (c?.weights?.trim()) lines.push({ label: 'Weights', value: c.weights.trim() });
  if (c?.preferences?.trim() && open) lines.push({ label: 'Notes', value: c.preferences.trim() });

  const preview = lines[0];

  return (
    <View style={[styles.card, subtle && styles.cardSubtle, needsAttention(c ?? {}) && styles.cardAttention]}>
      <Pressable
        onPress={onToggle}
        style={styles.cardHead}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${clientName(person.name)}, class prep`}>
        <Avatar name={person.name} size={42} uri={store.photoOf(person.id)} />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={styles.nameRow}>
            <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
              {clientName(person.name)}
            </Text>
            {person.source === 'roster' ? <Chip label="Roster" /> : null}
            {c?.isPremium ? <Chip label="Premium" tone="blush" icon="diamond-outline" /> : null}
            {bday !== null && bday <= 7 ? <Chip label={bday === 0 ? 'Bday' : `${bday}d`} tone="warn" icon="gift-outline" /> : null}
          </View>
          {preview && !open ? (
            <Text variant="small" color={preview.tone === 'warn' ? 'warnDeep' : preview.tone === 'plum' ? 'primaryDeep' : 'textSecondary'} numberOfLines={2}>
              {preview.label} · {preview.value}
            </Text>
          ) : !c ? (
            <Text variant="small" color="textSecondary">
              Marked booked · no member notes yet
            </Text>
          ) : !hasMemberCare(c) ? (
            <Text variant="small" color="textSecondary">
              No likes, needs, or weights yet — tap to add on their profile
            </Text>
          ) : null}
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color="textMuted" />
      </Pressable>

      {open ? (
        <View style={styles.cardBody}>
          {lines.length ? (
            lines.map((line) => (
              <View key={line.label} style={styles.line}>
                <Text variant="caption" color={line.tone === 'warn' ? 'warnDeep' : line.tone === 'plum' ? 'primaryDeep' : 'textSecondary'}>
                  {line.label}
                </Text>
                <Text variant="body">{line.value}</Text>
              </View>
            ))
          ) : (
            <Text variant="small" color="textSecondary">
              Nothing logged for {first} yet.
            </Text>
          )}
          {canOpenProfile ? (
            <Pressable
              onPress={() => router.push({ pathname: '/client/[id]', params: { id: person.id } })}
              style={styles.link}
              accessibilityRole="link">
              <Icon name="person-outline" size={16} color="primary" />
              <Text variant="smallStrong" color="primary">
                Open member care
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.xl,
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primarySoft,
  },
  header: { flexDirection: 'row', gap: Spacing.md },
  focusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  list: { gap: Spacing.sm },
  card: {
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  cardSubtle: { backgroundColor: Colors.surface },
  cardAttention: { borderColor: Colors.borderStrong },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardBody: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.md,
  },
  line: { gap: 2 },
  link: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingTop: Spacing.xs },
});
