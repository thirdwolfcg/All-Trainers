import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DatePicker } from '@/components/date-picker';
import { CoverPicker, type CoverValue } from '@/components/cover-picker';
import { Screen } from '@/components/screen';
import { TimeRange } from '@/components/time-range';
import { Button, Chip, Field, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { parseYmd, setCalendarSelectedDay } from '@/lib/calendar-selection';
import { addDays, dayLabel, isSameDay, startOfDay } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { useToast } from '@/lib/toast';

const IDEAS = ['Run club', 'Pop up class', 'Workshop', 'Brunch after class', 'Retreat info night', 'Charity ride'];

function Label({ children }: { children: string }) {
  return (
    <Text variant="eyebrow" color="textSecondary" style={{ marginBottom: Spacing.sm, marginTop: Spacing.xl }}>
      {children}
    </Text>
  );
}

const hhmm = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Create or edit an event. After creating, it opens the event with the invite list up. */
export default function NewEvent() {
  const store = useStore();
  const toast = useToast();
  const { edit, invite, date: dateParam } = useLocalSearchParams<{ edit?: string; invite?: string; date?: string }>();
  const editing = edit ? store.events.find((e) => e.id === edit && e.instructorId === store.meId) : undefined;
  const start0 = editing ? new Date(editing.startsAt) : undefined;
  const today = startOfDay(new Date());
  const tomorrow = addDays(today, 1);

  const [title, setTitle] = useState(editing?.title ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [date, setDate] = useState(() => {
    if (start0) return startOfDay(start0);
    return parseYmd(dateParam) ?? addDays(today, 7);
  });
  const [picking, setPicking] = useState(!editing);
  const [time, setTime] = useState(start0 ? hhmm(start0) : '9:00');
  const [minutes, setMinutes] = useState(editing?.endsAt && start0 ? Math.round((new Date(editing.endsAt).getTime() - start0.getTime()) / 60000) : 90);
  const [locationName, setLocationName] = useState(editing?.locationName ?? '');
  const [address, setAddress] = useState(editing?.address ?? '');
  const [linkUrl, setLinkUrl] = useState(editing?.linkUrl ?? '');
  const [capacity, setCapacity] = useState(editing?.capacity ? String(editing.capacity) : '');
  const [cover, setCover] = useState<CoverValue>({ path: editing?.coverPath, url: editing?.coverUrl });
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);

  const [h, m] = time.split(':').map(Number);
  const startsAt = new Date(date);
  startsAt.setHours(h, m, 0, 0);
  const endsAt = new Date(startsAt.getTime() + minutes * 60000);
  const cap = capacity.trim() ? parseInt(capacity, 10) : undefined;
  const link = linkUrl.trim() ? (/^https?:\/\//i.test(linkUrl.trim()) ? linkUrl.trim() : `https://${linkUrl.trim()}`) : undefined;

  const errors = {
    title: !title.trim() ? 'Give it a name.' : undefined,
    when: startsAt.getTime() < Date.now() ? 'That time has already passed.' : undefined,
    capacity: capacity.trim() && (!cap || cap < 1 || cap > 1000) ? 'A number from 1 to 1000, or leave it empty.' : undefined,
  };
  const ok = !errors.title && !errors.when && !errors.capacity;

  const pickDate = (d: Date) => {
    setDate(d);
    setPicking(false);
  };

  // New events go out to every follower unless the instructor wants to pick guests.
  const [everyone, setEveryone] = useState(true);
  const followers = store.clients.length;

  const submit = () => {
    setTried(true);
    if (!ok || saving) return;
    setSaving(true);
    const id = store.saveEvent(
      {
        id: editing?.id,
        title: title.trim(),
        description: description.trim() || undefined,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        locationName: locationName.trim() || undefined,
        address: address.trim() || undefined,
        linkUrl: link,
        capacity: cap,
        coverPath: cover.path,
        coverUrl: cover.url,
        cancelled: editing?.cancelled,
      },
      { inviteFollowers: !editing && everyone },
    );
    setCalendarSelectedDay(startsAt);
    if (editing) {
      const moved =
        startsAt.toISOString() !== editing.startsAt ||
        (locationName.trim() || undefined) !== editing.locationName ||
        (address.trim() || undefined) !== editing.address;
      const guests = store.invitesFor(editing.id).filter((i) => i.status !== 'declined').length;
      toast(moved && guests ? `Event updated. We told ${guests} ${guests === 1 ? 'guest' : 'guests'} what changed.` : 'Event updated.');
      router.back();
    } else {
      if (everyone && followers) toast(`Sent to all ${followers} of your followers. They'll get a notification.`);
      router.replace({ pathname: '/event/[id]', params: { id, invite: everyone ? invite : (invite ?? '1') } });
    }
  };

  return (
    <Screen padTop={false}>
      <Stack.Screen options={{ title: editing ? 'Edit event' : 'New event' }} />
      <Text variant="body" color="textSecondary">
        {editing
          ? 'If you change the time or place, everyone invited (except people who said they can’t go) gets a notification automatically.'
          : 'Goes out to all your followers. Each one gets a notification and can say Going, Maybe or Can’t go.'}
      </Text>

      <View style={{ marginTop: Spacing.xl, gap: Spacing.lg }}>
        <Field
          label="What's the event?"
          value={title}
          onChangeText={setTitle}
          placeholder="Sunday Run Club + Coffee"
          maxLength={120}
          error={tried ? errors.title : undefined}
        />
        {!editing && !title ? (
          <View style={styles.wrap}>
            {IDEAS.map((i) => (
              <Chip key={i} label={i} onPress={() => setTitle(i)} />
            ))}
          </View>
        ) : null}
        <Field
          label="Details"
          value={description}
          onChangeText={setDescription}
          placeholder="What to bring, what to wear, what happens after…"
          multiline
          maxLength={2000}
          style={{ minHeight: 88, paddingTop: 12, textAlignVertical: 'top' }}
        />
      </View>

      <Label>Day</Label>
      <View style={styles.wrap}>
        <Chip
          label={!isSameDay(date, today) && !isSameDay(date, tomorrow) ? dayLabel(date) : 'Pick a day'}
          icon="calendar-outline"
          selected={picking || (!isSameDay(date, today) && !isSameDay(date, tomorrow))}
          onPress={() => setPicking(!picking)}
        />
        <Chip label="Today" selected={!picking && isSameDay(date, today)} onPress={() => pickDate(today)} />
        <Chip label="Tomorrow" selected={!picking && isSameDay(date, tomorrow)} onPress={() => pickDate(tomorrow)} />
      </View>
      {picking ? <DatePicker value={date} maxDate={addDays(today, 365)} onChange={pickDate} /> : null}

      <Label>Time</Label>
      <TimeRange
        noun="event"
        start={time}
        minutes={minutes}
        onChange={(t, mins) => {
          setTime(t);
          setMinutes(mins);
        }}
      />
      {tried && errors.when ? (
        <Text variant="small" color="blushDeep" style={{ marginTop: Spacing.sm }}>
          {errors.when}
        </Text>
      ) : null}

      <View style={{ gap: Spacing.lg, marginTop: Spacing.xl }}>
        <Field label="Where" value={locationName} onChangeText={setLocationName} placeholder="Wash Park boathouse" maxLength={120} />
        <Field
          label="Address"
          value={address}
          onChangeText={setAddress}
          placeholder="701 S Franklin St, Denver"
          maxLength={200}
          hint="Optional. Guests get a Directions button."
        />
      </View>

      <Label>Extras (optional)</Label>
      <View style={{ marginBottom: Spacing.lg }}>
        <CoverPicker value={cover} onChange={setCover} />
      </View>
      <View style={{ gap: Spacing.lg }}>
        <Field
          label="Guest limit"
          value={capacity}
          onChangeText={(t) => setCapacity(t.replace(/[^0-9]/g, ''))}
          placeholder="No limit"
          keyboardType="number-pad"
          maxLength={4}
          error={tried ? errors.capacity : undefined}
          hint="Once this many say Going, the rest can only say Maybe."
        />
        <Field
          label="Link"
          value={linkUrl}
          onChangeText={setLinkUrl}
          placeholder="Tickets, a sign up form, a playlist…"
          autoCapitalize="none"
          keyboardType="url"
          maxLength={500}
        />
      </View>

      {editing ? null : (
        <View style={{ marginTop: Spacing.xl, gap: Spacing.sm }}>
          <Text variant="eyebrow" color="textSecondary">
            Who gets it
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm }}>
            <Chip
              label={followers ? `All my followers (${followers})` : 'All my followers'}
              icon="people-outline"
              selected={everyone}
              onPress={() => setEveryone(true)}
            />
            <Chip label="Only people I pick" icon="person-add-outline" selected={!everyone} onPress={() => setEveryone(false)} />
          </View>
          <Text variant="small" color="textSecondary">
            {everyone
              ? 'You can still take back an invite from the guest list.'
              : 'For a private event, like a birthday ride. Only the people you pick see it.'}
          </Text>
        </View>
      )}

      <Button
        label={saving ? 'Saving…' : editing ? 'Save changes' : everyone ? 'Send to my followers' : 'Next: pick people'}
        icon={editing ? 'checkmark' : everyone ? 'paper-plane-outline' : 'arrow-forward'}
        disabled={saving}
        onPress={submit}
        style={{ marginTop: Spacing.xxl }}
      />
      <Text variant="smallStrong" color="primary" align="center" accessibilityRole="button" onPress={() => router.back()} style={{ marginTop: Spacing.lg }}>
        Cancel
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
