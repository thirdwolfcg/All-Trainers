import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { avatarUrl, uploadAvatar } from '@/lib/live';
import { useStore } from '@/lib/store';
import { useToast } from '@/lib/toast';

import { Avatar, Button, Text } from './ui';

/** Add, change or remove your profile photo. Saves right away, separate from the rest of the form. */
export function ProfilePhoto({ name }: { name: string }) {
  const store = useStore();
  const toast = useToast();
  const photo = store.photoOf(store.meId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (res.canceled || !res.assets[0]) return;
    const uri = res.assets[0].uri;
    setError(undefined);
    if (!store.live) {
      store.setMyPhoto(uri);
      toast('Photo updated (preview only, nothing was saved).');
      return;
    }
    setBusy(true);
    const up = await uploadAvatar(store.meId, uri, res.assets[0].mimeType);
    setBusy(false);
    if (up.error || !up.path) {
      setError(`The photo didn't upload. ${up.error ?? ''}`.trim());
      return;
    }
    store.setMyPhoto(avatarUrl(up.path) ?? uri, up.path);
    toast('Photo updated.');
  };

  return (
    <View style={styles.row}>
      <Avatar name={name || 'You'} size={84} uri={photo} />
      <View style={{ flex: 1, gap: Spacing.sm }}>
        <Text variant="bodyStrong">Profile photo</Text>
        <View style={{ flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' }}>
          <Button
            size="sm"
            kind="outline"
            icon="camera-outline"
            label={busy ? 'Uploading…' : photo ? 'Change' : 'Add a photo'}
            disabled={busy}
            onPress={pick}
          />
          {photo && !busy ? (
            <Button
              size="sm"
              kind="ghost"
              label="Remove"
              onPress={() => {
                store.setMyPhoto(null, null);
                toast('Photo removed.');
              }}
            />
          ) : null}
        </View>
        {error ? (
          <Text variant="small" color="blushDeep">
            {error}
          </Text>
        ) : (
          <Text variant="small" color="textSecondary">
            A clear photo of your face helps people recognize you at the studio.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
});
