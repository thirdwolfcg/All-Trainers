import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { ClassActions, PostCard, useFollowToggle } from '@/components/cards';
import { ClassPrepPanel } from '@/components/class-prep';
import { CoverHero } from '@/components/cover-picker';
import { InstructorClassActions } from '@/components/instructor-class-actions';
import { ClassReviews, RateSheet, Stars } from '@/components/reviews';
import { ClassChangeNote } from '@/components/notifications';
import { Screen } from '@/components/screen';
import { Avatar, Button, Card, Chip, EmptyState, Icon, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { dayLabel, relativeTime, timeRange } from '@/lib/dates';
import { linkButton } from '@/lib/links';
import { useStore } from '@/lib/store';
import { styleLabel, type ClassSession } from '@/lib/types';

export default function ClassDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const toggleFollow = useFollowToggle();
  const [now] = useState(() => Date.now());
  const session = store.classes.find((c) => c.id === id);
  const instructor = session ? store.instructor(session.instructorId) : undefined;
  const updates = session ? store.classUpdates.filter((u) => u.classId === session.id) : [];
  const recipe = session?.recipePostId ? store.posts.find((p) => p.id === session.recipePostId) : undefined;
  const studio = session ? store.studio(session.studioId) : undefined;

  if (!session || !instructor || !studio) {
    return (
      <Screen nav padTop={false}>
        <EmptyState icon="calendar-outline" title="Class not found" body="It may have been removed from the schedule." />
      </Screen>
    );
  }

  const start = new Date(session.startsAt);
  const sub = session.subInstructorId ? store.instructor(session.subInstructorId) : undefined;
  const isOwner = store.role === 'instructor' && store.meId === session.instructorId;
  const isCovering = store.role === 'instructor' && session.subInstructorId === store.meId;
  const canPrep = (isOwner || isCovering) && session.status !== 'cancelled';
  const isClient = store.role === 'client';
  const following = store.following.has(instructor.id);
  const started = start.getTime() <= now;

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <Screen nav padTop={false}>
        <CoverHero uri={store.coverFor(session)} label={`${session.title} cover`} />
        <View style={{ gap: Spacing.sm, marginBottom: Spacing.xl }}>
          <Text variant="eyebrow" color="textSecondary">
            {canPrep ? 'Class management' : dayLabel(start)} · {styleLabel(session.style)}
            {canPrep ? ` · ${dayLabel(start)}` : ''}
          </Text>
          <Text variant="display">{session.title}</Text>
          {session.status === 'cancelled' ? (
            <View style={{ flexDirection: 'row' }}>
              <Chip tone="warn" icon="close-circle-outline" label={session.note ?? 'Cancelled'} />
            </View>
          ) : session.status === 'subbed' && sub ? (
            <View style={{ flexDirection: 'row' }}>
              <Chip tone="mint" icon="swap-horizontal" label={`${sub.name} is subbing`} />
            </View>
          ) : null}
          {session.status !== 'cancelled' ? <ClassChangeNote classId={session.id} /> : null}
          {session.status === 'sub_needed' ? (
            <View style={{ flexDirection: 'row' }}>
              <Chip tone="warn" icon="swap-horizontal" label={isOwner ? 'Looking for a sub' : 'Might have a sub'} />
            </View>
          ) : null}
        </View>

        <View style={styles.facts}>
          <Fact icon="time-outline" title={timeRange(start, session.durationMin)} sub={`${session.durationMin} minutes`} />
          <Fact icon="location-outline" title={studio.name} sub={`${studio.address} · ${studio.neighborhood}`} />
        </View>

        {canPrep ? <ClassPrepPanel session={session} /> : null}

        {!canPrep ? (
          <Pressable
            onPress={() => router.push({ pathname: '/instructor/[id]', params: { id: instructor.id } })}
            style={styles.instructor}
            accessibilityRole="link"
            accessibilityLabel={`See ${instructor.name}'s profile`}>
            <Avatar name={instructor.name} size={48} uri={store.photoOf(instructor.id)} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="eyebrow" color="textSecondary">
                Your instructor
              </Text>
              <Text variant="heading">{instructor.name}</Text>
            </View>
            {isClient ? (
              <Button size="sm" kind={following ? 'soft' : 'primary'} label={following ? 'Following' : 'Follow'} onPress={() => toggleFollow(instructor)} />
            ) : (
              <Icon name="chevron-forward" size={18} color="textSecondary" />
            )}
          </Pressable>
        ) : null}

        {updates.length ? (
          <View style={{ gap: Spacing.sm, marginTop: Spacing.xl }}>
            {updates.map((u) => (
              <View key={u.id} style={styles.update}>
                <Icon name="megaphone" size={16} color="onPrimary" />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="smallStrong" style={{ color: Colors.onPrimary }}>
                    Update from {instructor.name.split(' ')[0]} · {relativeTime(u.createdAt)}
                  </Text>
                  <Text variant="body" style={{ color: Colors.onPrimary }}>
                    {u.body}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ gap: Spacing.sm, marginVertical: Spacing.xl }}>
          <Text variant="eyebrow" color="textSecondary">
            What to expect
          </Text>
          <Text variant="body">
            {session.description ?? `${instructor.name.split(' ')[0]} hasn't added a description yet. Slide into their DMs if you have questions.`}
          </Text>
        </View>

        {session.playlistUrl || recipe ? (
          <View style={{ gap: Spacing.md, marginBottom: Spacing.xl }}>
            <Text variant="eyebrow" color="textSecondary">
              Extras
            </Text>
            {session.playlistUrl ? (
              <Button
                kind="outline"
                icon={linkButton(session.playlistUrl, 'playlist').icon}
                label={
                  linkButton(session.playlistUrl, 'playlist').label === 'Open playlist'
                    ? 'The class playlist'
                    : linkButton(session.playlistUrl, 'playlist').label
                }
                onPress={() => Linking.openURL(session.playlistUrl!)}
                style={{ alignSelf: 'flex-start' }}
              />
            ) : null}
            {recipe ? <PostCard post={recipe} /> : null}
          </View>
        ) : null}

        {/* After the class: clients who took it can rate it; the instructor who taught it sees the reviews. */}
        {isClient && store.classesTaken().some((c) => c.id === session.id) ? <MyClassReview cls={session} /> : null}
        {started && (isOwner || isCovering) ? (
          <View style={{ marginBottom: Spacing.xl }}>
            <ClassReviews cls={session} />
          </View>
        ) : null}

        {isClient ? <ClassActions session={session} size="md" /> : null}
        {isOwner && !started ? <InstructorClassActions session={session} align="start" /> : null}

        {isClient ? (
          <Text variant="small" color="textSecondary" style={{ marginTop: Spacing.lg }}>
            Booking, payment and late cancel fees are handled by where you book, not by Zomi.
          </Text>
        ) : null}
      </Screen>
    </>
  );
}

/** The client's own review of a class they took, or a button to leave one. */
function MyClassReview({ cls }: { cls: ClassSession }) {
  const store = useStore();
  const [open, setOpen] = useState(false);
  const mine = store.myReview(cls.id);
  const teacher = store.instructor(cls.subInstructorId ?? cls.instructorId);
  return (
    <Card tone="gray" style={{ gap: Spacing.sm, marginBottom: Spacing.xl }}>
      <Text variant="eyebrow" color="primary">
        Your review
      </Text>
      {mine ? (
        <>
          {mine.rating ? <Stars value={mine.rating} size={18} /> : null}
          {mine.comment ? <Text variant="body">{mine.comment}</Text> : null}
          <Text variant="small" color="textSecondary">
            Only {teacher?.name.split(' ')[0] ?? 'your instructor'} sees this.
          </Text>
          <Button size="sm" kind="outline" icon="create-outline" label="Edit" onPress={() => setOpen(true)} style={{ alignSelf: 'flex-start' }} />
        </>
      ) : (
        <>
          <Text variant="body">How was it? Leave stars, a note for {teacher?.name.split(' ')[0] ?? 'your instructor'}, or both.</Text>
          <Button size="sm" icon="star-outline" label="Rate this class" onPress={() => setOpen(true)} style={{ alignSelf: 'flex-start' }} />
        </>
      )}
      <RateSheet cls={cls} open={open} onClose={() => setOpen(false)} />
    </Card>
  );
}

function Fact({ icon, title, sub }: { icon: React.ComponentProps<typeof Icon>['name']; title: string; sub: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={18} color="primary" />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="small" color="textSecondary">
          {sub}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  update: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start', backgroundColor: Colors.primary, borderRadius: 4, padding: Spacing.md },
  facts: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: Colors.border },
  fact: {
    flexDirection: 'row',
    gap: Spacing.md,
    alignItems: 'flex-start',
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  instructor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
});
