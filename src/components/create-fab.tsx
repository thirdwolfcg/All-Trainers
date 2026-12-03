import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { getCalendarSelectedDay, ymd } from '@/lib/calendar-selection';

import { Icon, Text, type IconName } from './ui';

type Action = { label: string; hint: string; icon: IconName; href: Href };

function withDate(href: string, date: string | null): Href {
  if (!date) return href as Href;
  return `${href}?date=${date}` as Href;
}

/** Tab bar chrome above the home indicator (rule + icon + label). */
const TAB_BAR_CONTENT = 52;
/** Floating create control in the tab bar — sized to the bar, not oversized. */
export const CREATE_TAB_FAB_SIZE = 48;
/** How far the FAB sits above the tab bar’s top edge. */
export const CREATE_TAB_FAB_LIFT = 10;

/** Contextual create actions for the current route. */
export function createActionsForPath(pathname: string): Action[] {
  const path = pathname.replace(/\/$/, '') || '/';
  const selected = getCalendarSelectedDay();
  const date = selected ? ymd(selected) : null;

  if (path.includes('/feed')) {
    return [
      { label: 'New post', hint: 'Share with your people', icon: 'create-outline', href: '/post/new' },
      { label: 'New story', hint: 'A little moment, for 24 hours', icon: 'sparkles-outline', href: '/story/new' },
    ];
  }
  if (path.includes('/activity')) {
    return [
      { label: 'Invite people', hint: 'Share your QR so they can follow', icon: 'qr-code-outline', href: '/qr' },
      { label: 'Add event', hint: 'Gather outside class', icon: 'calendar-number-outline', href: withDate('/event/new', date) },
    ];
  }
  if (path.includes('/messages')) {
    return [{ label: 'New message', hint: 'Message a follower', icon: 'chatbubble-outline', href: '/messages?compose=1' }];
  }

  // My Week (and overlay screens): full set; class/event prefill the selected calendar day.
  return [
    { label: 'Add class', hint: 'Put it on your week', icon: 'add-circle-outline', href: withDate('/schedule/new', date) },
    { label: 'Add event', hint: 'Gather outside class', icon: 'calendar-number-outline', href: withDate('/event/new', date) },
    { label: 'New post', hint: 'Share with your people', icon: 'create-outline', href: '/post/new' },
    { label: 'New story', hint: 'A little moment, for 24 hours', icon: 'sparkles-outline', href: '/story/new' },
  ];
}

function fabBottom(insetsBottom: number) {
  return Math.max(insetsBottom, Spacing.sm) + (TAB_BAR_CONTENT - CREATE_TAB_FAB_SIZE) / 2 + CREATE_TAB_FAB_LIFT;
}

function menuBottom(insetsBottom: number) {
  return Math.max(insetsBottom, Spacing.sm) + TAB_BAR_CONTENT + CREATE_TAB_FAB_LIFT + Spacing.md;
}

/** Floating create menu anchored above the bottom bar. */
export function CreateMenu({
  open,
  onClose,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  actions: Action[];
}) {
  const insets = useSafeAreaInsets();
  const closeFabBottom = fabBottom(insets.bottom);
  const panelBottom = menuBottom(insets.bottom);

  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const go = (href: Href) => {
    onClose();
    router.push(href);
  };

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.modalRoot} accessibilityViewIsModal>
        <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Dismiss create menu" accessibilityRole="button" />

        <View pointerEvents="box-none" style={[styles.menuWrap, { bottom: panelBottom }]}>
          <ScrollView
            style={styles.menuScroll}
            contentContainerStyle={styles.menuScrollContent}
            bounces={false}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={actions.length > 4}>
            <View style={styles.menu} accessibilityRole="menu">
              {actions.length ? (
                actions.map((a, i) => (
                  <Pressable
                    key={a.label}
                    onPress={() => go(a.href)}
                    accessibilityRole="menuitem"
                    accessibilityLabel={`${a.label}. ${a.hint}`}
                    style={({ pressed }) => [styles.item, i < actions.length - 1 && styles.itemRule, pressed && styles.itemPressed]}>
                    <View style={styles.itemIcon}>
                      <Icon name={a.icon} size={20} color="primary" />
                    </View>
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text variant="bodyStrong">{a.label}</Text>
                      <Text variant="small" color="textSecondary">
                        {a.hint}
                      </Text>
                    </View>
                  </Pressable>
                ))
              ) : null}
            </View>
          </ScrollView>
        </View>

        {/* Mirror of the center Create control so +/× stays visible and tappable above the scrim. */}
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close create menu"
          style={[styles.closeFab, { bottom: closeFabBottom }]}>
          <Icon name="close" size={28} color="onPrimary" />
        </Pressable>
      </View>
    </Modal>
  );
}

/** Center control: purple + that becomes × while the menu is open (action, not a destination tab). */
export function CreateTabButton() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const actions = createActionsForPath(pathname);

  return (
    <>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={open ? 'Close create menu' : 'Create'}
        accessibilityState={{ expanded: open }}
        style={styles.tabButton}>
        {({ pressed }) => (
          <View style={[styles.tabFab, pressed && styles.tabFabPressed]}>
            <Icon name={open ? 'close' : 'add'} size={28} color="onPrimary" />
          </View>
        )}
      </Pressable>
      <CreateMenu open={open} onClose={() => setOpen(false)} actions={actions} />
    </>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  menuWrap: {
    position: 'absolute',
    left: Spacing.xl,
    right: Spacing.xl,
    alignItems: 'center',
    maxHeight: '55%',
  },
  menuScroll: {
    width: '100%',
    maxWidth: 320,
  },
  menuScrollContent: {
    flexGrow: 0,
  },
  menu: {
    backgroundColor: Colors.background,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    overflow: 'hidden',
    width: '100%',
    // Subtle elevation — not a heavy purple glow.
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  itemRule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  itemPressed: { backgroundColor: Colors.surface },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeFab: {
    position: 'absolute',
    alignSelf: 'center',
    width: CREATE_TAB_FAB_SIZE,
    height: CREATE_TAB_FAB_SIZE,
    borderRadius: CREATE_TAB_FAB_SIZE / 2,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    zIndex: 20,
    paddingHorizontal: Spacing.xs,
    minWidth: 52,
  },
  tabFab: {
    width: CREATE_TAB_FAB_SIZE,
    height: CREATE_TAB_FAB_SIZE,
    borderRadius: CREATE_TAB_FAB_SIZE / 2,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -CREATE_TAB_FAB_LIFT,
  },
  tabFabPressed: { backgroundColor: Colors.primaryDeep },
});
