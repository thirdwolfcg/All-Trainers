import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { coverUrl, uploadCover } from '@/lib/live';
import { useStore } from '@/lib/store';

import { Button, Icon, Text } from './ui';

/** A cover as the forms hold it: the storage path to save (null = removed) and a URL to show. */
export type CoverValue = { path?: string | null; url?: string };

/**
 * Pick a cover image for a class or event. On a real account it uploads right
 * away into the instructor's folder; in preview it only shows the picked photo.
 */
export function CoverPicker({
  value,
  onChange,
  fallbackUrl,
  label = 'Cover photo',
}: {
  value: CoverValue;
  onChange: (v: CoverValue) => void;
  fallbackUrl?: string;
  label?: string;
}) {
  const store = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const shown = value.url ?? (value.path === null ? undefined : fallbackUrl);

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 0.8 });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    setError(undefined);
    if (!store.live) {
      onChange({ url: asset.uri });
      return;
    }
    setBusy(true);
    const up = await uploadCover(store.meId, asset.uri, asset.mimeType);
    setBusy(false);
    if (up.error || !up.path) {
      setError(`The photo didn't upload. ${up.error ?? ''}`.trim());
      return;
    }
    onChange({ path: up.path, url: coverUrl(up.path) });
  };

  return (
    <View style={{ gap: Spacing.sm }}>
      <Text variant="caption" color="textSecondary">
        {label.toUpperCase()}
      </Text>
      {shown ? (
        <Image source={{ uri: shown }} style={styles.preview} resizeMode="cover" accessibilityLabel={label} />
      ) : (
        <Pressable onPress={pick} style={styles.empty} accessibilityRole="button" accessibilityLabel={`Add a ${label.toLowerCase()}`}>
          <Icon name="image-outline" size={26} color="primary" />
          <Text variant="smallStrong" color="primary">
            {busy ? 'Uploading…' : 'Add a cover photo'}
          </Text>
        </Pressable>
      )}
      {shown ? (
        <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' }}>
          <Button size="sm" kind="outline" icon="image-outline" label={busy ? 'Uploading…' : 'Change'} disabled={busy} onPress={pick} />
          {value.url || value.path ? <Button size="sm" kind="ghost" label="Remove" onPress={() => onChange({ path: null, url: undefined })} /> : null}
          {!value.url && !value.path && fallbackUrl ? (
            <Text variant="small" color="textSecondary" style={{ flex: 1 }}>
              Using the studio&apos;s photo
            </Text>
          ) : null}
        </View>
      ) : null}
      {error ? (
        <Text variant="small" color="blushDeep">
          {error}
        </Text>
      ) : (
        <Text variant="small" color="textSecondary">
          Optional. Shows at the top of the page and on people&apos;s schedules.
        </Text>
      )}
    </View>
  );
}

/** A cover image across the top of a class or event page. Hidden if it fails to load. */
export function CoverHero({ uri, label }: { uri?: string; label: string }) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) return null;
  return <Image source={{ uri }} style={styles.hero} resizeMode="cover" accessibilityLabel={label} onError={() => setFailed(true)} />;
}

/** A small square cover for list rows. Hidden if it fails to load. */
export function CoverThumb({ uri, size = 56 }: { uri?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) return null;
  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size, borderRadius: Radius.sm, backgroundColor: Colors.surface }}
      resizeMode="cover"
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  preview: { width: '100%', aspectRatio: 16 / 9, borderRadius: Radius.sm, backgroundColor: Colors.surface },
  empty: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
  },
  hero: { width: '100%', aspectRatio: 16 / 9, borderRadius: Radius.sm, backgroundColor: Colors.surface, marginBottom: Spacing.lg },
});
