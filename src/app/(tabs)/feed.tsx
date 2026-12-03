import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PostCard } from '@/components/cards';
import { Screen } from '@/components/screen';
import { Button, Chip, EmptyState, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getFeedSeenAt, markFeedSeen } from '@/lib/feed-seen';
import { useStore } from '@/lib/store';

/** Instructors: their own posts. Clients: posts from instructors they follow. */
export default function FeedScreen() {
  const store = useStore();
  return store.role === 'instructor' ? <MyFeed /> : <FollowingFeed />;
}

/** Instructors: everything they've posted, newest first. */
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
        <Text variant="heading" color="primaryDeep">
          Your community feed
        </Text>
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

/** Clients: playlists, recipes, and updates from people they follow. */
function FollowingFeed() {
  const store = useStore();
  const following = store.following.size;
  const posts = store.posts
    .filter((p) => store.following.has(p.instructorId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Snapshot new-post count for this visit, then mark the feed seen.
  const [newCount, setNewCount] = useState<number | null>(null);
  const newestId = posts[0]?.id;
  useEffect(() => {
    let live = true;
    (async () => {
      const seenAt = await getFeedSeenAt(store.meId);
      if (!live) return;
      const weekMs = 7 * 86400000;
      const now = Date.now();
      const count = seenAt
        ? posts.filter((p) => p.createdAt > seenAt).length
        : posts.filter((p) => now - new Date(p.createdAt).getTime() < weekMs).length;
      setNewCount(count);
      await markFeedSeen(store.meId);
    })();
    return () => {
      live = false;
    };
    // Only recompute when the person or top of feed changes — not on every posts array identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.meId, newestId, posts.length]);

  return (
    <Screen
      eyebrow="From your people"
      title="What's new."
      titleColor="primaryDeep"
      subtitle="Playlists, recipes, and updates from instructors you follow.">
      {newCount && newCount > 0 ? (
        <View style={styles.newRow}>
          <Chip label={newCount === 1 ? '1 new' : `${newCount} new`} icon="sparkles-outline" tone="plum" />
        </View>
      ) : null}

      {posts.length ? (
        <View>
          {posts.map((p) => (
            <PostCard key={p.id} post={p} showAuthor variant="compact" />
          ))}
        </View>
      ) : (
        <View style={{ gap: Spacing.lg }}>
          <EmptyState
            icon="newspaper-outline"
            title={following ? 'Nothing posted yet' : 'Your feed is empty'}
            body={
              following
                ? 'When they share a playlist, recipe, or update, it shows up here.'
                : 'Find instructors on Discover or scan their QR after class.'
            }
          />
          {!following ? <Button icon="search-outline" label="Find instructors" onPress={() => router.push('/discover')} /> : null}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionHead: {
    gap: 4,
    marginBottom: Spacing.lg,
  },
  newRow: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
});
