/**
 * drugFilters.js
 *
 * Which drugs the Full Table and Safe Alternatives show. Display only: nothing here
 * changes a cross-reactivity rating or a verdict (those live in assess.js).
 */
import { EXCLUDED_FROM_ALTERNATIVES } from './assess.js';

/**
 * Routes each drug is given by. A code constant, not spreadsheet data, because route is
 * a convenience label and not cross-reactivity science.
 *
 * Owner-confirmed 2026-06-02 and 2026-12-21. On 2026-12-21 the owner approved ampicillin
 * and cefuroxime as BOTH IV and oral, and ceftriaxone and penicillin G as IV only (they
 * are also given IM; a clinic switches to IV to see them). The five less-used drugs'
 * routes come from FDA's Drugs@FDA records, read 2026-12-21.
 */
export const DRUG_ROUTES = {
  'Amoxicillin':  ['PO'],
  'Ampicillin':   ['IV', 'PO'],
  'Oxacillin':    ['IV'],
  'Penicillin G': ['IV'],
  'Piperacillin': ['IV'],
  'Cefadroxil':   ['PO'],
  'Cefazolin':    ['IV'],
  'Cephalexin':   ['PO'],
  'Cefaclor':     ['PO'],
  'Cefamandole':  ['IV'],
  'Cefotetan':    ['IV'],
  'Cefoxitin':    ['IV'],
  'Cefprozil':    ['PO'],
  'Cefuroxime':   ['IV', 'PO'],
  'Cefoperazone': ['IV'],
  'Cefdinir':     ['PO'],
  'Cefixime':     ['PO'],
  'Cefotaxime':   ['IV'],
  'Cefpodoxime':  ['PO'],
  'Ceftazidime':  ['IV'],
  'Ceftibuten':   ['PO'],
  'Ceftriaxone':  ['IV'],
  'Cefepime':     ['IV'],
  'Ceftaroline':  ['IV'],
  'Ceftolozane':  ['IV'],
  'Cefiderocol':  ['IV'],
  'Ertapenem':    ['IV'],
  'Imipenem':     ['IV'],
  'Meropenem':    ['IV'],
  'Aztreonam':    ['IV'],
};

/** Button order is an owner decision (2026-12-21): All, IV, Oral. */
export const ROUTE_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'IV', label: 'IV' },
  { value: 'PO', label: 'Oral' },
];

/** The same five drugs that are left out of Safe Alternatives. One list, not two. */
export const LESS_USED_DRUGS = EXCLUDED_FROM_ALTERNATIVES;

/**
 * What every visit starts with (owner, 2026-12-21): All routes, less-used drugs hidden.
 * Never save these. The app must not remember anything entered before.
 */
export const DEFAULT_FILTERS = Object.freeze({ route: 'all', hideLessUsed: true });

export function routesFor(drug) {
  return DRUG_ROUTES[drug] ?? [];
}

/**
 * A drug with no known route (for example, one newly added to the spreadsheet) matches
 * every filter. Showing it is safe; dropping it without a word is not.
 */
export function matchesRoute(drug, route) {
  const routes = routesFor(drug);
  return route === 'all' || routes.length === 0 || routes.includes(route);
}

export function isDrugShown(drug, { route, hideLessUsed }) {
  return matchesRoute(drug, route) && !(hideLessUsed && LESS_USED_DRUGS.has(drug));
}
