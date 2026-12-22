# CrossRxBL — Claude Code Guidance

Guidance for working on (or rebuilding from scratch) the Beta-Lactam Cross-Reactivity
decision-support tool. Read this first.

## What it is

CrossRxBL is a **client-side React SPA** — no backend, no database, no login. It helps a
clinician answer: *"My patient is allergic to drug X. Is it safe to give drug Y?"* for
beta-lactam antibiotics, based on **R1 side-chain similarity**.

All clinical data comes from **one Excel file** (`public/BLcrossmap.xlsx`), parsed in the
browser. The spreadsheet is the **single source of truth** — drug names, classes, and risk
ratings are never hardcoded in JS, so swapping the file changes the app with zero code edits.

Live site: https://jojohuhu-git.github.io/CrossRxBL/

## Tech stack

- **React 18** (hooks only, function components)
- **Vite 5** (`npm run dev`, `npm run build`)
- **xlsx (SheetJS)** for in-browser Excel parsing
- **Vitest 2** for unit tests (`npm test`)
- Deployed to **GitHub Pages** via `.github/workflows/deploy.yml` on push to `main`
- `vite.config.js` sets `base: '/CrossRxBL/'` — required for the Pages subpath

## Setup

```bash
npm install
npm run dev      # dev server (http://localhost:5173/CrossRxBL/ — note the /CrossRxBL/ path)
npm test         # unit tests, node environment
npm run build    # production build to dist/
```

## File structure

```
public/
  BLcrossmap.xlsx     THE clinical data — single source of truth (see "Data model")
  favicon.svg         Navy shield + white plus (clinical logo)
src/
  main.jsx            React entry
  App.jsx             App shell: header, tab bar, Check tab + Table tab, state owner
  index.css           ALL styles + :root design tokens (no CSS framework)
  logic/
    parseTable.js     Excel parser. Exports TIERS, TIER_SEVERITY, parseSheetData,
                      loadTableFromUrl. Fail-loud on unknown symbols.
    assess.js         Verdict engine. assessCandidate(), buildAlternatives(), verdictMeta().
                      Also exports EXCLUDED_FROM_ALTERNATIVES (Set of 5 drugs).
    drugFilters.js    Which drugs are shown: DRUG_ROUTES, DEFAULT_FILTERS, isDrugShown(),
                      matchesRoute(). Display only; never changes a rating.
    drugSearch.js     How typed text becomes a chosen drug: findMatches(), resolveTyped()
  components/
    DrugPicker.jsx        The one box for typing or choosing a drug: allergies (multiple),
                          candidate, and the Full Table's "Find patient's allergy"
    ResultsPanel.jsx      Verdict banner + "Why?" breakdown + Safe Alternatives table.
                          AlternativesTable: one row per class, IV and Oral columns.
    RouteToggle.jsx       The All / IV / Oral buttons (both tabs)
    TableView.jsx         Interactive matrix (Full Table tab), filtered on both axes
  tests/
    parseTable.test.js    Parser tests (incl. unknown-symbol rejection)
    assess.test.js        Verdict + alternatives tests (incl. exclusion invariants)
    drugFilters.test.jsx  Route / less-used filters, rendered through the real components
    drugSearch.test.js    Typing a drug name
docs/
  UPDATING-THE-TABLE.md   Non-coder admin guide for swapping the table
.github/workflows/
  deploy.yml          CI: test -> build -> deploy to Pages
```

## Data model — the Excel as source of truth

### Spreadsheet layout (`Sheet1`)
```
Row 0  : Title row (ignored)
Row 1  : "Drug Class →" in col A, then class labels (carried forward across blank cells)
Row 2  : "Allergy To ↓ \ Consider →" in col A, then 30 drug names (one per column)
Rows 3+: one drug per row; col A = allergy drug; cols 1..N = matrix cells
Below  : blank rows then a LEGEND block (ignored by the parser)
```
The matrix is **square and directional**: `matrix[allergyDrug][candidateDrug]`. Do NOT assume
symmetry (rows = the patient's allergy, columns = the drug being considered).

### Symbol → risk tier (the four states)
| Cell | Tier | Meaning | Verdict surface |
|---|---|---|---|
| `✕` | `AVOID` | Identical R1 side chain — high risk | Red "AVOID" |
| `△` | `CAUTION` | Similar R1 side chain | Amber "CAUTION" |
| `—` | `SELF` | Same drug (diagonal) | n/a |
| *blank* | `SAFE` | Dissimilar R1 — very low risk (<5%); the drug can be given | Green "LOW RISK" |

Tiers and severity live in `parseTable.js` (`TIERS`, `TIER_SEVERITY` where AVOID=2, CAUTION=1,
SAFE=SELF=0).

## Clinical safety invariants (DO NOT REGRESS)

1. **Unknown symbol = fail loud.** `normalizeSymbol` returns `null` for any non-empty,
   unrecognized cell, and `parseSheetData` **throws** — the whole table refuses to load and the
   UI shows a blocking error. An uninterpretable cell must NEVER be coerced to SAFE. (A blank /
   missing cell IS the SAFE case — that's different from unknown.)
2. **Blank = SAFE = "can give" (<5%).** This framing is intentional and clinician-approved. The
   tool assesses **R1 side chain only**.
3. **Every SAFE/low-risk surface must carry the caveat:** low risk is based on R1 side-chain
   similarity ONLY — it does not account for R2 side chains, severity of the original reaction,
   or non-side-chain mechanisms. Keep this on results, not buried in a disclaimer.
4. **Worst-case across multiple allergies.** A candidate's verdict = the most severe tier across
   all selected allergy rows (`assessCandidate`).
5. **Candidate-is-an-allergen → AVOID** ("same drug") before any matrix lookup.

## Safe Alternatives (naming)

The user-facing label is **"Safe Alternatives"** (not "Safer Alternatives"). This applies to the
`ResultsPanel` card title, `aria-label` on the table, and any other user-visible surface. Do not
revert to "Safer".

## EXCLUDED_FROM_ALTERNATIVES invariant

`assess.js` exports `EXCLUDED_FROM_ALTERNATIVES` — a `Set` of 5 drug names excluded from
`buildAlternatives()` output because they are not consistently available in the US market:

```
Cefaclor, Cefamandole, Cefoperazone, Ceftibuten, Cefotaxime
```

**These drugs remain fully present everywhere else**: allergy drop-down, candidate drop-down,
Full Table matrix (where the "Hide less-used drugs" box, ticked by default, hides them until
unticked). They are excluded ONLY from the safe-alternatives result. This is a deliberate
code constant (an intentional exception to the "all data in the spreadsheet" principle) because
US-availability filtering is not a cross-reactivity science concern.

`assess.test.js` has two invariant tests asserting none of the 5 ever appear in `alternatives`.
If you add or remove drugs from this list, update both the constant and those tests.

## Route data and filters (owner decisions, 2026-12-21)

`logic/drugFilters.js` holds `DRUG_ROUTES` (`{ [drugName]: ('IV' | 'PO')[] }`). It is a code
constant (a deliberate exception to the spreadsheet-only-data principle) because route is a
convenience label, not cross-reactivity science.

- **Both IV and oral:** Ampicillin, Cefuroxime.
- **IV only, although also given IM:** Ceftriaxone, Penicillin G. There is no IM option.
- **Button order is All, IV, Oral.** Under All, IV is the left column and Oral the right.
- **Every visit starts at All with "Hide less-used drugs" ticked** (`DEFAULT_FILTERS`).
- **The app must not remember anything entered before.** No localStorage, sessionStorage or
  cookies; search boxes set `autoComplete="off"`; `main.jsx` reloads a page the browser brings
  back from its Back/Forward cache. Changing tabs also goes back to All (`openTab`).
- **The filter applies to BOTH axes of the matrix.** Filtering only the columns left IV drugs
  showing under Oral, which the owner reported as a bug. One exception: the allergy picked in
  the search box always gets a row, so an oral-only clinic can look up an IV drug allergy.
- **"Less-used" is the same list as `EXCLUDED_FROM_ALTERNATIVES`.** Do not start a second list.
- A drug with no route (just added to the spreadsheet) shows under every filter and is listed
  as "Route not listed". Never drop it silently. Add its route to `DRUG_ROUTES`.

## Class color tokens

Each drug class has TWO CSS custom properties in `index.css :root`: a saturated **accent**
(`--class-color-*`, used for the full-height left bar + class label) and a pale **row tint**
(`--class-bg-*`, used to shade every drug row in the group so it's obvious which drugs sit under
which class). The 9 hues **alternate warm/cool down `CLASS_ORDER`** so adjacent classes never sit
close in tone (the user's explicit requirement). All are chosen to avoid confusion with the
red/amber status colors.

| Accent token | Tint token | Class | Hue |
|---|---|---|---|
| `--class-color-penicillin`  | `--class-bg-penicillin`  | Penicillin | indigo (#4f46e5) |
| `--class-color-1st`         | `--class-bg-1st`         | 1st Gen Ceph | amber (#d97706) |
| `--class-color-2nd`         | `--class-bg-2nd`         | 2nd Gen Ceph | green (#15803d) |
| `--class-color-3rd`         | `--class-bg-3rd`         | 3rd Gen Ceph | pink (#db2777) |
| `--class-color-4th`         | `--class-bg-4th`         | 4th Gen Ceph | cyan (#0891b2) |
| `--class-color-5th`         | `--class-bg-5th`         | 5th Gen Ceph | violet (#7c3aed) |
| `--class-color-siderophore` | `--class-bg-siderophore` | Siderophore Ceph | olive/brown (#a16207) |
| `--class-color-carbapenem`  | `--class-bg-carbapenem`  | Carbapenem | blue (#2563eb) |
| `--class-color-monobactam`  | `--class-bg-monobactam`  | Monobactam | rose (#e11d48) |

`CLASS_COLOR_TOKEN` and `CLASS_BG_TOKEN` in `ResultsPanel.jsx` map the exact class-name strings
from the spreadsheet to these CSS variable references (set per-row as `--alt-class-color` /
`--alt-class-bg`). If a class name changes in the data, update both maps. When re-tuning hues,
keep the warm/cool alternation so neighbors stay distinguishable.

## Verdict logic (`assess.js`)

- `assessCandidate({ allergies, candidate, drugs, drugClass, matrix })` →
  `{ verdict: 'AVOID'|'CAUTION'|'SAFE'|'SAME_DRUG', driverRows, alternatives }`.
- `driverRows`: per-allergy breakdown for the "Why?" section.
- `alternatives` (`buildAlternatives`): every drug that is SAFE for **all** selected allergies,
  excluding the allergens, sorted by `CLASS_ORDER` (Penicillin → 1st…5th Gen Ceph → Siderophore
  → Carbapenem → Monobactam) then alphabetically.
- `verdictMeta(verdict, candidate)` provides label/icon/summary for the banner.

## UI structure

Two tabs, in the header bar (state in `App.jsx`: `tab`, `filters`, `allergies[]`, `candidate`):

- **Cross-Reactivity Check** — an allergy `DrugPicker` and, once it has an allergy, a second
  box "Check a specific antibiotic" → `ResultsPanel` (verdict banner, Why?, Safe Alternatives).
  There is no Check button: both answers are worked out on every render. On a phone
  the order is inputs, result, disclaimer, help (`.order-*` classes), so the verdict shows
  without scrolling.
  - **Safe Alternatives shows as soon as there is an allergy** (owner, 2026-12-21: some clinicians
    do not know which antibiotic to consider). The second
    box is hidden until then, because an empty box and a grey button beside the list read as a
    step still to do. Choosing a drug there adds the verdict above the list. Do not add a mode,
    tab or button for this: the owner wants the screen kept uncluttered.
  - Removing the last allergy also clears the second drug, so it cannot carry over to the next
    patient. `DrugPicker` accepts typed text on the Tab key itself, not only on blur, because the
    second box must exist before the browser moves focus to it.
  - **Safe Alternatives** is one row per class with IV and Oral columns. No "Low Risk" chips: the
    title and the note below the table already say it. **Keep that note** (safety invariant 3).
  - **The drug boxes are deliberately plain** (owner, 2026-12-21: "too many features that pop
    up"). The list opens on click or typing only, and shows names only. Text that can mean just
    one drug is accepted when the user moves on; otherwise a line under the box says nothing was
    added. **Never leave typed text looking as if it counted, and never guess between drugs.**
    Enter with nothing typed does nothing (it once added an unchosen allergy). The mouse does not
    move the highlight. Browser and spelling suggestions are off.
- **View Full Table** — `TableView`:
  - **On desktop every cell is a true square** (owner, 2026-12-21), sized by `--cell` in
    `index.css`: 26 to 36px to suit the window height, but never wider than `--cell-fit`, the
    largest square that keeps the table inside its white card. Never let anything override
    `--cell-fit`; that would bring back the original overflow. The page is the only thing that
    scrolls: do not add `overflow` to `.matrix-box` there, or the pinned drug names stop pinning.
  - **From 1151px wide, the controls sit beside the grid** (`.table-side`), using the room square
    cells leave. Below that they sit above it.
  - **On a phone (≤700px) `.matrix-box` is its own scroll area**, so names stay pinned both ways
    and page text keeps its normal size. The owner chose the grid only; a list view was
    rejected. "Swipe the grid sideways" shows because a row can look all clear while its red
    squares are off-screen.
  - **≤14 columns** (`FEW_COLUMNS`, i.e. Oral): fits a phone with no sideways scrolling.
  - **The top-left corner is blank on purpose** (owner, 2026-12-21). The matrix is currently
    symmetric, so reading it either way gives the same answer. If a future table is NOT
    symmetric, ask the owner about bringing the axis labels back.
  - **Two-tone blue shading** alternates per class on both axes (`--class-a` / `--class-b`).
    Shades come from the full drug list, so a class keeps its color when filtered.
  - **Class dividers are plain cell borders**, which works because the table uses
    `border-collapse: separate` (under `collapse`, sticky headers lose their borders). There is
    no measured overlay any more.
  - Hover crosshair, click-to-select readout in plain language (select the square again to
    clear it; the owner had "Check this pair" and the Clear button removed), and
    "Find patient's allergy", which scrolls to the row (`scroll-margin-top` keeps it clear of
    the pinned headers). Cells and headers work with Enter/Space.
  - A missing rating **throws**; it must never look like a blank "low risk" square.

`npm run build` can pass while the app is broken, so **always verify in the browser**, on both a
desktop and a phone width. Never put a per-render array in a hook dependency: it once caused an
infinite loop that blanked the app.

## Design tokens (`index.css :root`)

All components read CSS variables — never inline raw hex in JSX. Key tokens:
`--navy` (header/footer), `--blue`/`--blue-dk`/`--blue-lt`/`--blue-text` (primary action +
chips), `--avoid-*` / `--caution-*` / `--safe-*` (status), `--avoid-cell-bg`/`--caution-cell-bg`
(saturated matrix fills), `--class-a`/`--class-a-text`/`--class-b`/`--class-b-text` (the two-tone
class header shading), `--gy1..7` neutrals, `--rad`/`--rads` (radii). Single `VERSION` constant
in `App.jsx`.

## Deploy & Pages

- Push to `main` triggers `.github/workflows/deploy.yml`: `npm ci` → `npm test` → `npm run
  build` → upload `dist/` → deploy to Pages.
- **Pages source must be "GitHub Actions"** (not a branch). Set once:
  `gh api --method PUT /repos/jojohuhu-git/CrossRxBL/pages -f build_type=workflow`.
- Action versions are pinned to Node 24-compatible majors (checkout v6, setup-node v6,
  configure-pages v6, upload-pages-artifact v5, deploy-pages v5). The build itself uses Node 20
  (a current LTS) via `setup-node` — that's the app's build runtime, unrelated to the action
  deprecation.

## Updating the clinical table

For the designated admin (no coding): replace `public/BLcrossmap.xlsx` via GitHub's web UI and
commit — Pages redeploys automatically. Full steps + revert-to-prior-version (git history) are
in [`docs/UPDATING-THE-TABLE.md`](docs/UPDATING-THE-TABLE.md). Keep the spreadsheet layout
identical (square matrix, class row above the "Allergy To" header, ✕/△/—/blank symbols) or the
parser fails loud by design.

## Testing

- `npm test` (Vitest, node env). 81 tests across `parseTable.test.js`, `assess.test.js`,
  `drugFilters.test.jsx` and `drugSearch.test.js`. Keyboard and mouse behavior of `DrugPicker` has
  no automated test (no DOM library installed): check it in the browser.
- Parser tests MUST keep covering **unknown-symbol rejection** (the fail-loud invariant) and the
  blank=SAFE case.
- Verdict tests MUST keep covering worst-case-across-allergies, candidate-is-allergen, and the
  directional lookup.
- When changing parser or verdict logic, add/adjust a test in the same file.

## The ship loop (every change)

```
git checkout -b <branch>      # never commit straight to main
# edit, then:
npm test && npm run build      # verify the math/build
# verify in a browser too — build passing does NOT mean the app renders
# (a hook-dependency loop blanked the app while the build stayed green)
# UPDATE DOCS: reflect what changed in CLAUDE.md + HANDOFF.md (see below)
git status                     # check for stray generated files (.vite/, dist/, etc.)
git add -A && git commit -m "…"
git push -u origin <branch>
gh pr create --fill
gh pr merge <#> --squash --delete-branch   # merge -> auto-deploys
gh run watch <run-id> --exit-status        # confirm green
curl -s -o /dev/null -w "%{http_code}" https://jojohuhu-git.github.io/CrossRxBL/  # expect 200
```

**Docs are part of every ship (required).** Before committing a shippable change, update:
- **CLAUDE.md** — if architecture, the table internals, invariants, tokens, or the deploy setup
  changed.
- **HANDOFF.md** — always bump "Last updated" and add a one-line entry to the changelog of what
  shipped; update deferred items / decisions if they changed.
Treat a PR that changes behavior without a doc update as incomplete.

## Build-from-scratch checklist

1. `npm create vite@latest CrossRxBL -- --template react`; add `xlsx`, `vitest`.
2. `vite.config.js`: `base: '/CrossRxBL/'` + `test.environment: 'node'`.
3. Put `BLcrossmap.xlsx` in `public/`. Build `parseTable.js` (layout + symbol map + fail-loud)
   and `assess.js` (worst-case verdict + alternatives) per the invariants above.
4. Build the two tabs and the interactive table (see "UI structure").
5. Add the deploy workflow; enable Pages with the Actions source.
6. Write tests for the safety invariants. Keep `docs/UPDATING-THE-TABLE.md` current.
