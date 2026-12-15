import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { MembersSection } from '@/components/members-section';
import { MyClassesPanel } from '@/components/my-classes';
import { Screen } from '@/components/screen';
import { Icon } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useStore } from '@/lib/store';

/** Gap above the tab bar inside the tab content area. */
const FAB_GAP = Spacing.md;

export default function ActivityScreen() {
  const { role } = useStore();
  return role === 'instructor' ? (
    <MemberList />
  ) : (
    <Screen eyebrow="Your receipts" title="My classes" subtitle="Every class counts. Literally, we count them.">
      <MyClassesPanel />
    </Screen>
  );
}

/* ---------- Instructor: member roster ---------- */

function MemberList() {
  const store = useStore();
  const hasMembers = store.clients.length > 0;
  return (
    <View style={{ flex: 1 }}>
      <Screen
        eyebrow="Your people"
        title="Members"
        subtitle={`${store.clients.length} ${store.clients.length === 1 ? 'person follows' : 'people follow'} you. Track likes, weights, and prep notes so every class feels personal.`}>
        <MembersSection />
      </Screen>
      {hasMembers ? (
        <View pointerEvents="box-none" style={[styles.fabAnchor, { bottom: FAB_GAP, right: Spacing.xl }]}>
          <Pressable
            onPress={() => router.push('/qr')}
            accessibilityRole="button"
            accessibilityLabel="Invite people"
            style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}>
            <Icon name="qr-code-outline" size={24} color="onPrimary" />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fabAnchor: { position: 'absolute', zIndex: 20 },
  fab: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabPressed: { backgroundColor: Colors.primaryDeep },
});
