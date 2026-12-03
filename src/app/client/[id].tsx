import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { RSVP_LABEL, isPastEvent } from '@/components/events';
import { SafetyMenu } from '@/components/safety-menu';
import { Screen } from '@/components/screen';
import { Avatar, Button, Card, Chip, EmptyState, Field, Icon, Text } from '@/components/ui';
import { Colors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { birthdayLabel, daysUntilBirthday, sinceLabel } from '@/lib/dates';
import { clientName } from '@/lib/names';
import { useStore } from '@/lib/store';
import { useToast } from '@/lib/toast';
import type { Client } from '@/lib/types';

type CareDraft = {
  likes: string;
  avoid: string;
  needs: string;
  exercises: string;
  weights: string;
  prepNotes: string;
  preferences: string;
};

function careFrom(client: Client): CareDraft {
  return {
    likes: client.likes ?? '',
    avoid: client.avoid ?? '',
    needs: client.needs ?? '',
    exercises: client.exercises ?? '',
    weights: client.weights ?? '',
    prepNotes: client.prepNotes ?? '',
    preferences: client.preferences ?? '',
  };
}

export default function ClientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const client = store.clients.find((c) => c.id === id);

  if (!client) {
    return (
      <Screen nav padTop={false}>
        <EmptyState icon="person-outline" title="Member not found" body="They may have unfollowed." />
      </Screen>
    );
  }

  const first = client.name.split(' ')[0];
  const visits = store.attendance.filter((a) => a.clientId === client.id && a.instructorId === store.meId).sort((a, b) => b.date.localeCompare(a.date));
  const byStudio = new Map<string, number>();
  visits.forEach((v) => byStudio.set(v.studioId, (byStudio.get(v.studioId) ?? 0) + 1));
  const bday = client.birthday ? daysUntilBirthday(client.birthday) : null;

  return (
    <>
      <Stack.Screen
        options={{
          title: clientName(client.name),
          headerRight: () => (
            <SafetyMenu
              targetType="profile"
              targetId={client.id}
              personId={client.id}
              personName={clientName(client.name)}
              style={{ marginRight: Spacing.sm }}
            />
          ),
        }}
      />
      <Screen nav padTop={false}>
        <View style={styles.header}>
          <Avatar name={client.name} size={72} uri={store.photoOf(client.id)} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="title">{clientName(client.name)}</Text>
            <Text variant="small" color="textSecondary">
              Followed you {sinceLabel(client.followedAt)}
            </Text>
            <View style={styles.chips}>
              {client.isPremium ? <Chip label="Premium" icon="diamond-outline" tone="blush" /> : null}
              {client.birthday ? (
                <Chip
                  label={bday === 0 ? 'Birthday today' : birthdayLabel(client.birthday)}
                  icon="gift-outline"
                  tone={bday !== null && bday <= 7 ? 'warn' : 'default'}
                />
              ) : null}
            </View>
          </View>
        </View>

        <Button
          icon="chatbubble-outline"
          label={`Message ${first}`}
          onPress={() => {
            const conv = store.conversationWith(store.meId, client.id);
            router.push({ pathname: '/chat/[id]', params: { id: conv.id } });
          }}
          style={{ marginBottom: Spacing.xl }}
        />

        <View style={styles.stats}>
          <Card tone="purple" style={{ flex: 1 }}>
            <Text variant="display" color="primaryDeep">
              {visits.length}
            </Text>
            <Text variant="smallStrong" color="primaryDeep">
              classes with you
            </Text>
          </Card>
          <Card tone="surface" style={{ flex: 1 }}>
            <Text variant="title">{visits[0] ? sinceLabel(visits[0].date) : 'Not yet'}</Text>
            <Text variant="smallStrong" color="textSecondary">
              last class
            </Text>
          </Card>
        </View>

        {byStudio.size ? (
          <Card tone="plain" style={{ gap: Spacing.sm, marginBottom: Spacing.xl }}>
            <Text variant="eyebrow" color="textSecondary">
              Where they take your class
            </Text>
            {[...byStudio.entries()].map(([sid, n]) => (
              <View key={sid} style={styles.row}>
                <Icon name="location-outline" size={16} color="textSecondary" />
                <Text variant="body" style={{ flex: 1 }}>
                  {store.studio(sid)?.name}
                </Text>
                <Text variant="bodyStrong">{n}</Text>
              </View>
            ))}
          </Card>
        ) : null}

        <ClientEvents clientId={client.id} first={first} />

        {/* key remounts draft state when switching members */}
        <MemberCareEditor key={client.id} client={client} first={first} />
      </Screen>
    </>
  );
}

function MemberCareEditor({ client, first }: { client: Client; first: string }) {
  const store = useStore();
  const [care, setCare] = useState(() => careFrom(client));

  const saveField = <K extends keyof CareDraft>(key: K) => {
    const trimmed = care[key].trim();
    const current = (client[key] ?? '').trim();
    if (trimmed !== current) store.updateClient(client.id, { [key]: trimmed });
  };

  const setField = <K extends keyof CareDraft>(key: K, value: string) => {
    setCare((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <>
      <Text variant="heading" style={{ marginBottom: Spacing.xs }}>
        Member care
      </Text>
      <Text variant="small" color="textSecondary" style={{ marginBottom: Spacing.lg }}>
        These show up on class prep when {first} is booked. Private to you — saves when you tap away.
      </Text>

      <Card tone="purple" style={{ gap: Spacing.md, marginBottom: Spacing.lg }}>
        <View style={styles.sectionLabel}>
          <Icon name="sparkles-outline" size={16} color="primaryDeep" />
          <Text variant="eyebrow" color="primaryDeep">
            Prep for next class
          </Text>
        </View>
        <TextInput
          value={care.prepNotes}
          onChangeText={(v) => setField('prepNotes', v)}
          onBlur={() => saveField('prepNotes')}
          placeholder={`What to set up or say for ${first} next time`}
          placeholderTextColor={Colors.textMuted}
          multiline
          style={[styles.notes, styles.prepInput]}
        />
      </Card>

      <View style={styles.careBlock}>
        <Field
          label="Likes"
          hint="Music, moves, cues, spot in the room — what lights them up."
          value={care.likes}
          onChangeText={(v) => setField('likes', v)}
          onBlur={() => saveField('likes')}
          placeholder="Jumpboard, front row, hip-hop…"
          multiline
          style={styles.fieldMulti}
        />
      </View>

      <View style={styles.careBlock}>
        <Field
          label="Avoid / dislikes"
          hint="No-gos, irritations, moves that don't land well."
          value={care.avoid}
          onChangeText={(v) => setField('avoid', v)}
          onBlur={() => saveField('avoid')}
          placeholder="Overhead presses, being called out loudly…"
          multiline
          style={styles.fieldMulti}
        />
      </View>

      <View style={styles.careBlock}>
        <Field
          label="Needs"
          hint="Mods, props, pacing, injuries, access — what they need from you."
          value={care.needs}
          onChangeText={(v) => setField('needs', v)}
          onBlur={() => saveField('needs')}
          placeholder="Left shoulder — offer light spring…"
          multiline
          style={styles.fieldMulti}
        />
      </View>

      <View style={styles.careBlock}>
        <Field
          label="Exercises"
          hint="Go-to moves or variations that work well for them."
          value={care.exercises}
          onChangeText={(v) => setField('exercises', v)}
          onBlur={() => saveField('exercises')}
          placeholder="Feet in straps · mermaid · seated arm work…"
          multiline
          style={styles.fieldMulti}
        />
      </View>

      <View style={styles.careBlock}>
        <Field
          label="Weights & loads"
          hint="Springs, dumbbells, bodyweight, progressions — whatever you track."
          value={care.weights}
          onChangeText={(v) => setField('weights', v)}
          onBlur={() => saveField('weights')}
          placeholder="Yellow springs on feet · 8 lb arms · BW 128"
          multiline
          style={styles.fieldMulti}
        />
      </View>

      <View style={styles.careBlock}>
        <Text variant="eyebrow" color="textSecondary" style={{ marginBottom: 6 }}>
          Other notes
        </Text>
        <TextInput
          value={care.preferences}
          onChangeText={(v) => setField('preferences', v)}
          onBlur={() => saveField('preferences')}
          placeholder="Goals, life context — anything else to remember"
          placeholderTextColor={Colors.textMuted}
          multiline
          style={styles.notes}
        />
      </View>

      <View style={[styles.row, { marginBottom: Spacing.xxl }]}>
        <Icon name="lock-closed-outline" size={14} color="textMuted" />
        <Text variant="small" color="textSecondary" style={{ flex: 1 }}>
          Only you can see member care. {first} can&apos;t, and neither can other instructors.
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, marginBottom: Spacing.xl, paddingTop: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  stats: { flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  sectionLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  careBlock: { marginBottom: Spacing.xl },
  fieldMulti: { minHeight: 88, textAlignVertical: 'top', paddingTop: Spacing.md },
  notes: {
    minHeight: 96,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    fontSize: 15,
    fontFamily: FontFamily.sans,
    color: Colors.text,
    textAlignVertical: 'top',
  },
  prepInput: { backgroundColor: Colors.background, minHeight: 88 },
});

/** This client's answers to my events, and one-tap invites to upcoming ones they're not on yet. */
function ClientEvents({ clientId, first }: { clientId: string; first: string }) {
  const store = useStore();
  const toast = useToast();
  const mine = store.events.filter((e) => e.instructorId === store.meId);
  const theirs = mine.map((e) => ({ e, inv: store.invitesFor(e.id).find((i) => i.clientId === clientId) })).filter((x) => x.inv);
  const open = mine.filter((e) => !isPastEvent(e) && !e.cancelled && !theirs.some((x) => x.e.id === e.id));
  if (!theirs.length && !open.length) return null;
  const went = theirs.filter((x) => x.inv?.status === 'going' && isPastEvent(x.e)).length;
  return (
    <Card tone="plain" style={{ gap: Spacing.sm, marginBottom: Spacing.xl }}>
      <Text variant="eyebrow" color="textSecondary">
        Events{went ? ` · came to ${went}` : ''}
      </Text>
      {theirs.map(({ e, inv }) => (
        <Pressable key={e.id} style={styles.row} onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })} accessibilityRole="link">
          <Icon name="calendar-number-outline" size={16} color="textSecondary" />
          <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
            {e.title}
          </Text>
          <Text variant="smallStrong" color={inv?.status === 'going' ? 'mintDeep' : 'textSecondary'}>
            {inv?.status === 'going' && isPastEvent(e) ? 'Came' : RSVP_LABEL[inv?.status ?? 'invited']}
          </Text>
        </Pressable>
      ))}
      {open.map((e) => (
        <View key={e.id} style={styles.row}>
          <Icon name="add-circle-outline" size={16} color="primary" />
          <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
            {e.title}
          </Text>
          <Button
            size="sm"
            kind="outline"
            label="Invite"
            onPress={() => {
              store.inviteToEvent(e.id, [clientId]);
              toast(`Invited ${first} to ${e.title}.`);
            }}
          />
        </View>
      ))}
    </Card>
  );
}
