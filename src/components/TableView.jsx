import { useState, useRef, useEffect } from 'react';
import { TIERS, TIER_GLYPH } from '../logic/parseTable.js';
import { isDrugShown, LESS_USED_DRUGS } from '../logic/drugFilters.js';
import CandidateSelect from './CandidateSelect.jsx';
import RouteToggle from './RouteToggle.jsx';

// Glyphs come from the shared TIER_GLYPH map (parseTable.js). The matrix
// intentionally renders SAFE as an empty cell for density — the only
// deliberate deviation from the shared map.
const TIER_META = {
  [TIERS.AVOID]:   { sym: TIER_GLYPH[TIERS.AVOID],   cls: 'avoid',   verdict: 'Avoid',     desc: 'Identical R1 side chain, high risk of cross-reactivity.' },
  [TIERS.CAUTION]: { sym: TIER_GLYPH[TIERS.CAUTION], cls: 'caution', verdict: 'Caution',   desc: 'Similar R1 side chain, use caution.' },
  [TIERS.SELF]:    { sym: TIER_GLYPH[TIERS.SELF],    cls: 'self',    verdict: 'Same drug', desc: 'This is the same drug.' },
  [TIERS.SAFE]:    { sym: '',                        cls: 'safe',    verdict: 'Low risk',  desc: 'Dissimilar R1 side chain. Does not account for R2 side chains or reaction severity.' },
};

const LEGEND = [
  [TIERS.AVOID, 'Avoid', '(identical R1)'],
  [TIERS.CAUTION, 'Caution', '(similar R1)'],
  [TIERS.SAFE, 'Low risk', '(dissimilar R1)'],
  [TIERS.SELF, 'Same drug', ''],
];

// With this few columns there is room to write the drug names across, not up.
const FEW_COLUMNS = 14;

// Class names that need a line break to fit over a single narrow column.
const NARROW_CLASS_LABEL = {
  '4th Gen Ceph': ['4th', 'Gen'],
  'Siderophore Ceph': ['Sidero-', 'phore'],
  'Monobactam': ['Mono-', 'bactam'],
};

const NO_SELECTION = { row: null, col: null };

/** Drugs grouped by class, in spreadsheet order: [{ className, drugs, shade }]. */
function buildClassGroups(drugs, drugClass) {
  const groups = [];
  for (const d of drugs) {
    const className = drugClass[d] || '';
    const last = groups[groups.length - 1];
    if (last && last.className === className) last.drugs.push(d);
    else groups.push({ className, drugs: [d], shade: `class-shade-${groups.length % 2 ? 'b' : 'a'}` });
  }
  return groups;
}

/**
 * TableView — the full cross-reactivity matrix.
 *
 * Props:
 *   tableData       : { drugs, drugClass, matrix }
 *   filters         : { route, hideLessUsed }          shared with Safe Alternatives
 *   onFiltersChange : (filters) => void
 *   onCheckPair     : (allergyDrug, candidateDrug) => void
 */
export default function TableView({ tableData, filters, onFiltersChange, onCheckPair }) {
  const { drugs, drugClass, matrix } = tableData;

  const [hover, setHover] = useState(NO_SELECTION);
  const [picked, setPicked] = useState(NO_SELECTION);
  const [allergy, setAllergy] = useState(''); // the patient's allergy, from the search box
  const rowRefs = useRef({});

  // The filter applies to BOTH axes. The one exception is the allergy the user picked:
  // its row always shows, so an oral-only clinic can still look up an IV drug allergy.
  const cols = drugs.filter((d) => isDrugShown(d, filters));
  const colSet = new Set(cols);
  const rows = drugs.filter((d) => colSet.has(d) || d === allergy);

  const allGroups = buildClassGroups(drugs, drugClass);
  const shadeOf = {};
  for (const g of allGroups) for (const d of g.drugs) shadeOf[d] = g.shade;
  const colGroups = allGroups
    .map((g) => ({ ...g, drugs: g.drugs.filter((d) => colSet.has(d)) }))
    .filter((g) => g.drugs.length > 0);
  const firstCols = new Set(colGroups.map((g) => g.drugs[0]));
  const firstRows = new Set(buildClassGroups(rows, drugClass).map((g) => g.drugs[0]));
  const few = cols.length <= FEW_COLUMNS;

  // Drop a selection the filter has just hidden, so the readout never describes
  // a square that is not on screen.
  const sel =
    (picked.row && !rows.includes(picked.row)) || (picked.col && !colSet.has(picked.col))
      ? NO_SELECTION
      : picked;

  // CSS scroll-margin-top on the row keeps it clear of the pinned headers.
  useEffect(() => {
    if (allergy) rowRefs.current[allergy]?.scrollIntoView({ block: 'nearest' });
  }, [allergy]);

  function metaFor(allergyDrug, candidateDrug) {
    const meta = TIER_META[matrix[allergyDrug]?.[candidateDrug]];
    // Never let a missing rating look like a blank "low risk" square.
    if (!meta) throw new Error(`Missing cross-reactivity cell for "${allergyDrug}" → "${candidateDrug}".`);
    return meta;
  }

  const toggle = (row, col) =>
    setPicked((s) => (s.row === row && s.col === col ? NO_SELECTION : { row, col }));

  function onKey(e, fn) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  }

  const hovering = hover.row !== null || hover.col !== null;
  const activeRow = hovering ? hover.row : sel.row ?? (sel.col ? null : allergy || null);
  const activeCol = hovering ? hover.col : sel.col;
  const readout = sel.row && sel.col ? metaFor(sel.row, sel.col) : null;
  const hiddenCount = drugs.length - cols.length;

  return (
    <div className="card table-card">
      <div className="table-toolbar">
        <div className="table-search">
          <CandidateSelect
            id="table-allergy"
            options={drugs}
            drugClass={drugClass}
            value={allergy}
            onChange={setAllergy}
            label="Find patient's allergy"
            placeholder="Find patient's allergy…"
          />
        </div>
        <RouteToggle route={filters.route} onChange={(route) => onFiltersChange({ ...filters, route })} />
        <label className="less-used">
          <input
            type="checkbox"
            checked={filters.hideLessUsed}
            onChange={(e) => onFiltersChange({ ...filters, hideLessUsed: e.target.checked })}
          />
          Hide less-used drugs ({drugs.filter((d) => LESS_USED_DRUGS.has(d)).length})
        </label>
        <div className="matrix-legend">
          {LEGEND.map(([tier, label, detail]) => (
            <span key={tier}>
              <span className={`ml-sym ${TIER_META[tier].cls}`}>{TIER_META[tier].sym}</span>
              {label}
              {detail && <span className="legend-detail">{detail}</span>}
            </span>
          ))}
        </div>
        <p className="table-caveat">
          Low risk is based on R1 side chain only. It does not account for R2 side chains,
          reaction severity, or other mechanisms.
        </p>
      </div>

      {hiddenCount > 0 && (
        <p className="filter-notice">
          <strong>Showing {cols.length} of {drugs.length} drugs.</strong>{' '}
          {allergy && !colSet.has(allergy)
            ? `${allergy} added as the patient's allergy.`
            : <span className="filter-hint">Any other allergy: find it above.</span>}{' '}
          <button type="button" onClick={() => onFiltersChange({ route: 'all', hideLessUsed: false })}>
            Show all
          </button>
        </p>
      )}

      <div className={`focus-readout ${readout ? readout.cls : 'empty'}`} aria-live="polite">
        {readout ? (
          <>
            <span>Allergic to <strong>{sel.row}</strong>, considering <strong>{sel.col}</strong>:</span>
            <strong className="focus-verdict">{readout.verdict}</strong>
            <span>{readout.desc}</span>
            <span className="focus-actions">
              <button type="button" className="focus-check-pair" onClick={() => onCheckPair(sel.row, sel.col)}>
                Check this pair
              </button>
              <button type="button" className="focus-clear" onClick={() => setPicked(NO_SELECTION)}>
                Clear
              </button>
            </span>
          </>
        ) : (
          <span>
            Select any square to read it in plain language.
            {!few && <span className="swipe-hint"> Swipe the grid sideways to see every drug.</span>}
          </span>
        )}
      </div>

      <div className="matrix-box" onMouseLeave={() => setHover(NO_SELECTION)}>
        <table
          className={`matrix-table${few ? ' few' : ''}`}
          style={{ '--cols': cols.length, '--rows': rows.length }}
        >
          <colgroup>
            <col className="row-head-col" />
            {cols.map((d) => <col key={d} />)}
          </colgroup>
          <thead>
            <tr className="class-band-row">
              <td className="corner" />
              {colGroups.map((g) => {
                const narrow = !few && g.drugs.length === 1 ? NARROW_CLASS_LABEL[g.className] : null;
                return (
                  <th
                    key={g.className}
                    colSpan={g.drugs.length}
                    scope="colgroup"
                    title={g.className}
                    className={`class-band-cell class-first-col ${g.shade}${narrow ? ' narrow' : ''}`}
                  >
                    {narrow ? <>{narrow[0]}<br />{narrow[1]}</> : g.className}
                  </th>
                );
              })}
            </tr>
            <tr>
              <td className="corner corner-pinned" />
              {cols.map((d) => (
                <th
                  key={d}
                  scope="col"
                  className={[
                    'col-head',
                    shadeOf[d],
                    firstCols.has(d) && 'class-first-col',
                    activeCol === d && 'hl',
                  ].filter(Boolean).join(' ')}
                  title={`Considering ${d} (${drugClass[d]})`}
                  onMouseEnter={() => setHover({ row: null, col: d })}
                  onClick={() => toggle(null, d)}
                  tabIndex={0}
                  onKeyDown={(e) => onKey(e, () => toggle(null, d))}
                >
                  <span>{d}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r}
                ref={(el) => { rowRefs.current[r] = el; }}
                className={firstRows.has(r) ? 'class-first-row' : undefined}
              >
                <th
                  scope="row"
                  className={`row-head ${shadeOf[r]}${activeRow === r ? ' hl' : ''}`}
                  title={`Allergic to ${r} (${drugClass[r]})`}
                  onMouseEnter={() => setHover({ row: r, col: null })}
                  onClick={() => toggle(r, null)}
                  tabIndex={0}
                  onKeyDown={(e) => onKey(e, () => toggle(r, null))}
                >
                  {r}
                </th>
                {cols.map((c) => {
                  const m = metaFor(r, c);
                  return (
                    <td
                      key={c}
                      className={[
                        'cell',
                        m.cls,
                        firstCols.has(c) && 'class-first-col',
                        (activeRow === r || activeCol === c) && 'cross',
                        sel.row === r && sel.col === c && 'sel',
                      ].filter(Boolean).join(' ')}
                      title={`${r} → ${c}: ${m.verdict}`}
                      onMouseEnter={() => setHover({ row: r, col: c })}
                      onClick={() => toggle(r, c)}
                      tabIndex={0}
                      onKeyDown={(e) => onKey(e, () => toggle(r, c))}
                    >
                      {m.sym}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
