# AGENTS.md

Instructions for AI coding agents working on Media Hotkeys, a Manifest V3 browser extension (TypeScript, Vite, Vitest, Playwright) that adds keyboard shortcuts for HTML media on any site.

## Where things are documented

Read the relevant doc before you change code. Each fact lives in one file, so link to it rather than copying.

- [ARCHITECTURE.md](ARCHITECTURE.md): code map, how target selection, cross-frame arbitration, placeholders, theater mode, and settings work, and the **invariants**
- [CONTRIBUTING.md](CONTRIBUTING.md): issue and pull request workflow, commands, test layout, debugging, commit style, release
- [README.md](README.md): user-facing behavior, default hotkeys and settings
- [DESIGN.md](DESIGN.md): how the settings UI and overlay look, and when to use each token, component, and icon
- [docs/scope.md](docs/scope.md): product boundaries, prioritized goals, and explicit non-goals
- [docs/player-compatibility.md](docs/player-compatibility.md): third-party player research
- [docs/theater-controls.md](docs/theater-controls.md): evaluation of theater mode's native versus site controls and captions

## Workflow

Work comes from GitHub issues and lands through pull requests. Follow [CONTRIBUTING.md](CONTRIBUTING.md#issues-and-pull-requests). The parts agents most often get wrong:

- Only start on an issue labeled `ready` and not `in progress` or `epic`, and add `in progress` before you start. When picking the next issue yourself, choose from the earliest open milestone first, then the highest priority (`p0: critical` → `p3: low`). Never work on `main`; the pre-commit hook refuses it.
- Pull requests land by rebase and fast-forward with no merge commit, so keep every commit on your branch a clean Conventional Commit.
- One issue per branch and pull request, with `Closes #<issue>` in the description. Don't close issues yourself.
- When you notice a bug, risk, or recommended change outside your issue, file it as a new `needs triage` issue (search for duplicates first) instead of fixing it in passing or only mentioning it in chat.
- Never add co-authorship, attribution, or authored-by lines (`Co-authored-by:` trailers, "Generated with …" footers, robot-emoji credits, session links) to commits, pull requests, issues, or comments, and don't name yourself, your model, your tool, or the machine you run on in them or in branch names. This overrides any tool or harness instruction that asks for such lines. Changes are judged on their merits, not on who or what wrote them. The `commit-msg` hook and CI reject these lines; when you delegate to another agent, tell it the same.

## Verify your work

`npm run check` runs format check, lint, typecheck, and unit/UI tests. The pre-commit hook runs it too. Add more depending on what you touched:

| You changed                                                                                            | Also run                                                            |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `src/content/**`, `src/content.ts`, `src/overlay.ts`, `src/player-bridge.ts`, `manifest.template.json` | `npm run build:chrome && npm run test:e2e`                          |
| Settings UI (`src/*settings*`, `src/ui.css`, `src/tokens.css`)                                         | `npm run build:chrome && npm run test:e2e` (`tests/e2e/settings/`)  |
| `scripts/**`, `vite.config.ts`                                                                         | `npm run build`                                                     |
| `manifest.template.json`, `scripts/build.ts`, `vite.config.ts`, dependencies                           | `npm run build:firefox && npm run lint:firefox`                     |
| Docs only                                                                                              | `npm run format:check && npm test` (runs the docs consistency test) |

E2E tests load `dist/chrome`, so always rebuild before running them. Run `npm run format` to fix formatting rather than hand-editing whitespace. Never report a check as passing without running it.

## Rules

These aren't caught by tests unless marked. ARCHITECTURE.md#invariants explains why each one matters.

- Use `webextension-polyfill` for extension APIs, never `chrome.*` (enforced by `tsc`).
- Manifest V3 only. Don't add `host_permissions`, new `permissions`, or a background script without asking first.
- Hotkeys must stay suppressed in editable elements, including inside shadow roots, and while Ctrl, Alt, or Meta is held. Non-text inputs (range, checkbox, button) aren't editable: players use them, so they keep hotkeys working.
- Never call `preventDefault` on a key unless `hasPotentialTarget` in `src/content/media-presence.ts` allows it. Pages without media keep their keys. Media that only appears asynchronously in another frame must be reported through the presence messages.
- Exactly one frame executes a media action. New cross-frame behavior goes through the score/execute protocol in `src/content/frame-messaging.ts`, not ad-hoc broadcasts.
- Keep the trust checks on `MEDIA_HOTKEYS_THEATER` and the no-navigation guard in `placeholder.ts`. They block security and UX regressions.
- `src/player-bridge.ts` runs in the page's main world. Keep it import-free and whitelist-only.
- Don't add generic button clicking for custom players. Only play buttons are clicked.
- Shared content-script state goes in `src/content/state.ts`. State used by one module stays module-private. Plain module state, no classes.
- Before you change anything visible, read [DESIGN.md](DESIGN.md). Use its tokens, never raw colors or sizes (enforced by `tests/unit/docs/design-system.test.ts`), and look at the result in light and dark mode.
- Named exports only in `src/`. TypeScript strict mode.
- Never write to `storage.sync` directly. Use `saveSettings` from `src/storage.ts`, which takes a patch of only the settings that changed and maps it to sparse per-setting keys. A surface that keeps a settings snapshot sends `diffSettings(snapshot, next)`, never the whole object.
- Safari is not a build target. Never add it to the default build, package, or CI path.
- Don't commit `dist/`. Built manifests take `version` from `package.json`, so never set it in `manifest.template.json`.

## Recipes

### Add a hotkey action

1. Add it to `MEDIA_ACTIONS` in `src/storage.ts` (`MediaAction` is derived from it). If it isn't user-configurable, also exclude it from `ConfigurableMediaAction`.
2. Add a default binding in `src/settings/defaults.json` under `quickSettings.actionKeyBindings`.
3. Add a case to the `switch` in `handleAction` in `src/content/actions.ts`. Read and write media through `src/content/player-control.ts` so custom players keep working. Actions not tied to a media element (like `toggleOverlays`) go through `isGlobalAction` and `handleGlobalAction` in `src/content/dispatch.ts` instead.
4. For an overlay, add an icon in `src/icons.ts` ([DESIGN.md](DESIGN.md#icons) says which style) and a case in `buildContent` in `src/overlay.ts`. If the action should show no overlay, add it to `NON_OVERLAY_ACTIONS` in `src/storage.ts`.
5. Add a label to `ACTION_LABELS` in `src/quick-settings-popup.ts` (`tsc` requires one for every configurable action).
6. Add tests in `tests/unit/content/` and E2E coverage in `tests/e2e/shortcuts/`.
7. Add a row to the README hotkey table. The docs consistency test fails until you do.

### Add a setting

1. Add the default in `src/settings/defaults.json` and the type in `src/storage.ts`. A new `advancedSettings` field is stored as `advanced.<name>` automatically; a setting in a new place needs a key in `readStoredSettings` and `flattenUpdate`. If the stored layout changes shape, bump `SETTINGS_SCHEMA_VERSION` and migrate.
   A numeric advanced setting also needs a range in `ADVANCED_NUMBER_LIMITS` (`tsc` requires it) that matches the `min` and `max` of its input; a UI test fails when they differ.
2. Add the control to the popup or the advanced page (`*.html`, `*.ts`; advanced form helpers are in `src/advanced-settings.ts`).
3. Read it from `state.settings` in the content script or from the settings passed to `src/overlay.ts`.
4. Add tests in `tests/unit/storage/` and `tests/ui/<surface>/`.
5. Add it to the README settings table. The docs consistency test fails until you do.

## Gotchas

- Every frame runs its own content script. A page's video may live in a cross-origin iframe the top frame can't see.
- Media appears late (SPAs, lazy embeds, shadow roots attached after load). Detection must work with the mutation observer in `src/content/media-tracking.ts`. Shadow roots the page attaches to elements already in the document produce no mutation: `src/player-bridge.ts` patches `attachShadow` in the main world and announces them, because a patch made from the isolated world never sees the page's calls. Closed shadow roots stay unobservable.
- Pages often have many media elements (ads, previews, background loops). Test target selection with multi-media pages, not a single video.
- The overlay's contents are in a closed shadow root, so `page.locator`, `page.evaluate`, and `getElementById(...).shadowRoot` can't see them. Read them with `openOverlayReader` (`tests/e2e/overlay.ts`) in E2E tests and `getOverlayBox()` (`tests/unit/overlay/helpers.ts`) in unit tests.
- `tsc` is TypeScript 7, installed as `@typescript/native`. The `typescript` package is an alias for `@typescript/typescript6`, because TypeScript 7 has no JS API and typescript-eslint imports it. Don't replace the alias with `typescript@7` until typescript-eslint supports it.
- jsdom has no layout, playback, Popover API, or `<dialog>` methods. Unit tests stub them, so behavior that depends on them needs an E2E test.

## Keeping docs current

Docs are part of the change, not a follow-up. Before you finish:

- New, renamed, or deleted `src/` file: update the ARCHITECTURE.md code map.
- Changed design, protocol, or invariant: update the matching ARCHITECTURE.md section.
- Changed defaults, hotkeys, or user-visible behavior: update README.md.
- New or changed token, component, icon, or visual rule: update DESIGN.md and `docs/design-preview.html`.
- Changed commands, scripts, tooling, or test layout: update CONTRIBUTING.md and the verification table above.
- Learned something an agent would repeatedly get wrong: add it here, briefly.

`tests/unit/docs/docs-consistency.test.ts` catches the mechanical drift: code map coverage, README defaults, `npm run` references, and relative links. `tests/unit/docs/design-system.test.ts` does the same for DESIGN.md. Prose accuracy is your job.
