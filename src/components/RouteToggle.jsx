import { ROUTE_OPTIONS } from '../logic/drugFilters.js';

/** RouteToggle — the All / IV / Oral buttons, shared by both tabs. */
export default function RouteToggle({ route, onChange }) {
  return (
    <div className="route-toggle" role="group" aria-label="Show drugs by route">
      {ROUTE_OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={route === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
