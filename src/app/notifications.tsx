import { Stack } from 'expo-router';
import { View } from 'react-native';

import { NotificationRow, describe } from '@/components/notifications';
import { Screen } from '@/components/screen';
import { EmptyState, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useStore } from '@/lib/store';

/** Every change to a class or event you care about, newest first. The database writes these, nobody has to post. */
export default function Notifications() {
  const store = useStore();
  const items = store.notifications.map((n) => ({ n, d: describe(n, store) })).filter((x) => x.d);
  const dayAgo = Date.now() - 86400000;
  const recent = items.filter((x) => new Date(x.n.createdAt).getTime() > dayAgo);
  const older = items.filter((x) => new Date(x.n.createdAt).getTime() <= dayAgo);
  const instructor = store.role === 'instructor';

  return (
    <Screen padTop={false}>
      <Stack.Screen options={{ title: 'Updates' }} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: Spacing.lg }}>
        <Text variant="body" color="textSecondary" style={{ flex: 1 }}>
          {instructor
            ? 'Who answered your events. When you change, cancel or get a sub for a class, your people hear about it here automatically.'
            : 'When your instructors cancel, move or get a sub for a class, or change an event, it shows up here right away.'}
        </Text>
        {store.unreadCount ? (
          <Text
            variant="smallStrong"
            color="primary"
            accessibilityRole="button"
            onPress={() => store.markNotificationsRead()}
            style={{ marginLeft: Spacing.md }}>
            Mark all read
          </Text>
        ) : null}
      </View>
      {items.length ? (
        <>
          {recent.length ? (
            <>
              <Text variant="eyebrow" color="textSecondary" style={{ marginBottom: Spacing.xs }}>
                Today
              </Text>
              {recent.map(({ n, d }) => (
                <NotificationRow key={n.id} n={n} d={d!} />
              ))}
            </>
          ) : null}
          {older.length ? (
            <>
              <Text variant="eyebrow" color="textSecondary" style={{ marginTop: Spacing.lg, marginBottom: Spacing.xs }}>
                Earlier
              </Text>
              {older.map(({ n, d }) => (
                <NotificationRow key={n.id} n={n} d={d!} />
              ))}
            </>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon="notifications-outline"
          title="All caught up"
          body={
            instructor
              ? 'You’ll see who says yes to your events here.'
              : 'Follow your instructors and you’ll hear about cancellations, time changes and subs the moment they happen.'
          }
        />
      )}
    </Screen>
  );
}
