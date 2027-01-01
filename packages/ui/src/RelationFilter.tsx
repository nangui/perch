/**
 * A filter whose choices are the rows of another table.
 *
 * They are asked for when this is first drawn, which is when a reader opens the
 * filters: a list is turned far more often than it is narrowed. What it holds
 * is a key, and what it shows is a name, so the row in use is always among the
 * choices, first of them where the server's own do not have it.
 */
import type { FilterNode } from "@perchjs/core";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { REST } from "./field-state.js";
import { SearchableSelect } from "./fields/SearchableSelect.js";
import type { ListSelectOption } from "./ListSelect.js";
import { ListSelect } from "./ListSelect.js";

/** Asks for the rows a filter may be set to, or for those a term finds. */
export type FilterOptions = (
  name: string,
  term?: string,
) => Promise<readonly ListSelectOption[]>;

const ANY = "Any";

export function RelationFilter({
  id,
  filter,
  named,
  value,
  onValueChange,
  ask,
}: {
  readonly id: string;
  readonly filter: FilterNode;
  /** The words above the control. */
  readonly named: string;
  /** The key of the row, or the empty string. */
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly ask: FilterOptions;
}): ReactNode {
  const { name } = filter;
  const [first, setFirst] = useState<readonly ListSelectOption[]>([]);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<ListSelectOption>();
  // What a search last answered: the only place a row beyond the first choices
  // has its name until the server is asked for the page.
  const found = useRef<readonly ListSelectOption[]>([]);
  // Held in a ref so that a caller writing the function in place does not have
  // the choices asked for again on every key typed elsewhere on the page.
  const latest = useRef(ask);
  useEffect(() => {
    latest.current = ask;
  }, [ask]);

  useEffect(() => {
    let live = true;
    latest.current(name).then(
      (options) => {
        if (live) setFirst(options);
      },
      () => {
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [name]);

  const search = useCallback(
    async (term: string) => {
      const options = await latest.current(name, term);
      found.current = options;
      return options;
    },
    [name],
  );

  const inUse = filter.options;
  const options = useMemo(() => {
    if (value === "" || first.some((one) => one.value === value)) return first;
    const row = [picked, ...(inUse ?? [])].find((one) => one?.value === value);
    // A row that is gone has no name, and its key says more than an empty box.
    return [row ?? { value, label: value }, ...first];
  }, [first, inUse, picked, value]);
  const withAny = useMemo(() => [{ value: "", label: ANY }, ...options], [options]);

  return (
    <div className="perch-list__narrow">
      <label id={`${id}-name`} htmlFor={id} className="perch-list__narrow-name">
        {named}
      </label>
      {filter.searchable === true ? (
        <SearchableSelect
          value={value}
          options={withAny}
          onValueChange={(next) => {
            setPicked(found.current.find((one) => one.value === next));
            onValueChange(next);
          }}
          status={REST}
          binding={{ id }}
          label={named}
          search={search}
        />
      ) : (
        <ListSelect
          value={value}
          options={options}
          onValueChange={onValueChange}
          labelledBy={`${id}-name`}
          none={ANY}
        />
      )}
      {failed ? (
        <p className="perch-list__failure" role="alert">
          Could not load the choices. Close the filters and open them again.
        </p>
      ) : null}
    </div>
  );
}
