import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { dayLabel, relativeTime, timeLabel } from '@/lib/dates';
import { clientName } from '@/lib/names';
import { useStore } from '@/lib/store';
import { useToast } from '@/lib/toast';
import type { ClassSession, Review } from '@/lib/types';

import { SafetyMenu } from './safety-menu';
import { Avatar, Button, Card, Field, Icon, Text } from './ui';

const LABELS = ['', 'Not for me', 'It was okay', 'Good class', 'Really good', 'Loved it'];

/** Five stars. Tappable when `onChange` is given; tapping the current star again clears it. */
export function Stars({ value, onChange, size = 22 }: { value?: number; onChange?: (n: number | undefined) => void; size?: number }) {
  return (
    <View
      style={{ flexDirection: 'row', gap: onChange ? 6 : 2 }}
      accessibilityRole={onChange ? 'adjustable' : 'image'}
      accessibilityLabel={value ? `${value} out of 5 stars` : 'No stars'}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = !!value && n <= value;
        const star = <Icon name={on ? 'star' : 'star-outline'} size={size} color={on ? 'primary' : 'textMuted'} />;
        if (!onChange) return <View key={n}>{star}</View>;
        return (
          <Pressable
            key={n}
            onPress={() => onChange(value === n ? undefined : n)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}>
            {star}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Average stars and how many people rated, e.g. ★ 4.7 · 3 reviews. */
export function RatingSummary({ reviews, compact }: { reviews: Review[]; compact?: boolean }) {
  const rated = reviews.filter((r) => r.rating);
  const avg = rated.length ? rated.reduce((n, r) => n + (r.rating ?? 0), 0) / rated.length : 0;
  if (!reviews.length) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name="star" size={compact ? 14 : 18} color="primary" />
      <Text variant={compact ? 'smallStrong' : 'bodyStrong'}>{rated.length ? avg.toFixed(1) : 'No stars'}</Text>
      <Text variant="small" color="textSecondary">
        · {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
      </Text>
    </View>
  );
}

/** Rate a class: up to 5 stars and/or a comment, both optional, only the instructor sees it. */
export function RateSheet({ cls, open, initialRating, onClose }: { cls: ClassSession; open: boolean; initialRating?: number; onClose: () => void }) {
  const store = useStore();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const existing = store.myReview(cls.id);
  const teacher = store.instructor(cls.subInstructorId ?? cls.instructorId);
  const first = teacher?.name.split(' ')[0] ?? 'your instructor';
  const [rating, setRating] = useState<number | undefined>(existing?.rating);
  const [comment, setComment] = useState(existing?.comment ?? '');

  useEffect(() => {
    if (!open) return;
    setRating(initialRating ?? existing?.rating);
    setComment(existing?.comment ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const canSave = !!rating || comment.trim().length > 0;

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm }]}>
        <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
          <Text variant="eyebrow" color="primary">
            {dayLabel(new Date(cls.startsAt))} · {timeLabel(new Date(cls.startsAt))}
          </Text>
          <Text variant="title">How was {cls.title}?</Text>
          <View style={{ alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.md }}>
            <Stars value={rating} onChange={setRating} size={36} />
            <Text variant="small" color="textSecondary">
              {rating ? LABELS[rating] : 'Stars are optional'}
            </Text>
          </View>
          <Field
            label={`Anything for ${first}?`}
            value={comment}
            onChangeText={setComment}
            placeholder="Loved the playlist, a little fast on the footwork, more of that ab series please…"
            multiline
            maxLength={1000}
            style={{ minHeight: 96, paddingTop: 12, textAlignVertical: 'top' }}
            hint={`Optional. Only ${first} sees your review, with your first name and last initial.`}
          />
          <View style={styles.buttons}>
            <Button kind="outline" label="Cancel" onPress={onClose} style={{ flex: 1 }} />
            <Button
              label={existing ? 'Save' : 'Send'}
              disabled={!canSave}
              onPress={() => {
                store.saveReview(cls.id, { rating, comment });
                toast(existing ? 'Review updated.' : `Thanks! ${first} will see it.`);
                onClose();
              }}
              style={{ flex: 1 }}
            />
          </View>
          {existing ? (
            <Text
              variant="smallStrong"
              color="blushDeep"
              align="center"
              accessibilityRole="button"
              onPress={() => {
                store.deleteReview(cls.id);
                toast('Review deleted.');
                onClose();
              }}>
              Delete my review
            </Text>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** "How was …?" on Home: the most recent class you took in the last 3 days that you haven't rated. */
export function RateLastClass() {
  const store = useStore();
  const [open, setOpen] = useState(false);
  const [preset, setPreset] = useState<number>();
  const cls = store.classesTaken().find((c) => Date.now() - new Date(c.startsAt).getTime() < 3 * 86400000 && !store.myReview(c.id));
  const hideKey = cls ? `rate-${cls.id}` : '';
  if (!cls || store.dismissedTips.has(hideKey)) return null;
  const teacher = store.instructor(cls.subInstructorId ?? cls.instructorId);
  return (
    <Card tone="gray" style={styles.prompt}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="eyebrow" color="primary">
            {relativeTime(cls.startsAt)} with {teacher?.name.split(' ')[0] ?? 'your instructor'}
          </Text>
          <Text variant="heading">How was {cls.title}?</Text>
        </View>
        <Pressable onPress={() => store.dismissTip(hideKey)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Not now">
          <Icon name="close" size={18} color="textSecondary" />
        </Pressable>
      </View>
      <Stars
        value={undefined}
        size={30}
        onChange={(n) => {
          setPreset(n);
          setOpen(true);
        }}
      />
      <Text
        variant="smallStrong"
        color="primary"
        accessibilityRole="button"
        onPress={() => {
          setPreset(undefined);
          setOpen(true);
        }}>
        Or just leave a comment ›
      </Text>
      <RateSheet cls={cls} open={open} initialRating={preset} onClose={() => setOpen(false)} />
    </Card>
  );
}

/** A client's recent classes with their rating, or a Rate button. For My classes. */
export function RecentClasses() {
  const store = useStore();
  const [rating, setRating] = useState<ClassSession | null>(null);
  const taken = store.classesTaken().slice(0, 8);
  if (!taken.length) return null;
  return (
    <View style={{ gap: Spacing.sm, marginBottom: Spacing.xl }}>
      {taken.map((c) => {
        const mine = store.myReview(c.id);
        const teacher = store.instructor(c.subInstructorId ?? c.instructorId);
        return (
          <Pressable
            key={c.id}
            onPress={() => setRating(c)}
            style={styles.recent}
            accessibilityRole="button"
            accessibilityLabel={`${c.title}, ${mine ? 'edit your review' : 'rate this class'}`}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{c.title}</Text>
              <Text variant="small" color="textSecondary">
                {dayLabel(new Date(c.startsAt))} · {teacher?.name ?? 'Instructor'}
              </Text>
            </View>
            {mine ? (
              mine.rating ? (
                <Stars value={mine.rating} size={14} />
              ) : (
                <Text variant="smallStrong" color="textSecondary">
                  Commented
                </Text>
              )
            ) : (
              <Text variant="smallStrong" color="primary">
                Rate ›
              </Text>
            )}
          </Pressable>
        );
      })}
      {rating ? <RateSheet cls={rating} open onClose={() => setRating(null)} /> : null}
    </View>
  );
}

/** For instructors on a class page: the average and every review, newest first. */
export function ClassReviews({ cls }: { cls: ClassSession }) {
  const store = useStore();
  const reviews = store.reviewsFor(cls.id);
  return (
    <View style={{ gap: Spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="heading">Reviews</Text>
        <RatingSummary reviews={reviews} />
      </View>
      {reviews.length ? (
        reviews.map((r) => {
          const name = clientName(store.clients.find((c) => c.id === r.clientId)?.name ?? store.nameOf(r.clientId) ?? 'A regular');
          return (
            <View key={r.id} style={styles.review}>
              <Avatar name={name} size={36} uri={store.photoOf(r.clientId)} />
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
                  <Text
                    variant="bodyStrong"
                    onPress={
                      store.clients.some((c) => c.id === r.clientId) ? () => router.push({ pathname: '/client/[id]', params: { id: r.clientId } }) : undefined
                    }>
                    {name}
                  </Text>
                  <Text variant="small" color="textSecondary" style={{ flex: 1 }}>
                    {relativeTime(r.updatedAt)}
                  </Text>
                  <SafetyMenu targetType="review" targetId={r.id} personId={r.clientId} personName={name} size={16} />
                </View>
                {r.rating ? <Stars value={r.rating} size={14} /> : null}
                {r.comment ? <Text variant="body">{r.comment}</Text> : null}
              </View>
            </View>
          );
        })
      ) : (
        <Text variant="small" color="textSecondary">
          No reviews yet. People who took this class can rate it and leave you a note. Only you see them.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(28, 26, 34, 0.35)' },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radius.lg * 2,
    borderTopRightRadius: Radius.lg * 2,
    paddingTop: Spacing.xl,
    maxHeight: '90%',
  },
  inner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.xl, gap: Spacing.md },
  buttons: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  prompt: { gap: Spacing.md, marginBottom: Spacing.xl },
  recent: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  review: { flexDirection: 'row', gap: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
});
