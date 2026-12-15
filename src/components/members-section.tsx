import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BirthdayCard } from '@/components/birthday-card';
import { Pill, PillRow, PillSearch } from '@/components/instructor-hub';
import { Tip } from '@/components/tip';
import { Avatar, Button, Row, Chip, EmptyState, Icon, SectionHeader, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { daysUntilBirthday, sinceLabel } from '@/lib/dates';
import { carePreview, hasMemberCare, hasPrep, matchesMemberQuery } from '@/lib/member-care';
import { clientName } from '@/lib/names';
import { useStore } from '@/lib/store';

type Filter = 'all' | 'prep' | 'care' | 'regulars';

/** Members: who follows you, with search, filters and member care. Used on the instructor Home. */
export function MembersSection() {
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
    <View>
      <Tip
        id="tip-followers"
        text="Everyone who follows you. Tap a name to log what they love, working weights, and prep for their next class. Only you can see it."
        pointer="none"
      />
      <BirthdayCard />
      {hasMembers ? (
        <>
          <PillSearch
            value={query}
            onChange={setQuery}
            placeholder="Search name, likes, weights"
            addLabel="Invite people"
            addIcon="qr-code-outline"
            onAdd={() => router.push('/qr')}
          />
          <PillRow>
            <Pill label="Everyone" selected={filter === 'all'} onPress={() => setFilter('all')} />
            <Pill label={`Prep${prepCount ? ` · ${prepCount}` : ''}`} icon="sparkles-outline" selected={filter === 'prep'} onPress={() => setFilter('prep')} />
            <Pill label={`Notes${careCount ? ` · ${careCount}` : ''}`} selected={filter === 'care'} onPress={() => setFilter('care')} />
            <Pill label={`Regulars${regularCount ? ` · ${regularCount}` : ''}`} selected={filter === 'regulars'} onPress={() => setFilter('regulars')} />
          </PillRow>
          <SectionHeader
            title={filter === 'all' ? 'Everyone' : filter === 'prep' ? 'Ready to prep' : filter === 'care' ? 'With notes' : 'Regulars'}
            count={rows.length}
          />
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
                        {bday !== null && bday <= 7 ? (
                          <Chip label={bday === 0 ? 'Birthday today' : `Bday in ${bday}d`} icon="gift-outline" tone="warn" />
                        ) : null}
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
              body={filter === 'prep' ? 'Open a member and add a prep note for their next class.' : 'Try another search or filter.'}
            />
          )}
        </>
      ) : (
        <View style={{ gap: Spacing.lg }}>
          <EmptyState icon="people-outline" title="Nobody follows you yet" body="Share your QR after class. One scan and they land here for you to manage." />
          <Button icon="qr-code-outline" label="Invite people" onPress={() => router.push('/qr')} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clientRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
