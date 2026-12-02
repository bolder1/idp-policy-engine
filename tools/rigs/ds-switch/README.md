# The package-switch rendering rig

Plan 2B moves the prototype onto the `@idp/ui` package, and rendering must not change on any line. This rig records every element's computed style and a screenshot on agreed screens, before the switch and after it, and compares the two. Any computed-style difference fails the comparison. Screenshot differences are listed, and each one is explained or fixed (Plan 2B R-2B4).

## Where it ran

- **BASE:** `eb7f307` on branch `claude/ds-switch` (worktree `.claude/worktrees/ds-switch`, cut from `main` at that commit).
- **Server:** `http://localhost:5187/`, the worktree's own dev server (`.claude/launch.json` → `ds-switch`). The plan said 5186; that port was taken, so the run uses 5187.
- **Check:** before reading, `rig.mjs` loads the page and refuses to go on unless every `<style data-vite-dev-id>` comes from this checkout. At BASE, every sheet path contained `/.claude/worktrees/ds-switch/` (between 108 and 144 sheets, depending on which screens had loaded).

## Run it

```
node tools/rigs/ds-switch/rig.mjs --label after --config design --resume   # repeat until it exits 0
node tools/rigs/ds-switch/rig.mjs --label after --only builder,check-why   # some stops or shots, on every configuration
node tools/rigs/ds-switch/rig.mjs --list                                   # every stop and its shots
node tools/rigs/ds-switch/compare.mjs before after                         # exit 1 on any computed-style difference
node --test tools/rigs/ds-switch/compare.test.mjs                          # compare.mjs's own test
```

- **Flags:** `--base` (default `http://localhost:5187/`), `--config` (a comma list; default all six), `--only` (stop or shot names), `--workers` (default 2), `--budget` (minutes, default 9), `--resume`.
- **Each command is bounded:**
  - A command starts no new stop after `--budget` minutes. The stops it didn't reach are written as failed ("not run").
  - `--resume` runs only the stops whose shots aren't all read or skipped yet. So a label is recorded one configuration at a time, repeating `--resume` until the command exits 0.
  - Git Bash's `timeout` can't stop `node.exe` on Windows, so the bound lives in the rig.
  - On an idle machine a configuration takes about 4 to 9 minutes with 2 workers. On a busy one it takes several commands.
- **Retries and caps:** a stop that fails is tried once more in a fresh tab, and both tries are logged. A stop that takes longer than 180 s is closed and written as failed.
- **Two workers:** more renderers ran the machine out of memory ("Page crashed").
- **Output:** everything goes in `out/` (gitignored). The rig writes `out/<label>/<config>/<shot>.json` and `.png`, plus `out/<label>/<config>.run.json` with timings, page errors, retries and the localStorage keys it restored.

## What it reads

- **Browser:** the installed Chrome through Playwright (`channel: 'chrome'`, headless). The viewport is 1440×900 at scale 1, with `reducedMotion: 'reduce'`.
- **Each stop starts clean:** every stop runs in a fresh tab.
  - Before the tab's first script, its localStorage is cleared and the configuration's keys are set.
  - A worker's tabs share one browser context, so Vite's pre-bundled dependencies come from the HTTP cache. Nothing else carries over: the app keeps no cookies, IndexedDB or service worker.
  - The clock is fixed: `Date` is set to 2 Dec 2026, 10:00 IST, and timers still run. Math.random is seeded.
  - The time zone is Asia/Kolkata and the locale is en-US.
  - So two runs, days apart, read the same page.
- **Fonts and the dev server's socket:**
  - The Google Fonts (DM Sans, JetBrains Mono) are fetched once into `out/.font-cache/` and served from there.
  - The dev server's hot-reload socket is answered by the rig and never reaches the server. On a busy machine the Vite client loses that socket ("server connection lost. Polling for restart...") and reloads the page when the server answers again. That reload left stops on the wrong screen, and hot reload draws nothing.
- **Reloads are counted:**
  - A page load the steps don't expect fails the shot rather than letting it read the wrong screen. Only a `ready` step expects one, after Bring back old policies or Show empty states.
  - Before a shot reads, the network has been quiet for 500 ms, so no lazy screen is still loading.
- **Settled first:** a shot waits until the page is settled before it reads.
  - Fonts are loaded. Finite animations are finished, and infinite ones are cancelled (what Playwright's `animations: 'disabled'` does).
  - Every element's box is unchanged for 300 ms.
  - The pointer is off the page.
- **Every element under `<body>`:** each is keyed by a path of `tag:nth-of-type(n).classes` (classes sorted). `::before` and `::after` are read too, where they have content.
  - Properties: the Bootstrap harness's 38 (`idp-design-system` `tools/bootstrap/harness.test.mjs`).
  - Plus `display`, `position`, `width`, `opacity`, `box-shadow`, `outline-color`, `outline-style`, `outline-width`, `outline-offset`, `text-decoration-line`, `fill` and `stroke`. `height` is already in the 38.
- **Hover pass:** after the screenshot, the rig hovers every `.bx-btn`, `.bx-picker__trigger`, `.bx-menu__item` and `.bx-tabs__tab` that is on screen and under the pointer at its centre.
  - It reads that part and everything inside it, then moves the pointer away.
  - A part that something covers is recorded as not hoverable. That too must match.

## Configurations

| Config | How it is set |
|---|---|
| `design` | `idp.line-email` = `design@prototype.test`, `idp.line` = `design` (the keys `src/brand/lines.ts` reads at load) |
| `handoff` | `dev@prototype.test`, `handoff` |
| `tester` | `tester@prototype.test`, `tester` |
| `current` | Design, with `data-brand` removed from `<html>` (the current look) |
| `dark` | Design, with `data-theme="dark"` |
| `tone` | Design, with `data-theme="dark"` and `data-tone="ash"`. Ash is the first non-default mode and dark tone in `appearance.ts`. |

- **Attributes are held, not stored:** on the Today console the app paints neither dark nor a tone itself, because both are Proposed only. So the rig holds the attributes on `<html>` from the first script on, rather than storing `idp.theme` or `idp.appearance`.
- **Two tour keys:** every configuration also sets `idp.board-tour.seen` and `idp.tour.seen`, as the dark sweep did.
- **Keys put back:** each tab sets its keys once and puts back what they held before it closes. The rig's browser is its own headless Chrome with a throwaway profile, so nothing reaches another browser or the owner's tabs.

## Stops

- **Where they are:** `stops.mjs` holds the stops, the configurations, the step language, the skips and the exclusions.
- **Copied from the dark sweep:** the rail pages and the 33 scenes, copied from `tools/rigs/dark-sweep/` with its step language rather than imported, so a later edit there can't move the baseline. `stops.mjs` lists each step the app has moved past since 26 Nov, and how the scene still reaches its screen.
- **Plan 2B's additions:**
  - the migration intro, How your policies move and the consent;
  - Contact support;
  - General settings with its save bar;
  - Sign-in Messages;
  - Post sign-in and its builder;
  - the template store;
  - the application's other tabs;
  - the Proposed Home and the proposed User Dashboard;
  - Today's User Dashboard;
  - the sign-in page;
  - an open MenuButton and an open SplitButton. The dark sweep's `rowMenu` is the open RowMenu.
- **Can't be reached at BASE:** these are skipped on every configuration, with the reason in `SKIPS`:
  - the Templates page;
  - the Policies Handbook;
  - Super admin.
- **Lines without a screen:** each line skips the stops it doesn't show, with the reason checked in the code. The skips are written in the output and must match before and after:
  - **Dev handoff** lacks Risk signal profile and External Hooks, Access checks and Sign-in activity, the Dashboard's Classic / New picker, Show empty states, Search, rejected policies for Contact support, and the Proposed console.
  - **Tester** also starts with an empty tenant, has Apps locked, and has no migration.
- **Size:** 60 stops (11 rail pages, 33 scenes, 16 additions) make 84 shots per configuration.

### The baseline: `out/before/` (2 Dec 2026, BASE `eb7f307`)

| Config | Shots read | Skipped | Elements read | Hover targets | Hovered |
|---|---|---|---|---|---|
| design | 79 | 5 | 46,025 | 591 | 434 |
| handoff | 56 | 28 | 27,468 | 386 | 290 |
| tester | 26 | 58 | 9,793 | 70 | 50 |
| current | 79 | 5 | 46,025 | 591 | 434 |
| dark | 79 | 5 | 46,025 | 591 | 434 |
| tone | 79 | 5 | 46,025 | 591 | 434 |
| **All** | **398** | **106** | **221,361** | **2,820** | **2,076** |

- **Every shot settled:** none was read at the settle timeout.
- **Size:** 86 MB on disk, JSON and PNG.
- **Hover targets:** a target is "not hovered" when something covers it, usually a dialog over the page.

## Steadiness

Two runs of the same tree must compare with 0 differences. Any element that differs between two identical runs is excluded by name in `stops.mjs` `EXCLUDE`, with a comment saying why. A property is never dropped.

**Result at BASE:** `out/before` and `out/steady` are two full runs of the same tree.

- **Computed styles:** `compare.mjs before steady` gives **0 differences** over 504 shots, with 106 skips alike. It exits 0.
- **Exclusions:** `EXCLUDE` is empty. Nothing that differed between runs was an element to leave out. What differed came from the run, and the rig now holds it still:
  - the clock;
  - the fonts;
  - pages the dev server reloaded when its socket dropped;
  - a lazy screen still loading;
  - the post sign-in board's first fit.
- **Screenshots:** 5 differ, by 1 pixel each, at (586, 197). That point is in the application page's tab strip, by the active tab, on `app-tab-attributes` (design, current, tone) and `app-tab-sign-in-options` (design, current).
  - The computed styles there are identical.
  - The likely cause: the active tab's background (`bx-tabs__bg`, a Motion `layoutId` spring) comes to rest a fraction of a pixel apart, below the quarter pixel the settle check reads, and `transform` isn't among the properties read.
  - Expect the same 1-pixel difference in an after run.
