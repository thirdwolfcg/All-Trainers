import { router } from 'expo-router';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, type ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, MaxContentWidth, Spacing, type ColorName } from '@/constants/theme';
import { useAuth } from '@/lib/auth';

import { BottomNav } from './bottom-nav';
import { MeAvatarButton } from './me-avatar';
import { Icon, Text } from './ui';

/** Page wrapper: white background, safe area, centered column on wide screens. */
export function Screen({
  eyebrow,
  title,
  subtitle,
  titleColor = 'text',
  eyebrowColor = 'textSecondary',
  right,
  eyebrowRight,
  children,
  scroll = true,
  padTop = true,
  back = false,
  nav = false,
}: {
  eyebrow?: string;
  /** Display title — string or inline nodes (e.g. a plum period). */
  title?: ReactNode;
  subtitle?: string;
  /** Optional accent for the display title (e.g. Feed’s plum headline). */
  titleColor?: ColorName;
  eyebrowColor?: ColorName;
  right?: ReactNode;
  /** Something small on the same line as the eyebrow (e.g. a status pill). */
  eyebrowRight?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  padTop?: boolean;
  /** Show a back arrow above the title. Goes home if there is nothing to go back to. */
  back?: boolean;
  /** Show the bottom bar (for pages that open on top of the tabs). */
  nav?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const showMe = auth.demo || (!!auth.session && !!auth.profile);
  // Under a stack header, offset avoiding by the header height (includes status bar).
  // When Screen pads the top itself, there is no native header to clear.
  // useHeaderHeight() throws outside a headed screen — read the context safely instead.
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const keyboardOffset = padTop ? 0 : headerHeight;

  const backButton = back ? (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={8}
      style={styles.backButton}>
      <Icon name="arrow-back" size={22} color="primaryDeep" />
    </Pressable>
  ) : null;
  const hasActions = !!(right || showMe);
  const actions = hasActions ? (
    <View style={styles.headerActionsRow}>
      {right}
      {showMe ? <MeAvatarButton /> : null}
    </View>
  ) : null;
  const header = title ? (
    <View style={styles.header}>
      {/* Actions share the eyebrow row so the display title can use the full content width. */}
      {(eyebrow || hasActions) && (
        <View style={styles.eyebrowRow}>
          {eyebrow ? (
            <View style={styles.eyebrowText}>
              {eyebrowRight ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
                  <Text variant="eyebrow" color={eyebrowColor} style={{ flexShrink: 1 }}>
                    {eyebrow}
                  </Text>
                  {eyebrowRight}
                </View>
              ) : (
                <Text variant="eyebrow" color={eyebrowColor}>
                  {eyebrow}
                </Text>
              )}
            </View>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {actions}
        </View>
      )}
      <Text variant="display" color={titleColor} style={styles.title}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="body" color="textSecondary" style={styles.subtitle}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  ) : null;

  // padTop: clear the status bar ourselves (no stack header).
  // !padTop: stack header owns the top; keep a small gap only. On iOS 26+ the
  // root Stack must keep headers opaque (see _layout) or content sits under the island.
  const top = padTop ? insets.top + Spacing.lg : Spacing.lg;

  const column = (
    <View style={styles.column}>
      {backButton}
      {header}
      {children}
    </View>
  );

  const body = scroll ? (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ paddingTop: top, paddingBottom: Spacing.xxl * 3 + Spacing.xl }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets>
      {column}
    </ScrollView>
  ) : (
    <View style={[styles.root, { paddingTop: top }]}>{column}</View>
  );

  return (
    <KeyboardAvoidingView style={styles.root} behavior="padding" keyboardVerticalOffset={keyboardOffset}>
      {nav ? (
        <View style={styles.root}>
          {body}
          <BottomNav />
        </View>
      ) : (
        body
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.xl,
    flexGrow: 1,
  },
  /** Matches the circular stack-header back control used across the app. */
  backButton: {
    alignSelf: 'flex-start',
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    marginBottom: Spacing.md,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  header: {
    marginBottom: Spacing.xl,
    gap: 6,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginBottom: 2,
  },
  eyebrowText: {
    flex: 1,
    minWidth: 0,
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 0,
  },
  title: {
    width: '100%',
  },
  subtitle: {
    width: '100%',
    marginTop: 2,
  },
});
