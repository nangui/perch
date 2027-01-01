/**
 * A list a reader may go back to choosing nothing from.
 *
 * The button is laid over the control rather than put in it: the control is a
 * button already, and one inside another is markup a browser takes apart. The
 * box is there whether or not the button is, because one that came and went
 * would mount the control again and close the list somebody had open.
 */
import type { ReactNode } from "react";
import { useRef } from "react";
import { IconMark } from "../icons.js";

export function Clearable({
  label,
  onClear,
  children,
}: {
  /** The field's own, since a bare cross says nothing of what it empties. */
  readonly label: string;
  /** Left out where there is nothing to clear, or nobody may. */
  readonly onClear?: () => void;
  readonly children: ReactNode;
}): ReactNode {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={box}
      className="perch-clearable"
      {...(onClear === undefined ? {} : { "data-clearable": "true" })}
    >
      {children}
      {onClear === undefined ? null : (
        <button
          type="button"
          className="perch-clearable__button"
          aria-label={`Clear ${label.toLowerCase()}`}
          onClick={() => {
            onClear();
            // This button goes with the value, and would take the keyboard
            // with it to the top of the page.
            box.current?.querySelector<HTMLElement>(".perch-control")?.focus();
          }}
        >
          <IconMark name="close" className="perch-clearable__mark" />
        </button>
      )}
    </div>
  );
}
