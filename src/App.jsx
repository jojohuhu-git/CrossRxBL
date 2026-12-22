import { useState, useEffect } from 'react';
import { loadTableFromUrl } from './logic/parseTable.js';
import { assessCandidate, buildAlternatives } from './logic/assess.js';
import { DEFAULT_FILTERS } from './logic/drugFilters.js';
import DrugPicker from './components/DrugPicker.jsx';
import ResultsPanel from './components/ResultsPanel.jsx';
import TableView from './components/TableView.jsx';

const TABLE_URL = import.meta.env.BASE_URL + 'BLcrossmap.xlsx';

// Task 5: single version constant
const VERSION = 'v1.0';

export default function App() {
  // Table state
  const [tableData, setTableData] = useState(null);   // { drugs, drugClass, matrix, fileName, drugCount, parseWarnings }
  const [tableError, setTableError] = useState(null); // string
  const [loading, setLoading] = useState(true);

  // Which tab is active: 'tool' (assessment) or 'table' (full matrix)
  const [tab, setTab] = useState('tool');

  // Which drugs are shown. Never saved, and changing tabs goes back to All (openTab).
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  // Input state
  const [allergies, setAllergies] = useState([]);
  const [candidate, setCandidate] = useState('');

  // Load table on mount
  useEffect(() => {
    setLoading(true);
    loadTableFromUrl(TABLE_URL)
      .then((data) => {
        setTableData(data);
        setLoading(false);
      })
      .catch((err) => {
        setTableError(err.message || String(err));
        setLoading(false);
      });
  }, []);

  // Each tab opens on All (owner, 2026-12-21), so a route picked on one never narrows the other.
  function openTab(id) {
    if (id === tab) return;
    setTab(id);
    setFilters((f) => ({ ...f, route: DEFAULT_FILTERS.route }));
  }

  // With no allergy left, drop the drug too: its box is hidden, so it must not wait there
  // and reappear with the next patient's allergy.
  function handleAllergies(next) {
    setAllergies(next);
    if (next.length === 0) setCandidate('');
  }

  // The safe list needs only the allergies, so it shows without naming a drug to consider.
  // Both answers are worked out from what is on screen now, so neither can be out of date.
  const hasAllergy = Boolean(tableData) && allergies.length > 0;
  const inputs = hasAllergy && {
    allergies,
    drugs: tableData.drugs,
    drugClass: tableData.drugClass,
    matrix: tableData.matrix,
  };
  const alternatives = hasAllergy ? buildAlternatives(inputs) : null;
  const result = hasAllergy && candidate ? assessCandidate({ ...inputs, candidate }) : null;

  return (
    <>
      <header className="app-header">
        <h1>Beta-Lactam Cross-Reactivity Tool</h1>
        {tableData && (
          <nav className="tab-bar" aria-label="Views">
            {[['tool', 'Cross-Reactivity Check'], ['table', 'View Full Table']].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`tab-btn ${tab === id ? 'active' : ''}`}
                aria-current={tab === id ? 'page' : undefined}
                onClick={() => openTab(id)}
              >
                {label}
              </button>
            ))}
          </nav>
        )}
        <span className="header-tag">
          {loading ? 'Loading table…' : tableError ? 'Table error' : 'Clinical decision support tool'}
        </span>
      </header>

      <main>
        {loading && (
          <div className="loading-state">
            <p>Loading cross-reactivity table…</p>
          </div>
        )}

        {!loading && tableError && (
          <div style={{ maxWidth: 700, margin: '40px auto', padding: '0 20px' }}>
            <div className="error-banner">
              <h2>Unable to load the cross-reactivity table</h2>
              <p>{tableError}</p>
              <p style={{ marginTop: 8 }}>
                Please check that <code>public/BLcrossmap.xlsx</code> exists and follows the
                expected format (one square matrix, class row above the "Allergy To" header row,
                and ✕ / △ / — / blank symbols).
              </p>
            </div>
          </div>
        )}

        {/* Persistent parse-warning strip — shown on BOTH tabs so a clinician
            on the Full Table or a single-pair verdict can't act on a degraded
            table without seeing the warning. */}
        {!loading && tableData && tableData.parseWarnings && tableData.parseWarnings.length > 0 && (
          <div
            className="parse-warning-strip card"
            role="alert"
            style={{ background: '#fff8e1', borderLeft: '4px solid var(--caution-border)', margin: '0 auto 12px', maxWidth: 1100 }}
          >
            <div className="card-title" style={{ color: 'var(--caution-text)' }}>
              Table parse warnings — results may be incomplete
            </div>
            {tableData.parseWarnings.map((w, i) => (
              <p key={i} style={{ fontSize: '0.8rem', color: 'var(--gy2)', marginTop: 4 }}>{w}</p>
            ))}
          </div>
        )}

        {!loading && tableData && tab === 'table' && (
          <div className="table-tab-wrap">
            <TableView
              tableData={tableData}
              filters={filters}
              onFiltersChange={setFilters}
            />
          </div>
        )}

        {!loading && tableData && tab === 'tool' && (
          <div className="app-body">
            {/* On a phone these stack in the order set by the .order-* classes: inputs, then
                the result, then the disclaimer and help text. */}
            <div className="input-panel">
              <div className="card order-inputs">
                <label className="field-label" htmlFor="allergy-typeahead">Patient is allergic to</label>
                <DrugPicker
                  id="allergy-typeahead"
                  placeholder="Type or choose one or more…"
                  multiple
                  drugs={tableData.drugs}
                  selected={allergies}
                  onChange={handleAllergies}
                  taken={allergies}
                  takenNote="is already added"
                />

                {/* Hidden until there is an allergy, so an empty second box never looks like a
                    step still to do (owner, 2026-12-21). The safe list appears with it. */}
                {hasAllergy && (
                  <>
                    <label className="field-label" htmlFor="candidate-typeahead">Check a specific antibiotic</label>
                    <DrugPicker
                      id="candidate-typeahead"
                      placeholder="Type or choose one…"
                      drugs={tableData.drugs}
                      selected={candidate ? [candidate] : []}
                      onChange={([drug = '']) => setCandidate(drug)}
                      taken={allergies}
                      takenNote="is listed as an allergy"
                    />
                  </>
                )}
              </div>

              <details className="card how-it-works order-help">
                <summary>How this tool works</summary>
                <p>
                  This tool checks the <strong>R1 side chain similarity</strong> between a
                  patient's listed beta-lactam allergies and a candidate antibiotic. Similar R1
                  side chains are the primary driver of cross-reactivity between beta-lactams.
                </p>
                <p>
                  <strong>Ratings:</strong>{' '}
                  <strong className="text-avoid">AVOID</strong> = identical R1 (high risk) ·{' '}
                  <strong className="text-caution">CAUTION</strong> = similar R1 ·{' '}
                  <strong className="text-safe">LOW RISK</strong> = dissimilar R1
                </p>
                <p>
                  Multiple allergies: the <strong>worst rating</strong> across all listed
                  allergens is shown.
                </p>
              </details>

              <div className="card disclaimer order-disclaimer">
                <div className="disclaimer-title">Clinical Disclaimer</div>
                <p>
                  This is a <strong>decision support tool only</strong>. It does not account for
                  R2 side chains, reaction severity, IgE-mediated versus non-IgE-mediated
                  mechanisms, or patient-specific factors. Always verify allergy history and apply
                  clinical judgment. Not a substitute for specialist consultation when indicated.
                </p>
              </div>
            </div>

            <ResultsPanel
              result={result}
              candidate={candidate}
              alternatives={alternatives}
              route={filters.route}
              onRouteChange={(route) => setFilters((f) => ({ ...f, route }))}
            />
          </div>
        )}
      </main>

      <footer className="app-footer">
        <p>Data based on the bundled cross-reactivity table. Always verify patient history and use clinical judgment.</p>
        <p>{VERSION} · CrossRxBL{tableData && ` · Table: ${tableData.fileName} · ${tableData.drugCount} drugs`}</p>
      </footer>
    </>
  );
}
