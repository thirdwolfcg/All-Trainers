import type { Client } from './types';

export type MemberCareFields = Pick<
  Client,
  'preferences' | 'likes' | 'avoid' | 'needs' | 'exercises' | 'weights' | 'prepNotes'
>;

const CARE_KEYS = ['prepNotes', 'needs', 'avoid', 'likes', 'exercises', 'weights', 'preferences'] as const;

/** True when any private care field has content. */
export function hasMemberCare(c: MemberCareFields): boolean {
  return CARE_KEYS.some((k) => !!c[k]?.trim());
}

/** True when there's something to prep before their next class. */
export function hasPrep(c: Pick<Client, 'prepNotes'>): boolean {
  return !!c.prepNotes?.trim();
}

/** Needs coaching attention in a group class (mods, avoid, or prep). */
export function needsAttention(c: MemberCareFields): boolean {
  return !!(c.prepNotes?.trim() || c.needs?.trim() || c.avoid?.trim());
}

/** Short preview for roster rows (prefers prep, then needs, then likes). */
export function carePreview(c: MemberCareFields): string | undefined {
  for (const k of CARE_KEYS) {
    const v = c[k]?.trim();
    if (v) return v;
  }
  return undefined;
}

/** Case-insensitive match across name + care fields. */
export function matchesMemberQuery(c: Pick<Client, 'name'> & MemberCareFields, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [c.name, ...CARE_KEYS.map((k) => c[k])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(q);
}

/** Sort members who need coaching attention first, then those with any care notes. */
export function sortForClassPrep<T extends MemberCareFields>(a: T, b: T): number {
  const score = (c: MemberCareFields) => (needsAttention(c) ? 2 : 0) + (hasMemberCare(c) ? 1 : 0);
  return score(b) - score(a);
}

export type ClassFocusChip = { key: string; label: string; tone: 'warn' | 'plum' | 'mint' | 'default' };

/** Compact focus chips summarizing the room for the instructor. */
export function classFocusChips(members: MemberCareFields[]): ClassFocusChip[] {
  const chips: ClassFocusChip[] = [];
  const withNeeds = members.filter((m) => m.needs?.trim()).length;
  const withAvoid = members.filter((m) => m.avoid?.trim()).length;
  const withPrep = members.filter((m) => m.prepNotes?.trim()).length;
  const withWeights = members.filter((m) => m.weights?.trim()).length;
  const withExercises = members.filter((m) => m.exercises?.trim()).length;
  const withLikes = members.filter((m) => m.likes?.trim()).length;

  if (withNeeds) chips.push({ key: 'needs', label: `${withNeeds} need${withNeeds === 1 ? 's' : ''} mods`, tone: 'warn' });
  if (withAvoid) chips.push({ key: 'avoid', label: `${withAvoid} to soft-pedal`, tone: 'warn' });
  if (withPrep) chips.push({ key: 'prep', label: `${withPrep} prep note${withPrep === 1 ? '' : 's'}`, tone: 'plum' });
  if (withWeights) chips.push({ key: 'weights', label: `${withWeights} with weights`, tone: 'default' });
  if (withExercises) chips.push({ key: 'exercises', label: `${withExercises} exercise tip${withExercises === 1 ? '' : 's'}`, tone: 'mint' });
  if (withLikes) chips.push({ key: 'likes', label: `${withLikes} like${withLikes === 1 ? 's' : ''} logged`, tone: 'mint' });
  return chips;
}
