/**
 * The filters at work, each with the way to take it off.
 *
 * The controls that set them are behind a button, so this is what says that
 * the rows on screen are not all there are.
 */
import type { ReactNode } from "react";
import type { AppliedFilter } from "./applied-filters.js";
import { without } from "./applied-filters.js";
import { IconMark } from "./icons.js";

export function AppliedFilters({
  applied,
  filters,
  onKeep,
}: {
  readonly applied: readonly AppliedFilter[];
  /** What the page was narrowed by, as the server keyed it. */
  readonly filters: Readonly<Record<string, string>>;
  /** Asks for the list narrowed by these and no others. */
  readonly onKeep: (filters: Readonly<Record<string, string>>) => void;
}): ReactNode {
  if (applied.length === 0) return null;

  return (
    <div className="perch-list__applied">
      <ul className="perch-list__chips" aria-label="Filters applied">
        {applied.map((one) => (
          <li key={one.name} className="perch-list__chip">
            <span className="perch-list__chip-text">{`${one.label}: ${one.value}`}</span>
            <button
              type="button"
              className="perch-list__chip-off"
              aria-label={`Remove filter: ${one.label}`}
              onClick={() => {
                onKeep(without(filters, one.name));
              }}
            >
              <IconMark name="close" className="perch-list__chip-mark" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="perch-list__clear"
        onClick={() => {
          onKeep({});
        }}
      >
        Clear filters
      </button>
    </div>
  );
}
