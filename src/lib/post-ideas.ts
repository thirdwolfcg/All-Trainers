import type { ClassSession, PostKind, Style } from '@/lib/types';

/**
 * Post prompts for instructors, timed around their classes.
 * Mix of playlist, recipe, video, and note — all class-adjacent, not personal
 * lifestyle dumps. Playlists = the class set. Keep prompts short; rotate tones.
 *
 * For now these are written by us. The plan is for the AI to write them from
 * the instructor's own class, style, past posts and what their followers engage with.
 */
/** pin: share a Pinterest pin or board (saved as a photo post with the Pinterest link). */
export type PostIdea = { id: string; kind: PostKind; prompt: string; titleHint: string; styles?: Style[]; pin?: boolean };
export type IdeaMoment = 'before' | 'after' | 'anytime';

const ideas: Record<IdeaMoment, PostIdea[]> = {
  before: [
    { id: 'b-expect', kind: 'note', prompt: 'Tease what class has in store today.', titleHint: "What we're doing today" },
    { id: 'b-stretch', kind: 'video', prompt: 'Share a quick stretch they can do before your class.', titleHint: 'My 5-minute pre-class stretch' },
    { id: 'b-meal', kind: 'recipe', prompt: 'Got a pre-class meal or snack that keeps you teaching? Share it.', titleHint: 'Pre-class fuel' },
    {
      id: 'b-playlist',
      kind: 'playlist',
      prompt: "Today's set is fire. Post the link — they'll love you for it.",
      titleHint: "Today's class playlist",
      styles: ['cycle', 'dance', 'hiit', 'barre', 'strength'],
    },
    { id: 'b-drink', kind: 'recipe', prompt: 'Pre-class drink you swear by? Drop the recipe.', titleHint: 'Pre-class drink' },
    { id: 'b-pin-fit', kind: 'photo', pin: true, prompt: 'Pin what to wear to class today. Share it from Pinterest.', titleHint: 'What to wear to class' },
    { id: 'b-tip', kind: 'note', prompt: 'One tip so they walk into class ready.', titleHint: 'Before you come to class' },
  ],
  after: [
    { id: 'a-shoutout', kind: 'note', prompt: 'Shout out the crew that just showed up. They love that.', titleHint: 'That class though' },
    { id: 'a-cooldown', kind: 'video', prompt: 'Share the cooldown stretch so they can do it at home tonight.', titleHint: 'Post-class cooldown' },
    { id: 'a-meal', kind: 'recipe', prompt: "What's your post-class meal? Share it while the sweat's still drying.", titleHint: 'Post-class fuel' },
    {
      id: 'a-replay',
      kind: 'playlist',
      prompt: 'That playlist was baller. Post it — your people will love you for it.',
      titleHint: "Today's class playlist",
      styles: ['cycle', 'dance', 'hiit', 'barre', 'strength'],
    },
    { id: 'a-smoothie', kind: 'recipe', prompt: 'Post-class smoothie or snack — they want the recipe.', titleHint: 'Post-class smoothie' },
    {
      id: 'a-pin-meal',
      kind: 'photo',
      pin: true,
      prompt: 'Saved a recovery meal on Pinterest? Share the pin with your crew.',
      titleHint: 'Recovery meal I saved',
    },
    { id: 'a-form', kind: 'video', prompt: 'Replay the move everyone almost nailed. Quick form tip.', titleHint: 'Form check from class' },
  ],
  anytime: [
    { id: 'n-stretch', kind: 'video', prompt: 'Post a stretch they can do after your class at home.', titleHint: 'Post-class stretch' },
    { id: 'n-pre-meal', kind: 'recipe', prompt: 'Share your go-to pre-workout meal for a teaching day.', titleHint: 'Pre-workout meal' },
    {
      id: 'n-pl-love',
      kind: 'playlist',
      prompt: 'One playlist link. Your followers will love you for it.',
      titleHint: 'Class playlist',
    },
    { id: 'n-form', kind: 'video', prompt: 'Quick form tip for the move everyone gets wrong in class.', titleHint: 'Form check' },
    { id: 'n-smoothie', kind: 'recipe', prompt: 'Got a recovery smoothie recipe? Post it for your people.', titleHint: 'Recovery smoothie' },
    { id: 'n-warmup', kind: 'video', prompt: 'Film the warm-up you always do before you teach.', titleHint: 'My teaching-day warm-up' },
    {
      id: 'n-pl-fire',
      kind: 'playlist',
      prompt: 'Class playlist was fire. Post the link — they will love you for it.',
      titleHint: "This week's class playlist",
    },
    { id: 'n-snack', kind: 'recipe', prompt: 'What do you eat between back-to-back classes? Share it.', titleHint: 'Between-class snack' },
    { id: 'n-cue', kind: 'note', prompt: 'Drop a cue you love that makes a move click in class.', titleHint: 'A cue that lands' },
    { id: 'n-cooldown', kind: 'video', prompt: 'Teach them your favorite cool-down. Sixty seconds is enough.', titleHint: 'Favorite cool-down' },
    {
      id: 'n-pl-shy',
      kind: 'playlist',
      prompt: "They're too shy to ask. Post the class playlist anyway.",
      titleHint: "This week's class playlist",
    },
    {
      id: 'n-pin-board',
      kind: 'photo',
      pin: true,
      prompt: 'Share a Pinterest board you love: meal prep, stretches, studio style.',
      titleHint: 'A board I keep coming back to',
    },
    { id: 'n-pin-prep', kind: 'photo', pin: true, prompt: 'Meal prep pin you actually make? Post it for your people.', titleHint: 'Meal prep I actually make' },
    { id: 'n-breakfast', kind: 'recipe', prompt: 'Go-to breakfast on a teaching day?', titleHint: 'Teaching day breakfast' },
    { id: 'n-recovery', kind: 'note', prompt: 'How do you recover between teaching days?', titleHint: 'Between teaching days' },
    { id: 'n-mobility', kind: 'video', prompt: 'Share a mobility flow for the body part your class works hardest.', titleHint: 'Mobility for class' },
  ],
};

const HOUR = 3600000;

/** Where the instructor is in their day: a class coming up in the next 6 hours, one that ended in the last 4, or neither. */
export function ideaMoment(myClasses: ClassSession[], now = new Date()): { moment: IdeaMoment; cls?: ClassSession } {
  const t = now.getTime();
  const upcoming = myClasses
    .filter((c) => c.status !== 'cancelled' && new Date(c.startsAt).getTime() > t && new Date(c.startsAt).getTime() - t <= 6 * HOUR)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  if (upcoming) return { moment: 'before', cls: upcoming };
  const justDone = myClasses
    .filter((c) => {
      const end = new Date(c.startsAt).getTime() + c.durationMin * 60000;
      return c.status !== 'cancelled' && end <= t && t - end <= 4 * HOUR;
    })
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0];
  if (justDone) return { moment: 'after', cls: justDone };
  return { moment: 'anytime' };
}

export function ideasFor(moment: IdeaMoment, style?: Style): PostIdea[] {
  return ideas[moment].filter((i) => !i.styles || !style || i.styles.includes(style));
}

export function findIdea(id: string | undefined): PostIdea | undefined {
  if (!id) return undefined;
  return [...ideas.before, ...ideas.after, ...ideas.anytime].find((i) => i.id === id);
}
