import { startOfDay } from './dates';

/** Ephemeral My Week day selection, shared with Create → class/event forms. */
let selected: Date | null = null;

export function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseYmd(value: string | string[] | undefined): Date | null {
  const s = Array.isArray(value) ? value[0] : value;
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const d = startOfDay(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function setCalendarSelectedDay(d: Date) {
  selected = startOfDay(d);
}

export function getCalendarSelectedDay(): Date | null {
  return selected;
}
