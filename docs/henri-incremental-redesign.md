## Task: Incrementally update Henri using the design reference

**Design reference:** https://www.figma.com/make/0iI5A6mkPUAIew3OyoFTUp/Redesign-Calendar-Posts?t=GmT41hgo5ib2UPeG-1
**Current app:** See the attached screenshots.

Use the linked design as a visual and interaction reference—not as code to replace the existing app with. Implement the changes **one feature at a time**, preserving the current app’s architecture, data, and working functionality.

### Working rules

1. Inspect the existing implementation before editing.
2. Implement **only one numbered step per turn**.
3. Before each step, briefly explain the proposed changes and affected components.
4. Reuse existing components, routes, data models, and backend integrations wherever possible.
5. After each step, run the relevant checks and summarize:
   - What changed.
   - How to test it.
   - Any outstanding questions or limitations.
6. **Stop and wait for my approval before starting the next step.**
7. Do not introduce unrelated redesigns, dependencies, or backend changes without discussing them.

### Important reference notes

- The linked design is an interactive prototype. Its data is session-only. **Do not replace the real app’s persistence or integrations with prototype state.**
- Preserve existing features even if they are simplified or missing in the prototype.
- Keep our personalized greeting, QR action, notifications, profile access, and post-idea feature unless I explicitly approve changing them.
- The blue floating gear in the screenshots is not part of the product design; do not reproduce it.
- Prioritize the mobile layout shown in my screenshots. Desktop enhancements are secondary.
- Aim for **compact, readable layouts**, not oversized cards or excessive whitespace.

## Step 1 — Compact weekly calendar

**Reference:** The “Your week” calendar in the linked design.

Replace the current large “This week” header and separated date range with a compact calendar module:

- Small “Your week” heading and weekly item count.
- Put the abbreviated week range **directly between the previous/next arrows**, on one line.
- Keep a Today shortcut nearby.
- Show all seven days without horizontal scrolling on standard mobile widths.
- Use short day labels: **M, Tu, W, Th, F, Sa, Su**.
- Show the date beneath each label.
- Use a purple fill for the selected day.
- Use small dots to indicate scheduled items; support multiple items per day.
- Selecting a day updates the agenda below.
- Use real dates and the existing scheduling data.

**Acceptance:** Week navigation, Today, and day selection work. All seven dates fit, and the calendar is substantially shorter than the current layout.

**Stop for approval.**

## Step 2 — Compact agenda with multiple items per day

**Reference:** The short agenda rows beneath the calendar.

Replace the tall class layout with compact, repeatable rows:

- Small selected-date heading and daily count/total duration.
- Show all items for that day, sorted chronologically.
- Each row contains:
  - Start time and AM/PM.
  - Duration.
  - Thin category-colored divider.
  - Class/event title.
  - Location.
  - Category and relevant status.
  - A compact details chevron on mobile.
- Keep booking numbers where space allows; full information remains available in details.
- Allow titles and locations to wrap without breaking the layout.
- Include a compact empty-day state.
- Do not show only the first item or impose a fixed-height agenda that hides additional items.

Move the current large action area into the relevant item’s detail view or contextual menu:

- Need a sub.
- Post an update.
- Edit.
- Cancel class.

**Preserve all four actions**, even if the reference prototype does not implement every one. Actions must target the correct class/event.

**Acceptance:** Test a day with zero, one, and at least three items. Each item opens the correct details and actions.

**Stop for approval.**

## Step 3 — Redesign “Your posts this week”

**Reference:** The illustrated post cards below the calendar.

Replace the current plain text entries and always-visible trash icons with clearer cards:

- Keep the section title and add a small count.
- Include a preview image or relevant category artwork.
- Show category and relative timestamp.
- Give the title clear hierarchy, followed by a short excerpt.
- Replace the prominent trash icon with an overflow menu.
- Keep existing edit/delete functionality and permission rules.
- Open the full post when its card or title is tapped.
- Provide a useful fallback for posts without images.
- Keep mobile cards reasonably compact; do not simply scale down the desktop layout.
- “View feed” should lead to the Feed tab once that navigation is wired.

Use real post types and content. Do not copy the prototype’s sample titles or illustrations as required production content.

**Acceptance:** Existing posts display correctly, long content does not overflow, and viewing/managing posts still works.

**Stop for approval.**

## Step 4 — Bottom navigation and central Create action

**Reference:** The bottom navigation in the linked design and attached screenshots.

Use this order:

**My Week · Feed · Create · Clients · Messages**

- Keep Create in the center as a purple circular plus button.
- Create is an action, **not a destination tab**.
- Do not lose the selected tab when opening or dismissing Create.
- Keep the Create button proportionate to the bar rather than oversized.
- Show a clear active state on destination tabs.
- Keep profile access in the header.
- Respect bottom safe areas and ensure the bar does not cover content.
- Preserve each tab’s existing functionality and navigation state.
- Reuse the existing Feed screen rather than creating a disconnected duplicate.

**Acceptance:** Every destination tab works, Feed is accessible from the bottom bar, and Create opens/dismisses without changing the underlying screen.

**Stop for approval.**

## Step 5 — Floating Create menu

**Reference:** Use the attached screenshot for placement and layout.

When the center **+** is tapped, show a compact floating menu directly above the bottom navigation—not a centered dialog or a full-width bottom sheet.

### Presentation
- Dim the app behind the menu with a **neutral black scrim at roughly 40% opacity**. Avoid a purple-tinted background or heavy blur.
- Keep the underlying screen visible so users retain context.
- Use a white or near-white rounded menu panel with subtle shadow and comfortable side margins.
- Stack the actions vertically with thin separators.
- Each action includes:
  - A purple outline icon in a small, pale-lavender rounded square.
  - A bold action title.
  - A short secondary description.
- No “Create” heading, introductory paragraph, footer, or extra chevrons inside the panel.
- Keep the panel close to the bottom bar, while leaving the central Create control visible.
- The **+** can change to an **×** while open and should close the menu when tapped again.

### Contextual options

**On My Week:**
1. **Add class** — Put it on your week.
2. **Add event** — Gather outside class.
3. **New post** — Share with your people.
4. **New story** — A little moment, for 24 hours.

**On Feed:**
1. New post.
2. New story.

**On Clients** (existing flows only):
1. **Invite people** — Share your QR so they can follow.
2. **Add event** — Gather outside class.

**On Messages** (existing flow only):
1. **New message** — Message a follower.

### Behavior
- Anchor the panel above the bottom navigation, accounting for device safe areas.
- Let the panel height adapt to the number of actions.
- Tapping outside, tapping the central close control, or pressing Escape dismisses it.
- Opening and closing must preserve the current tab, scroll position, and screen state.
- Selecting an action closes the menu and opens the relevant creation flow.
- Block interaction with the underlying screen while open.
- Provide accessible names, focus containment, and focus restoration to the Create button.
- On short screens, allow the menu to scroll rather than overlap the navigation or clip its actions.

**Acceptance:** The result feels like a lightweight menu emerging from the central Create button, with a dark transparent backdrop—not a large modal taking over the screen.

**Implement only this step, test it, then stop for approval.**

## Step 6 — Add class and add event flows

**Reference:** Choose Add class or Add event from Create in the linked design.

Connect these choices to the existing creation flows where available.

The prototype demonstrates:
- Name.
- Day/date.
- Start time.
- Duration.
- Location.
- Description.

Use the real app’s required fields, validations, permissions, and scheduling rules instead of treating that list as a complete data model.

- Prefill the selected calendar date when appropriate.
- Keep class and event semantics distinct.
- On successful creation, show the item on the correct date and update counts.
- Preserve entered values on validation/network errors.
- Prevent duplicate submissions.

**Acceptance:** Create a class and an event, confirm they persist through reload, and verify the calendar updates correctly.

**Stop for approval.**

## Step 7 — Contextual post and story composers

**Reference:** New post, New story, and Post an update in the linked design.

Keep the creation flows distinct:

- **New post:** choose a supported post type, then show appropriate fields.
- **New story:** use the existing story model and 24-hour visibility rules.
- **Post an update:** preselect the relevant class/event and update context.
- **Post this:** preserve the existing post-idea context and prefill behavior.

The prototype shows Recipe, Playlist, Update, Tip, and Inspiration as example types. **Check which types already exist and ask before adding new ones.**

- Use existing persistence, media handling, audience selection, and permissions.
- Published content should appear in the correct feed and relevant My Week summaries.
- Preserve drafts or warn before discarding entered content.
- Do not simulate 24-hour story expiration with display copy alone.

**Acceptance:** Test every supported content type, class-linked updates, validation, successful publishing, and error handling.

**Stop for approval.**

## Step 8 — Final visual and regression pass

Compare the app with the reference, focusing on:

- Compact spacing and consistent card radii.
- Purple/lavender accents, soft neutral surfaces, and clear text contrast.
- Serif headings paired with readable sans-serif body text.
- Consistent icons and touch targets.
- No clipped text, horizontal overflow, or content hidden behind navigation.
- Correct counts after creating, updating, or deleting items.
- Working empty, loading, error, and populated states.
- Preservation of existing greeting, post ideas, QR, notifications, profile, and class-management functionality.

Do not change the app’s fonts or global styling wholesale without approval.

### Start here

**Inspect the current calendar implementation, explain your plan for Step 1, and implement only Step 1. Then stop for my review.**
