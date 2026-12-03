import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Icon, Text, type IconName } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useSetupFlags } from '@/lib/setup';
import { useStore } from '@/lib/store';

type Step = { key: string; icon: IconName; title: string; short: string; why: string; done: boolean; href: Href; optional?: boolean };

/**
 * "Get set up": a short checklist on Home. One step is highlighted at a time;
 * tap another chip to read its instruction. Hides itself once every step is done.
 */
export function SetupGuide() {
  const store = useStore();
  const { profile, birthday } = useAuth();
  const { flags, loaded, set } = useSetupFlags(store.meId);
  // Real accounts only: the preview's sample people are already set up.
  if (!store.live || !loaded || flags.hidden || store.loading) return null;

  const me = store.meId;
  const steps: Step[] =
    store.role === 'instructor'
      ? [
          {
            key: 'class',
            icon: 'calendar-outline',
            title: 'Add your first class',
            short: 'First class',
            why: 'Pick the studio, day and time. Make it weekly and you never have to post it again.',
            done: store.classes.some((c) => c.instructorId === me),
            href: '/schedule/new',
          },
          {
            key: 'photo',
            icon: 'camera-outline',
            title: 'Add a profile photo',
            short: 'Photo',
            why: 'Your face is your brand. People look for you before class.',
            done: !!store.photoOf(me),
            href: '/profile/edit',
          },
          {
            key: 'socials',
            icon: 'logo-instagram',
            title: 'Add your Instagram or TikTok',
            short: 'Socials',
            why: 'So people can find you and check your vibe before class.',
            done: !!(profile?.instagram_handle || profile?.tiktok_handle || store.instructor(me)?.instagram || store.instructor(me)?.tiktok),
            href: '/profile/edit',
          },
          {
            key: 'post',
            icon: 'create-outline',
            title: 'Make your first post',
            short: 'First post',
            why: 'A hello, a playlist or your go-to smoothie. It gives new followers something to see.',
            done: store.posts.some((p) => p.instructorId === me),
            href: '/post/new',
          },
          {
            key: 'qr',
            icon: 'qr-code-outline',
            title: 'Open your QR code',
            short: 'QR code',
            why: 'Show it at the end of class. One scan and they follow you.',
            done: !!flags.openedQr || store.clients.length > 0,
            href: '/qr',
          },
        ]
      : [
          {
            key: 'follow',
            icon: 'heart-outline',
            title: 'Follow your first instructor',
            short: 'Follow',
            why: 'Search by name or studio, or scan their QR code after class.',
            done: store.following.size > 0,
            href: '/discover',
          },
          {
            key: 'book',
            icon: 'checkmark-circle-outline',
            title: 'Mark a class you’re going to',
            short: 'Book a class',
            why: 'Tap Booked it on any class. It lands in Your schedule on Home.',
            done: store.booked.size > 0 || store.attendance.some((a) => a.clientId === me),
            href: '/discover',
          },
          {
            key: 'photo',
            icon: 'camera-outline',
            title: 'Add a profile photo',
            short: 'Photo',
            why: 'So your instructors can put a face to your name.',
            done: !!store.photoOf(me),
            href: '/profile/edit',
            optional: true,
          },
          {
            key: 'birthday',
            icon: 'gift-outline',
            title: 'Share your birthday',
            short: 'Birthday',
            why: 'Optional. Your instructors get a heads up so they can celebrate you.',
            done: !!flags.birthdayDecided || !!birthday,
            href: '/settings/birthday',
            optional: true,
          },
        ];

  return <SetupGuideCard steps={steps} onHide={() => set('hidden')} />;
}

function SetupGuideCard({ steps, onHide }: { steps: Step[]; onHide: () => void }) {
  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;
  const nextKey = steps.find((s) => !s.done)?.key ?? steps[0]?.key;
  const [selectedKey, setSelectedKey] = useState(nextKey);

  // When the next incomplete step changes (they finished one), follow it.
  useEffect(() => {
    if (nextKey) setSelectedKey(nextKey);
  }, [nextKey]);

  // Finished everything — tuck the checklist away without an extra tap.
  const hidRef = useRef(false);
  useEffect(() => {
    if (!allDone || hidRef.current) return;
    hidRef.current = true;
    onHide();
  }, [allDone, onHide]);

  const selected = steps.find((s) => s.key === selectedKey) ?? steps[0];
  if (allDone) return null;

  return (
    <Card tone="gray" style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="eyebrow" color="primary">
            Get set up
          </Text>
          <Text variant="heading">
            {doneCount} of {steps.length} done
          </Text>
        </View>
        <Pressable onPress={onHide} hitSlop={10} accessibilityRole="button" accessibilityLabel="Hide the setup checklist">
          <Text variant="smallStrong" color="textSecondary">
            Hide
          </Text>
        </Pressable>
      </View>
      <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: steps.length, now: doneCount }}>
        <View style={[styles.fill, { width: `${(doneCount / steps.length) * 100}%` }]} />
      </View>

      <View style={styles.row}>
        {steps.map((s, i) => {
          const active = s.key === selected?.key;
          return (
            <Pressable
              key={s.key}
              onPress={() => setSelectedKey(s.key)}
              style={[styles.chip, !active && styles.chipIconOnly, s.done && styles.chipDone, active && styles.chipActive, i % 2 === 1 && styles.chipStagger]}
              accessibilityRole="button"
              accessibilityState={{ selected: active, checked: s.done }}
              accessibilityLabel={`${s.title}${s.optional ? ', optional' : ''}${s.done ? ', done' : ''}`}>
              <View style={[styles.check, s.done && styles.checkDone, active && !s.done && styles.checkActive]}>
                {s.done ? <Icon name="checkmark" size={12} color="onPrimary" /> : <Icon name={s.icon} size={12} color="primary" />}
              </View>
              {active ? (
                <Text variant="smallStrong" color="primaryDeep" numberOfLines={1}>
                  {s.short}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {selected ? (
        <View style={styles.detail}>
          <Text variant="bodyStrong">{selected.title}</Text>
          <Text variant="small" color="textSecondary">
            {selected.why}
          </Text>
          {!selected.done ? (
            <Button size="sm" label="Do this" onPress={() => router.push(selected.href)} style={{ alignSelf: 'flex-start', marginTop: Spacing.xs }} />
          ) : (
            <Text variant="smallStrong" color="mintDeep">
              Done
            </Text>
          )}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.sm, marginBottom: Spacing.xl },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  track: { height: 6, borderRadius: 3, backgroundColor: Colors.surfaceStrong, overflow: 'hidden', marginBottom: Spacing.xs },
  fill: { height: 6, borderRadius: 3, backgroundColor: Colors.primary },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: Radius.pill,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    maxWidth: '48%',
  },
  chipIconOnly: {
    paddingHorizontal: 8,
    maxWidth: undefined,
  },
  chipDone: { backgroundColor: Colors.surface, borderColor: Colors.surface },
  chipActive: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  chipStagger: { marginTop: Spacing.md },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primarySoft,
  },
  checkDone: { backgroundColor: Colors.primary },
  checkActive: { backgroundColor: Colors.background },
  detail: {
    gap: 4,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
});
