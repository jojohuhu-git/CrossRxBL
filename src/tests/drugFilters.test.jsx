/**
 * The All / IV / Oral buttons and the "Hide less-used drugs" box.
 *
 * Owner decisions, 2026-12-21. The bug these guard against: the first mockup filtered the
 * grid's columns but not its rows, so IV drugs still showed under Oral.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { read, utils } from 'xlsx';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseSheetData } from '../logic/parseTable.js';
import { assessCandidate, buildAlternatives } from '../logic/assess.js';
import {
  DEFAULT_FILTERS, DRUG_ROUTES, LESS_USED_DRUGS, ROUTE_OPTIONS, isDrugShown,
} from '../logic/drugFilters.js';
import TableView from '../components/TableView.jsx';
import ResultsPanel from '../components/ResultsPanel.jsx';

const src = join(dirname(fileURLToPath(import.meta.url)), '..');
const wb = read(readFileSync(join(src, '../public/BLcrossmap.xlsx')), { type: 'buffer' });
const table = parseSheetData(utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }));

const ORAL = [
  'Amoxicillin', 'Ampicillin', 'Cefadroxil', 'Cephalexin', 'Cefaclor', 'Cefprozil',
  'Cefuroxime', 'Cefdinir', 'Cefixime', 'Cefpodoxime', 'Ceftibuten',
];
const LESS_USED = ['Cefaclor', 'Cefamandole', 'Cefoperazone', 'Cefotaxime', 'Ceftibuten'];
const IV = table.drugs.filter((d) => !ORAL.includes(d) || ['Ampicillin', 'Cefuroxime'].includes(d));

const noop = () => {};
const renderGrid = (filters, tableData = table) =>
  renderToStaticMarkup(
    <TableView tableData={tableData} filters={filters} onFiltersChange={noop} />
  );
const all = (html, re) => [...html.matchAll(re)].map((m) => m[1]);
const columns = (html) => all(html, /title="Considering ([^("]+) \(/g);
const rowNames = (html) => all(html, /title="Allergic to ([^("]+) \(/g);

const renderResults = (allergies, route, tableData = table, candidate = 'Cephalexin') =>
  renderToStaticMarkup(
    <ResultsPanel
      result={candidate ? assessCandidate({ allergies, candidate, ...tableData }) : null}
      candidate={candidate}
      alternatives={allergies.length ? buildAlternatives({ allergies, ...tableData }) : null}
      route={route} onRouteChange={noop}
    />
  );
const alternatives = (html) => all(html, /class="alt-drug">([^<]+)</g);

describe('starting state', () => {
  it('is All routes with less-used drugs hidden', () => {
    expect(DEFAULT_FILTERS).toEqual({ route: 'all', hideLessUsed: true });
    const html = renderGrid(DEFAULT_FILTERS);
    expect(html).toMatch(/aria-pressed="true">All</);
    expect(html).toMatch(/type="checkbox" checked=""/);
    expect(columns(html)).toHaveLength(25);
  });

  it('is what the app opens with, and nothing the user enters is saved', () => {
    const files = ['App.jsx', 'main.jsx', 'components/TableView.jsx', 'components/ResultsPanel.jsx',
      'components/RouteToggle.jsx', 'components/DrugPicker.jsx',
      'logic/drugFilters.js'].map((f) => readFileSync(join(src, f), 'utf8'));
    expect(files[0]).toContain('useState(DEFAULT_FILTERS)');
    for (const code of files) {
      expect(code).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie/);
    }
  });

  it('orders the buttons All, IV, Oral', () => {
    expect(ROUTE_OPTIONS.map((o) => o.label)).toEqual(['All', 'IV', 'Oral']);
  });
});

describe('routes', () => {
  it('gives every drug in the real table a route', () => {
    expect(table.drugs.filter((d) => !DRUG_ROUTES[d])).toEqual([]);
  });

  it('keeps ceftriaxone and penicillin G to IV; ampicillin and cefuroxime are both', () => {
    expect(DRUG_ROUTES['Ceftriaxone']).toEqual(['IV']);
    expect(DRUG_ROUTES['Penicillin G']).toEqual(['IV']);
    expect(DRUG_ROUTES['Ampicillin']).toEqual(['IV', 'PO']);
    expect(DRUG_ROUTES['Cefuroxime']).toEqual(['IV', 'PO']);
  });

  it('hides exactly the five less-used drugs', () => {
    expect([...LESS_USED_DRUGS].sort()).toEqual(LESS_USED);
  });
});

describe('the grid shows the same drugs down the side as across the top', () => {
  for (const hideLessUsed of [false, true]) {
    for (const [route, expected] of [['all', table.drugs], ['IV', IV], ['PO', ORAL]]) {
      it(`${route}, less-used ${hideLessUsed ? 'hidden' : 'shown'}`, () => {
        const want = expected.filter((d) => !(hideLessUsed && LESS_USED.includes(d))).sort();
        const html = renderGrid({ route, hideLessUsed });
        expect(columns(html).sort()).toEqual(want);
        expect(rowNames(html).sort()).toEqual(want);
      });
    }
  }

  it('never changes a rating: every square matches the spreadsheet', () => {
    const names = { AVOID: 'Avoid', CAUTION: 'Caution', SAFE: 'Low risk', SELF: 'Same drug' };
    for (const route of ['all', 'IV', 'PO']) {
      const html = renderGrid({ route, hideLessUsed: false });
      const squares = [...html.matchAll(/title="([^"→]+) → ([^":]+): ([^"]+)"/g)];
      expect(squares).toHaveLength(columns(html).length ** 2);
      for (const [, row, col, shown] of squares) {
        expect(shown).toBe(names[table.matrix[row][col]]);
      }
    }
  });
});

describe('Safe Alternatives', () => {
  it('has IV on the left and Oral on the right under All', () => {
    const html = renderResults(['Amoxicillin'], 'all');
    expect(all(html, /<th scope="col">([^<]+)</g)).toEqual(['Class', 'IV', 'Oral (PO)']);
  });

  it('under All, lists every alternative the engine found', () => {
    for (const allergy of table.drugs.filter((d) => d !== 'Cephalexin')) {
      const { alternatives: found } = assessCandidate({ allergies: [allergy], candidate: 'Cephalexin', ...table });
      const shown = new Set(alternatives(renderResults([allergy], 'all')));
      expect([...shown].sort()).toEqual(found.map((a) => a.drug).sort());
    }
  });

  it('under Oral, lists oral drugs only and says how many are hidden', () => {
    const html = renderResults(['Amoxicillin'], 'PO');
    expect(alternatives(html)).toEqual(['Cefuroxime', 'Cefdinir', 'Cefixime', 'Cefpodoxime']);
    expect(html).toContain('15 more low-risk options hidden');
  });

  it('has no Low Risk chips but keeps the R1-only caution', () => {
    const html = renderResults(['Amoxicillin'], 'all');
    expect(html).not.toContain('badge-safe');
    expect(html).toContain('This does NOT account for R2 side chains');
  });
});

describe('safe list from the allergy alone (owner, 2026-12-21)', () => {
  const listOnly = (allergies, route = 'all') => renderResults(allergies, route, table, null);

  it('lists the same drugs with or without a drug to consider, for every allergy', () => {
    for (const allergy of table.drugs.filter((d) => d !== 'Cephalexin')) {
      const html = listOnly([allergy]);
      expect(alternatives(html).length).toBeGreaterThan(0);
      expect(alternatives(html)).toEqual(alternatives(renderResults([allergy], 'all')));
    }
  });

  it('never lists a drug the spreadsheet rates avoid or caution for ANY listed allergy', () => {
    for (const a of table.drugs) for (const b of table.drugs) {
      for (const d of alternatives(listOnly([a, b]))) {
        expect([a, b, d, table.matrix[a][d], table.matrix[b][d]]).toEqual([a, b, d, 'SAFE', 'SAFE']);
      }
    }
  });

  it('shows no verdict, but keeps the R1-only caution', () => {
    const html = listOnly(['Amoxicillin']);
    expect(html).not.toContain('verdict-banner');
    expect(html).toContain('This does NOT account for R2 side chains');
  });

  it('shows no drugs before an allergy is chosen', () => {
    const html = listOnly([]);
    expect(alternatives(html)).toEqual([]);
    expect(html).toContain('Choose the patient');
  });
});

describe('a drug added to the spreadsheet before it has a route', () => {
  const NEW = 'Newcillin';
  const drugs = [...table.drugs, NEW];
  const matrix = Object.fromEntries(drugs.map((a) => [a, Object.fromEntries(drugs.map((b) => [
    b, a === b ? 'SELF' : table.matrix[a]?.[b] ?? 'SAFE',
  ]))]));
  const withNew = { drugs, drugClass: { ...table.drugClass, [NEW]: 'Penicillin' }, matrix };

  it('is never silently dropped', () => {
    for (const route of ['all', 'IV', 'PO']) {
      expect(isDrugShown(NEW, { route, hideLessUsed: true })).toBe(true);
      expect(columns(renderGrid({ route, hideLessUsed: true }, withNew))).toContain(NEW);
      expect(renderResults(['Amoxicillin'], route, withNew)).toContain(`Route not listed: ${NEW}`);
    }
  });
});
