/**
 * Typing a drug name. Guards the faults the owner reported on 2026-12-21: a full name typed
 * and tabbed past was never added, so it had to be deleted and retyped.
 */
import { describe, it, expect } from 'vitest';
import { DRUG_ROUTES } from '../logic/drugFilters.js';
import { findMatches, resolveTyped } from '../logic/drugSearch.js';

const drugs = Object.keys(DRUG_ROUTES); // all 30; drugFilters.test.jsx ties these to the table

describe('findMatches', () => {
  it('lists names that start with the text first, then the rest, A to Z', () => {
    expect(findMatches('pen', drugs)).toEqual(['Penicillin G', 'Ertapenem', 'Imipenem', 'Meropenem']);
  });

  it('ignores capitals and stray spaces', () => {
    expect(findMatches('  CEFTR ', drugs)).toEqual(['Ceftriaxone']);
  });

  it('lists every drug when nothing is typed', () => {
    expect(findMatches('', drugs)).toHaveLength(30);
  });
});

describe('resolveTyped: text left in the box when the user moves on', () => {
  it('chooses any drug whose full name was typed', () => {
    for (const d of drugs) {
      expect(resolveTyped(d, drugs)).toEqual({ drug: d });
      expect(resolveTyped(` ${d.toLowerCase()} `, drugs)).toEqual({ drug: d });
    }
  });

  it('chooses the only drug a partial name can mean', () => {
    expect(resolveTyped('ceftr', drugs)).toEqual({ drug: 'Ceftriaxone' });
  });

  it('never guesses between drugs, and says nothing was added', () => {
    for (const t of ['cef', 'cefo', 'pen', 'c']) {
      expect(resolveTyped(t, drugs)).toEqual({ note: 'Not added yet. Choose a drug from the list.' });
    }
  });

  it('does not settle on a drug just because the others are taken', () => {
    const taken = drugs.filter((d) => d.startsWith('Cef') && d !== 'Cefazolin');
    expect(resolveTyped('cef', drugs, taken).drug).toBeUndefined();
  });

  it('explains a misspelling and a drug that is already used', () => {
    expect(resolveTyped('cefalosporin', drugs).note).toContain('No drug matches');
    expect(resolveTyped('Cephalexin', drugs, ['Cephalexin'], 'is listed as an allergy'))
      .toEqual({ note: 'Cephalexin is listed as an allergy.' });
  });

  it('does nothing when the box is empty', () => {
    expect(resolveTyped('  ', drugs)).toEqual({});
  });
});
