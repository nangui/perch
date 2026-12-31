/**
 * The box that finds a page or a record from wherever a reader is.
 *
 * The server decides what there is to find. It searches the menu as well as the
 * records, for this reader, and this draws the answer: nothing is matched here,
 * and what is on screen with nothing typed is the menu the page already holds.
 *
 * On the platform's own `<dialog>`, for the reasons `ConfirmDialog` gives. The
 * focus never leaves the box. The arrows move a mark through the results, which
 * is what lets somebody go on typing with one hand on them.
 */
import type { KeyboardEvent, ReactNode } from "react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { headingOf } from "./heading.js";
import { IconMark } from "./icons.js";
import type { NavigationGroup } from "./PanelNav.js";

/** What the server answers a search with. */
export interface SearchAnswer {
  readonly term: string;
  readonly pages: readonly SearchPage[];
  readonly groups: readonly SearchGroup[];
}

export interface SearchPage {
  readonly label: string;
  readonly href: string;
  readonly icon?: string;
}

export interface SearchGroup {
  readonly label: string;
  readonly icon?: string;
  readonly results: readonly SearchResult[];
  /** Where the rest of them are, when these are not all. */
  readonly more?: string;
  /** It could not be searched, which is not the same as holding nothing. */
  readonly failed?: true;
}

export interface SearchResult {
  readonly title: string;
  readonly href: string;
  readonly details: readonly {
    readonly path: string;
    readonly label?: string;
    readonly value: string;
  }[];
}

export type AskSearch = (term: string) => Promise<SearchAnswer>;

export interface PanelSearchProps {
  readonly ask: AskSearch;
  /** The menu, which is what there is to choose from before a word is typed. */
  readonly groups: readonly NavigationGroup[];
}

/** How long a reader stops for before it counts as having typed something. */
const PAUSE = 250;

/** What a list's own search is cut at. */
const LONGEST = 200;

export function PanelSearch({ ask, groups }: PanelSearchProps): ReactNode {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useSearch(ask);
  const apple = isApple();

  const { want } = search;
  const close = useCallback(() => {
    want("");
    setOpen(false);
  }, [want]);

  useEffect(() => {
    const element = dialog.current;
    if (element === null) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent): void => {
      // Somebody's own editor or script answered first, and it was meant.
      if (event.defaultPrevented || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== "k") return;
      // The machine's own key and not either. On a Mac, Ctrl+K cuts to the end
      // of the line in every field there is.
      if (apple ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) {
        return;
      }
      if (dialog.current?.open === true) {
        event.preventDefault();
        close();
        return;
      }
      // Over another dialog, a result would lead away from a form somebody is
      // filling in. The page behind it is out of reach, and so is this.
      if (document.querySelector("dialog[open]") !== null) return;
      event.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [apple, close]);

  const keys = apple ? "⌘K" : "Ctrl K";
  return (
    <>
      <button
        type="button"
        className="perch-button perch-topbar__search"
        aria-label="Search"
        aria-haspopup="dialog"
        aria-keyshortcuts={apple ? "Meta+K" : "Control+K"}
        onClick={() => {
          setOpen(true);
        }}
      >
        <IconMark name="search" className="perch-topbar__search-mark" />
        <span className="perch-topbar__search-word" aria-hidden="true">
          Search
        </span>
        <kbd className="perch-kbd perch-topbar__search-keys" aria-hidden="true">
          {keys}
        </kbd>
      </button>
      <dialog
        ref={dialog}
        className="perch-search"
        aria-label="Search the panel"
        // Escape closes it whatever this thinks, so the state has to be told.
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        // The backdrop is part of the element, and a click inside it lands on
        // something that is not.
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        {open ? <SearchBox search={search} groups={groups} onClose={close} /> : null}
      </dialog>
    </>
  );
}

/** What a term was answered with. No answer is a request that failed. */
interface Settled {
  readonly term: string;
  readonly answer?: SearchAnswer;
}

interface Search {
  readonly settled: Settled | undefined;
  readonly want: (term: string) => void;
}

/**
 * One request in the air, and the last thing typed after it.
 *
 * A server slower than somebody types is then asked less often and not more,
 * and answers cannot arrive out of order, there never being two on their way.
 */
function useSearch(ask: AskSearch): Search {
  const [settled, setSettled] = useState<Settled>();
  const wanted = useRef("");
  const answered = useRef<string>(undefined);
  const flying = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(ask);
  useEffect(() => {
    latest.current = ask;
  });

  const run = useCallback(async () => {
    if (flying.current) return;
    flying.current = true;
    while (wanted.current !== "" && wanted.current !== answered.current) {
      const term = wanted.current;
      const answer = await latest.current(term).catch(() => undefined);
      // Typed past while this was on its way: nobody is looking for it now.
      if (wanted.current !== term) continue;
      answered.current = term;
      setSettled(answer === undefined ? { term } : { term, answer });
    }
    flying.current = false;
  }, []);

  const want = useCallback(
    (term: string) => {
      if (term === wanted.current) return;
      wanted.current = term;
      // Forgotten rather than kept: what is typed again later is asked again.
      answered.current = undefined;
      clearTimeout(timer.current);
      if (term === "") setSettled(undefined);
      else timer.current = setTimeout(() => void run(), PAUSE);
    },
    [run],
  );

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );
  return { settled, want };
}

/** One line of the list, whatever it leads to. */
interface Choice {
  readonly href: string;
  readonly title: string;
  readonly icon?: string | undefined;
  readonly details?: SearchResult["details"];
  /** Leads to a list and not to a thing. Not counted as something found. */
  readonly more?: true;
}

interface Section {
  readonly label?: string | undefined;
  readonly choices: readonly Choice[];
  readonly failed?: true | undefined;
}

interface SearchBoxProps {
  readonly search: Search;
  readonly groups: readonly NavigationGroup[];
  readonly onClose: () => void;
}

function SearchBox({ search, groups, onClose }: SearchBoxProps): ReactNode {
  const [typed, setTyped] = useState("");
  const [at, setAt] = useState(0);
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const { settled, want } = search;

  const term = typed.trim();
  // Whether what is on screen answers what is in the box. While it does not,
  // the last answer stays where it is, dimmed, and Enter leaves it alone.
  const current = term === (settled?.term ?? "");
  const sections = settled === undefined ? menuOf(groups) : foundIn(settled.answer);
  const choices = sections.flatMap((section) => section.choices);
  const marked = Math.min(at, choices.length - 1);
  const optionId = (index: number): string => `${id}-${String(index)}`;

  // An answer is a new list, and its first line is the one to offer.
  useEffect(() => {
    setAt(0);
  }, [settled]);

  const move = (to: number): void => {
    if (choices.length === 0) return;
    const next = (to + choices.length) % choices.length;
    setAt(next);
    optionAt(list.current, next)?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    // An Enter that accepts a composed word is not one that follows a link.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown") move(marked + 1);
    else if (event.key === "ArrowUp") move(marked - 1);
    else if (event.key === "Enter") {
      if (current) optionAt(list.current, marked)?.click();
    } else return;
    event.preventDefault();
  };

  let index = -1;
  return (
    <div className="perch-search__panel">
      <div className="perch-search__bar">
        <IconMark name="search" className="perch-search__mark" />
        <input
          className="perch-search__input"
          type="text"
          role="combobox"
          aria-label="Search the panel"
          aria-expanded={choices.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          {...(choices.length === 0
            ? {}
            : { "aria-activedescendant": optionId(marked) })}
          placeholder="Search pages and records…"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={LONGEST}
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            want(event.target.value.trim());
          }}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          className="perch-search__close"
          aria-label="Close"
          onClick={onClose}
        >
          <IconMark name="close" className="perch-search__close-mark" />
        </button>
      </div>
      <div
        ref={list}
        id={`${id}-list`}
        className="perch-search__list"
        role="listbox"
        aria-label="Results"
        aria-busy={!current}
      >
        {sections.map((section, place) => (
          <div
            // The sections of one answer never change places.
            key={place}
            className="perch-search__group"
            role="group"
            {...(section.label === undefined
              ? {}
              : { "aria-labelledby": `${id}-group-${String(place)}` })}
          >
            {section.label === undefined ? null : (
              <div
                id={`${id}-group-${String(place)}`}
                className="perch-search__heading"
              >
                {section.label}
              </div>
            )}
            {section.choices.map((choice) => {
              index += 1;
              const here = index;
              return (
                <a
                  key={here}
                  id={optionId(here)}
                  className="perch-search__option"
                  role="option"
                  aria-selected={here === marked}
                  // The box keeps the focus: these are reached with the arrows.
                  tabIndex={-1}
                  href={choice.href}
                  {...(choice.more === undefined ? {} : { "data-more": "true" })}
                  onPointerMove={() => {
                    if (here !== marked) setAt(here);
                  }}
                  onClick={(event) => {
                    // Into another tab, this one is still being used.
                    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                    onClose();
                  }}
                >
                  <IconMark name={choice.icon} className="perch-search__icon" />
                  <span className="perch-search__title">{choice.title}</span>
                  {(choice.details ?? []).map((detail) => (
                    <span key={detail.path} className="perch-search__detail">
                      <span className="perch-search__detail-name">
                        {headingOf(detail)}
                      </span>{" "}
                      {detail.value}
                    </span>
                  ))}
                </a>
              );
            })}
            {section.failed === undefined ? null : (
              <p className="perch-search__failed">Could not be searched.</p>
            )}
          </div>
        ))}
      </div>
      <Said settled={settled} choices={choices} />
    </div>
  );
}

/**
 * What came of the search, for a reader who cannot see the list change.
 *
 * Drawn only where the list is empty, being then all there is to see.
 */
function Said({
  settled,
  choices,
}: {
  readonly settled: Settled | undefined;
  readonly choices: readonly Choice[];
}): ReactNode {
  const found = choices.filter((choice) => choice.more === undefined).length;
  const failed = settled?.answer?.groups.some((group) => group.failed === true);
  const empty = settled !== undefined && found === 0 && failed !== true;

  return (
    <p role="status" className={empty ? "perch-search__said" : "perch-visually-hidden"}>
      {settled === undefined
        ? ""
        : settled.answer === undefined
          ? "The panel could not be searched. Type again to retry."
          : found > 0
            ? `${String(found)} ${found === 1 ? "result" : "results"}`
            : failed === true
              ? "Some of the panel could not be searched."
              : `Nothing found for “${settled.term}”.`}
    </p>
  );
}

function menuOf(groups: readonly NavigationGroup[]): readonly Section[] {
  return groups.map((group) => ({
    label: group.label,
    choices: group.items.map(({ label, href, icon }) => ({ title: label, href, icon })),
  }));
}

function foundIn(answer: SearchAnswer | undefined): readonly Section[] {
  if (answer === undefined) return [];
  const { pages, groups } = answer;
  return [
    ...(pages.length === 0
      ? []
      : [
          {
            label: "Pages",
            choices: pages.map(({ label, href, icon }) => ({
              title: label,
              href,
              icon,
            })),
          },
        ]),
    ...groups.map((group) => ({
      label: group.label,
      failed: group.failed,
      choices: [
        ...group.results.map((result) => ({ ...result, icon: group.icon })),
        ...(group.more === undefined
          ? []
          : [
              { title: `All in ${group.label}`, href: group.more, more: true as const },
            ]),
      ],
    })),
  ];
}

function optionAt(list: HTMLElement | null, index: number): HTMLElement | undefined {
  return list?.querySelectorAll<HTMLElement>('[role="option"]')[index];
}

function isApple(): boolean {
  return /Mac OS X|iPhone|iPad/.test(navigator.userAgent);
}
