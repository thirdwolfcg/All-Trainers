import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { PostCard } from '@/components/cards';
import { Screen } from '@/components/screen';
import { EmptyState, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useStore } from '@/lib/store';

/** Instructors: their own posts. Clients: redirect home (their feed lives there). */
export default function FeedScreen() {
  const store = useStore();
  return store.role === 'instructor' ? <MyFeed /> : <Redirect href="/" />;
}

/** Instructors: everything they've posted, newest first — community feed layout. */
function MyFeed() {
  const store = useStore();
  const posts = store.posts.filter((p) => p.instructorId === store.meId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <Screen
      eyebrow="Your community"
      title="A little closer, every day."
      titleColor="primaryDeep"
      subtitle="Recipes, playlists, and moments from your studio.">
      <View style={styles.sectionHead}>
        <View style={styles.titleRow}>
          <Text variant="heading" color="primaryDeep" style={{ flexShrink: 1 }}>
            Your community feed
          </Text>
          <View style={styles.badge}>
            <Text variant="caption" color="primaryDeep">
              {posts.length}
            </Text>
          </View>
        </View>
        <Text variant="small" color="textSecondary">
          A little inspiration, beyond the studio.
        </Text>
      </View>

      {posts.length ? (
        <View>
          {posts.map((p) => (
            <PostCard key={p.id} post={p} variant="compact" />
          ))}
        </View>
      ) : (
        <EmptyState
          icon="images-outline"
          title="Nothing posted yet"
          body="Tap Create to share an update, recipe, or playlist. Your followers see it here and on your profile."
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionHead: {
    gap: 4,
    marginBottom: Spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
