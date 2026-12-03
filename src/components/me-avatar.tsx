import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { useAuth } from '@/lib/auth';
import { useMe } from '@/lib/me';
import { useStore } from '@/lib/store';

import { Avatar } from './ui';

/** Top-right profile shortcut — opens Me. Hidden until the person is in the app. */
export function MeAvatarButton() {
  const auth = useAuth();
  const store = useStore();
  const me = useMe();
  const inApp = auth.demo || (!!auth.session && !!auth.profile);
  if (!inApp) return null;

  return (
    <Pressable onPress={() => router.navigate('/(tabs)/me')} accessibilityRole="button" accessibilityLabel="Me" hitSlop={10}>
      <Avatar name={me.name} size={32} uri={store.photoOf(store.meId)} />
    </Pressable>
  );
}
