import { router, usePathname, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';
import { useStore } from '@/lib/store';

import {
  CREATE_TAB_FAB_LIFT,
  CREATE_TAB_FAB_SIZE,
  CreateMenu,
  createActionsForPath,
} from './create-fab';
import { Icon, Text, type IconName } from './ui';

type Item = { label: string; href: Href; icon: IconName };

/** The same order as the tab bar, for each side of the app. */
export function navItems(isInstructor: boolean): Item[] {
  return isInstructor
    ? [
        { label: 'My Week', href: '/', icon: 'home-outline' },
        { label: 'Feed', href: '/feed', icon: 'newspaper-outline' },
        { label: 'Members', href: '/activity', icon: 'people-outline' },
        { label: 'Messages', href: '/messages', icon: 'chatbubbles-outline' },
      ]
    : [
        { label: 'Home', href: '/', icon: 'home-outline' },
        { label: 'Feed', href: '/feed', icon: 'newspaper-outline' },
        { label: 'Discover', href: '/discover', icon: 'search-outline' },
        { label: 'Messages', href: '/messages', icon: 'chatbubbles-outline' },
      ];
}

/**
 * The bottom bar for pages that open on top of the tabs (a class, a profile,
 * settings), so people can always jump anywhere. Profile stays in the header.
 */
export function BottomNav() {
  const insets = useSafeAreaInsets();
  const store = useStore();
  const pathname = usePathname();
  const isInstructor = store.role === 'instructor';
  const [createOpen, setCreateOpen] = useState(false);
  const items = navItems(isInstructor);
  const actions = createActionsForPath(pathname);
  // Instructor: My Week | Feed | Create | Members | Messages
  // Create sits after Feed (index 1).
  const before = isInstructor ? items.slice(0, 2) : items;
  const after = isInstructor ? items.slice(2) : [];

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, Spacing.sm) }]}>
      <View style={styles.inner}>
        {before.map((item) => (
          <Pressable key={item.label} onPress={() => router.navigate(item.href)} accessibilityRole="tab" accessibilityLabel={item.label} style={styles.item}>
            <View style={styles.rule} />
            <Icon name={item.icon} size={20} color="textSecondary" />
            <Text variant="eyebrow" color="textSecondary" style={{ fontSize: 10, letterSpacing: 1 }}>
              {item.label}
            </Text>
          </Pressable>
        ))}
        {isInstructor ? (
          <Pressable
            onPress={() => setCreateOpen((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={createOpen ? 'Close create menu' : 'Create'}
            accessibilityState={{ expanded: createOpen }}
            style={styles.createItem}>
            <View style={styles.createFab}>
              <Icon name={createOpen ? 'close' : 'add'} size={28} color="onPrimary" />
            </View>
          </Pressable>
        ) : null}
        {after.map((item) => (
          <Pressable key={item.label} onPress={() => router.navigate(item.href)} accessibilityRole="tab" accessibilityLabel={item.label} style={styles.item}>
            <View style={styles.rule} />
            <Icon name={item.icon} size={20} color="textSecondary" />
            <Text variant="eyebrow" color="textSecondary" style={{ fontSize: 10, letterSpacing: 1 }}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {isInstructor ? <CreateMenu open={createOpen} onClose={() => setCreateOpen(false)} actions={actions} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: Colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    overflow: 'visible',
    zIndex: 10,
  },
  inner: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: Spacing.xs,
    overflow: 'visible',
    paddingHorizontal: Spacing.sm,
  },
  item: { flex: 1, alignItems: 'center', gap: 3, paddingBottom: 4, paddingHorizontal: Spacing.xs, minWidth: 52 },
  rule: { height: 2, width: 36, marginBottom: 6 },
  createItem: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', zIndex: 20, paddingHorizontal: Spacing.xs, minWidth: 52 },
  createFab: {
    width: CREATE_TAB_FAB_SIZE,
    height: CREATE_TAB_FAB_SIZE,
    borderRadius: CREATE_TAB_FAB_SIZE / 2,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -CREATE_TAB_FAB_LIFT,
  },
});
