import { Fraunces_400Regular_Italic } from '@expo-google-fonts/fraunces/400Regular_Italic';
import { Fraunces_500Medium } from '@expo-google-fonts/fraunces/500Medium';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Colors, FontFamily } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/lib/auth';
import { StoreProvider, useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { ToastProvider, useToast } from '@/lib/toast';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.primary,
    background: Colors.background,
    card: Colors.background,
    text: Colors.text,
    border: Colors.border,
  },
};

function Navigator() {
  const { loading: authLoading, session, profile, demo } = useAuth();
  const store = useStore();
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_500Medium,
    Fraunces_400Regular_Italic,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  // Never block the app on fonts: fall back to system fonts if they fail.
  const loading = authLoading || (!fontsLoaded && !fontError);

  // Signed-in users see the side of the app that matches their account.
  useEffect(() => {
    if (profile && store.role !== profile.role) store.setRole(profile.role);
  }, [profile, store]);

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  const signedIn = !!session;
  const inApp = demo || (signedIn && !!profile);
  const toast = useToast();

  // Someone scanned an instructor's QR code before they had an account:
  // once they're in as a client, follow that instructor and show their week.
  useEffect(() => {
    const pending = store.pendingFollow;
    // Real accounts: wait until their data has loaded, so the instructor is there to follow.
    if (!pending || !inApp || (store.live && store.loading)) return;
    store.setPendingFollow(null);
    const instructor = store.instructor(pending);
    if (!instructor || store.role !== 'client') return;
    if (!store.following.has(pending)) store.toggleFollow(pending);
    setTimeout(() => {
      router.push({ pathname: '/instructor/[id]', params: { id: pending } });
      toast(`You're following ${instructor.name.split(' ')[0]}. Welcome in.`);
    }, 0);
  }, [inApp, store, toast]);

  // A save to the database failed: say so (the store has already reloaded the real data).
  useEffect(() => {
    if (!store.syncError) return;
    toast(store.syncError);
    store.clearSyncError();
  }, [store, toast]);

  if (loading) return null;

  return (
    <Stack
      screenOptions={{
        // SDK 58 / iOS 26+: default headers are transparent (Liquid Glass) and
        // content draws underneath. Keep opaque headers so padTop={false} screens
        // sit below the bar instead of under the status bar / Dynamic Island.
        headerTransparent: false,
        headerStyle: { backgroundColor: Colors.background },
        headerShadowVisible: false,
        headerTintColor: Colors.primaryDeep,
        headerTitleStyle: { color: Colors.text, fontFamily: FontFamily.serif, fontSize: 18 },
        headerBackTitle: 'Back',
        // Always show a back arrow, even after a refresh with nothing to go back to.
        headerLeft: () => (
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={12}
            style={{ paddingHorizontal: 8 }}>
            <Ionicons name="arrow-back" size={24} color={Colors.primaryDeep} />
          </Pressable>
        ),
        contentStyle: { backgroundColor: Colors.background },
      }}>
      {/* Open to everyone: where instructor QR codes and shared links land */}
      <Stack.Screen name="follow/[handle]" options={{ headerShown: false }} />
      <Stack.Screen name="teach" options={{ headerShown: false }} />

      <Stack.Protected guard={!signedIn && !demo} redirectTo={profile || demo ? '/' : '/onboarding'}>
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
        <Stack.Screen name="sign-up" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && !profile && !demo} redirectTo={signedIn || demo ? '/' : '/welcome'}>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={inApp} redirectTo={signedIn ? '/onboarding' : '/welcome'}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="instructor/[id]" options={{ title: '' }} />
        <Stack.Screen name="class/[id]" options={{ title: '' }} />
        <Stack.Screen name="chat/[id]" options={{ title: 'Messages' }} />
        <Stack.Screen name="client/[id]" options={{ title: 'Regular' }} />
        <Stack.Screen name="schedule/new" options={{ title: 'Add a class', presentation: 'modal' }} />
        <Stack.Screen name="post/new" options={{ title: 'New post', presentation: 'modal' }} />
        <Stack.Screen name="profile/edit" options={{ title: 'Edit profile', presentation: 'modal' }} />
        <Stack.Screen name="settings/birthday" options={{ title: 'Birthday' }} />
        <Stack.Screen name="settings/privacy" options={{ title: 'Privacy' }} />
        <Stack.Screen name="tour" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="story/[id]" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="story/new" options={{ title: 'New story' }} />
        <Stack.Screen name="event/[id]" options={{ title: '' }} />
        <Stack.Screen name="notifications" options={{ title: 'Updates' }} />
        <Stack.Screen name="event/new" options={{ title: 'New event', presentation: 'modal' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StoreProvider>
          <ThemeProvider value={theme}>
            <ToastProvider>
              <StatusBar style="dark" />
              <Navigator />
            </ToastProvider>
          </ThemeProvider>
        </StoreProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

/**
 * If any screen throws while drawing, show this instead of letting the app close.
 * Expo Router uses the ErrorBoundary exported from a layout for every screen under it.
 */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 32, gap: 16, backgroundColor: Colors.background }}>
      <Text style={{ fontFamily: FontFamily.serif, fontSize: 28, color: Colors.text }}>Something went wrong</Text>
      <Text style={{ fontSize: 15, lineHeight: 22, color: Colors.textSecondary }}>
        zomi hit a problem drawing this screen. Try again, and if it keeps happening, send this to the team:
      </Text>
      <Text selectable style={{ fontSize: 13, color: Colors.textSecondary, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>
        {error.message}
      </Text>
      <Pressable onPress={retry} style={{ backgroundColor: Colors.primary, padding: 14, borderRadius: 4, alignItems: 'center' }} accessibilityRole="button">
        <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>Try again</Text>
      </Pressable>
      <Pressable
        onPress={async () => {
          await supabase.auth.signOut({ scope: 'local' });
          await retry();
        }}
        style={{ padding: 14, alignItems: 'center' }}
        accessibilityRole="button">
        <Text style={{ color: Colors.primary, fontSize: 15, fontWeight: '600' }}>Sign out</Text>
      </Pressable>
    </View>
  );
}
