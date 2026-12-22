# CrossRxBL — Handoff & Status

Snapshot of where the project stands, the decisions behind it, what's deliberately deferred,
and recurring maintenance. Pair this with [`CLAUDE.md`](CLAUDE.md) (architecture / rebuild guide).

Last updated: 2026-12-21 (feat/square-grid-safe-list).

> **Update this file (and CLAUDE.md) on every ship.** Bump "Last updated", add a Changelog
> entry, and revise decisions/deferred items if they changed. A behavior change without a doc
> update is an incomplete PR.

## Status: SHIPPED & LIVE

- Live: https://jojohuhu-git.github.io/CrossRxBL/
- `main` is deployed via GitHub Actions; every push to `main` redeploys.
- 81 unit tests passing; build clean.

## Changelog (most recent first)

- **2026-12-21 — Square grid; safe list from the allergy alone** (feat/square-grid-safe-list): on
  desktop every matrix cell is a true square (they were about 50 × 23 px) and the controls sit
  beside the grid on wide screens. The check screen opens with only the allergy box; entering an
  allergy shows Safe Alternatives and a second box, "Check a specific antibiotic", which gives its
  answer on choosing a drug. The Check button is gone. "Check this pair" and Clear are gone; selecting a square again
  clears it. Changing tabs goes back to All. No
  ratings or verdict logic changed. 81 tests pass; build clean; checked in a browser from 375 to
  1920 px wide.

- **2026-12-21 — Simpler drug typing** (feat/fit-table-route-filter): one plain `DrugPicker` box
  replaces `AllergySelect` and `CandidateSelect`. Fixes: a full name typed and tabbed past was
  never added; an extra Enter added a drug nobody chose; the mouse resting on the list lit up a
  second name. 77 tests pass; build clean; typed through in a browser, desktop and phone width.
- **2026-12-21 — Table fits its card; IV / Oral filter; less scrolling** (feat/fit-table-route-filter):
  the full table no longer runs past the white card. All / IV / Oral buttons on both tabs and a
  "Hide less-used drugs" box (ticked at the start of every visit) filter both sides of the grid.
  Safe Alternatives is one row per class with IV and Oral columns and no Low Risk chips. On a
  phone the verdict comes before the disclaimer, and the grid scrolls in its own box. Tabs moved
  into the header. The allergy search scrolls to its row again (it had done nothing since PR #6);
  the jump-to-class buttons, also dead since PR #6, were removed. The R1-only caution now shows
  on the full table too. Ampicillin and cefuroxime are listed as both IV and oral. No ratings or
  verdict logic changed. 68 tests pass; build clean; checked in a browser at 390, 768, 1024, 1280
  and 1440 px wide.

- **2026-07-09 — Table update: Imipenem added (30 drugs)** (update-blcrossmap-2026-07): swapped
  `public/BLcrossmap.xlsx` for an admin-supplied updated matrix. Adds **Imipenem** to the
  Carbapenem class (blank/SAFE against every other drug, consistent with the existing
  Ertapenem/Meropenem pattern) — added `Imipenem: 'IV'` to `DRUG_ROUTE` in `ResultsPanel.jsx` to
  match. Also carries 11 new CAUTION (△) relationships that were previously blank/SAFE: among
  Cefuroxime/Cefdinir/Cefixime, and between Ceftaroline and several 3rd/4th-gen cephalosporins
  plus Ceftolozane/Cefiderocol/Aztreonam. The uploaded file was missing the "Allergy To ↓ \
  Consider →" anchor cell (col A of the header row) that `parseSheetData` requires to locate the
  table — restored it before committing (data cells untouched). Updated `parseTable.test.js`'s
  real-file assertions from 29 → 30 drugs. 50 tests pass; build clean; verified in browser (drug
  count badge shows "30 drugs", Imipenem renders in the Full Table Carbapenem column).
- **2026-06-14 — Parser safety hardening** (fix/parser-safety-hardening): acts on the
  `REVIEW_FINDINGS.md` audit (PR #8). Fixed H1 (a header drug with a missing/blank/mistyped data
  row no longer silently returns LOW RISK — `parseSheetData` now throws if any header drug lacks a
  full data row, and `assessCandidate`/`buildAlternatives` throw rather than defaulting to SAFE on a
  missing row/cell). Fixed M1 (a truncated data row throws instead of coercing dropped trailing
  cells to SAFE). Fixed M2 (the dead self-comparing glyph branches now accept real variants:
  `× ✖ ❌` → AVOID, `▲ ⚠` → CAUTION). Fixed M3 (parse-warning banner is now a persistent strip
  shown on both tabs). Fixed M4 (added a synthetic asymmetric directionality fixture — transpose
  guard — since the real matrix is symmetric and can't catch it). Cleanup: single shared
  `TIER_GLYPH` map in `parseTable.js` resolves the `—`/`○`/`=` glyph collision across assess /
  ResultsPanel / TableView. Tests 41 → 50. Cefotaxime exclusion (P3) deferred for a separate
  clinical-availability review.

- **2026-06-02 — Safe Alternatives UX polish** (feat/safe-alternatives-route-colors): allergy
  drop-down closes on each selection; 5 US-unavailable drugs (Cefaclor, Cefamandole,
  Cefoperazone, Ceftibuten, Cefotaxime) excluded from safe-alternatives output (still in
  drop-downs + Full Table); "Safer" → "Safe Alternatives" throughout; class color-coding in the
  alternatives table — every drug row is shaded with a pale per-class tint plus a full-height
  accent bar, and the 9 hues alternate warm/cool down the list so adjacent classes never sit
  close in tone; IV/PO route tags in alternatives table only. Removed the emoji icon from the
  verdict banner (🚫/⚠️/✅) — the verdict is already conveyed by per-status background shading,
  colored left border, and colored label. 41 tests pass.
- **2026-06-02 — Single page-scroll + legend colors** (PR #6): removed the table's inner scroll
  box so the whole page scrolls as one smooth surface; app header is now `fixed` and the
  drug-name row + allergy column stay pinned (column headers at `top:58px`, allergy column at
  `left:0`) including during horizontal scroll. Legend swatches updated to the saturated cell
  colors so they match the table. Divider overlay dropped to `z-index:1` so the pinned header
  covers it.
- **2026-06-02 — Table readability overhaul** (PR #4): fixed-layout uniform 38px columns;
  class labels split into short tokens (Siderophore shortened); two-tone blue shading
  (`#34679a`/`#bcd6ef`) alternating per class on both axes with color-matched jump buttons;
  class dividers reimplemented as `getBoundingClientRect`-measured overlay lines (continuous,
  aligned, not occluded by sticky headers). Caught + fixed an infinite-render-loop crash and a
  divider misalignment during browser verification.
- **2026-06-02 — Docs** (PR #3): added CLAUDE.md + HANDOFF.md.
- **2026-06-02 — CI hardening** (PR #2): bumped GitHub Actions to Node 24-compatible majors.
- **2026-06-02 — Initial release** (PR #1): full app — Check tab, Full Table tab, fail-loud
  parser, Pages deploy, admin update guide.

## What's built (done)

- **Cross-Reactivity Check tab** — multi-allergy box, then a box to check a specific drug → Avoid / Caution / Low-risk verdict, per-allergy "Why?" breakdown, and a Safe
  Alternatives table with one row per class and IV / Oral columns.
- **View Full Table tab** — interactive matrix that always fits its card: All / IV / Oral and
  less-used filters on both axes, pinned drug names, two-tone class shading, hover crosshair,
  plain-language readout, allergy search.
- **Single source of truth** — `public/BLcrossmap.xlsx`, parsed in-browser; nothing hardcoded.
- **Fail-loud parser** — unknown cell symbols block the load instead of being treated as safe.
- **Shield favicon** (`public/favicon.svg`); blue palette matched to the reference mockup.
- **Admin update guide** — `docs/UPDATING-THE-TABLE.md` (non-coder, web-UI only).
- **CI/CD** — `.github/workflows/deploy.yml`; Pages source = GitHub Actions.

## Key decisions & rationale (so they aren't relitigated)

- **No backend; the GitHub repo IS the shared table.** Requirement: one shared table, one
  controller per hospital, read-only for clinicians, with version history + revert. Git delivers
  all of that for free (admin commits via web UI; `git` history = versioning; collaborators =
  access control). A backend (Supabase/Firebase) was considered and deferred — only needed for
  true multi-hospital tenancy or real per-user logins.
- **No runtime upload in the deployed app.** An earlier localStorage-upload idea was dropped:
  localStorage is per-browser/per-device, so it can't be the *shared* source of truth and would
  let clinicians diverge from the official table. Updates go through the repo instead.
- **Blank cell = SAFE, <5%, "can give."** Clinician-confirmed framing. Tool scope is R1 side
  chain only; the caveat is shown on every low-risk result.
- **Unknown symbol fails loud.** Clinical safety: never render "safe to give" for a cell nobody
  scored. (Caught and fixed during the initial build — the agent had defaulted unknowns to SAFE.)
- **Directional matrix.** Allergy = row, candidate = column; symmetry is not assumed.
- **Vibrancy via background, not symbol.** Saturated cell fills read fastest across a dense grid;
  symbols kept dark for contrast.
- **Class dividers are plain cell borders** on a `border-collapse: separate` table.
- **Filters, button order, starting state and "remember nothing"** — owner decisions of
  2026-12-21, listed in CLAUDE.md ("Route data and filters"). The phone list view was tried in a
  mockup and rejected; the axis labels in the grid's top-left corner were removed on request.

## Deferred / not done (intentional)

- **Multi-hospital tenancy / per-user logins** — would require a backend. Not built; current
  model is one shared table per deployment. To split per hospital short-term: fork the repo /
  separate Pages deployment.
- **Arrow-key grid navigation** in the table — cells are focusable with Enter/Space select;
  full arrow-key movement was left out to avoid sticky-scroll complications.
- **Print / export of a result** — not implemented.
- **Header logo** — the shield is the favicon only; it is not (yet) placed next to the title in
  the app header. (Reference mockup had it there.)

## Recurring maintenance

- **GitHub Actions runtime deprecations.** Actions are pinned to Node 24-compatible majors
  (bumped 2026-06-02, ahead of the 2026-06-16 Node 20 removal). When CI logs show a runtime
  deprecation annotation, bump the action majors — check latest with
  `gh api repos/actions/<name>/releases/latest --jq .tag_name`.
- **The clinical table itself** is owned by the medical admin, not code. If the science changes,
  the admin replaces `public/BLcrossmap.xlsx` (see the admin guide). No code change needed unless
  the spreadsheet *layout* changes (then update `parseTable.js` and its tests).
- **Node build version.** `setup-node` installs Node 20 for the build; bump to a newer LTS when
  20 nears end of life.

## Repro tips for the next session

- Dev server runs at `http://localhost:5173/CrossRxBL/` — the `/CrossRxBL/` path is required
  (base path); plain `localhost:5173` 404s.
- The preview/verification tooling in this workspace is bound to a different project root; to
  preview CrossRxBL, run `npm run dev` and open the URL (or point a browser preview at port 5173).
- Manual checks that have caught regressions, on the Full Table tab: search `aztreonam` → its
  **row** highlights and scrolls into view below the pinned headers; press Oral → no IV-only
  drug on **either** side.
- **Always verify the Full Table in a browser, not just `npm run build`.** A bad hook dependency
  (a per-render array like `classGroups` in a `useLayoutEffect` dep) caused an infinite render
  loop that blanked the whole app while the build stayed green. If the page is blank, check the
  browser console for "Maximum update depth exceeded".
- `git status` before committing: Vite's `.vite/` cache (now gitignored) and `dist/` should
  never be committed.
