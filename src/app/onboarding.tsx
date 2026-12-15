import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Button, Chip, Field, Icon, Text, type IconName } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useStore } from '@/lib/store';
import { styleLabel, type Role, type Style } from '@/lib/types';

const STYLE_OPTIONS: Style[] = ['pilates', 'yoga', 'cycle', 'barre', 'strength', 'hiit', 'dance'];

function RoleCard({ icon, title, body, selected, onPress }: { icon: IconName; title: string; body: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected }}>
      <View style={[styles.roleCard, selected && styles.roleCardActive]}>
        <View style={[styles.roleIcon, selected && { backgroundColor: Colors.primary }]}>
          <Icon name={icon} size={22} color={selected ? 'onPrimary' : 'primaryDeep'} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading">{title}</Text>
          <Text variant="small" color="textSecondary">
            {body}
          </Text>
        </View>
        <Icon name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={selected ? 'primary' : 'textMuted'} />
      </View>
    </Pressable>
  );
}

export default function Onboarding() {
  const { createProfile, signOut, session } = useAuth();
  const [step, setStep] = useState(0);
  const { pendingRole, setTourPending } = useStore();
  const [role, setRole] = useState<Role | null>(pendingRole);
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [instagram, setInstagram] = useState('');
  const [tiktok, setTiktok] = useState('');
  const [teach, setTeach] = useState<Style[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const isInstructor = role === 'instructor';
  const handleOk = /^[a-z0-9_.]{3,30}$/.test(handle);

  const finish = async () => {
    if (!role) return;
    setBusy(true);
    // Home opens the welcome tour once the account exists.
    setTourPending(true);
    setError(undefined);
    const res = await createProfile({
      role,
      displayName: name,
      handle: isInstructor ? handle : undefined,
      bio: isInstructor ? bio : undefined,
      styles: isInstructor ? teach : [],
      neighborhood,
      instagram: isInstructor ? instagram : undefined,
      tiktok: isInstructor ? tiktok : undefined,
    });
    setBusy(false);
    if (res.error) {
      setError(res.error);
    }
  };

  const totalSteps = 2;
  const stepLabel = (n: number) => `Step ${n} of ${totalSteps}`;

  if (step === 0) {
    return (
      <Screen
        eyebrow={role ? stepLabel(1) : undefined}
        title="Hiii, taking a class or teaching it?"
        subtitle="Teach and take? Love that. Just use a separate email for each side.">
        <View style={{ gap: Spacing.md, marginBottom: Spacing.xxl }}>
          <RoleCard
            icon="heart-outline"
            title="I take classes"
            body="Follow instructors, see their schedules, track your classes."
            selected={role === 'client'}
            onPress={() => setRole('client')}
          />
          <RoleCard
            icon="megaphone-outline"
            title="I teach classes"
            body="Post your schedule once, keep your people close, grow your crew."
            selected={role === 'instructor'}
            onPress={() => setRole('instructor')}
          />
        </View>
        <Button label="Next" disabled={!role} onPress={() => setStep(1)} />
        <Button kind="ghost" label={`Not ${session?.user.email ?? 'you'}? Sign out`} onPress={signOut} style={{ marginTop: Spacing.sm }} />
      </Screen>
    );
  }

  if (step === 1) {
    const canContinue = name.trim().length > 0 && (!isInstructor || (handleOk && teach.length > 0));
    return (
      <Screen
        eyebrow={stepLabel(2)}
        title={isInstructor ? 'Set up your profile' : 'What should we call you?'}
        subtitle={isInstructor ? 'This is what regulars see when they find you.' : 'Your instructors will see this name.'}>
        <View style={{ gap: Spacing.lg, marginBottom: Spacing.xxl }}>
          <Field
            label="Name"
            value={name}
            onChangeText={setName}
            placeholder={isInstructor ? 'Maya Chen' : 'First name and last initial is fine'}
            autoComplete="name"
          />
          {isInstructor ? (
            <>
              <Field
                label="Handle"
                value={handle}
                onChangeText={(t) => setHandle(t.toLowerCase().replace(/[^a-z0-9_.]/g, ''))}
                placeholder="mayamoves"
                autoCapitalize="none"
                hint="Lowercase letters, numbers, dots and underscores. Match your Instagram if you can."
              />
              <View style={{ gap: 6 }}>
                <Text variant="caption" color="textSecondary">
                  WHAT YOU TEACH
                </Text>
                <View style={styles.wrap}>
                  {STYLE_OPTIONS.map((s) => (
                    <Chip
                      key={s}
                      label={styleLabel(s)}
                      selected={teach.includes(s)}
                      onPress={() => setTeach(teach.includes(s) ? teach.filter((x) => x !== s) : [...teach, s])}
                    />
                  ))}
                </View>
              </View>
              <Field
                label="Instagram"
                value={instagram}
                onChangeText={(t) => setInstagram(t.replace(/[^A-Za-z0-9_.@]/g, ''))}
                placeholder="@yourhandle"
                autoCapitalize="none"
                hint="Optional. Shows on your profile so regulars can find you."
              />
              <Field
                label="TikTok"
                value={tiktok}
                onChangeText={(t) => setTiktok(t.replace(/[^A-Za-z0-9_.@]/g, ''))}
                placeholder="@yourhandle"
                autoCapitalize="none"
                hint="Optional."
              />
              <Field
                label="Bio"
                value={bio}
                onChangeText={setBio}
                placeholder="Your vibe in a sentence or two"
                multiline
                style={{ minHeight: 88, paddingTop: 12, textAlignVertical: 'top' }}
              />
            </>
          ) : null}
          <Field
            label="Neighborhood"
            value={neighborhood}
            onChangeText={setNeighborhood}
            placeholder="LoHi, RiNo, Wash Park…"
            hint="Optional. Helps us show classes near you."
          />
          {error ? (
            <Text variant="small" color="blushDeep">
              {error}
            </Text>
          ) : null}
        </View>
        <Button label={busy ? 'Saving…' : 'Finish'} disabled={!canContinue || busy} onPress={finish} />
        <Button kind="ghost" label="Back" onPress={() => setStep(0)} style={{ marginTop: Spacing.sm }} />
      </Screen>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  roleCardActive: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  roleIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
