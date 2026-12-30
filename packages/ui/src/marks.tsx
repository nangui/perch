/**
 * The shapes the panel draws for its own slots.
 *
 * A glyph is whatever the reader's font decided, at whatever weight it decided,
 * and `▾` next to a drawn chevron is two arrows on one screen — which is what
 * makes one control look like it belongs to another product.
 *
 * Fitted marks: each is drawn to the slot of one control and sized in pixels
 * there, which is why none of them sits on the uniform grid the named set uses. A select's chevron is wide and short
 * because that is the space it has, and a 16×16 drawing asked for that width
 * would render six pixels of itself in the middle of it.
 *
 * None of these is a name. A resource cannot ask for one, nothing refuses one
 * at boot, and none of them crosses the wire — this is the panel drawing for
 * itself. What a resource asks for by name lives in `./icons.tsx`, and where a
 * mark here turned out to be one of those at another size it is gone from this
 * file: the same path data is never written twice.
 *
 * `currentColor` throughout, so a mark follows the control it sits in through a
 * hover, a disabled state and both ramps rather than carrying a colour of its
 * own.
 */
import type { ReactNode } from "react";
import type { Tool } from "./fields/rich-document.js";
import { IconMark } from "./icons.js";

/** The arrow that says a control opens a list. */
export function ChevronDown(): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 10 6"
      width="10"
      height="6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1 1l4 4 4-4" />
    </svg>
  );
}

/** The three dots that open a row's other actions. */
export function EllipsisMark(): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 4"
      width="16"
      height="4"
      fill="currentColor"
    >
      <circle cx="2" cy="2" r="1.5" />
      <circle cx="8" cy="2" r="1.5" />
      <circle cx="14" cy="2" r="1.5" />
    </svg>
  );
}

/**
 * The grip on a row that can be dragged.
 *
 * Two columns of dots, which is the shape a hand recognises as something to
 * take hold of — and the reason a braille pattern was standing in for it.
 */
export function GripMark(): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 10 16"
      width="10"
      height="16"
      fill="currentColor"
    >
      <circle cx="3" cy="3" r="1.3" />
      <circle cx="7" cy="3" r="1.3" />
      <circle cx="3" cy="8" r="1.3" />
      <circle cx="7" cy="8" r="1.3" />
      <circle cx="3" cy="13" r="1.3" />
      <circle cx="7" cy="13" r="1.3" />
    </svg>
  );
}

/**
 * The arrow that moves a calendar by a month.
 *
 * Taller than it is wide — 8 by 12 — because it sits in a header beside a month
 * and a year rather than at the end of a line of text. The named
 * `chevron-left` is a square mark on the uniform grid, and put next to this one
 * it would read as a second arrow at a second weight.
 */
export function MonthArrow({ back }: { readonly back: boolean }): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 8 12"
      width="8"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={back ? "M6 1L2 6l4 5" : "M2 1l4 5-4 5"} />
    </svg>
  );
}

/**
 * Which way a folding section is: shut, or open.
 *
 * Two drawings rather than one rotated: a rotation is a rule about which way a
 * shape started.
 */
export function CaretMark({ folded }: { readonly folded: boolean }): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={folded ? "M4.5 2.5L8 6l-3.5 3.5" : "M2.5 4.5L6 8l3.5-3.5"} />
    </svg>
  );
}

/** The arrow that moves a repeater's row by one place. */
export function MoveMark({ up }: { readonly up: boolean }): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={up ? "M8 13V3M4.2 6.8L8 3l3.8 3.8" : "M8 3v10M4.2 9.2L8 13l3.8-3.8"} />
    </svg>
  );
}

/** What the two editors' buttons draw, on the grid the named set uses. */
const TOOL_DRAWINGS: Readonly<Record<Exclude<Tool, "link">, ReactNode>> = {
  bold: (
    <path
      strokeWidth="1.8"
      d="M4.8 3h3.8a2.4 2.4 0 0 1 0 4.9H4.8zM4.8 7.9h4.5a2.55 2.55 0 0 1 0 5.1H4.8z"
    />
  ),
  italic: <path d="M7.2 3h4.6M4.2 13h4.6M9.6 3L6.4 13" />,
  underline: <path d="M4.4 2.6v4.6a3.6 3.6 0 0 0 7.2 0V2.6M3.4 13.6h9.2" />,
  strike: (
    <path d="M2.4 8h11.2M11 5.1C10.7 3.8 9.5 3 8 3 6.3 3 5 3.9 5 5.4c0 .6.2 1.1.6 1.5M5 10.8C5.3 12.2 6.4 13 8 13c1.8 0 3.1-.9 3.1-2.4 0-.3 0-.6-.1-.8" />
  ),
  code: <path d="M5.4 4.4L1.8 8l3.6 3.6M10.6 4.4L14.2 8l-3.6 3.6" />,
  h2: (
    <path d="M2 3.6v8.8M7.4 3.6v8.8M2 8h5.4M10.4 8.6a1.75 1.75 0 0 1 3.5.1c0 1.5-3.5 2.1-3.5 3.7h3.6" />
  ),
  h3: (
    <path d="M2 3.6v8.8M7.4 3.6v8.8M2 8h5.4M10.6 7.2h3.2L12 9.4a1.55 1.55 0 1 1-1.6 2.3" />
  ),
  bulletList: (
    <>
      <path d="M6.4 4h7.4M6.4 8h7.4M6.4 12h7.4" />
      <g fill="currentColor" stroke="none">
        <circle cx="3" cy="4" r="1.1" />
        <circle cx="3" cy="8" r="1.1" />
        <circle cx="3" cy="12" r="1.1" />
      </g>
    </>
  ),
  orderedList: (
    <path d="M7 4h6.8M7 8h6.8M7 12h6.8M2.4 3.2l1.1-.8v3.8M2.2 10.3a1.05 1.05 0 0 1 2.1.1c0 .9-2.1 1.4-2.1 2.8h2.2" />
  ),
  blockquote: <path d="M2.6 3.6v8.8M6 4.4h7.8M6 8h7.8M6 11.6h4.8" />,
  codeBlock: (
    <>
      <rect x="2" y="2.6" width="12" height="10.8" rx="1.8" />
      <path d="M6.5 5.9L4.4 8l2.1 2.1M9.5 5.9L11.6 8l-2.1 2.1" />
    </>
  ),
  rule: <path d="M2.4 8h11.2M5 4.2h6M5 11.8h6" />,
};

/** One button of an editor's toolbar. The link's is the named mark. */
export function ToolMark({ tool }: { readonly tool: Tool }): ReactNode {
  if (tool === "link") return <IconMark name="link" className="perch-tool-mark" />;
  return (
    <svg
      aria-hidden="true"
      className="perch-tool-mark"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {TOOL_DRAWINGS[tool]}
    </svg>
  );
}

/**
 * The mark beside a header that can sort.
 *
 * Drawn on every sortable header rather than only the sorted one: a header
 * that says nothing until it is clicked is a header nobody knows to click. At
 * rest both carets stand dimmed, which reads as "this column orders"; sorted,
 * the one pointing the way the rows run stays, so the direction is the shape
 * and not the colour alone.
 */
export function SortMark({
  direction,
}: {
  readonly direction: "asc" | "desc" | undefined;
}): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 8 12"
      width="8"
      height="12"
      fill="currentColor"
    >
      {direction !== "desc" ? <path d="M1 5l3-4 3 4z" /> : null}
      {direction !== "asc" ? <path d="M1 7l3 4 3-4z" /> : null}
    </svg>
  );
}

/** The three bars that open the panel's menu where there is no room for it. */
export function MenuMark(): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 12"
      width="16"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      <path d="M1 1h14M1 6h14M1 11h14" />
    </svg>
  );
}

/** A window with its side column, on the button that folds the menu. */
export function FoldMark(): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <rect x="1.7" y="2.2" width="12.6" height="11.6" rx="2" />
      <path d="M6 2.2v11.6" />
    </svg>
  );
}

/** The theme on the page: a sun by day and a moon by night. */
export function ThemeMark({ dark }: { readonly dark: boolean }): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {dark ? (
        <path d="M13.8 9.6A6 6 0 0 1 6.4 2.2a6 6 0 1 0 7.4 7.4z" />
      ) : (
        <>
          <circle cx="8" cy="8" r="2.8" />
          <path d="M8 1.2v1.4M8 13.4v1.4M1.2 8h1.4M13.4 8h1.4M3.2 3.2l1 1M11.8 11.8l1 1M12.8 3.2l-1 1M4.2 11.8l-1 1" />
        </>
      )}
    </svg>
  );
}
