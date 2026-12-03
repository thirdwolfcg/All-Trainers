import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { BirthdayCard } from '@/components/birthday-card';
import { MyClassesPanel } from '@/components/my-classes';
import { Screen } from '@/components/screen';
import { Tip } from '@/components/tip';
import { Avatar, Button, Row, Chip, EmptyState, Icon, SectionHeader, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { daysUntilBirthday, sinceLabel } from '@/lib/dates';
import { carePreview, hasMemberCare, hasPrep, matchesMemberQuery } from '@/lib/member-care';
import { clientName } from '@/lib/names';
import { useStore } from '@/lib/store';

/** Gap above the tab bar inside the tab content area. */
const FAB_GAP = Spacing.md;

type Filter = 'all' | 'prep' | 'care' | 'regulars';

export default function ActivityScreen() {
  const { role } = useStore();
  return role === 'instructor' ? (
    <MemberList />
  ) : (
    <Screen eyebrow="Your receipts" title="My classes" subtitle="Every class counts. Literally, we count them.">
      <MyClassesPanel />
    </Screen>
  );
}

/* ---------- Instructor: member roster ---------- */

function MemberList() {
  const store = useStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const hasMembers = store.clients.length > 0;

  const rows = useMemo(() => {
    return store.clients
      .map((c) => {
        const visits = store.attendance.filter((a) => a.clientId === c.id && a.instructorId === store.meId);
        const last = visits
          .map((v) => v.date)
          .sort()
          .at(-1);
        return { client: c, count: visits.length, last };
      })
      .filter(({ client, count }) => {
        if (!matchesMemberQuery(client, query)) return false;
        if (filter === 'prep') return hasPrep(client);
        if (filter === 'care') return hasMemberCare(client);
        if (filter === 'regulars') return count >= 3;
        return true;
      })
      .sort((a, b) => {
        // Prep-ready members float up when browsing Everyone.
        if (filter === 'all') {
          const ap = hasPrep(a.client) ? 1 : 0;
          const bp = hasPrep(b.client) ? 1 : 0;
          if (ap !== bp) return bp - ap;
        }
        return b.count - a.count;
      });
  }, [store.clients, store.attendance, store.meId, query, filter]);

  const prepCount = store.clients.filter(hasPrep).length;
  const careCount = store.clients.filter(hasMemberCare).length;
  const regularCount = store.clients.filter((c) => store.attendance.filter((a) => a.clientId === c.id && a.instructorId === store.meId).length >= 3).length;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        eyebrow="Your people"
        title="Members"
        subtitle={`${store.clients.length} ${store.clients.length === 1 ? 'person follows' : 'people follow'} you. Track likes, weights, and prep notes so every class feels personal.`}>
        <Tip
          id="tip-followers"
          text="Everyone who follows you. Tap a name to log what they love, working weights, and prep for their next class. Only you can see it."
          pointer="none"
        />
        <BirthdayCard />
        {hasMembers ? (
          <>
            <View style={styles.filters}>
              <Chip label="Everyone" selected={filter === 'all'} onPress={() => setFilter('all')} />
              <Chip label={`Prep${prepCount ? ` · ${prepCount}` : ''}`} icon="sparkles-outline" selected={filter === 'prep'} onPress={() => setFilter('prep')} tone="plum" />
              <Chip label={`Notes${careCount ? ` · ${careCount}` : ''}`} selected={filter === 'care'} onPress={() => setFilter('care')} />
              <Chip label={`Regulars${regularCount ? ` · ${regularCount}` : ''}`} selected={filter === 'regulars'} onPress={() => setFilter('regulars')} />
            </View>
            <SectionHeader title={filter === 'all' ? 'Everyone' : filter === 'prep' ? 'Ready to prep' : filter === 'care' ? 'With notes' : 'Regulars'} count={rows.length} />
            <View style={styles.search}>
              <Icon name="search" size={18} color="textMuted" />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search name, likes, weights…"
                placeholderTextColor={Colors.textMuted}
                style={styles.searchInput}
              />
            </View>
            {rows.length ? (
              <View>
                {rows.map(({ client, count, last }) => {
                  const bday = client.birthday ? daysUntilBirthday(client.birthday) : null;
                  const preview = carePreview(client);
                  return (
                    <Row key={client.id} onPress={() => router.push({ pathname: '/client/[id]', params: { id: client.id } })} style={styles.clientRow}>
                      <Avatar name={client.name} size={46} uri={store.photoOf(client.id)} />
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text variant="heading">{clientName(client.name)}</Text>
                        <Text variant="small" color="textSecondary">
                          {count} {count === 1 ? 'class' : 'classes'} with you
                          {last ? ` · last class ${sinceLabel(last)}` : ' · new follower'}
                        </Text>
                        {preview ? (
                          <Text variant="small" color="primaryDeep" numberOfLines={1}>
                            {hasPrep(client) ? `Prep · ${preview}` : preview}
                          </Text>
                        ) : null}
                        <View style={styles.tagRow}>
                          {client.isPremium ? <Chip label="Premium" icon="diamond-outline" tone="blush" /> : null}
                          {bday !== null && bday <= 7 ? <Chip label={bday === 0 ? 'Birthday today' : `Bday in ${bday}d`} icon="gift-outline" tone="warn" /> : null}
                          {hasPrep(client) ? <Chip label="Prep ready" icon="sparkles-outline" tone="plum" /> : null}
                          {!hasPrep(client) && client.needs?.trim() ? <Chip label="Needs" tone="warn" /> : null}
                          {!hasPrep(client) && client.likes?.trim() ? <Chip label="Likes" tone="mint" /> : null}
                          {!hasPrep(client) && client.weights?.trim() ? <Chip label="Weights" /> : null}
                        </View>
                      </View>
                      <Icon name="chevron-forward" size={18} color="textMuted" />
                    </Row>
                  );
                })}
              </View>
            ) : (
              <EmptyState
                icon="search-outline"
                title={filter === 'prep' ? 'Nobody to prep yet' : 'No matches'}
                body={
                  filter === 'prep'
                    ? 'Open a member and add a prep note for their next class.'
                    : 'Try another search or filter.'
                }
              />
            )}
          </>
        ) : (
          <View style={{ gap: Spacing.lg }}>
            <EmptyState
              icon="people-outline"
              title="Nobody follows you yet"
              body="Share your QR after class. One scan and they land here for you to manage."
            />
            <Button icon="qr-code-outline" label="Invite people" onPress={() => router.push('/qr')} />
          </View>
        )}
      </Screen>
      {hasMembers ? (
        <View pointerEvents="box-none" style={[styles.fabAnchor, { bottom: FAB_GAP, right: Spacing.xl }]}>
          <Pressable
            onPress={() => router.push('/qr')}
            accessibilityRole="button"
            accessibilityLabel="Invite people"
            style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}>
            <Icon name="qr-code-outline" size={24} color="onPrimary" />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.lg },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.lg,
    height: 46,
    marginBottom: Spacing.lg,
  },
  searchInput: { flex: 1, fontSize: 15, color: Colors.text, height: '100%' },
  clientRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fabAnchor: { position: 'absolute', zIndex: 20 },
  fab: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabPressed: { backgroundColor: Colors.primaryDeep },
});
