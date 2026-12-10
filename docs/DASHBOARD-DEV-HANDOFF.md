# New Dashboard: developer handoff (end to end)

Audience: the developer, and the coding agent they will give this to.
Scope: the **new, customizable Dashboard** only (`src/brand/dashboard/`). Not the rest of the console.
Status of the code: a working **prototype on seed data**. Nothing here talks to a server. This document says what each part does, how it is built, and what the real product has to replace.
Written 9 Dec 2026 from the code on `main` (`af8b6ec`). File and flag names below are real; check them in the repo before you rely on one.

> How to use this with an agent: give it this file and the folder `src/brand/dashboard/`. Read in the order of section 1. Run the app (section 3) and walk the flows in section 8 beside the code.

---

## Phase 1: build this first (10 Dec 2026)

Developers and testers see a smaller Dashboard than the one this document describes (`rollout.ts` `dashboardBase`). Design keeps the full one.

- **One board**, Overview, filled on the first visit. No tabs, no ⋮ (New, Rename, Duplicate, Delete, Save as template, Wall mode, Share, Email report), no layout gallery, no themes, no Live, no Classic / New switch.
- **Customize:** add, remove, move, resize, row menu, row splits, tidy-ups, Undo, Redo, Reset, Cancel, Done. The layout rules in sections 5 and 5b apply unchanged.
- **Widgets:** 12 placed (`BASE_OVERVIEW` in `templates.ts`) and 14 in Add widgets (`BASE_DEFAULTS` and `BASE_CUSTOM` in `base.ts`). Nothing else is offered.
- **Reading:** Range, chart views, press an app, country, reason or person to narrow the board, Expand, Download CSV, and links to screens.
- **Stored** under `idp.dashboard.base-3`, so the full Dashboard's boards are untouched.
- **Open:** Add IdP in Quick actions is greyed. Check MFA coverage, MFA delivery and Recent sign-ins against the requirement before building their data.

Everything below is the final version.

---

## 1. Reading order

1. Sections 2 to 4: what it is, how to run it, how the code is laid out.
2. Section 5: the layout model. This is the heart of the feature. Read `layout.ts` and `geometry.ts` next.
3. Sections 6 to 7: widgets and data. Read `catalog.ts`, then `widgets*.tsx`.
4. Section 8: every flow, screen by screen.
5. Sections 9 to 12: responsive, accessibility, storage, and what to build for real.

---

## 2. What it is, and what it is for

**Purpose.** The Dashboard is the admin's home page in the Xecurify / miniOrange admin console. It answers one question: "How is my tenant doing, and what needs me?" The admin can build the page to fit their job.

**Concepts**

| Concept | Meaning |
|---|---|
| **Dashboard (board)** | One named page of widgets. An admin has several, shown as line tabs under the page head. |
| **Widget** | One card showing one thing (a number, a chart, a list, a table, a form). 44 exist, in five topics. |
| **Layout** | The arrangement of widgets on a board. A *template* is a layout someone saved. |
| **Range** | The time window every widget follows: 24 hours, 7 days or 30 days. |
| **Customize** | The edit mode. Out of it the board is read-only and fast. In it the admin moves, resizes, adds and removes widgets. |
| **Live** | A switch that replays new sign-ins on a beat so the board feels alive. |
| **Filter** | Pressing an app, country, reason or person narrows every sign-in widget to that one thing. |

**Who it is for (two personas)**
- *Power admin*: wants detail, many widgets, own layouts, drill-downs.
- *Basic admin*: wants few clicks. Gets a ready layout (Overview) and a "Needs attention" strip with a Fix button.

**What the page offers**
- Several dashboards per admin, with Rename, Duplicate, Save as template, Share, Email report, Wall mode, Delete.
- 44 widgets, each with a default view and, for some, a second view (area/bars, bars/donut, bars/grid).
- 9 starting layouts from Xecurify plus 10 "by use case" layouts, plus the admin's own saved layouts.
- Drag, resize by bars, stack, swap, and arrange automatically.
- Undo, Redo, Reset, Cancel in Customize.
- Press-to-filter, expand, download CSV on a widget.
- Drill-downs from widgets into other console screens.
- Wall mode (full-window, rotating, for a screen on a wall).
- Share (view or edit) and scheduled email report.
- Light and dark, colour themes (built, off), reduced motion, keyboard use.

---

## 3. Run it

```
npm install
npm run dev          # http://localhost:5173 (Vite listens on ::1; 127.0.0.1 refuses)
```

- Sign in on the prototype. The sign-in's *line* (Design / Dev handoff / Tester) decides what shows (`src/brand/lines.ts`, `src/brand/rollout.ts`). See section 13.
- Open **Dashboard** in the rail. The head has a switch **Dashboard: Classic / New**. Pick **New**. On first visit with nothing stored, a Design visit opens on New with the layout gallery.
- Reset the Dashboard by deleting the `idp.dashboard` key in localStorage.
- Preview a widget's states by adding `?states=loading`, `?states=empty` or `?states=error` to the address.

Gate (every change): `npx tsc -p tsconfig.app.json --noEmit`, `npx oxlint` (warnings no higher than 27), `npx vitest run`, `npm run build`. Then check in a browser; the UI tests render static markup only.

---

## 4. Stack and folder map

React 19, Vite, TypeScript, `motion/react` (animation), `lucide-react` (icons), plain CSS with design tokens. No chart library: charts are hand-drawn SVG in `charts.tsx`.

`src/brand/dashboard/` (about 18,700 lines including 4,600 of CSS):

| Area | Files |
|---|---|
| **Page and mode** | `Dashboard.tsx` (page, tabs, bar, dock, Customize state, menus), `DashboardHome.tsx`, `DashboardEmpty.tsx` |
| **Board (drawing + interaction)** | `Board.tsx` (1,381 lines: drag, bars, drop targets, keyboard), `Tile.tsx` (one widget card), `geometry.ts` (pixel positions), `drag.ts` |
| **Layout model (pure)** | `layout.ts` (rows, columns, stacks, rules), `check.ts` (verifies a layout is sound), `geometry.ts` |
| **State** | `model.ts` (boards, templates, prefs, localStorage store), `live.ts`, `filter.ts`, `widget-state.ts`, `tags.ts` (New / Moved tags) |
| **Catalog** | `catalog.ts` (the 44 widgets and their size limits), `templates.ts` (layouts), `withheld.ts` |
| **Widgets** | `widgets.tsx` (dispatcher), `widgets-activity.tsx`, `widgets-admin.tsx`, `widgets-more.tsx`, `widget-kit.tsx` (Stat, Head, Filter, Trend, Empty), `charts.tsx`, `attention-widget.tsx` + `attention.ts` |
| **Data** | `seed.ts` (fabricated sample), `week.ts` (the engine's modelled week), `sources.ts` (hooks the widgets read) |
| **Add widgets / layouts** | `WidgetPanel.tsx` (side panel), `Library.tsx`, `Market.tsx` (popups), `Gallery.tsx`, `LayoutPreview.tsx`, `SplitPicker.tsx`, `pictures.tsx`, `pictures-live.tsx`, `layout-art.tsx`, `thumbs.tsx` |
| **Round 3** | `Wall.tsx`, `ShareDialog.tsx`, `ReportDialog.tsx`, `report-words.ts` |
| **Look** | `themes.ts`, `ThemeMenus.tsx`, `dashboard.css`, `attention.css`, `layout-art.css`, `a11y.ts` |
| **Flags** | `phase.ts` |
| **Tests** | `layout.test.ts`, `geometry.test.ts`, `model.test.ts`, `audit.test.ts`, `week.test.ts`, `sources.test.ts`, plus smaller ones |

Mount point: `src/brand/BrandApp.tsx` route `home` renders the new `Dashboard` when `DASHBOARD_V2` is on and the line may see it (`shows('dashboardV2')`), else the old `migrate/HomeHub.tsx` (Classic).

```mermaid
flowchart TD
  BrandApp -->|home route| Dashboard
  Dashboard --> Board
  Dashboard --> Gallery
  Dashboard --> WidgetPanel
  Dashboard --> Wall
  Dashboard --> ShareDialog
  Dashboard --> ReportDialog
  Board --> Tile --> WidgetBody --> widgets
  widgets --> sources --> week
  sources --> seed
  Dashboard --> model[(model.ts store: idp.dashboard)]
  Board --> layout[layout.ts pure rules]
  Board --> geometry[geometry.ts pixels]
```

---

## 5. The layout model (most important)

Owner's brief (19 Nov): "make things in one grid, a bar in the middle of each element, manage the whole row or column together, visually balanced, max and min width."

### 5.1 Structure
```
Board
 └─ Row[]            height in px (8 px steps, max 800)
     └─ Column[]     span in twelfths; spans in a row ALWAYS add up to 12; max 6 columns
         └─ Cell[]   one widget; up to 3 stacked in a column; `weight` = share of column height
```
Constants (`layout.ts`): `COLS=12`, `GAP=16`, `STEP=8`, `ROW_MAX=800`, `MAX_COLS=6`, `MAX_STACK=3`.

A `Cell` holds `{ id, widget, weight, view?, pick?, color? }`. `view` is which way it is drawn. `pick` is a filter chosen on the widget. `color` is its own theme.

### 5.2 Rules
- A row has one height shared by everything in it. A column has one width shared by everything stacked in it.
- Every widget has `minW/maxW` (twelfths) and `minH/maxH` (px) in `catalog.ts`. Layout never produces a hole or a widget smaller than it reads at.
- A widget **alone in its row always takes the full width**; its max only applies against a neighbour.
- When a widget joins or leaves a row, the row **evens out** its widths (`evenSpans`). Balance is the default; a bar makes it uneven on purpose.
- Every change goes through `tidyRow` / `tidyRows`. A row with too many columns for its widths pushes the extras to a new row below.
- `check.ts` `checkLayout(rows)` returns the broken rules (span sum, span whole, min, max, height step, height range, cell short, too many columns, stack full, empty, id twice, overlap, off-board). It runs after each commit in development.

### 5.3 Key pure functions (all return new rows; unit-tested in `layout.test.ts`)
`tidyRow`, `tidyRows`, `evenRow`, `setBoundary` (move a column bar), `setStackSplit` (move a stack bar), `setRowHeight`, `moveCell`, `place` (apply a drop `Target`), `whyNot` (says why a drop is refused), `joinRows`, `removeCell`, `removeRow`, `moveRow`, `addWidget`, `addToRow`, `addAsRow`, `fitsRow`, `arrange(rows, 'tidy'|'type'|'need')`, `fromSpecs/toSpecs` (ids on/off), `fromBoxes` (old 12-column box shape).

Drop `Target` types: `row` (a row of its own), `column` (a column in a row), `stack` (a place in a stack), `swap` (another widget's place).

### 5.4 Drawing (`geometry.ts`, `Board.tsx`)
- `geometry(rows, width, stacked)` returns pixel boxes for every row, column, cell, and the bars between them. Edges fall on whole pixels.
- **Every widget is drawn in ONE flat layer**, placed by a CSS `transform`, keyed by id. A widget that moves to another row is not unmounted. A move is a transform glide (280 ms, `cubic-bezier(0.2,0.8,0.2,1)`) on the compositor.
- During a drag, the lifted copy, the drop line and the tip are written to the page **once per animation frame with no React render**.
- Charts stretch while their tile changes size and redraw once it settles. `Tile` and its `Face` are memoized on box and content, so a bar held or a widget dragged past redraws no chart.
- **Do not reintroduce**: nested row/column markup, Motion `layout` on tiles, CSS height transitions, or a CSS `transform` on a `motion.*` element. These caused the owner's "laggy, heavy, jittery" report (19 Nov).

### 5.5 Responsive
- Board width below **720 px** switches to **stacked** (`Board.tsx`: `size.w < 720`): every widget full width, one under another; number widgets (kind `stat`) sit two to a line (`statRow`). Customize's bars and drag are off when stacked; each row keeps its menu for Move up/down/top/bottom and Remove.
- Page CSS breakpoints: 1120 px, 1119 px, 900 px in `dashboard.css`. The dock collapses to a **More** menu in a narrow window.
- Swept at 1366×768, 1440×900, 1920×1080: nothing scrolls sideways or is cut. The rail overlays below 900 px (console rule).

---

## 5b. Customize in depth (the rulebook)

The artifact's section 5 has this with a grid overview and a "try the constraints" tool. Source of truth: `layout.ts`, `Board.tsx`, `drag.ts`, `splits.ts`.

**How it should feel.** Always whole (every action ends in a board that passes `checkLayout`). Instant and undoable. See before you drop (a line, then after 90 ms the board opens room; what you saw is what lands). Refuse with a reason (a tip names the widget or limit). Balanced by default (joining or leaving a row evens widths; a bar makes it uneven on purpose and it stays). Smooth (one flat layer, transform only, no React work per pointer move).

**Grid.** 12 columns, 16 px gap, row heights in 8 px steps up to 800, at most 6 columns per row, at most 3 stacked per column. Edge of track `s` is `round(s × (W + 16) / 12)`; width is next edge minus 16. Below 720 px the board stacks and bars and drag turn off.

**Min and max tied together.**

| Thing | Rule |
|---|---|
| Column min / max width | Largest min / smallest max of its widgets (max never under min, never over 12) |
| Column min / max height | Sum of its widgets' min / max + 16 per gap |
| Row min height | Tallest column's min height |
| Row ceiling | Shortest column's max height (at most 800) |
| Row fits | Row min ≤ row ceiling. No move may create a row that does not fit |
| Row can hold its columns | Sum of column min widths ≤ 12 and columns ≤ 6 |
| A bar | Moves width or height between its two neighbours only: `lo = max(minA, total − maxB)`, `hi = min(maxA, total − minB)` |
| A lone widget | Takes all 12 columns; its max width only holds against a neighbour |

Presets (`catalog.ts`): STAT width 3 (2–6), height 176 (160–200); LIST width 4 (3–8), height 368 (240–720); CHART width 8 (4–12), height 368 (240–720); strips 12 wide, 112 high; tables 12 or 8 wide.

**Per row (grip in the margin).** Add a widget here (only a row with room; never a row with a strip or table; numbers only into a row of numbers). Even out widths. Row split presets (2: halves, 2/3+1/3, 1/3+2/3, 3/4+1/4, 1/4+3/4; 3: thirds, half+quarters, half in the middle; 4: quarters, wide at the ends, wide in the middle; 6: sixths), faint with the reason when a widget cannot take one. Join with the row below (`joinRows`; greyed past 6 columns, 12 of minimum width, or no common height). Make shortest, make tallest, reset height. Move to top, up, down, bottom. Remove row (Undo). Height bar (8 px steps; locked when min = max). Add a row here (+ between rows, dashed row at the foot). Pinned Migration strip: cannot be moved, nothing drops on or above it.

**Per widget.** Grabber (pointer or Enter, arrows, Enter, Esc). Remove badge (last in column removes the column; last in row removes the row; Undo). Colour badge (`DASHBOARD_THEMES`). View switch (`view`), filter pick (`pick`). Stack bar between stacked widgets. New / Moved tag until the next change.

**Adding.** Classes (`klass`): `full` (strips, tables) always a row of their own; `stat` joins a row made only of numbers, up to 4 across, else a row of its own; `wide` (default width ≥ 6) and `mid` join the row where they sit best. Add widgets (`addWidget`) tries every row except full rows and number rows: `joinRow` gives the newcomer its own width, taken from the columns with most to spare (first over their arrival width, then over their narrowest); refuse if 6 columns, under its min width, a widget stretched past its tallest, or the row ceiling drops under the row's height. Score: `(w − span) × 2 + width taken below arrival + height growth ÷ 48 + |row height − own height| ÷ 96`; lowest wins, ties to the lower row; best score above 3 or nothing fits means a row of its own at the foot. A chosen slot (Add here, a spot between rows, the foot) beats the algorithm. A widget carried from the panel is placed by the move rules and put back if let go over the panel or 40 px off the board.

**Moving and placing.** Places: new row, new column, stack, swap.

| Pointer over | Place |
|---|---|
| First or last 10 px of a row, or the gap between rows | New row there |
| Gap between columns | New column |
| Gap between stacked widgets | Stack there |
| A widget alone in its row: left / right half | Beside it (no stack bands, so a widget coming up from the row below does not stack by accident) |
| A widget in a busier row: outer 30% left / right | Beside it |
| Top 25% / bottom 25% | Stack above / below |
| Middle | Swap (each slot keeps its size) |
| Own slot, or the pinned row | Nothing |

Drag states: idle → pressed → (5 px) carrying → (rests 90 ms) previewing → let go settling (280 ms glide) → idle; Esc or 40 px off the board restores. Layouts are always worked out from the board as it was before the drag, so the result depends on where it is let go, not the path. "Replace" means swap (in place), Layouts (whole board, with Undo), or remove then add.

**Refusals and their words.**

| Case | Tip |
|---|---|
| Row has 6 | A row holds 6 widgets |
| Min widths add past 12 | No room in this row |
| Row would stretch a widget | {Widget} would be stretched · Too tall for this row · Too tall to stack here |
| Stack has 3 | A stack holds 3 |
| Narrow widget alone in a column | Too wide here for {Widget} |
| Swap refused | {A} does not fit in {B}'s place |
| Bar locked | {A} and {B} are both at their widest / narrowest · cannot share this width another way |
| Height bar locked | This row is as tall as its widgets need and no taller |
| Split disabled | {Widget} cannot be that narrow / wide |

A number beside a chart is refused: the number's max height (200) is under the chart's min (240). Two numbers stacked are a chart's height. A saved board or template that breaks a rule is repaired on read by `tidyRows` (extra columns move to a row of their own below). Stored widgets that no longer exist are dropped.

**Timings.** Drag starts after 5 px; preview after 90 ms rest; glide 280 ms `cubic-bezier(0.2, 0.8, 0.2, 1)`; off-board 40 px; row edge rim 10 px; skeleton after a range change 450 ms.

## 6. Widgets

44 widgets in five topics (`catalog.ts`). On Design the topic "Posture" reads **Security** (`dashboardPolish`).

**Kinds** (how data is drawn): `stat, area, bars, barlist, donut, gauge, catbar, heat, tracker, funnel, list, feed, table, checklist, meters, grid, actions, form, strip, note`.

**Size presets**: STAT 3 wide (2 to 6) × 176 px (160 to 200); LIST 4 wide (3 to 8) × 368 (240 to 720); CHART 8 wide (4 to 12) × 368 (240 to 720). A few have their own.

| Topic | Widgets (id: name) |
|---|---|
| **Security (posture)** | active-policies: Active sign-in policies · mfa: MFA coverage · phishing: Phishing-resistant sign-ins (gauge) · coverage: Policy coverage · apps-without: Apps without a sign-in policy · health: Policy health · expiring: Expiring soon · risky-users: Most blocked users · identity-score: Identity score (gauge + top fixes) |
| **Sign-in activity** | sign-ins-total · blocked-total · success-rate (stats) · sign-ins: Sign-ins over time (area/bars) · heatmap: When people sign in · blocked: Why sign-ins were blocked (bars/donut) · top-apps (bars/grid) · funnel · methods (donut/bars) · mfa-delivery · locations · risk-signals · recent-sign-ins (table) · attacks: Attack detections · map: Sign-ins on a map |
| **Policies (engine)** | attention: Needs attention (strip) · migration (strip) · changes: Recent policy changes · top-rules · check: Check access (form) · blocks: Building blocks |
| **People** | directory · user-types · registrations (bars/area) · dormant · approvals · provisioning (table) · groups · lockouts: Locked-out users |
| **Admin** | admin-activity · connections (30-day tracker) · license (meters) · setup: Setup checklist · shortcuts: Quick actions · whats-new |

Every widget is drawn by `WidgetBody` inside a `TileContext` (`tile-context.ts`) giving it: the cell (`widget`, `view`, `pick`), its meta, the board `range`, `preview` (true when drawn only to be looked at: Customize's lifted copy, gallery pictures, popups), `patch()` to remember a view or filter, and `expand()`.

**Per-widget behaviour**
- **States.** `loading` (skeleton in the widget's own shape, on first paint and 450 ms after a range change), `empty` ("Nothing in this range"), `error` ("Couldn't load" + Retry). Real data must drive these (today only `?states=` shows empty/error).
- **⋮ menu on each widget** (`dashboardTileMenu`): **Expand** (opens it large in a dialog) and **Download CSV** (`widget-csv.ts`, only where the widget has rows).
- **View switch** on a widget that has `views`, remembered in the cell (`view`).
- **Press-to-filter** (`dashboardFilter`): Top apps (app), Where sign-ins come from (country), Why blocked (reason), Most blocked users (person). One filter at a time; pressing again or the chip in the bar clears. Cleared on entering Customize and on leaving the page.
- **Drill-downs** (`dashboardDrills`): an Attack opens Sign-in activity searched by origin (or Authentication methods for MFA fatigue); a Locked-out person opens the user list searched to them; each Identity score fix opens its screen (Under review, first app with no policy, Authentication methods); Apps without a policy: **Add policy** or **Open policy**; Check access links to Access checks on that sign-in.
- **Needs attention**: two or three lines worked out from the tenant (`attention.ts`), ranked by weighted sign-ins affected, each with one Fix that goes to the right screen.
- **Policy-change markers**: dashed marks on Sign-ins over time where a policy changed (`dashboardMarkers`).
- **Withheld widgets** (`withheld.ts`): the four round-2 widgets and Check access are kept off any line without their rollout flag. `HIDE_CHECKS` (Dev handoff) also hides Check access and makes Sign-in-activity drill-downs do nothing.

**Add a widget (developer recipe)**: add the id to `WidgetId`, an entry in `WIDGETS` (name, blurb, category, kind, size limits, search `words`), draw it in `widgets*.tsx` via `WidgetBody`, give it a picture in `pictures.tsx`, add CSV rows in `widget-csv.ts` if tabular. Stored boards drop unknown ids when read, so removing is safe.

---

## 7. Data

**Today (prototype)**
- `seed.ts`: fabricated, deterministic sample data (volume over time, delivery, license, enrolment, requests, syncs, connections, admin activity). Time-based values are a function of the clock hour, so a number is the same on every visit. Contains no real tenant data.
- `week.ts` + `sources.ts`: the **engine's modelled week**. The policy engine's own sample sign-ins (`sign-in-tests/activity.ts`) are weighted up to a week's volume (about 9,700 sign-ins, 20% blocked in the showcase tenant) so **a number on the board equals the number one click away in Sign-in activity**. Cached once per change to zones, devices, groups, users, apps, methods, policies, risk scale. The seed only supplies what the engine does not model (time-of-day shape, methods, deliveries), scaled to the engine's totals.
- Policies, apps, people, groups and the change log come from the prototype's stores (`useBrand()`).
- One clock per visit (`NOW` in `sources.ts`) so every widget reads the same moment. Preference **Auto-refresh** (off / 1 min / 5 min, `appearance.ts` `dashRefreshMs`) shows "Updated hh:mm".

**Live** (`live.ts`): while on, a beat every 2,400 ms replays sample sign-ins from the engine's week. The board adds them to totals and to the newest chart point; Recent sign-ins lists up to 12 first. Turning Live off clears them so the board matches Sign-in activity again. Off in Customize and on leaving the page. The arrival schedule `arrivalsFor(tick, week)` is a **placeholder** (`TODO(human)`, owner's call).

**What real data must provide.** See section 12 for a proposed API.

---

## 8. Flows and screens (end to end)

Wireframes are schematic. Screenshots are not included (see section 14).

### 8.1 Page shell
```
┌ Dashboard                                      [Dashboard: Classic | New]
│ Your tenant at a glance.
├ Overview │ Security watch │ …                                  [⋮]  [+ ?]
├ [Range: 7 days ▾]            [filter chip] Updated 09:41  [Live ○]  [Customize]
│ ┌ Migration strip ───────────────────────────────────────────────┐
│ ┌ Needs attention: line 1 [Fix] · line 2 [Fix] · line 3 [Fix] ────┐
│ ┌stat┐ ┌stat┐ ┌stat┐ ┌stat┐
│ ┌ Sign-ins over time (8) ─────────────┐ ┌ Why blocked (4) ┐
│ ┌ Policy health ┐ ┌ Recent changes ┐ ┌ Quick actions ┐
│ ┌ When people sign in ┐ ┌ Top apps ┐
│ ┌ Recent sign-ins table (12) ───────────────────────────────────┐
```
- Head: title + one-line caption, and the Classic/New switch (the owner's pick, shows even in the showcase build; `DASHBOARD_PICKERS`).
- **Dashboard tabs** (line tabs, no counts). Selecting a tab switches `active` board.
- **⋮ menu**: Rename · Duplicate · Save as template · Wall mode · Share (hint "Shared") · Email report (hint = frequency) · Delete (disabled if only one). Delete shows a toast with **Undo**.
- **Bar**: Range picker (24 hours / 7 days / 30 days) · filter chip · "Updated" · Live switch · **Customize** (the one neutral button in view mode).

### 8.2 First visit and the layout gallery
On first visit (nothing stored, Design) the page opens on New with the **gallery** (`Gallery.tsx`, mode `first`). The admin picks a layout; the first build plays a 1.1 s build animation; a one-time hint says "Customize to move, resize or add widgets".
- Gallery modes: `first` (first visit), `new` (a new dashboard), `layout` (replace this dashboard's layout).
- Sections by who the layout is for: Any admin, Security team, Help desk, IT admins, Policy owners, Auditors (`roleOf`).
- **(Illustrations not confirmed yet.)** Each card shows a simple animated illustration of that layout's job (`layout-art.tsx`; plays on hover or focus). Pressing a card opens a **full preview**: the board at its real size, scrolling, under a sticky bar with Back and **Use this layout** (`LayoutPreview.tsx`). Back returns to the gallery where you were.
- Use cases (`templates.ts` `USE_CASES`): Executive summary, Threat watch, MFA rollout, Migration progress, App coverage, Joiners/movers/leavers, Contractor and partner access, Help desk, Service health, Audit evidence. Each lists the questions it answers.
- Xecurify layouts: Overview, Security watch, Daily operations, Service health, Access architect, Audit ready, People and lifecycle, First steps, Start blank.
- Own layouts (**Save as template**) appear first and can be removed.
- Applying a layout to an existing dashboard keeps its name and theme and is undoable (toast).

### 8.3 Enter Customize
Press **Customize**. State: `editing=true`, a snapshot of rows+theme is taken (`entered`) for Cancel, `primeSound()` runs at idle (the first `AudioContext` froze a frame). Live and the filter go off.

```
(page)  rows with grips; bars in every gap; dashed "Add a widget" slots
                      ───────────── dock, always at the foot of the window ─────────────
                      [＋ Add widgets] [Layouts] ⊞ ▤ ≡  ↶ ↷ ⟲   [Cancel] [Done]
```
Dock, left to right: **Add widgets** (soft orange) · **Layouts** (store icon) · three icon buttons **Tidy up**, **Group by type**, **Group by topic** · **Undo**, **Redo**, **Reset** · **Cancel** · **Done** (the one solid orange). In a narrow window Layouts and the three arrange icons fold into a **More** menu.

- **Done** leaves and keeps the changes. **Cancel** restores the snapshot (asks nothing; announces to screen readers if something changed).
- **Reset** returns the layout to the one the dashboard was made from (`board.from`, else Overview), undoable.
- Every change is applied at once and is undoable: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z or Ctrl+Y, the dock, a toast's Undo. Keys are ignored while a text field has focus. Undo/redo stacks are in-memory per visit.

### 8.4 Move, resize, stack, swap
- **Move a widget**: drag the grabber at the top of the card (or the whole card), or keyboard: focus the grabber, Enter picks it up, arrows move it, Enter sets it down, Escape cancels. While dragging, a dashed drop line shows where it will land and a tip says what will happen; the widgets beside it make room live after the pointer rests about 90 ms (`DWELL_MS`).
- **Drop targets**: beside another widget (new column), above or below one (stacked, up to 3), on top of one (swap), or between rows (a new row). A refused drop says why (`whyNot`: e.g. too many columns, widget too wide to share).
- **Two in one row** (`dashboardCombine`): a widget alone in a row splits into two halves; dropping on a half puts the carried widget beside it.
- **Resize by bars**: a bar sits in every gap. Between columns it moves width from one side to the other (only two neighbours change). Between stacked widgets it moves height. Under a row it changes the row height. Drag, or keyboard: arrows move a step, **Home/End** go to limits, **Enter evens out**. A bar that cannot move is shown locked with the reason (`barLock`, `rowLock`). Bars carry `role=separator`-style aria values.
- **Row grip** in the left margin: drag to move the row, or open its menu: Add a widget here (when the row has room), Even out widths, **Join with the row below**, Make shortest, Make tallest, Reset height, Move to top / up / down / bottom, Remove row. (A narrow, stacked board shows a shorter menu: Even out widths, Reset height, Move up, Move down, Remove row.)
- **Remove a widget**: badge on the card's top-left corner. Toast with Undo. If it was the last in its column, the column goes and the row evens out; if the last in its row, the row goes.
- **Tags**: the widget just added or moved wears **New** or **Moved** until the next change.
- **Spots** (`boardSpots`): a dashed slot at the end of a row with room, "Add a row here" between rows, a dashed "Add a widget" at the foot. Each opens Add widgets for that spot, and what is added lands there.

### 8.5 Add widgets
`widgetPanel`: a **panel on the right** with the board beside it (the board makes room). A header search (matches name, blurb and `words`), sections by topic, and a card per widget showing the real widget on a quiet canvas (lifts 3 px on hover, plays its use). Each card says **Add** or **Added**.
- **Add** puts the widget on the board at once, scrolled to and highlighted, tagged New, with Undo. Where it goes: the slot's row or new row if one was chosen, else `addWidget` (joins a row with room, else a row of its own).
- **Drag from the panel** (`panelDrag`, `panelDragLive`): carry a card onto the board; a line shows the place and the board opens a slot live. Letting go over the panel or off the board puts it back. Add stays for the keyboard.
- Where `widgetPanel` is off, the popup version (`Library.tsx`, `Market.tsx`) is used.
- A widget already on the board shows as on the dashboard and offers **Remove** (`WidgetPanel`/`Library` `onRemove`).

### 8.6 Layouts from Customize
**Layouts** opens the gallery in `layout` mode. Choosing replaces the rows (name and theme kept) and shows a toast with Undo.

### 8.7 Themes and looks
- **Themes** (`themes.ts`): Colourful (default), Ocean, Aurora, Monochrome, Console, Brand accent, Brand. A dashboard has one theme; any widget may take its own (colour badge on its top-right corner in Customize). Red/green/amber keep their meaning in every theme. A brand colour is a swatch token or a six-digit hex (`isBrandColour`). Flag: `DASHBOARD_THEMES` (currently **on**; the ruled phase notes say "off for now"; check `phase.ts` before you ship).
- **Dark**: the board follows the console's dark theme (top-bar switch). The board's own Light/Dark switch is gone (`noDashDarkButton`). While dark, `<html data-dash-look="dark">` is set so popups, which render outside the page, follow.

### 8.8 Wall mode (`Wall.tsx`)
From ⋮ → Wall mode. Whole window, read-only but live (Live is turned on and turned back off on exit if the wall turned it on). A top strip (name, last read time, previous/next dashboard, **Rotate**, **Exit**) hides when the mouse rests and returns on move. A tall board scrolls slowly (rests 4 s at top and foot, then repeats); with Rotate on the next dashboard follows. Escape or leaving browser full screen closes. Reduced motion: no scroll, no fade. Turning dashboards in the wall never changes the page's own active dashboard.

### 8.9 Share (`ShareDialog.tsx`)
From ⋮ → Share. Pick people from the directory; each is **Can view** or **Can edit**. Stored on the board as `shared: [{userId, access}]`. A duplicate of a shared board is not shared. **Prototype only stores it**; nothing enforces it.

### 8.10 Email report (`ReportDialog.tsx`)
From ⋮ → Email report. Fields: how often (day / week / month), day (weekday 1 to 7, or date 1 to 28), time (HH:MM, tenant time), recipients (people), format (PDF or CSV); a preview of the email shows the dashboard's own first screen. Stored as `board.report`. **Nothing is sent by the prototype.**

### 8.11 Save as template / Rename / Duplicate / Delete
Rename and Save-as-template open a name dialog (character count; unique names via `freshName`: "Name", "Name 2"). Duplicate inserts a copy after the original and opens it. Delete is blocked for the last dashboard.

### 8.12 Drill-down map
```
Needs attention Fix ─────────► app page / user (attention.ts `go`)
Attack detections ────────────► Sign-in activity (q = origin)  | MFA fatigue ► Authentication methods
Locked-out user ──────────────► Users (q = person)
Identity score fix ───────────► Under review | first app without policy | Authentication methods
Apps without policy ──────────► Add policy | Open policy (builder)
Check access widget ──────────► Access checks on that sign-in
Blocked reason / app / country / person ► narrows the board (no navigation)
Migration strip ──────────────► the migration flow
```

### 8.13 Empty, loading, error
A dashboard with no widgets shows an empty state, "This dashboard is empty", ready to be filled (Customize opens on it). `DashboardEmpty.tsx` is different: it is the whole page on a tenant with no applications ("Nothing to show yet", button **Add application**), part of the empty-tenant review tool. Per-widget loading, empty and error states are in section 6.

### 8.14 The Classic side
Classic (`migrate/HomeHub.tsx`) is the old fixed Dashboard. It is the default where New is not enabled. Parity: nothing on Classic is lost; New is the replacement being built.

---

## 9. Accessibility and motion

- `a11y.ts` + `dashboardA11y`: board and Customize are keyboard complete (grabber pick-up with Enter and arrows, bars by arrows/Home/End/Enter, row menus on narrow boards, Undo/Redo keys).
- Live regions announce moves ("Widths evened out", "40% and 60%", what was added).
- 12 px type floor. One orange button per view. Selection is grey or blue, never orange. Destructive triggers are neutral; red only inside a confirm.
- **Reduced motion** is honoured everywhere (no glide, no scroll, no fade). `forced-colors` and `prefers-reduced-transparency` blocks exist in `dashboard.css`.
- Animate with Motion props only; never CSS `transform` on a `motion.*` element.
- When the Browser pane is hidden, `requestAnimationFrame` stops (motion freezes). That is not a product bug.

---

## 10. State and storage

One external store (`model.ts`), read with `useDash()` (`useSyncExternalStore`), written with `setDash` (writes localStorage at once, notifies listeners; kept in memory if storage is blocked).

Key: **`idp.dashboard`**, version `v: 3`.
```ts
DashPrefs {
  v: 3
  version: 'classic' | 'new'     // which Dashboard the page shows
  seen: boolean                  // gallery opened once
  hinted: boolean                // first-build hint shown
  boards: Board[]                // { id, name, rows, theme, from?, shared?, report? }
  active: string                 // active board id
  own: DashTemplate[]            // admin's saved layouts
  range: '24h' | '7d' | '30d'
  brand: string                  // token or #hex
  look: 'light' | 'dark'
}
```
- `parseDash` makes anything stored fit today's code: unknown widgets dropped, lost views forgotten, duplicate ids replaced, rows run through `tidyRows`. Version 2 (flat boxes) is converted by `parseBoxes`. A malformed value falls back to defaults.
- Not stored: Live arrivals, the filter, undo/redo stacks, Customize on/off (all per visit).
- A one-shot request (`requestDashboardCustomize` in `appearance.ts`) lets another page open the Dashboard already in Customize.

---

## 11. Feature flags and who sees what

Compile-time flags (`phase.ts`): `DASHBOARD_V2` (on), `DASHBOARD_PICKERS` (on), `DASHBOARD_THEMES` (on). Per-line gates are in `src/brand/rollout.ts`; read with `shows('<entry>')` once as a module constant.

As of this code, nearly every Dashboard entry is `ALL` lines (widened 3 Dec and 7 Dec by the owner): `dashboardV2, dashboardGrid, dashboardPolish, dashboardA11y, dashboardOneStory, dashboardPictures, dashboardUseCases, dashboardAlive, dashboardCombine, dashboardFilter, dashboardTileMenu, dashboardMarkers, dashboardMoreWidgets, dashboardWall, dashboardShare, dashboardReport, dashboardNewFirst, dashboardDrills, dashboardAttention, noDashDarkButton`.

**Still Design only** (the newest work, not yet checked by the owner): `widgetPanel`, `boardSpots`, `panelDrag`, `panelDragLive`, `layoutArt`, `layoutPreviewFull`, `dashboardSignals`, `checkLastSignIn`, `appsWithoutCount`, `appsWithoutOrder`, `appsWithoutOpen`, `blockedWhere`, `nearestMiss`.

Rule from the project: new work ships Design only. Never widen to Dev handoff or Tester without the owner. **Confirm the current values in `rollout.ts` before building**; they change.

---

## 12. What a real implementation has to build

The prototype is front end only. A production version needs:

### 12.1 Persistence (replace localStorage)
Per admin, server side:
- `GET/PUT /dashboards` : list and reorder; `POST /dashboards`, `PATCH /dashboards/:id` (name, rows, theme, from), `DELETE`, `POST /dashboards/:id/duplicate`.
- `GET/POST/DELETE /dashboard-templates` (own layouts); Xecurify's layouts ship with the product.
- User preferences: `range`, `look`, `brand`, `active`, `seen`, `hinted`.
- Store `rows` as JSON exactly as in `Board.rows` (ids, spans, heights, cells with `widget`, `view`, `pick`, `color`, `weight`). Validate on write with the same rules as `check.ts` (spans sum to 12, limits from the catalog, max 6 columns, max 3 stacked). Keep the tolerant read of `parseRows`: unknown widgets are dropped, so a widget can be retired safely.
- Add `updatedAt`/version for conflict handling (prototype has none; two tabs overwrite).

### 12.2 Data endpoints (one per widget family; all take `range` and the optional board filter)
- Sign-ins: time series (allowed / asked for MFA / blocked / unclear) with bucket sizes 1 h (24h), 2 h (7d), 1 day (30d); totals with the previous range for the trend; by reason, app, country, method, weekday×hour, risk signal, funnel steps; recent sign-ins (who, app, result, deciding rule, reason, place, time).
- Posture: active policies and apps covered, MFA coverage, phishing-resistant share, coverage (active / not active / old policy decides / none), apps without policy, policy health (drafts, inactive, overlaps), expiring items (certificates, tokens, license), most blocked users, identity score + fixes.
- People: directory counts, users by type, registrations over range, dormant 60 days, group sizes, access requests (with approve/reject), provisioning last sync per app, locked-out users (with unlock).
- Admin: change log, admin activity, connection uptime (30 days), license and credits, setup checklist.
- Actions: approve/reject request, unlock user, apply Fix (these navigate in the prototype).
- **Consistency requirement (owner ruling, 2 Dec):** a number on the Dashboard must equal the number one click away in Sign-in activity. Compute both from the same source and the same definitions (what counts as blocked, how a range is cut, the weighting).
- Filtering must happen server side, not by hiding rows.
- Per-widget `loading`, `empty` and `error` states must come from real request status; Retry re-requests.
- Live: a stream (SSE or WebSocket) of sign-in events replacing `arrivalsFor`.

### 12.3 Sharing and reports
- Enforce Share: owner, viewers, editors; a viewer sees the board read-only (no Customize); an editor may Customize. Define whether a viewer sees the sharer's data scope.
- Scheduled report job: the `Report` shape in section 10; render the board (PDF) or export widget rows (CSV); send at tenant time; unsubscribe and failure handling. The prototype only stores the settings and shows a preview.

### 12.4 Rendering
- Keep the geometry-and-transform approach (section 5.4). Do not nest columns in DOM.
- Charts are SVG components in `charts.tsx`; keep them or swap a library, but keep the stretch-then-redraw behaviour during resize.
- Preserve the 720 px stacked breakpoint and the keyboard model.
- Wall mode needs a read-only, auto-refresh board plus a way to open it on its own URL for a wall screen.

### 12.5 Security and tenancy
- Widgets and drill-downs must respect the viewing admin's role: hide widgets, rows and drill-downs they cannot open (the prototype's `withheld.ts` / `HIDE_CHECKS` is the hook).
- Sign-in activity contains personal data (names, places). Define retention and what Wall mode and email reports may show.
- The seed contains no real identifiers; keep it that way in tests.

---

## 13. Rules the code follows (do not break)

- Tokens only (`tokens.css`, `console-theme.css`, `rebrand.css`). `--accent` is slate, `--brand` is orange.
- One solid orange button per view. Numbers appear once per view. Tabs never carry counts. No decorative dots. One pill family.
- Copy: sentence case, plain admin language. Buttons are verbs, labels are nouns. Do not use "login", "AI", "assistant". Use "sign in" and "sign-in".
- Dashboard CSS is global (`main.tsx` loads every sheet): scope new rules to `.bdash…` classes.
- Never nest tiles in rows; never CSS-transition height; never Motion `layout` on tiles.
- Design only by default for new work.

---

## 14. Known gaps (as of 9 Dec 2026)

- **Illustrations are not confirmed.** The animated pictures on the layout cards in the gallery (`layout-art.tsx`, flag `layoutArt`, Design only) are still the owner's to approve. Build the gallery and the card slot, but do not treat the artwork as final. The widget card pictures in Add widgets are a separate set.
- Data is seed plus the engine's modelled sample. Nothing is real.
- Live's beat (`arrivalsFor`) is a placeholder.
- Share and Email report store settings only; nothing is enforced or sent.
- No server persistence; two tabs can overwrite each other; undo history is per visit.
- Dragging a widget from the old popup library went away with the popup (the panel supports it); `startNew` in `Board.tsx` serves both.
- Colour themes: `DASHBOARD_THEMES` was ruled "off for now" on 19 Nov, then back on 20 Nov; confirm intent.
- Tests cover the pure layout, geometry, model, week and sources. **No interaction tests**: drags, bars, Live, Wall, panel drag were checked with Playwright scripts against a running dev server, and those scripts live in a session scratchpad or a gitignored folder, not in `tools/rigs/`. A production build needs real interaction tests (drag, bar keys, undo/redo, stacked breakpoint, reduced motion).
- Not yet reached the Tester line: the Design-only list in section 11.
- **Screenshots and a recording are not included.** To add tomorrow: capture these states at 1440×900 and one at 390 px: (1) Overview, (2) gallery, (3) full layout preview, (4) Customize with dock, (5) mid-drag with drop line, (6) a bar being moved, (7) Add widgets panel, (8) Expand dialog, (9) Share, (10) Email report, (11) Wall mode, (12) stacked narrow board, (13) dark, (14) loading, empty and error states.

---

## 15. Glossary

**Board / dashboard**: one named page. **Row / column / cell / stack**: the layout tree. **Span**: a column's width in twelfths. **Bar**: the draggable gap between columns, stacked widgets or under a row. **Tidy up / Group by type / Group by topic**: the three arrange actions. **Layout / template**: a saved arrangement. **Line**: Design / Dev handoff / Tester (who sees a change). **Engine week**: the policy engine's modelled sign-ins for a week, the single source of the board's sign-in numbers.
