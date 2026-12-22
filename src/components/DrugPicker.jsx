import { useState, useRef, useEffect } from 'react';
import { findMatches, resolveTyped } from '../logic/drugSearch.js';

/**
 * DrugPicker — the one box used everywhere a drug is typed or chosen.
 *
 * Kept deliberately plain (owner, 2026-12-21: "too many features that pop up"):
 *   - The list opens only when you click the box or type, and shows names only.
 *   - Typing a name and moving on (Tab, or a click elsewhere) chooses it.
 *   - Enter chooses the highlighted name. With nothing typed, Enter does nothing.
 *   - The mouse never moves the highlight, so Enter picks what the typing found.
 *
 * Props:
 *   id, label, placeholder : string
 *   drugs                  : string[]   every drug in the table
 *   selected               : string[]   chosen drugs (at most one unless `multiple`)
 *   onChange(string[])     : fn
 *   multiple               : bool       chips for several drugs, or one drug as plain text
 *   taken, takenNote       : drugs that cannot be chosen here, and why
 */
export default function DrugPicker({
  id, label, placeholder, drugs, selected, onChange,
  multiple = false, taken = [], takenNote,
}) {
  const [draft, setDraft] = useState(null); // text being typed; null when not editing
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1); // highlighted row; -1 = none
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const text = draft ?? (multiple ? '' : selected[0] ?? '');
  const matches = findMatches(draft ?? '', drugs.filter((d) => !taken.includes(d)));
  const showList = open && matches.length > 0;
  const note = draft && !showList ? resolveTyped(draft, drugs, taken, takenNote).note : null;

  useEffect(() => {
    if (showList && active >= 0) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [showList, active]);

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function choose(drug) {
    onChange(multiple ? [...selected, drug] : [drug]);
    setDraft(null);
    close();
  }

  /** Moving on: accept text that can only mean one drug; otherwise the note says why not. */
  function settle() {
    const { drug } = resolveTyped(draft ?? '', drugs, taken, takenNote);
    if (drug) choose(drug);
    else {
      if (!draft?.trim()) setDraft(null);
      close();
    }
  }

  function handleType(value) {
    setDraft(value);
    setOpen(true);
    setActive(value.trim() ? 0 : -1);
    // The single box shows its choice as text, so editing the text un-chooses it.
    if (!multiple && selected.length > 0) onChange([]);
  }

  function handleKeyDown(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!showList) {
        setOpen(true);
        setActive(0);
      } else {
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setActive((i) => Math.max(0, Math.min(i + step, matches.length - 1)));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (showList && active >= 0) choose(matches[active]);
      else settle();
    } else if (e.key === 'Escape') {
      close();
    } else if (e.key === 'Tab') {
      // Settle now, not on blur: choosing an allergy can add the next box, and it has to
      // exist before the browser decides where Tab goes.
      settle();
    }
  }

  return (
    <div className="drug-picker">
      <div className="field-box" onClick={() => inputRef.current?.focus()}>
        {multiple && selected.map((d) => (
          <span key={d} className="chip">
            {d}
            <button
              type="button"
              aria-label={`Remove ${d}`}
              onClick={() => onChange(selected.filter((x) => x !== d))}
            >
              ×
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          placeholder={multiple && selected.length > 0 ? 'Add another…' : placeholder}
          value={text}
          onChange={(e) => handleType(e.target.value)}
          onClick={(e) => {
            setOpen(true);
            if (draft === null) e.target.select(); // so typing replaces the current choice
          }}
          onBlur={settle}
          onKeyDown={handleKeyDown}
          // Drug names only from our own list: no browser, phone or spelling suggestions.
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          writingsuggestions="false"
        />
        {!multiple && text && (
          <button
            type="button"
            className="picker-clear"
            tabIndex={-1}
            aria-label="Clear"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setDraft(null);
              close();
              if (selected.length > 0) onChange([]);
            }}
          >
            ×
          </button>
        )}
      </div>

      {showList && (
        // Keep focus in the box while the list is used, so leaving the box means moving on.
        <ul
          ref={listRef}
          id={`${id}-list`}
          className="picker-list"
          role="listbox"
          tabIndex={-1} // otherwise Chrome makes a scrolling list a Tab stop
          onMouseDown={(e) => e.preventDefault()}
        >
          {matches.map((d, i) => (
            <li
              key={d}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'active' : undefined}
              onClick={() => choose(d)}
            >
              {d}
            </li>
          ))}
        </ul>
      )}

      {note && <p id={`${id}-note`} className="picker-note" role="status">{note}</p>}
    </div>
  );
}
