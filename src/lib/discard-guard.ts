import { usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

/** Warn before leaving a composer with unsaved input. */
export function useDiscardGuard(dirty: boolean, title = 'Discard changes?', body = 'You have unsaved changes.') {
  const [allowLeave, setAllowLeave] = useState(false);
  const prevent = dirty && !allowLeave;

  usePreventRemove(prevent, ({ repeat }) => {
    Alert.alert(title, body, [
      { text: 'Keep editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setAllowLeave(true);
          // Let the next navigation attempt through after clearing the guard.
          requestAnimationFrame(() => repeat());
        },
      },
    ]);
  });
}
