/**
 * drugSearch.js
 *
 * How typed text becomes a chosen drug. Pure functions, no DOM; used by DrugPicker.jsx.
 */
const clean = (text) => text.trim().replace(/\s+/g, ' ').toLowerCase();

/** Drugs matching the text, A to Z, with names that START with it listed first. */
export function findMatches(text, drugs) {
  const t = clean(text);
  const hits = drugs.filter((d) => d.toLowerCase().includes(t));
  const rank = (d) => (d.toLowerCase().startsWith(t) ? 0 : 1);
  return hits.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/**
 * What to do with text left in the box when the user moves on without choosing.
 *
 * Returns { drug } when it can only mean one drug, otherwise { note } saying why nothing was
 * added. Never guess between two drugs, and never leave typed text looking as if it counted.
 *
 * `taken` lists drugs that cannot be chosen here; `takenNote` says why ("is already added").
 */
export function resolveTyped(text, drugs, taken = [], takenNote = 'is already added') {
  const t = clean(text);
  if (!t) return {};
  // Judge against every drug, taken ones included, so "cef" can never settle on the one
  // cephalosporin that happens to be left.
  const all = findMatches(t, drugs);
  const exact = all.find((d) => d.toLowerCase() === t);
  const only = all.length === 1 && t.length >= 3 && all[0].toLowerCase().startsWith(t) ? all[0] : null;
  const drug = exact ?? only;
  if (drug) return taken.includes(drug) ? { note: `${drug} ${takenNote}.` } : { drug };
  if (all.length === 0) return { note: `No drug matches “${text.trim()}”. Check the spelling.` };
  return { note: 'Not added yet. Choose a drug from the list.' };
}
