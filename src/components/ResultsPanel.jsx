import { verdictMeta } from '../logic/assess.js';
import { TIERS, TIER_GLYPH } from '../logic/parseTable.js';
import { matchesRoute, routesFor } from '../logic/drugFilters.js';
import RouteToggle from './RouteToggle.jsx';

/**
 * ResultsPanel — Safe Alternatives as soon as there is an allergy; the verdict banner and
 * Why? section above it once a specific drug is chosen.
 *
 *   alternatives : low-risk drugs for every listed allergy; null before any allergy is chosen
 *   result       : verdict for `candidate`; null until one is chosen
 */
export default function ResultsPanel({ result, candidate, alternatives, route, onRouteChange }) {
  if (!alternatives) {
    return (
      <div className="results-panel">
        <div className="results-empty card">
          <p>Choose the patient's allergy to see which antibiotics are low risk.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="results-panel">
      {result && <Verdict result={result} candidate={candidate} />}

      {/* Safe Alternatives */}
      <div className="card">
        <div className="alt-header">
          <div className="card-title">Safe Alternatives (low risk for all listed allergies)</div>
          <RouteToggle route={route} onChange={onRouteChange} />
        </div>
        {alternatives.length === 0 ? (
          <p className="no-alts">
            No beta-lactams in this table are rated SAFE for all selected allergies.
            Consider non-beta-lactam antibiotics or allergy testing.
          </p>
        ) : (
          <>
            <AlternativesTable alternatives={alternatives} route={route} onShowAll={() => onRouteChange('all')} />
            <p className="safety-note">
              "Low risk" means the R1 side chain is dissimilar to all listed allergens.
              This does NOT account for R2 side chains, reaction severity, or other allergy
              mechanisms. Always verify patient history and apply clinical judgment.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** The answer for one drug: banner, then the reason for each allergy. */
function Verdict({ result: { verdict, driverRows }, candidate }) {
  const meta = verdictMeta(verdict, candidate);
  return (
    <>
      <div className={`verdict-banner ${meta.cssClass}`} role="alert" aria-live="polite">
        <div className="verdict-body">
          <div className="verdict-label">{meta.label}</div>
          <div className="verdict-summary">{meta.summary}</div>
        </div>
      </div>

      <div className="card why-card">
        <div className="card-title">Why?</div>
        {driverRows.map((row) => (
          <div key={row.allergyDrug} className="why-row">
            <div className="why-allergen">{row.allergyDrug}</div>
            <WhySymbol tier={row.tier} />
            <div className="why-desc">{row.description}</div>
          </div>
        ))}
        {(verdict === 'SAFE') && (
          <p className="safety-note">
            <strong>Important limitation:</strong> Low risk (&lt;5%) is based on R1 side-chain
            similarity only. This does <em>not</em> account for R2 side chains, how severe the
            patient's original reaction was, or other immune mechanisms (e.g., IgE to the
            beta-lactam ring itself). Use clinical judgment and consider the reaction history.
          </p>
        )}
        {(verdict === 'CAUTION') && (
          <p className="safety-note">
            R1 side chain similarity detected. Risk may be low but is not negligible.
            Consider the reaction severity, time since reaction, and availability of alternatives.
            This tool does not replace clinical assessment.
          </p>
        )}
      </div>
    </>
  );
}

function WhySymbol({ tier }) {
  const cls =
    tier === TIERS.AVOID ? 'avoid'
    : tier === TIERS.CAUTION ? 'caution'
    : tier === TIERS.SELF ? 'self'
    : 'safe';
  const label = TIER_GLYPH[tier] ?? '○';
  return <div className={`why-symbol ${cls}`} title={tier}>{label}</div>;
}

/**
 * Map from drug class name → CSS token name for accent color.
 * Matches the 9 classes in CLASS_ORDER (assess.js).
 */
const CLASS_COLOR_TOKEN = {
  'Penicillin':       'var(--class-color-penicillin)',
  '1st Gen Ceph':     'var(--class-color-1st)',
  '2nd Gen Ceph':     'var(--class-color-2nd)',
  '3rd Gen Ceph':     'var(--class-color-3rd)',
  '4th Gen Ceph':     'var(--class-color-4th)',
  '5th Gen Ceph':     'var(--class-color-5th)',
  'Siderophore Ceph': 'var(--class-color-siderophore)',
  'Carbapenem':       'var(--class-color-carbapenem)',
  'Monobactam':       'var(--class-color-monobactam)',
};

/**
 * Pale per-class row-background tints (companion to CLASS_COLOR_TOKEN).
 * Used to shade every drug row under a class so the grouping is obvious.
 */
const CLASS_BG_TOKEN = {
  'Penicillin':       'var(--class-bg-penicillin)',
  '1st Gen Ceph':     'var(--class-bg-1st)',
  '2nd Gen Ceph':     'var(--class-bg-2nd)',
  '3rd Gen Ceph':     'var(--class-bg-3rd)',
  '4th Gen Ceph':     'var(--class-bg-4th)',
  '5th Gen Ceph':     'var(--class-bg-5th)',
  'Siderophore Ceph': 'var(--class-bg-siderophore)',
  'Carbapenem':       'var(--class-bg-carbapenem)',
  'Monobactam':       'var(--class-bg-monobactam)',
};

// IV on the left, Oral on the right (owner, 2026-12-21).
const ROUTE_COLUMNS = [
  { value: 'IV', label: 'IV' },
  { value: 'PO', label: 'Oral (PO)' },
];
const ROUTE_WORD = { IV: 'IV', PO: 'oral' };

/** One row per drug class; one column per route shown. */
function AlternativesTable({ alternatives, route, onShowAll }) {
  const shown = alternatives.filter((a) => matchesRoute(a.drug, route));
  const hiddenCount = alternatives.length - shown.length;
  const columns = ROUTE_COLUMNS.filter((c) => route === 'all' || c.value === route);
  // A drug newly added to the spreadsheet has no route yet. Say so; never drop it.
  const noRoute = shown.filter((a) => routesFor(a.drug).length === 0);

  const groups = [];
  for (const alt of shown) {
    if (routesFor(alt.drug).length === 0) continue;
    const last = groups[groups.length - 1];
    if (last && last.className === alt.drugClass) last.drugs.push(alt.drug);
    else groups.push({ className: alt.drugClass, drugs: [alt.drug] });
  }

  return (
    <>
      {groups.length > 0 && (
        <table className="alt-table" aria-label="Safe antibiotic alternatives">
          <thead>
            <tr>
              <th scope="col">Class</th>
              {columns.map((c) => <th key={c.value} scope="col">{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr
                key={g.className}
                style={{
                  '--alt-class-color': CLASS_COLOR_TOKEN[g.className] || 'var(--gy5)',
                  '--alt-class-bg': CLASS_BG_TOKEN[g.className] || 'transparent',
                }}
              >
                <th scope="row">{g.className}</th>
                {columns.map((c) => (
                  <td key={c.value}>
                    {g.drugs.filter((d) => routesFor(d).includes(c.value)).map((d) => (
                      <span key={d} className="alt-drug">{d}</span>
                    ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {shown.length === 0 && (
        <p className="no-alts">No {ROUTE_WORD[route]} drugs here are low risk for all listed allergies.</p>
      )}
      {noRoute.length > 0 && (
        <p className="no-alts">Route not listed: {noRoute.map((a) => a.drug).join(', ')}</p>
      )}
      {hiddenCount > 0 && (
        <p className="filter-notice">
          <strong>{hiddenCount} more low-risk {hiddenCount === 1 ? 'option' : 'options'} hidden</strong>,
          showing {ROUTE_WORD[route]} only.{' '}
          <button type="button" onClick={onShowAll}>Show all</button>
        </p>
      )}
    </>
  );
}
