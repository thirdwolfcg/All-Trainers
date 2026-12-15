import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { KIND_ART, postIcon, postLabel } from '@/components/cards';
import { NotificationBell } from '@/components/notifications';
import { Avatar, EmptyState, Icon, Text, type IconName } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { relativeTime } from '@/lib/dates';
import { isPinterestUrl } from '@/lib/links';
import { useStore } from '@/lib/store';
import type { Post } from '@/lib/types';

export type HubTab = 'week' | 'posts' | 'members';

export const HUB_TABS: { id: HubTab; label: string }[] = [
  { id: 'week', label: 'Your week' },
  { id: 'posts', label: 'Your posts' },
  { id: 'members', label: 'Regulars' },
];

/** Profile header: photo, name and View profile on the left; share, notifications and settings on the right. */
export function HubHeader({ id, name }: { id: string; name: string }) {
  const store = useStore();
  const openProfile = () => router.push({ pathname: '/instructor/[id]', params: { id } });
  return (
    <View style={styles.header}>
      <Pressable onPress={openProfile} accessibilityRole="link" accessibilityLabel="View profile" style={styles.identity}>
        <Avatar name={name} size={60} uri={store.photoOf(id)} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="title" numberOfLines={1}>
            {name}
          </Text>
          <Text variant="smallStrong">View profile</Text>
        </View>
      </Pressable>
      <View style={styles.headerActions}>
        <HeaderIcon icon="share-outline" label="Share my profile" onPress={() => router.push('/qr')} />
        <NotificationBell bare />
        <HeaderIcon icon="settings-outline" label="Settings" onPress={() => router.navigate('/(tabs)/me')} />
      </View>
    </View>
  );
}

function HeaderIcon({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={styles.headerIcon}>
      <Icon name={icon} size={24} color="text" />
    </Pressable>
  );
}

/** The three sections, centered, with a bar under the one you're on. */
export function HubTabs({ value, onChange }: { value: HubTab; onChange: (t: HubTab) => void }) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {HUB_TABS.map((t) => {
        const active = t.id === value;
        return (
          <Pressable key={t.id} onPress={() => onChange(t.id)} accessibilityRole="tab" accessibilityState={{ selected: active }} style={styles.tab}>
            <Text variant={active ? 'bodyStrong' : 'body'} color={active ? 'text' : 'textSecondary'} style={{ fontSize: 17 }}>
              {t.label}
            </Text>
            <View style={[styles.tabBar, active && styles.tabBarActive]} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Rounded search field with a plus button beside it. */
export function PillSearch({
  value,
  onChange,
  placeholder,
  addLabel,
  onAdd,
  addIcon = 'add',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  addLabel: string;
  onAdd: () => void;
  addIcon?: IconName;
}) {
  return (
    <View style={styles.searchRow}>
      <View style={styles.search}>
        <Icon name="search" size={20} color="text" />
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={Colors.textMuted}
          style={styles.searchInput}
          accessibilityLabel={placeholder}
        />
        {value ? (
          <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8}>
            <Icon name="close-circle" size={18} color="textMuted" />
          </Pressable>
        ) : null}
      </View>
      <Pressable onPress={onAdd} accessibilityRole="button" accessibilityLabel={addLabel} hitSlop={6} style={styles.add}>
        <Icon name={addIcon} size={30} color="text" />
      </Pressable>
    </View>
  );
}

/** Soft gray filter pill. Dark when selected. */
export function Pill({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} style={[styles.pill, selected && styles.pillActive]}>
      {icon ? <Icon name={icon} size={16} color={selected ? 'onPrimary' : 'text'} /> : null}
      <Text variant="bodyStrong" color={selected ? 'onPrimary' : 'text'} style={{ fontSize: 15 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function PillRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll} contentContainerStyle={styles.pills}>
      {children}
    </ScrollView>
  );
}

/* ---------- Your posts: boards like Pinterest ---------- */

type Board = { id: string; label: string; icon: IconName; match: (p: Post) => boolean };

const BOARDS: Board[] = [
  { id: 'pin', label: 'Pinterest', icon: 'logo-pinterest', match: (p) => p.kind === 'photo' && isPinterestUrl(p.linkUrl) },
  { id: 'recipe', label: 'Recipes', icon: 'restaurant-outline', match: (p) => p.kind === 'recipe' },
  { id: 'playlist', label: 'Playlists', icon: 'musical-notes-outline', match: (p) => p.kind === 'playlist' },
  { id: 'video', label: 'Videos', icon: 'play-circle-outline', match: (p) => p.kind === 'video' },
  { id: 'photo', label: 'Photos', icon: 'image-outline', match: (p) => p.kind === 'photo' && !isPinterestUrl(p.linkUrl) },
  { id: 'note', label: 'Updates', icon: 'chatbubble-ellipses-outline', match: (p) => p.kind === 'note' },
];

function matchesQuery(p: Post, q: string) {
  if (!q) return true;
  const s = q.toLowerCase();
  return p.title.toLowerCase().includes(s) || p.body.toLowerCase().includes(s) || postLabel(p).toLowerCase().includes(s);
}

export function PostsSection({ meId }: { meId: string }) {
  const store = useStore();
  const [query, setQuery] = useState('');
  const [board, setBoard] = useState<string | null>(null);
  const mine = useMemo(() => store.posts.filter((p) => p.instructorId === meId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [store.posts, meId]);
  const boards = BOARDS.map((b) => ({ ...b, posts: mine.filter(b.match) })).filter((b) => b.posts.length > 0);
  const active = BOARDS.find((b) => b.id === board);
  const q = query.trim();
  const showBoards = !active && !q;
  const list = mine.filter((p) => (!active || active.match(p)) && matchesQuery(p, q));

  return (
    <View>
      <PillSearch value={query} onChange={setQuery} placeholder="Search your posts" addLabel="New post" onAdd={() => router.push('/post/new')} />
      <PillRow>
        <Pill label="All" selected={!active} onPress={() => setBoard(null)} />
        {boards.map((b) => (
          <Pill key={b.id} label={b.label} selected={board === b.id} onPress={() => setBoard(board === b.id ? null : b.id)} />
        ))}
      </PillRow>

      {!mine.length ? (
        <EmptyState
          icon="images-outline"
          title="Nothing posted yet"
          body="Tap + to share an update, recipe, playlist or something from Pinterest. Your regulars see it on their Home and on your profile."
        />
      ) : showBoards ? (
        <View style={styles.grid}>
          {boards.map((b) => (
            <BoardTile key={b.id} label={b.label} icon={b.icon} posts={b.posts} onPress={() => setBoard(b.id)} />
          ))}
        </View>
      ) : list.length ? (
        <View style={styles.grid}>
          {list.map((p) => (
            <PostTile key={p.id} post={p} />
          ))}
        </View>
      ) : (
        <EmptyState icon="search-outline" title="No matches" body="Try another word or filter." />
      )}
    </View>
  );
}

/** One image of a post, or a soft tile with its icon when there's no photo. */
function PostImage({ post, style }: { post: Post; style: object }) {
  const [failed, setFailed] = useState(false);
  if (post.imageUrl && !failed) {
    return <Image source={{ uri: post.imageUrl }} style={style} resizeMode="cover" onError={() => setFailed(true)} />;
  }
  return (
    <View style={[style, styles.fallback, { backgroundColor: KIND_ART[post.kind] }]}>
      <Icon name={postIcon(post)} size={26} color="primary" />
    </View>
  );
}

function BoardTile({ label, icon, posts, onPress }: { label: string; icon: IconName; posts: Post[]; onPress: () => void }) {
  const [a, b, c] = posts;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${posts.length} posts`} style={styles.cell}>
      <View style={styles.collage}>
        <View style={styles.collageMain}>{a ? <PostImage post={a} style={styles.fill} /> : null}</View>
        <View style={styles.collageSide}>
          <View style={styles.collageSmall}>{b ? <PostImage post={b} style={styles.fill} /> : <View style={[styles.fill, styles.empty]} />}</View>
          <View style={styles.collageSmall}>{c ? <PostImage post={c} style={styles.fill} /> : <View style={[styles.fill, styles.empty]} />}</View>
        </View>
      </View>
      <View style={styles.cellText}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name={icon} size={15} color="text" />
          <Text variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>
            {label}
          </Text>
        </View>
        <Text variant="small" color="text">
          {posts.length} {posts.length === 1 ? 'post' : 'posts'}{' '}
          <Text variant="small" color="textSecondary">
            {relativeTime(posts[0].createdAt)}
          </Text>
        </Text>
      </View>
    </Pressable>
  );
}

function PostTile({ post }: { post: Post }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${post.title}, ${postLabel(post)}`}
      style={styles.cell}>
      <PostImage post={post} style={styles.tile} />
      <View style={styles.cellText}>
        <Text variant="bodyStrong" numberOfLines={2}>
          {post.title}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icon name={postIcon(post)} size={13} color="textSecondary" />
          <Text variant="small" color="textSecondary">
            {postLabel(post)} · {relativeTime(post.createdAt)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const GAP = Spacing.md;

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.xl },
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  headerIcon: { padding: 4 },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.xl, marginBottom: Spacing.xl },
  tab: { alignItems: 'center', gap: 6 },
  tabBar: { height: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: 'transparent' },
  tabBarActive: { backgroundColor: Colors.text },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.md },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    paddingHorizontal: Spacing.lg,
  },
  searchInput: { flex: 1, fontSize: 16, color: Colors.text, height: '100%' },
  add: { padding: 2 },
  pillScroll: { flexGrow: 0, marginBottom: Spacing.xl },
  pills: { flexDirection: 'row', gap: Spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.lg,
    height: 40,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surface,
  },
  pillActive: { backgroundColor: Colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, rowGap: Spacing.xl },
  cell: { width: `48%`, flexGrow: 1, maxWidth: '50%' },
  cellText: { paddingHorizontal: 4, paddingTop: Spacing.sm, gap: 2 },
  collage: { flexDirection: 'row', aspectRatio: 1.5, borderRadius: Radius.md, overflow: 'hidden', gap: 2, backgroundColor: Colors.background },
  collageMain: { flex: 2 },
  collageSide: { flex: 1, gap: 2 },
  collageSmall: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  empty: { backgroundColor: Colors.surface },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  tile: { width: '100%', aspectRatio: 0.8, borderRadius: Radius.md },
});
