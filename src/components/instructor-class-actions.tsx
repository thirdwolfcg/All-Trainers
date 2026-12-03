import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { dayLabel } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { useToast } from '@/lib/toast';
import type { ClassSession } from '@/lib/types';

import { ClassUpdateSheet } from './class-update-sheet';
import { ConfirmSheet } from './confirm-sheet';
import { SubSheet } from './sub-sheet';
import { Button, Icon, Text, type IconName } from './ui';

type Variant = 'buttons' | 'menu';

/** Need a sub, find a sub, never mind, cancel: for the instructor who owns the class. */
export function InstructorClassActions({
  session,
  align = 'end',
  variant = 'buttons',
}: {
  session: ClassSession;
  align?: 'start' | 'end';
  /** `menu` = compact ⋯ sheet for agenda rows; `buttons` = detail strip. */
  variant?: Variant;
}) {
  const store = useStore();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  const [findingSub, setFindingSub] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const bookedCount = store.bookersOf(session.id).length;
  const upcoming = new Date(session.startsAt).getTime() + session.durationMin * 60000 > Date.now();

  const told = store.changeAudience(session.id);
  const toldLine = told
    ? `${told} ${told === 1 ? 'person' : 'people'} (everyone booked and your followers) get a notification right away. No need to post about it.`
    : 'Anyone who books later will see it.';
  const when = `${dayLabel(new Date(session.startsAt))}`;
  const justify = align === 'end' ? 'flex-end' : 'flex-start';

  const closeMenu = () => setMenuOpen(false);

  const sheets = (
    <>
      {messaging ? <ClassUpdateSheet session={session} open={messaging} onClose={() => setMessaging(false)} /> : null}
      {findingSub ? <SubSheet session={session} open={findingSub} onClose={() => setFindingSub(false)} /> : null}
      <ConfirmSheet
        open={confirmCancel}
        title={`Cancel ${session.title}?`}
        body={`It'll show as cancelled for ${when}. ${toldLine} You can bring it back any time.`}
        confirmLabel="Cancel class"
        destructive
        onConfirm={() => {
          store.setClassStatus(session.id, 'cancelled');
          toast(told ? `${session.title} cancelled. We told ${told} ${told === 1 ? 'person' : 'people'}.` : `${session.title} cancelled.`, {
            label: 'Undo',
            onPress: () => store.setClassStatus(session.id, 'scheduled'),
          });
        }}
        onClose={() => setConfirmCancel(false)}
      />
      <ConfirmSheet
        open={confirmWithdraw}
        title="Stop looking for a sub?"
        body="Anyone you asked won't be able to say yes anymore, and the class goes back to normal."
        confirmLabel="Stop looking"
        cancelLabel="Keep looking"
        onConfirm={() => {
          store.withdrawSub(session.id);
          toast("Got it, you're teaching it.");
        }}
        onClose={() => setConfirmWithdraw(false)}
      />
      <ConfirmSheet
        open={confirmDelete}
        title={`Delete ${session.title}?`}
        body="It comes off your schedule for good. Keeping it cancelled shows your followers it isn't happening."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          store.deleteClass(session.id);
          toast('Class deleted.');
        }}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );

  type MenuItem = { icon: IconName; label: string; onPress: () => void; destructive?: boolean };

  const menuItems = (): MenuItem[] => {
    if (session.status === 'cancelled') {
      return [
        {
          icon: 'refresh',
          label: 'Bring it back',
          onPress: () => {
            closeMenu();
            store.setClassStatus(session.id, 'scheduled');
            toast(told ? `${session.title} is back on. We told ${told} ${told === 1 ? 'person' : 'people'}.` : `${session.title} is back on the schedule.`);
          },
        },
        {
          icon: 'trash-outline',
          label: 'Delete',
          destructive: true,
          onPress: () => {
            closeMenu();
            setConfirmDelete(true);
          },
        },
      ];
    }
    const items: MenuItem[] = [];
    if (session.status === 'sub_needed') {
      items.push({
        icon: 'people-outline',
        label: 'Find a sub',
        onPress: () => {
          closeMenu();
          setFindingSub(true);
        },
      });
      items.push({
        icon: 'close-circle-outline',
        label: 'Never mind',
        onPress: () => {
          closeMenu();
          setConfirmWithdraw(true);
        },
      });
    } else if (session.status === 'scheduled') {
      items.push({
        icon: 'swap-horizontal',
        label: 'Need a sub',
        onPress: () => {
          closeMenu();
          setFindingSub(true);
        },
      });
    }
    if (upcoming) {
      items.push({
        icon: 'megaphone-outline',
        label: bookedCount ? `Post an update (${bookedCount} booked)` : 'Post an update',
        onPress: () => {
          closeMenu();
          setMessaging(true);
        },
      });
      items.push({
        icon: 'create-outline',
        label: 'Edit',
        onPress: () => {
          closeMenu();
          router.push({ pathname: '/schedule/new', params: { edit: session.id } });
        },
      });
    }
    items.push({
      icon: 'close',
      label: 'Cancel class',
      destructive: true,
      onPress: () => {
        closeMenu();
        setConfirmCancel(true);
      },
    });
    return items;
  };

  if (variant === 'menu') {
    const items = menuItems();
    if (!items.length) return null;
    return (
      <>
        <Pressable
          onPress={() => setMenuOpen(true)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Actions for ${session.title}`}
          style={styles.menuTrigger}>
          <Icon name="ellipsis-horizontal" size={18} color="textSecondary" />
        </Pressable>
        <Modal visible={menuOpen} transparent animationType="slide" onRequestClose={closeMenu}>
          <Pressable style={styles.backdrop} onPress={closeMenu} accessibilityLabel="Close" />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm }]}>
            <Text variant="eyebrow" color="textSecondary" style={{ marginBottom: Spacing.sm }}>
              {session.title}
            </Text>
            {items.map((item, i) => (
              <Pressable
                key={item.label}
                onPress={item.onPress}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                style={({ pressed }) => [styles.menuItem, i < items.length - 1 && styles.menuRule, pressed && { opacity: 0.7 }]}>
                <Icon name={item.icon} size={20} color={item.destructive ? 'blushDeep' : 'primaryDeep'} />
                <Text variant="bodyStrong" color={item.destructive ? 'blushDeep' : 'text'} style={{ flex: 1 }}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
            <Button kind="outline" label="Close" onPress={closeMenu} style={{ marginTop: Spacing.md }} />
          </View>
        </Modal>
        {sheets}
      </>
    );
  }

  if (session.status === 'cancelled') {
    return (
      <View style={[styles.row, { justifyContent: justify }]}>
        <Button
          size="sm"
          kind="ghost"
          icon="refresh"
          label="Bring it back"
          onPress={() => {
            store.setClassStatus(session.id, 'scheduled');
            toast(told ? `${session.title} is back on. We told ${told} ${told === 1 ? 'person' : 'people'}.` : `${session.title} is back on the schedule.`);
          }}
        />
        <Button
          size="sm"
          kind="ghost"
          icon="trash-outline"
          label="Delete"
          accessibilityLabel={`Delete ${session.title}`}
          onPress={() => setConfirmDelete(true)}
        />
        {sheets}
      </View>
    );
  }

  return (
    <View style={[styles.row, { justifyContent: justify }]}>
      {session.status === 'sub_needed' ? (
        <>
          <Button size="sm" kind="ghost" icon="people-outline" label="Find a sub" onPress={() => setFindingSub(true)} />
          <Button size="sm" kind="ghost" label="Never mind" onPress={() => setConfirmWithdraw(true)} />
        </>
      ) : session.status === 'scheduled' ? (
        <Button size="sm" kind="ghost" icon="swap-horizontal" label="Need a sub" onPress={() => setFindingSub(true)} />
      ) : null}
      {upcoming ? (
        <Button
          size="sm"
          kind="ghost"
          icon="megaphone-outline"
          label={bookedCount ? `Message booked (${bookedCount})` : 'Post an update'}
          accessibilityLabel={`Message everyone booked into ${session.title}`}
          onPress={() => setMessaging(true)}
        />
      ) : null}
      {upcoming ? (
        <Button
          size="sm"
          kind="ghost"
          icon="create-outline"
          label="Edit"
          accessibilityLabel={`Edit or delete ${session.title}`}
          onPress={() => router.push({ pathname: '/schedule/new', params: { edit: session.id } })}
        />
      ) : null}
      <Button size="sm" kind="ghost" icon="close" label="Cancel my class" onPress={() => setConfirmCancel(true)} />
      {sheets}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.xs },
  menuTrigger: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(28, 26, 34, 0.35)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  menuRule: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
});
