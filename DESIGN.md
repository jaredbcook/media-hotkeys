# DESIGN.md

How Media Hotkeys looks and why. Read it before you change anything a user can see. It covers the settings popup, the Advanced Settings page, and the on-screen overlay.

- **Values** live in [src/tokens.css](src/tokens.css), and nowhere else. This file says when to use each one and never repeats the value.
- **Component styles** live in [src/ui.css](src/ui.css), which uses tokens only.
- **The overlay** has its own short list, `OVERLAY_TOKENS` in [src/overlay.ts](src/overlay.ts), because it runs inside other people's pages.
- **To see it all**, open [docs/design-preview.html](docs/design-preview.html) in a browser. It isn't shipped.
- **To check your work**, run `npm test`. `tests/unit/docs/design-system.test.ts` fails on raw values, undocumented tokens, weak contrast, and icons that aren't from the set.

## Overview

A small tool that stays out of the way. People open the settings rarely, change one thing, and leave. The overlay appears for a moment over a video they care about more than us.

- **Plain over branded.** System font, native checkboxes, selects, and dialogs, flat surfaces, one accent color.
- **Quiet until needed.** Color means something: an action, a state, or a warning. It is never decoration.
- **Small.** No component library, web font, or CSS framework. All styles are plain CSS that fits in two files.

### Why it doesn't copy the browser

Matching each browser's own look isn't possible in a reliable way, so don't try:

- Chrome, Edge, and Safari give extensions no way to read the browser's theme or its default colors.
- Firefox has `theme.getCurrent()`, but it returns nothing for its default theme and its built-in dark theme.
- Colors from a custom theme come with no promise of readable contrast.

We take what every browser does offer: light and dark mode, the system font, and native form controls. Look at this again if [WebExtensions issue 877](https://github.com/w3c/webextensions/issues/877) ships everywhere.

## Colors

Pick a token by its role, not by how it looks. Every color has a light and a dark value, written together as `light-dark(light, dark)`. The browser picks one to match the user's light or dark mode.

| Token                     | Use it for                                                             |
| ------------------------- | ---------------------------------------------------------------------- |
| `--color-page`            | The page behind everything                                             |
| `--color-surface`         | Cards, dialogs, buttons, and fields                                    |
| `--color-surface-muted`   | Key chips, and buttons on hover                                        |
| `--color-text`            | Headings, labels, and anything the user acts on                        |
| `--color-text-muted`      | Explanations, the version, and row names in a table                    |
| `--color-border`          | Card edges and table lines. Decoration only: too faint for a control   |
| `--color-border-strong`   | The edge of anything the user can press or type in                     |
| `--color-accent`          | The main button, links, the focus ring, checked boxes, and "listening" |
| `--color-accent-hover`    | The main button and "listening" on hover                               |
| `--color-on-accent`       | Text on either accent fill                                             |
| `--color-danger`          | Error text, and a delete button on hover                               |
| `--color-danger-muted`    | The fill behind a delete button on hover                               |
| `--color-inverse`         | Toast background, the opposite of the page                             |
| `--color-on-inverse`      | Toast text                                                             |
| `--color-inverse-success` | The stripe on a success toast                                          |
| `--color-inverse-danger`  | The stripe on an error toast                                           |
| `--color-scrim`           | The shade behind a dialog. The same in both modes                      |

There is one accent. If the product gets a new name or brand color, change the three accent tokens and nothing else.

### Contrast

The test reads this table and checks each pair in both modes. The minimums are WCAG 2.2 AA: 4.5 for text, 3 for the edge of a control, an icon, or a focus ring. Add a row when you put two colors together that aren't listed.

| Foreground                | Background              | Minimum |
| ------------------------- | ----------------------- | ------- |
| `--color-text`            | `--color-page`          | 4.5     |
| `--color-text`            | `--color-surface`       | 4.5     |
| `--color-text`            | `--color-surface-muted` | 4.5     |
| `--color-text-muted`      | `--color-page`          | 4.5     |
| `--color-text-muted`      | `--color-surface`       | 4.5     |
| `--color-accent`          | `--color-page`          | 4.5     |
| `--color-accent`          | `--color-surface`       | 4.5     |
| `--color-on-accent`       | `--color-accent`        | 4.5     |
| `--color-on-accent`       | `--color-accent-hover`  | 4.5     |
| `--color-danger`          | `--color-surface`       | 4.5     |
| `--color-danger`          | `--color-danger-muted`  | 4.5     |
| `--color-on-inverse`      | `--color-inverse`       | 4.5     |
| `--color-border-strong`   | `--color-page`          | 3       |
| `--color-border-strong`   | `--color-surface`       | 3       |
| `--color-border-strong`   | `--color-surface-muted` | 3       |
| `--color-inverse-success` | `--color-inverse`       | 3       |
| `--color-inverse-danger`  | `--color-inverse`       | 3       |

Never use color as the only signal. A state also changes its words, shape, or icon.

## Typography

| Token              | Use it for                             |
| ------------------ | -------------------------------------- |
| `--font-ui`        | Everything except keys                 |
| `--font-key`       | The name of a key, and only that       |
| `--text-sm`        | A note under a label                   |
| `--text-md`        | Body text, labels, buttons, and fields |
| `--text-lg`        | Section headings (`h2`)                |
| `--text-xl`        | The page heading (`h1`)                |
| `--weight-regular` | Body text                              |
| `--weight-medium`  | Headings and column heads              |
| `--weight-bold`    | Key names                              |
| `--leading-tight`  | Headings, labels, and controls         |
| `--leading-normal` | Paragraphs                             |

Sizes are in `rem`, so they follow the text size the user set in the browser. Don't set a font size on `html`.

## Layout

Space comes in steps of 4px. The number in the name is how many steps.

| Token            | Use it for                                                 |
| ---------------- | ---------------------------------------------------------- |
| `--space-1`      | Inside small controls, and between a label and its field   |
| `--space-2`      | Between chips, and between a checkbox and its label        |
| `--space-3`      | Between related rows, between buttons, and under a heading |
| `--space-4`      | Inside cards and dialogs, and between cards or fields      |
| `--space-6`      | Between sections                                           |
| `--size-icon`    | Icons in buttons, and checkboxes                           |
| `--size-target`  | The smallest width and height of anything clickable        |
| `--size-control` | The height of normal buttons and fields                    |

The popup is one column with no cards, because the popup window already is one. Advanced Settings uses cards in two columns, and one column on a narrow window. Widths and breakpoints are one-off layout choices, so write them as plain numbers in `ui.css`.

## Elevation & Depth

Surfaces are flat and separated by a border. `--shadow-float` is only for what floats above the page: toasts and dialogs.

## Shapes

`--radius-sm` is for controls, chips, and toasts. `--radius-lg` is for containers: cards, dialogs, and the overlay. There are no pills or circles.

### Icons

Use [Material Symbols](https://fonts.google.com/icons), always in the **Rounded** style at weight 400 and grade 0. Don't mix in another set, emoji, or the Outlined and Sharp styles.

| Where    | Fill                                                 | Optical size | Color                                        |
| -------- | ---------------------------------------------------- | ------------ | -------------------------------------------- |
| Overlay  | Filled (an icon with no filled shape stays as it is) | 24           | White. Only the dot for a live stream is red |
| Settings | Not filled                                           | 20           | The color of the button text                 |

To add one, download the SVG into `assets/material-icons/`, keep Google's file name with the size and style in it, and copy its path into `src/icons.ts`. An icon inside a button is hidden from screen readers (`aria-hidden="true"`), and the button has a text label or an `aria-label`.

## Motion & Micro-interaction

Motion shows where something came from, and nothing moves for show. `--motion-toast` times the toast and is zero when the user asks for reduced motion. `STATUS_TOAST_EXIT_MS` in `src/status-toast.ts` must match it. The overlay's fade time is a user setting.

## Voice & Content Strategy

- Use sentence case for headings, labels, and buttons: "Add site policy". Names of actions keep their capitals: "Volume Up".
- Name a button after what it does: "Restore defaults", not "OK".
- An error says what happened and what to do next: "Tab can't be a hotkey because it moves keyboard focus. Press another key, or Escape to cancel."
- Put the unit in the label: "Small skip (seconds)".
- No exclamation marks, blame, or jokes.

## Components

Reuse these before you make a new one. All of them are in `ui.css`.

- **Button** (`button`). The default. Use `button.primary` for the one main action in a dialog, and never put two next to each other.
- **Delete button** (`.delete-button`). Icon only, so it needs an `aria-label` that names the thing it removes. It turns red on hover, and no other button does.
- **Key chip** (`.key-chip`). A key name joined to its delete button. Only for keys.
- **Add key button** (`.add-key-button`). Dashed, because it is an empty slot. With `.listening` it becomes solid accent and its text changes to "Press a key".
- **Field** (`.settings-field`). Label above the input. A checkbox goes before its label. A note under a label is `.sub-label`.
- **Error text** (`.error-message`). Next to the field it is about, and it stays until the problem is fixed.
- **Card** (`.settings-section`). One per topic, with an `h2`. Never put a card in a card.
- **Toast** (`showStatusToast`). Confirms something that finished, or reports a failure. It disappears, so never put something in it that the user must read or act on.
- **Dialog** (`confirmWithDialog`). Only before something that can't be undone.
- **Focus ring.** Every control shows the accent ring on keyboard focus. Never remove it.

### Overlay

The overlay sits on any video, on any website, so it looks the same in light and dark mode: white on see-through black, one icon, and at most a few words. It can't load `tokens.css`. It uses the same font, large radius, and bold weight as the settings, and the test checks that they match. Its size follows the size of the video. Keep it short enough to read at a glance, and never put controls in it.

## Do's and Don'ts

- **Do** use an existing token, even if it is 1 or 2 pixels from what you had in mind.
- **Do** look at your change in light and dark mode, using only the keyboard, and at 200% zoom. The test can't see any of that.
- **Do** update `docs/design-preview.html` when you add a component or a state.
- **Don't** write a color, font size, radius, or spacing value in `ui.css`, HTML, or TypeScript.
- **Don't** add a token for one use, a second accent, a font, or a UI library.
- **Don't** use CSS that the oldest supported browsers lack. [README.md](README.md) lists them.

### Adding a token

1. Check that no token fits, and that at least two places need the new one.
2. Name it for its role (`--color-danger`), not its look.
3. Add it to `src/tokens.css`. Write a color as `light-dark(light, dark)`.
4. Add a row for it here, and contrast rows for a color.
5. Show it in `docs/design-preview.html`, then run `npm test`.

### Known gaps

Older code that doesn't follow this file yet. Don't copy it.

- The overlay's skip slide ignores reduced motion ([#129](https://github.com/jaredbcook/media-hotkeys/issues/129)).
- Some headings and labels are in title case, such as "Key Bindings" and "Min Speed".
- While the popup waits for a key, the instructions are in a toast, which disappears before the user is done.
