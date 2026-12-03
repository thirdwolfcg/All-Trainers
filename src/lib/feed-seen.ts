/**
 * When the client last opened Feed — used to show a "new posts" chip
 * instead of a total post count.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const key = (who: string) => `zomi-feed-seen-${who}`;

export async function getFeedSeenAt(who: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key(who));
  } catch {
    return null;
  }
}

export async function markFeedSeen(who: string, at = new Date().toISOString()): Promise<void> {
  try {
    await AsyncStorage.setItem(key(who), at);
  } catch {
    // Fine if we can't persist — badge just may reappear next launch.
  }
}
