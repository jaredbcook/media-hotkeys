# Contributing

Setup, workflow, and conventions for working on Media Hotkeys. Read [ARCHITECTURE.md](ARCHITECTURE.md) before changing behavior. AI coding agents should also follow [AGENTS.md](AGENTS.md).

## Setup

Requires Node.js 24+ and npm.

```sh
npm install        # also installs the Husky pre-commit hook
npm run build      # unpacked extensions in dist/chrome, dist/edge, dist/firefox
```

Load `dist/<browser>` in your browser as described in [README.md](README.md#install-from-source). After rebuilding, reload the extension from the browser's extensions page and refresh the pages you're testing.

Set your Git identity before committing, so Git doesn't guess one from your hostname and publish it:

```sh
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
git config --global user.useConfigOnly true   # refuse to commit without an identity
```

If a commit fails with "Author identity unknown", fix your configuration rather than working around it. AI coding agents should tell the developer.

## Commands

| Command                                      | What it does                                                         |
| -------------------------------------------- | -------------------------------------------------------------------- |
| `npm run check`                              | Format check, lint, typecheck, and unit/UI tests (the commit gate)   |
| `npm run build`                              | Build Chrome, Edge, and Firefox into `dist/`                         |
| `npm run build:chrome` (`:edge`, `:firefox`) | Build one browser; add `-- --no-minify` for a readable debug build   |
| `npm test` / `npm run test:watch`            | Vitest unit and UI tests                                             |
| `npm run test:coverage`                      | Unit and UI tests with the 80% coverage thresholds enforced          |
| `npm run test:e2e`                           | Playwright end-to-end tests (run `npm run build:chrome` first)       |
| `npm run typecheck`                          | `tsc` for app code, unit/UI tests, scripts, configs, and E2E tests   |
| `npm run lint`                               | ESLint                                                               |
| `npm run lint:firefox`                       | `web-ext lint` on `dist/firefox` (run `npm run build:firefox` first) |
| `npm run format` / `npm run format:check`    | Prettier, including Markdown docs                                    |
| `npm run package`                            | Build and zip all browsers into `dist/packages/`                     |
| `npm run safari:convert`                     | macOS only: print the Xcode Safari conversion command                |
| `npm run labels:sync`                        | Create or update the GitHub issue labels (needs `gh`)                |

The pre-commit hook refuses commits on `main` and runs `npm run check`. CI (`.github/workflows/ci.yml`) runs the same checks (with `npm run test:coverage` in place of `npm test`), builds every browser, lints the Firefox build with `web-ext lint`, and runs the E2E suite on Chromium.

## Testing

| Suite | Location                                                                 | Runner               | Use for                                                     |
| ----- | ------------------------------------------------------------------------ | -------------------- | ----------------------------------------------------------- |
| Unit  | `tests/unit/{content,overlay,storage,scripts,docs}/`                     | Vitest + jsdom       | Logic in `src/` and `scripts/`, plus doc consistency        |
| UI    | `tests/ui/{quick-settings-popup,advanced-settings-page,confirm-dialog}/` | Vitest + jsdom       | Settings popup and options page behavior                    |
| E2E   | `tests/e2e/{shortcuts,settings}/`, `tests/e2e/test-server.spec.ts`       | Playwright, Chromium | Real keypresses against real media with the built extension |

- `webextension-polyfill` is mocked with `vi.mock` in unit and UI tests; reuse the `helpers.ts` in each folder rather than writing new mocks.
- jsdom has no layout, media playback, Popover API, or `<dialog>` methods. Tests stub these explicitly (see `mockRect` in `tests/unit/content/helpers.ts`, the popover stub in `theater-mode.test.ts`, and `tests/ui/dialog-stub.ts`). Anything that depends on real layout, focus, or playback needs an E2E test.
- Vitest keeps Node's timers, which outlive the jsdom environment; one that fires after teardown fails the run with `window is not defined`. After each test, `tests/unit/content/helpers.ts` runs the content script's leftover timeouts and cancels its leftover intervals, so the next test starts from settled state.
- Content script state that outlives a test is reset in `resetContentTestState()` in `tests/unit/content/helpers.ts`, so tests pass in any order. Reset functions for tests (such as `resetMediaPresenceForTests`) are imported there from their module, never re-exported from `src/content.ts`: the bundle keeps only the entry file's exports, so an export nothing in `src/` imports is tree-shaken out. When adding one, check with `npx vitest run --sequence.shuffle --sequence.seed=<n>` for several seeds.
- The overlay's shadow root is closed, so its contents are invisible to page scripts, Playwright locators, and `page.evaluate`. Unit tests get them from `getOverlayBox()` in `tests/unit/overlay/helpers.ts`, which records the root as it is attached. E2E tests read them with `openOverlayReader` in `tests/e2e/overlay.ts`, which asks the content script's isolated world over the DevTools protocol.
- E2E tests load `dist/chrome`, so **rebuild before running them**. They run with one worker because the extension context is shared. Page fixtures and media helpers are in `tests/e2e/setup.ts` and `tests/e2e/fixtures.ts`. The test browser resolves `example.co.uk`, `*.example.co.uk`, and `*.github.io` to the local test server (`TEST_HOST_RESOLVER_RULES` in `setup.ts`), so site-rule tests can use real domain names.
- The test server answers byte-range requests. Without them Chromium reports the fixture audio as unseekable and puts a seek back at the start, so a seek test whose media is playing can pass on the playback alone. Seek tests also record where each seek lands (`trackSeeks` in `tests/e2e/fixtures.ts`), because a rejected seek still fires `seeked`, and playback alone never produces a landing. `tests/e2e/test-server.spec.ts` guards the server.
- Coverage thresholds (80%) are configured in `vitest.config.ts`. CI enforces them with `npm run test:coverage`; the pre-commit hook does not, so run it yourself when you remove or add a lot of code.

## Debugging

- Turn on **Debug Logging** in Advanced Settings. The content script then logs matched keys, handled actions, tracked interactions, placeholder scans, and theater-mode failures to each frame's DevTools console via `debugLog` in `src/content/dom-utils.ts`.
- Builds are minified, and there are no source maps. To read or step through the bundles in DevTools, make an unminified build with `npm run build:chrome -- --no-minify` (the flag works with `npm run build` and every `build:<browser>` script), then reload the extension. `npm run package` ignores the flag, so packages are always minified. Rebuild without the flag before running the E2E suite, so it tests the code that ships.
- To debug cross-frame behavior, pick the iframe's context in the DevTools console dropdown. Each frame runs its own content script.

## Issues and pull requests

GitHub issues are the task list, for people and AI agents alike. Every change reaches `main` through a pull request; the pre-commit hook refuses commits on `main`.

1. **Find work.** Pick an open issue labeled `ready` that isn't `in progress` or `epic`. When choosing between multiple `ready` issues, start from the earliest open milestone, then the highest priority (`p0: critical` → `p3: low`). Issues labeled `needs triage`, `blocked`, or `epic`, or without `ready`, wait for the maintainer (epics are parent tracking issues whose work is broken into child sub-issues).
2. **Claim it.** Add the `in progress` label. That label alone means the issue is taken. If an issue has been `in progress` for a day with no linked pull request, anyone may remove the label and claim it.
3. **Branch.** Start from an up-to-date `main`, on a branch or a worktree named `<type>/<issue>-<slug>`, for example `fix/42-altgr-brackets`.
4. **Open a draft pull request early** with `Closes #<issue>` in the description, so the issue shows its work is underway. Keep it to that one issue.
5. **Finish.** Run the checks for what you changed, fill in `.github/pull_request_template.md`, and mark the pull request ready for review. The maintainer merges by rebase and fast-forward, so `main` stays linear with no merge commits and each commit lands as written. That means every commit on the branch must be a clean Conventional Commit; squash fixups before you mark the pull request ready. Merging closes the issue.

**File what you find.** A bug, risk, or recommended change outside the issue you're working on becomes a new issue rather than a fix slipped into your pull request. Search open issues first, then file it from a template in `.github/ISSUE_TEMPLATE/` (bug report or change). New issues start as `needs triage` until the maintainer marks them `ready`. Report security problems privately as described in [SECURITY.md](SECURITY.md).

Labels and their meanings are defined in `scripts/sync-labels.ts`; `npm run labels:sync` creates or updates them on GitHub.

### Commits

- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`, `ci:`, `build:`. Write the subject in the imperative, lower case, without a trailing period.
- Keep each commit focused, and include its tests and doc updates in the same commit.
- Don't add co-authorship, attribution, or authored-by lines (`Co-authored-by:` trailers, "Generated with …" footers, session links) to commits or pull request descriptions, whoever or whatever wrote the change. Changes are reviewed on their merits. The `commit-msg` hook runs `scripts/check-attribution.sh` locally, and CI runs it on every commit and the description of a pull request.
- Don't commit `dist/`, `coverage/`, or test output.

## Keeping docs current

Each fact has one home. Update that file in the same change that alters the behavior, and link to it from elsewhere instead of copying it.

| Change                                                                  | Update                                    |
| ----------------------------------------------------------------------- | ----------------------------------------- |
| User-visible behavior, default hotkeys or settings, install steps       | `README.md`                               |
| Module responsibilities, design decisions, invariants, new `src/` files | `ARCHITECTURE.md`                         |
| Look and feel: tokens, components, icons, wording                       | `DESIGN.md`                               |
| Commands, tooling, test layout, workflow                                | `CONTRIBUTING.md`                         |
| Rules and recipes for AI agents                                         | `AGENTS.md` (`CLAUDE.md` only imports it) |
| Product scope, goals, and explicit non-goals                            | `docs/scope.md`                           |
| Third-party player research                                             | `docs/player-compatibility.md`            |
| Theater mode controls and captions evaluation                           | `docs/theater-controls.md`                |

`tests/unit/docs/docs-consistency.test.ts` runs with `npm test` and fails when:

- a `src/` file is missing from the ARCHITECTURE.md code map
- a default key or setting in `src/settings/defaults.json` disagrees with README.md
- a doc references an `npm run` script that doesn't exist
- a relative link in a doc points to a missing file

`tests/unit/docs/design-system.test.ts` fails when:

- a style, page, or script has a raw color, size, or timing instead of a token
- a token isn't described in DESIGN.md or shown in `docs/design-preview.html`, isn't used, or has no dark value
- a color pair listed in DESIGN.md has too little contrast in light or dark mode
- the overlay and the settings UI disagree on a value they share
- an icon doesn't come from `assets/material-icons/`

## Releasing

1. On a branch, bump `version` in `package.json`. Built manifests take their version from it.
2. Run `npm run check`, then `npm run build:chrome && npm run test:e2e`.
3. Run `npm run package` and smoke-test each archive in `dist/packages/`.
4. Merge the version bump through a pull request, then tag the merged commit on `main` and push the tag: `git switch main && git pull && git tag vX.Y.Z && git push origin vX.Y.Z`. The tag must match the `package.json` version, or CI fails.
5. CI runs the full test suite, packages every browser, and creates a GitHub Release for the tag with the archives attached and notes generated from the commits since the last tag. Edit the notes on the release page if needed.
6. Upload the archives from the release to each browser store. Stores reject a version they have already seen, so every upload needs a new version.
7. addons.mozilla.org also requires the source code, because the Firefox build is bundled and minified by Vite. Upload an archive of the tagged commit as the source code: `git archive --format=zip -o media-hotkeys-source-vX.Y.Z.zip vX.Y.Z`. In the reviewer notes, say that it builds with Node.js 24 and `npm ci && npm run build:firefox`, which writes the extension to `dist/firefox`.

The Firefox package on the release, `media-hotkeys-firefox-vX.Y.Z-unsigned.xpi`, is unsigned. Firefox only installs it permanently after Mozilla signs it through addons.mozilla.org.

### Safari

Safari isn't part of the default build, package, or CI path. On macOS with Xcode:

```sh
npm run build:chrome
npm run safari:convert   # prints the xcrun safari-web-extension-converter command to run
```
