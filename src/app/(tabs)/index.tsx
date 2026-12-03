import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { DayAgenda } from '@/components/agenda-day';
import { ClassCard, InstructorRow, PostCard } from '@/components/cards';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { MyClassesPanel } from '@/components/my-classes';
import { PostIdeaCard } from '@/components/post-idea-card';
import { PreviewSwitch } from '@/components/preview-switch';
import { MyInvites } from '@/components/events';
import { HeadsUp, NotificationBell } from '@/components/notifications';
import { RateLastClass } from '@/components/reviews';
import { SetupGuide } from '@/components/setup-guide';
import { StoryTray } from '@/components/stories';
import { Screen } from '@/components/screen';
import { Avatar, Button, Card, EmptyState, Icon, SectionHeader, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { addDays, dayLabel, isSameDay, shortDay, startOfDay, timeLabel } from '@/lib/dates';
import { useAuth } from '@/lib/auth';
import { getCalendarSelectedDay, setCalendarSelectedDay } from '@/lib/calendar-selection';
import { useMe } from '@/lib/me';
import { useStore } from '@/lib/store';
import { useToast } from '@/lib/toast';
import { greetName } from '@/lib/names';
import { weekLine } from '@/lib/week-lines';
import { Tip } from '@/components/tip';

export default function HomeScreen() {
  const { role, tourPending, setTourPending } = useStore();
  // Just signed up: show the welcome tour once.
  useEffect(() => {
    if (!tourPending) return;
    setTourPending(false);
    router.push('/tour');
  }, [tourPending, setTourPending]);
  return role === 'instructor' ? <InstructorWeek /> : <ClientHome />;
}

function todayEyebrow() {
  return new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase();
}

/* ---------- Day picker: underlined text tabs ---------- */

function DayTabs({ selected, onSelect, counts }: { selected: Date; onSelect: (d: Date) => void; counts: number[] }) {
  const today = startOfDay(new Date());
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dayTabs} contentContainerStyle={{ gap: Spacing.xl }}>
      {Array.from({ length: 7 }, (_, i) => {
        const d = addDays(today, i);
        const active = isSameDay(d, selected);
        const busy = counts[i] > 0;
        return (
          <Pressable
            key={i}
            onPress={() => onSelect(d)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${dayLabel(d)}, ${counts[i]} classes`}
            style={[styles.dayTab, active && styles.dayTabActive]}>
            <Text variant={active ? 'bodyStrong' : 'body'} color={active ? 'text' : 'textSecondary'}>
              {i === 0 ? 'Today' : `${shortDay(d)} ${d.getDate()}`}
            </Text>
            {/* A dot under days when your people are teaching */}
            <View style={[styles.dayDot, { opacity: busy ? 1 : 0 }]} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/* ---------- Client home ---------- */

function ClientHome() {
  const store = useStore();
  const me = useMe();
  const firstName = greetName(me.name);
  const [day, setDay] = useState(() => startOfDay(new Date()));
  const [view, setView] = useState<'week' | 'mine'>('week');

  const followedClasses = useMemo(() => store.classes.filter((c) => store.following.has(c.instructorId)), [store.classes, store.following]);

  const counts = useMemo(() => {
    const today = startOfDay(new Date());
    return Array.from({ length: 7 }, (_, i) => followedClasses.filter((c) => isSameDay(new Date(c.startsAt), addDays(today, i))).length);
  }, [followedClasses]);

  const dayClasses = followedClasses.filter((c) => isSameDay(new Date(c.startsAt), day));
  const today = counts[0];
  const suggestions = store.instructors.filter((i) => !store.following.has(i.id)).slice(0, 3);
  const followingCount = store.following.size;
  const auth = useAuth();
  const hasBirthday = !auth.demo && auth.session ? !!auth.birthday : !!store.clients.find((c) => c.id === 'me')?.birthday;
  const needsBirthday = !hasBirthday && !store.dismissedTips.has('birthday-nudge');
  const toast = useToast();
  const latestUpdate = (classId: string) => store.classUpdates.find((u) => u.classId === classId);
  const openSpots = store.spotOffers
    .filter((o) => o.status === 'open' && o.fromClientId !== store.meId && !store.booked.has(o.classId))
    .map((o) => ({ offer: o, cls: store.classes.find((c) => c.id === o.classId) }))
    .filter(
      (x): x is { offer: (typeof store.spotOffers)[number]; cls: NonNullable<typeof x.cls> } =>
        !!x.cls && new Date(x.cls.startsAt) > new Date() && (store.following.has(x.cls.instructorId) || store.waitlist.has(x.cls.id)),
    );
  const now = new Date();
  const myWeek = store.classes
    .filter(
      (c) =>
        store.booked.has(c.id) &&
        c.status !== 'cancelled' &&
        new Date(c.startsAt).getTime() + c.durationMin * 60000 > now.getTime() &&
        new Date(c.startsAt) < addDays(startOfDay(now), 7),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const feedPosts = store.posts
    .filter((p) => store.following.has(p.instructorId))
    .sort((x, y) => y.createdAt.localeCompare(x.createdAt))
    .slice(0, 30);

  return (
    <Screen
      eyebrow={todayEyebrow()}
      title="Where we sweating today?"
      subtitle={
        followingCount === 0
          ? `Hiii ${firstName}! Follow a few instructors and their classes will show up right here.`
          : today
            ? `Hiii ${firstName}! ${today === 1 ? 'One of your people is' : `${today} of your people are`} teaching today.`
            : `Hiii ${firstName}! Here's where your people are teaching this week.`
      }
      right={<NotificationBell />}>
      <PreviewSwitch />
      <StoryTray />
      <HeadsUp />
      <MyInvites />
      <RateLastClass />
      <SetupGuide />
      <View style={styles.segment}>
        {(['week', 'mine'] as const).map((v) => (
          <Pressable
            key={v}
            onPress={() => setView(v)}
            accessibilityRole="tab"
            accessibilityState={{ selected: view === v }}
            style={[styles.segmentItem, view === v && styles.segmentActive]}>
            <Text variant="smallStrong" color={view === v ? 'primaryDeep' : 'textSecondary'}>
              {v === 'week' ? 'This week' : 'My classes'}
            </Text>
          </Pressable>
        ))}
      </View>
      {view === 'mine' ? (
        <MyClassesPanel />
      ) : (
        <>
          <Tip id="tip-schedule" text="This is your schedule. Booked a class somewhere? Tap “Booked it” on it and it lands here." />
          <Card tone="purple" style={{ gap: Spacing.md, marginBottom: Spacing.xl }}>
            <View style={styles.inline}>
              <Icon name="checkmark-circle" size={18} color="primary" />
              <Text variant="eyebrow" color="primary">
                Your schedule{myWeek.length ? ` · ${myWeek.length} this week` : ''}
              </Text>
            </View>
            {myWeek.length ? (
              myWeek.map((c) => {
                const start = new Date(c.startsAt);
                const who = store.instructor(c.instructorId);
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => router.push({ pathname: '/class/[id]', params: { id: c.id } })}
                    accessibilityRole="link"
                    accessibilityLabel={`${c.title}, ${dayLabel(start)} at ${timeLabel(start)}`}
                    style={styles.weekRow}>
                    <View style={{ width: 92 }}>
                      <Text variant="smallStrong" color="primaryDeep">
                        {dayLabel(start) === 'Today' || dayLabel(start) === 'Tomorrow' ? dayLabel(start) : shortDay(start)}
                      </Text>
                      <Text variant="small" color="textSecondary">
                        {timeLabel(start)}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong">{c.title}</Text>
                      <Text variant="small" color="textSecondary">
                        {who ? `with ${who.name.split(' ')[0]} · ` : ''}
                        {store.studio(c.studioId)?.name}
                      </Text>
                      {latestUpdate(c.id) ? (
                        <View style={styles.update}>
                          <Icon name="megaphone" size={14} color="onPrimary" />
                          <Text variant="small" style={{ flex: 1, color: Colors.onPrimary }} numberOfLines={3}>
                            {who?.name.split(' ')[0]}: {latestUpdate(c.id)!.body}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Icon name="chevron-forward" size={16} color="textSecondary" />
                  </Pressable>
                );
              })
            ) : (
              <Text variant="small" color="textSecondary">
                Nothing on your schedule yet. Booked a class? Tap &quot;Booked it&quot; on it below and it shows up here.
              </Text>
            )}
          </Card>

          {followingCount === 0 ? (
            <>
              <Tip id="tip-follow" text="Start here. Find the instructors you take class with and follow them." pointer="none" />
              <EmptyState
                icon="heart-outline"
                title="Your feed is empty (for now)"
                body="Follow your favorite instructors and every class they teach, at every studio, shows up here."
              />
              <Pressable
                onPress={() => router.push('/discover')}
                style={styles.findButton}
                accessibilityRole="button"
                accessibilityLabel="Find instructors to follow">
                <Icon name="search" size={18} color="textSecondary" />
                <Text variant="body" color="textSecondary" style={{ flex: 1 }}>
                  Find instructors to follow
                </Text>
                <Icon name="arrow-forward" size={18} color="primary" />
              </Pressable>
              {suggestions.length ? (
                <>
                  <SectionHeader title="Start with these" action="See all" onAction={() => router.push('/discover')} />
                  {suggestions.map((i) => (
                    <InstructorRow key={i.id} instructor={i} />
                  ))}
                </>
              ) : null}
            </>
          ) : (
            <>
              {openSpots.length ? (
                <Card tone="gray" style={{ gap: Spacing.md, marginBottom: Spacing.xl }}>
                  <View style={styles.inline}>
                    <Icon name="sparkles" size={18} color="primary" />
                    <Text variant="eyebrow" color="primary">
                      Open spots · {openSpots.length}
                    </Text>
                  </View>
                  {openSpots.map(({ offer, cls }) => {
                    const start = new Date(cls.startsAt);
                    return (
                      <View key={offer.id} style={styles.inline}>
                        <Pressable
                          style={{ flex: 1 }}
                          onPress={() => router.push({ pathname: '/class/[id]', params: { id: cls.id } })}
                          accessibilityRole="link">
                          <Text variant="bodyStrong">{cls.title}</Text>
                          <Text variant="small" color="textSecondary">
                            {dayLabel(start)} {timeLabel(start)} · {offer.fromName} can&apos;t make it
                          </Text>
                        </Pressable>
                        <Button
                          size="sm"
                          label="Claim it"
                          onPress={() => {
                            store.claimSpot(offer.id);
                            toast(`It's yours! ${offer.fromName} will move the booking to your name.`);
                          }}
                        />
                      </View>
                    );
                  })}
                </Card>
              ) : null}
              <SectionHeader title={`What your people are teaching · ${followingCount}`} action="Find more" onAction={() => router.push('/discover')} />
              <DayTabs selected={day} onSelect={setDay} counts={counts} />
              <Tip
                id="tip-book"
                text="“Book it” opens the studio’s app, Mindbody or ClassPass. Tap a class to see the details."
                style={{ marginTop: Spacing.md }}
              />
              <View style={{ marginBottom: Spacing.xxl }}>
                {dayClasses.length ? (
                  dayClasses.map((c) => <ClassCard key={c.id} session={c} />)
                ) : (
                  <EmptyState
                    icon="cafe-outline"
                    title="Rest day energy"
                    body="None of your people are teaching that day. Pick another day or find someone new."
                  />
                )}
              </View>

              {/* The feed lives here now: the latest from everyone they follow. */}
              <SectionHeader title="From your faves" />
              {feedPosts.length ? (
                <View style={{ marginBottom: Spacing.xxl }}>
                  {feedPosts.map((p) => (
                    <PostCard key={p.id} post={p} showAuthor />
                  ))}
                </View>
              ) : (
                <Text variant="small" color="textSecondary" style={{ marginBottom: Spacing.xxl }}>
                  When your instructors post a playlist, recipe or update, it shows up here.
                </Text>
              )}

              {needsBirthday ? (
                <Card tone="gray" style={{ gap: Spacing.sm, marginBottom: Spacing.xxl }}>
                  <View style={styles.inline}>
                    <Icon name="gift-outline" size={18} color="primary" />
                    <Text variant="eyebrow" color="primary">
                      Share your birthday?
                    </Text>
                  </View>
                  <Text variant="small" color="textSecondary">
                    Only if you want to. Instructors you follow can wish you a happy birthday. Month and day only.
                  </Text>
                  <View style={[styles.inline, { marginTop: 4 }]}>
                    <Button size="sm" label="Choose" onPress={() => router.push('/settings/birthday')} />
                    <Button size="sm" kind="ghost" label="Not now" onPress={() => store.dismissTip('birthday-nudge')} />
                  </View>
                </Card>
              ) : null}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

/* ---------- Instructor week ---------- */

/** Mon-first short labels for the compact week strip. */
const WEEK_DAY_LABELS = ['M', 'Tu', 'W', 'Th', 'F', 'Sa', 'Su'] as const;

function weekRangeLabel(start: Date) {
  const end = addDays(start, 6);
  const sameMonth = start.getMonth() === end.getMonth();
  return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString('en-US', sameMonth ? { day: 'numeric' } : { month: 'short', day: 'numeric' })}`;
}

/** Compact “Your week” calendar: range between arrows, Today, and a 7-day strip. */
function WeekCalendar({
  week,
  start,
  selected,
  counts,
  onChangeWeek,
  onSelectDay,
  onToday,
}: {
  week: number;
  start: Date;
  selected: Date;
  counts: number[];
  onChangeWeek: (w: number) => void;
  onSelectDay: (d: Date) => void;
  onToday: () => void;
}) {
  const itemCount = counts.reduce((sum, n) => sum + n, 0);
  const range = weekRangeLabel(start);
  const canBack = week > -12;
  const canForward = week < 52;
  const today = startOfDay(new Date());
  const showToday = week !== 0 || !isSameDay(selected, today);

  return (
    <View style={styles.weekCal}>
      <View style={styles.weekCalHead}>
        <View style={styles.weekCalTitleRow}>
          <Text variant="heading">Your week</Text>
          <Text variant="small" color="textSecondary">
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </Text>
        </View>
        {showToday ? (
          <Pressable onPress={onToday} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go to today">
            <Text variant="smallStrong" color="primary">
              Today
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.weekNav}>
        <Pressable
          onPress={() => canBack && onChangeWeek(week - 1)}
          disabled={!canBack}
          hitSlop={12}
          style={styles.weekArrow}
          accessibilityRole="button"
          accessibilityLabel="Previous week">
          <Icon name="chevron-back" size={18} color={canBack ? 'primary' : 'border'} />
        </Pressable>
        <Text variant="smallStrong" style={styles.weekRange} accessibilityLabel={range}>
          {range}
        </Text>
        <Pressable
          onPress={() => canForward && onChangeWeek(week + 1)}
          disabled={!canForward}
          hitSlop={12}
          style={styles.weekArrow}
          accessibilityRole="button"
          accessibilityLabel="Next week">
          <Icon name="chevron-forward" size={18} color={canForward ? 'primary' : 'border'} />
        </Pressable>
      </View>

      <View style={styles.weekDays} accessibilityRole="tablist">
        {WEEK_DAY_LABELS.map((label, i) => {
          const d = addDays(start, i);
          const active = isSameDay(d, selected);
          const count = counts[i] ?? 0;
          const dots = Math.min(count, 3);
          return (
            <Pressable
              key={i}
              onPress={() => onSelectDay(d)}
              style={styles.weekDay}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${dayLabel(d)}, ${count} ${count === 1 ? 'item' : 'items'}`}>
              <Text variant="caption" color={active ? 'primary' : 'textSecondary'}>
                {label}
              </Text>
              <View style={[styles.weekDayNum, active && styles.weekDayNumSel, !active && isSameDay(d, today) && styles.weekDayNumToday]}>
                <Text variant="smallStrong" color={active ? 'onPrimary' : 'text'}>
                  {d.getDate()}
                </Text>
              </View>
              <View style={styles.weekDots}>
                {Array.from({ length: 3 }, (_, di) => (
                  <View key={di} style={[styles.weekDot, { opacity: di < dots ? 1 : 0 }]} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function InstructorWeek() {
  const store = useStore();
  const fallback = useMe();
  // On a real account the instructor's own record arrives with the first data load, a moment after
  // sign in. Until then (or if that load fails) use the signed-in profile so the screen still draws.
  const me = store.instructor(store.meId) ?? { id: store.meId, name: fallback.name };
  const today = startOfDay(new Date());
  // Calendar weeks, Monday to Sunday. 0 is this week, 1 next week, -1 last week.
  const [week, setWeek] = useState(0);
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()));
  const thisMonday = addDays(today, -((today.getDay() + 6) % 7));
  const weekStart = addDays(thisMonday, week * 7);
  const weekEnd = addDays(weekStart, 7);

  const selectDay = (d: Date) => {
    const day = startOfDay(d);
    setSelectedDay(day);
    setCalendarSelectedDay(day);
  };

  const goToWeek = (w: number) => {
    setWeek(w);
    selectDay(w === 0 ? today : addDays(thisMonday, w * 7));
  };
  const goToToday = () => {
    setWeek(0);
    selectDay(today);
  };

  // Keep Create menu date in sync, and jump to a day after creating a class/event.
  useEffect(() => {
    setCalendarSelectedDay(selectedDay);
  }, [selectedDay]);

  useFocusEffect(
    useCallback(() => {
      const shared = getCalendarSelectedDay();
      if (!shared) return;
      setSelectedDay((prev) => {
        if (isSameDay(shared, prev)) return prev;
        const now = startOfDay(new Date());
        const monday = addDays(now, -((now.getDay() + 6) % 7));
        const itemMonday = addDays(shared, -((shared.getDay() + 6) % 7));
        const targetWeek = Math.round((itemMonday.getTime() - monday.getTime()) / (7 * 86400000));
        if (targetWeek >= -12 && targetWeek <= 52) setWeek(targetWeek);
        return shared;
      });
    }, []),
  );
  const inWindow = (iso: string, from: Date, to: Date) => new Date(iso) >= from && new Date(iso) < to;
  const allMine = store.classes.filter((c) => c.instructorId === me.id || c.subInstructorId === me.id);
  // My classes in the next 7 days (for the greeting), plus any I'm covering for someone else
  const mine = allMine.filter((c) => inWindow(c.startsAt, today, addDays(today, 7)));
  const weekClasses = allMine.filter((c) => inWindow(c.startsAt, weekStart, weekEnd));
  // Open asks, plus ones I said no to that still need a sub (so a mis-tap can be taken back)
  const asksForMe = store.subRequests.filter((r) => {
    if (r.toInstructorId !== me.id) return false;
    const cls = store.classes.find((c) => c.id === r.classId);
    // A class that already started can't be covered anymore.
    if (!cls || new Date(cls.startsAt).getTime() <= Date.now()) return false;
    if (r.status === 'pending') return true;
    return r.status === 'declined' && cls.status === 'sub_needed';
  });
  const toast = useToast();
  const [confirmAsk, setConfirmAsk] = useState<string | null>(null);
  const askToConfirm = confirmAsk ? store.subRequests.find((r) => r.id === confirmAsk) : undefined;
  const classToConfirm = askToConfirm ? store.classes.find((c) => c.id === askToConfirm.classId) : undefined;
  // Cancelled classes stay on the list (so they can be brought back) but don't count.
  const active = mine.filter((c) => c.status !== 'cancelled');
  const studiosThisWeek = new Set(active.map((c) => c.studioId)).size;
  // A new greeting line each time My Week opens.
  const [lineSeed] = useState(() => Math.random());
  // Before the first class/event/post, the page is just a stage with the + button.
  const hasAnyClass = allMine.length > 0;
  const myEvents = store.events.filter((e) => e.instructorId === me.id && !e.cancelled);
  const hasAnyEvent = myEvents.length > 0;
  const weekEvents = myEvents.filter((e) => inWindow(e.startsAt, weekStart, weekEnd));
  const allMyPosts = store.posts.filter((p) => p.instructorId === me.id);
  // Posts land in the week they were made in.
  const weekPosts = allMyPosts.filter((p) => inWindow(p.createdAt, weekStart, weekEnd)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const showWeeks = hasAnyClass || hasAnyEvent || allMyPosts.length > 0;
  const isPast = week < 0;

  const dayCounts = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart, i);
    return (
      weekClasses.filter((c) => isSameDay(new Date(c.startsAt), d)).length +
      weekEvents.filter((e) => isSameDay(new Date(e.startsAt), d)).length
    );
  });
  // Keep selection inside the visible week if state drifted (e.g. after midnight).
  const selectedInWeek = selectedDay >= weekStart && selectedDay < weekEnd;
  const effectiveSelected = selectedInWeek ? selectedDay : week === 0 ? today : weekStart;
  const selectedClasses = weekClasses.filter((c) => isSameDay(new Date(c.startsAt), effectiveSelected));
  const selectedEvents = weekEvents.filter((e) => isSameDay(new Date(e.startsAt), effectiveSelected));
  const weekHasItems = dayCounts.some((n) => n > 0);

  // Soonest class or event after the week you're looking at — for the jump button.
  const nextJump = (() => {
    const upcoming = [
      ...allMine
        .filter((c) => c.status !== 'cancelled' && new Date(c.startsAt) >= weekEnd)
        .map((c) => ({ kind: 'class' as const, at: c.startsAt })),
      ...myEvents.filter((e) => new Date(e.startsAt) >= weekEnd).map((e) => ({ kind: 'event' as const, at: e.startsAt })),
    ].sort((a, b) => a.at.localeCompare(b.at));
    const next = upcoming[0];
    if (!next) return null;
    const day = startOfDay(new Date(next.at));
    const itemMonday = addDays(day, -((day.getDay() + 6) % 7));
    const target = Math.round((itemMonday.getTime() - thisMonday.getTime()) / (7 * 86400000));
    if (target === week) return null;
    return { kind: next.kind, week: target };
  })();

  const firstName = greetName(me.name);

  return (
    <View style={{ flex: 1 }}>
      <Screen
        eyebrow={todayEyebrow()}
        eyebrowColor="primary"
        title={
          <>
            A good week starts with you
            <Text style={{ color: Colors.primary }}>.</Text>
          </>
        }
        subtitle={weekLine(
          {
            name: firstName,
            classes: active.length,
            studios: studiosThisWeek,
            studioName: store.studio(active[0]?.studioId ?? '')?.name,
          },
          lineSeed,
        )}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.xs }}>
            <Pressable
              onPress={() => router.push('/qr')}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel="My QR code"
              hitSlop={8}>
              <Icon name="qr-code-outline" size={20} color="primary" />
            </Pressable>
            <NotificationBell bare />
          </View>
        }>
        <PreviewSwitch />
        <SetupGuide />
        <Tip id="tip-qr" text="Tap My QR (top right) and flash it after class. One scan and they’re following you." pointer="none" />
        {asksForMe.length ? (
          <Card tone="purple" style={{ gap: Spacing.md, marginBottom: Spacing.xl }}>
            <View style={styles.inline}>
              <Icon name="swap-horizontal" size={18} color="primaryDeep" />
              <Text variant="eyebrow" color="primaryDeep">
                Can you cover?
              </Text>
            </View>
            {asksForMe.map((r) => {
              const cls = store.classes.find((c) => c.id === r.classId);
              const from = store.instructor(r.fromInstructorId);
              const studio = cls ? store.studio(cls.studioId) : undefined;
              if (!cls || !from || !studio) return null;
              const start = new Date(cls.startsAt);
              const fromFirst = from.name.split(' ')[0];
              const declined = r.status === 'declined';
              return (
                <View key={r.id} style={{ gap: Spacing.sm, opacity: declined ? 0.8 : 1 }}>
                  <Pressable style={styles.inline} onPress={() => router.push({ pathname: '/class/[id]', params: { id: cls.id } })} accessibilityRole="link">
                    <Avatar name={from.name} size={32} uri={store.photoOf(from.id)} />
                    <Text variant="body" style={{ flex: 1 }}>
                      <Text variant="bodyStrong">{fromFirst}</Text> needs a sub for {cls.title} at {studio.name}, {dayLabel(start)} at{' '}
                      {start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                    </Text>
                  </Pressable>
                  {declined ? (
                    <View style={[styles.inline, { justifyContent: 'space-between', gap: Spacing.sm }]}>
                      <Text variant="small" color="textSecondary" style={{ flex: 1 }}>
                        You said you can&apos;t. Changed your mind?
                      </Text>
                      <Button size="sm" kind="outline" label="Undo" onPress={() => store.undoSubDecline(r.id)} />
                      <Button size="sm" kind="primary" label="I got you" onPress={() => setConfirmAsk(r.id)} />
                    </View>
                  ) : (
                    <View style={[styles.inline, { justifyContent: 'flex-end', gap: Spacing.sm }]}>
                      <Button
                        size="sm"
                        kind="outline"
                        label="Can't"
                        onPress={() => {
                          store.respondToSub(r.id, false);
                          toast(`Told ${fromFirst} you can't make it.`, { label: 'Undo', onPress: () => store.undoSubDecline(r.id) });
                        }}
                      />
                      <Button size="sm" kind="primary" label="I got you" onPress={() => setConfirmAsk(r.id)} />
                    </View>
                  )}
                </View>
              );
            })}
          </Card>
        ) : null}

        <ConfirmSheet
          open={!!askToConfirm && !!classToConfirm}
          title={`Cover ${classToConfirm?.title ?? 'this class'}?`}
          body={
            classToConfirm
              ? `${dayLabel(new Date(classToConfirm.startsAt))} at ${new Date(classToConfirm.startsAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}, ${store.studio(classToConfirm.studioId)?.name}. It goes on your schedule and their clients will see you're subbing.`
              : ''
          }
          confirmLabel="I got you"
          cancelLabel="Not yet"
          onConfirm={() => {
            if (!askToConfirm) return;
            store.respondToSub(askToConfirm.id, true);
            toast(`You're covering ${classToConfirm?.title}. It's on your week, and everyone booked plus your followers just got a heads up.`);
          }}
          onClose={() => setConfirmAsk(null)}
        />

        {hasAnyClass || hasAnyEvent ? (
          <>
            <Tip id="tip-add" text="Tap Create in the tab bar to add a class, post, event, or story. Set classes to repeat so you only do it once." />
            {hasAnyClass ? (
              <PostIdeaCard myClasses={store.classes.filter((c) => c.instructorId === me.id || c.subInstructorId === me.id)} />
            ) : null}
          </>
        ) : null}

        {showWeeks ? (
          <WeekCalendar
            week={week}
            start={weekStart}
            selected={effectiveSelected}
            counts={dayCounts}
            onChangeWeek={goToWeek}
            onSelectDay={selectDay}
            onToday={goToToday}
          />
        ) : null}

        {showWeeks && weekHasItems ? (
          <>
            {hasAnyClass ? (
              <Tip id="tip-sub" text="Can’t make a class? Tap ⋯ on it for Need a sub, updates, edit, or cancel." />
            ) : null}
            <DayAgenda day={effectiveSelected} classes={selectedClasses} events={selectedEvents} meId={me.id} />
          </>
        ) : showWeeks ? (
          <View style={{ gap: Spacing.lg, marginBottom: Spacing.xl }}>
            <EmptyState
              icon="calendar-outline"
              title={isPast ? 'Nothing that week' : week === 0 ? 'Nothing on this week' : 'Nothing on yet'}
              body={isPast ? undefined : nextJump ? undefined : 'Tap Create to add a class or event — your people see it right away.'}
            />
            {nextJump ? (
              <Button icon="arrow-forward" label={`Jump to next ${nextJump.kind}`} onPress={() => goToWeek(nextJump.week)} />
            ) : null}
          </View>
        ) : (
          <EmptyState
            icon="calendar-outline"
            title="Your stage is empty"
            body="Tap Create to add your first class or event."
          />
        )}

        {showWeeks ? (
          <View style={styles.postsSection}>
            <View style={styles.postsHead}>
              <View style={styles.postsHeadText}>
                <View style={styles.postsTitleRow}>
                  <Text variant="heading" style={{ flexShrink: 1 }}>
                    {week === 0 ? 'Your posts this week' : isPast ? 'What you posted' : 'Your posts'}
                  </Text>
                  <View style={styles.postsBadge}>
                    <Text variant="caption" color="textSecondary">
                      {weekPosts.length}
                    </Text>
                  </View>
                </View>
                <Text variant="small" color="textSecondary">
                  {week === 0
                    ? 'A little inspiration, beyond the studio.'
                    : isPast
                      ? 'What you shared that week.'
                      : 'Posts you make that week show up here.'}
                </Text>
              </View>
              {allMyPosts.length ? (
                <Pressable
                  onPress={() => router.push('/feed')}
                  style={styles.viewFeed}
                  accessibilityRole="link"
                  accessibilityLabel="View feed">
                  <Text variant="smallStrong" color="primary">
                    View feed
                  </Text>
                  <Icon name="arrow-forward" size={14} color="primary" />
                </Pressable>
              ) : null}
            </View>
            {weekPosts.length ? (
              weekPosts.map((p) => <PostCard key={p.id} post={p} variant="compact" />)
            ) : (
              <Text variant="small" color="textSecondary">
                {isPast
                  ? 'Nothing posted that week.'
                  : week === 0
                    ? 'Nothing yet this week. Tap Create to share something with your people.'
                    : 'Posts you make that week show up here.'}
              </Text>
            )}
          </View>
        ) : null}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  postsSection: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  postsHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  postsHeadText: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  postsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  postsBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: Colors.surfaceStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewFeed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 4,
  },
  weekCal: {
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  weekCalHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  weekCalTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.sm,
    flexShrink: 1,
  },
  weekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  weekRange: {
    flex: 1,
    textAlign: 'center',
  },
  weekArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primarySoft,
  },
  weekDays: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  weekDay: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: Spacing.xs,
  },
  weekDayNum: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDayNumSel: {
    backgroundColor: Colors.primary,
  },
  weekDayNumToday: {
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  weekDots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 4,
  },
  weekDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },
  update: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'flex-start',
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    marginTop: 6,
  },
  segment: { flexDirection: 'row', backgroundColor: Colors.surfaceStrong, borderRadius: Radius.pill, padding: 4, marginBottom: Spacing.xl },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: Radius.pill },
  segmentActive: { backgroundColor: Colors.background },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: 4 },
  iconButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  findButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.lg,
    minHeight: 52,
    marginBottom: Spacing.xl,
  },
  dayTabs: { flexGrow: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  dayTab: { paddingVertical: Spacing.md, borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  dayTabActive: { borderBottomColor: Colors.primary },
  dayDot: { alignSelf: 'center', width: 4, height: 4, borderRadius: 2, backgroundColor: Colors.primary, marginTop: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  instructorActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.xs,
    justifyContent: 'flex-end',
    marginTop: -Spacing.sm,
    marginBottom: Spacing.sm,
  },
});
