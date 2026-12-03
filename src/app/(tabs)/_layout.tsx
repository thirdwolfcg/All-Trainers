import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CreateTabButton } from '@/components/create-fab';
import { Icon, Text, type IconName } from '@/components/ui';
import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';
import { useStore } from '@/lib/store';

type TabButtonProps = TabTriggerSlotProps & { label: string; icon: IconName; activeIcon: IconName };

/** Editorial tab: a thin plum rule above the active tab, small caps label. */
function TabButton({ label, icon, activeIcon, isFocused, ref: _ref, ...props }: TabButtonProps) {
  return (
    <Pressable {...props} accessibilityRole="tab" accessibilityState={{ selected: isFocused }} style={styles.tabButton}>
      <View style={[styles.rule, isFocused && styles.ruleActive]} />
      <Icon name={isFocused ? activeIcon : icon} size={20} color={isFocused ? 'primary' : 'textSecondary'} />
      <Text
        variant="eyebrow"
        color={isFocused ? 'primary' : 'textSecondary'}
        style={{ fontSize: 10, letterSpacing: 1 }}
        numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function TabBar({ bottomInset, children, style: _style, ...props }: TabListProps & { bottomInset: number }) {
  return (
    <View {...props} style={{ ...styles.bar, paddingBottom: Math.max(bottomInset, Spacing.sm) }}>
      <View style={styles.barInner}>{children}</View>
    </View>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { role } = useStore();
  const isInstructor = role === 'instructor';

  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <TabBar bottomInset={insets.bottom}>
          {/* Instructor: My Week · Feed · Create · Clients · Messages. Create is an action, not a tab. */}
          <TabTrigger name="index" href="/" asChild>
            <TabButton label={isInstructor ? 'My Week' : 'Home'} icon="home-outline" activeIcon="home" />
          </TabTrigger>
          {isInstructor ? (
            <TabTrigger name="feed" href="/feed" asChild>
              <TabButton label="Feed" icon="newspaper-outline" activeIcon="newspaper" />
            </TabTrigger>
          ) : (
            <TabTrigger name="feed" href="/feed" style={{ display: 'none' }} />
          )}
          {isInstructor ? <CreateTabButton /> : null}
          {isInstructor ? (
            <TabTrigger name="activity" href="/activity" asChild>
              <TabButton label="Clients" icon="people-outline" activeIcon="people" />
            </TabTrigger>
          ) : (
            <TabTrigger name="discover" href="/discover" asChild>
              <TabButton label="Discover" icon="search-outline" activeIcon="search" />
            </TabTrigger>
          )}
          {/* Clients reach My classes from Home now; keep the route for old links. */}
          {!isInstructor ? <TabTrigger name="activity" href="/activity" style={{ display: 'none' }} /> : null}
          <TabTrigger name="messages" href="/messages" asChild>
            <TabButton label="Messages" icon="chatbubbles-outline" activeIcon="chatbubbles" />
          </TabTrigger>
          {/* QR page lives in the tabs so the bottom bar stays visible. No tab button of its own. */}
          <TabTrigger name="qr" href="/qr" style={{ display: 'none' }} />
          {/* Me is the top-right avatar on screens; keep the route for deep links. */}
          <TabTrigger name="me" href="/me" style={{ display: 'none' }} />
        </TabBar>
      </TabList>
    </Tabs>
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
  barInner: {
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
  tabButton: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingBottom: 4,
    paddingHorizontal: Spacing.xs,
    minWidth: 52,
  },
  rule: { height: 2, width: 28, backgroundColor: 'transparent', marginBottom: 6 },
  ruleActive: { backgroundColor: Colors.primary },
});
