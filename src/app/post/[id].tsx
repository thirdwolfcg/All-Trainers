import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';

import { postIcons, postKindLabel } from '@/components/cards';
import { SafetyMenu } from '@/components/safety-menu';
import { Screen } from '@/components/screen';
import { Avatar, Button, EmptyState, Icon, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { relativeTime } from '@/lib/dates';
import { linkButton } from '@/lib/links';
import { useStore } from '@/lib/store';
import { useToast } from '@/lib/toast';

export default function PostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const toast = useToast();
  const post = store.posts.find((p) => p.id === id);
  const instructor = post ? store.instructor(post.instructorId) : undefined;

  if (!post || !instructor) {
    return (
      <Screen nav padTop={false}>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState icon="document-text-outline" title="Post not found" body="It may have been deleted." />
      </Screen>
    );
  }

  const isOwner = store.role === 'instructor' && store.meId === post.instructorId;

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: isOwner
            ? undefined
            : () => <SafetyMenu targetType="post" targetId={post.id} personId={instructor.id} personName={instructor.name} size={20} />,
        }}
      />
      <Screen padTop={false}>
        <View style={styles.meta}>
          <Icon name={postIcons[post.kind]} size={16} color="primary" />
          <Text variant="eyebrow" color="textSecondary">
            {postKindLabel[post.kind]} · {relativeTime(post.createdAt)}
          </Text>
        </View>

        <Text variant="display" style={{ marginBottom: Spacing.lg }}>
          {post.title}
        </Text>

        <Pressable
          onPress={() => router.push({ pathname: '/instructor/[id]', params: { id: instructor.id } })}
          style={styles.author}
          accessibilityRole="link"
          accessibilityLabel={`See ${instructor.name}'s profile`}>
          <Avatar name={instructor.name} size={40} uri={store.photoOf(instructor.id)} />
          <Text variant="bodyStrong" color="primary">
            {instructor.name}
          </Text>
        </Pressable>

        {post.imageUrl ? (
          <Image source={{ uri: post.imageUrl }} style={styles.image} resizeMode="cover" accessibilityLabel={`Photo for ${post.title}`} />
        ) : (
          <View style={styles.fallback} accessibilityLabel={`${postKindLabel[post.kind]} post`}>
            <Icon name={postIcons[post.kind]} size={36} color="primary" />
          </View>
        )}

        <Text variant="body" color="textSecondary" style={{ marginBottom: Spacing.lg }}>
          {post.body}
        </Text>

        {post.linkUrl ? (
          <Button
            kind="outline"
            icon={linkButton(post.linkUrl, post.kind).icon}
            label={linkButton(post.linkUrl, post.kind).label}
            onPress={() => Linking.openURL(post.linkUrl!)}
            style={{ alignSelf: 'flex-start', marginBottom: Spacing.xl }}
          />
        ) : null}

        {isOwner ? (
          <Button
            kind="outline"
            icon="trash-outline"
            label="Delete post"
            onPress={() => {
              const removed = store.deletePost(post.id);
              if (removed) {
                toast('Post deleted.', { label: 'Undo', onPress: () => store.restorePost(removed) });
                router.back();
              }
            }}
          />
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surface,
    marginBottom: Spacing.lg,
  },
  fallback: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radius.sm,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
});
