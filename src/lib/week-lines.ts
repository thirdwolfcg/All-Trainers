/**
 * The line under the My Week headline. Rotates each time the screen opens
 * and always uses the instructor's real numbers for the next 7 days.
 */
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function weekLine(
  {
    name,
    classes,
    studios,
    studioName,
  }: {
    name: string;
    classes: number;
    studios: number;
    studioName?: string;
  },
  seed: number,
): string {
  const pick = (lines: string[]) => lines[Math.floor(seed * lines.length) % lines.length];
  const c = plural(classes, 'class', 'classes');
  const s = plural(studios, 'studio', 'studios');
  const hey = `Hey ${name}`;

  if (classes === 0) {
    return pick([
      `${hey}, a little planning leaves more room for connection.`,
      `${hey}, empty week, full potential.`,
      `${hey}, add a class and your people see it right away.`,
      `${hey}, room for something new this week.`,
      `${hey}, your people are waiting when you're ready.`,
    ]);
  }

  if (classes === 1) {
    return pick([
      `${hey}, one class — make it the one they talk about.`,
      `${hey}, a little planning leaves more room for connection.`,
      `${hey}, small week, big energy. Drop a note for your crew.`,
      `${hey}, one class this week. Say hi to your regulars.`,
    ]);
  }

  if (studios === 1) {
    return pick([
      `${hey}, ${c}${studioName ? ` at ${studioName}` : ''} — you're booked and busy.`,
      `${hey}, ${c} this week, all in one place.`,
      `${hey}, a little planning leaves more room for connection.`,
    ]);
  }

  return pick([
    `${hey}, ${c} across ${s} — one schedule, one you.`,
    `${hey}, a little planning leaves more room for connection.`,
    `${hey}, teaching all over town? Your whole week lives right here.`,
    `${hey}, you're everywhere this week. ${c}, ${s}.`,
  ]);
}
