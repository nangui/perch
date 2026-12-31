/**
 * The bar over a page: what folds the menu, what searches the panel, what
 * changes the theme, and a plugin's own between them.
 *
 * Drawn only when something is in it. An empty bar is not a neutral thing: it
 * takes a strip off the top of every page for something nobody asked for.
 */
import type { ReactNode } from "react";
import { useState } from "react";
import { hasRenderHooks, RenderHooks } from "./hooks.js";
import { FoldMark, ThemeMark } from "./marks.js";
import type { PanelSearchProps } from "./PanelSearch.js";
import { PanelSearch } from "./PanelSearch.js";
import { remember } from "./preference.js";

export interface PanelTopbarProps {
  /** The menu this bar folds. Absent where there is none to fold. */
  readonly menu?: { readonly folded: boolean; readonly onFold: () => void };
  /** What looks through the panel. Absent where nothing can be asked. */
  readonly search?: PanelSearchProps;
  /** Whether a reader may change the theme. */
  readonly themeSwitch: boolean;
}

export function PanelTopbar({
  menu,
  search,
  themeSwitch,
}: PanelTopbarProps): ReactNode {
  const plugin = hasRenderHooks("topbar.start") || hasRenderHooks("topbar.end");
  if (menu === undefined && search === undefined && !themeSwitch && !plugin) {
    return null;
  }

  return (
    // Told apart from a bar holding only the panel's own buttons, which on
    // a phone goes up beside the panel's name instead of taking a line.
    <header className="perch-topbar" {...(plugin ? { "data-plugin": "true" } : {})}>
      {menu === undefined ? null : (
        <button
          type="button"
          className="perch-button perch-button--icon perch-topbar__fold"
          aria-label="Side menu"
          aria-expanded={!menu.folded}
          onClick={menu.onFold}
        >
          <FoldMark />
        </button>
      )}
      <RenderHooks at="topbar.start" />
      <div className="perch-topbar__end">
        {search === undefined ? null : <PanelSearch {...search} />}
        <RenderHooks at="topbar.end" />
        {themeSwitch ? <ThemeSwitch /> : null}
      </div>
    </header>
  );
}

/**
 * Light or dark, chosen by whoever is reading.
 *
 * It starts from what is on the page, which the server put there from the last
 * choice, or the host from its own. It never asks the machine: the dark ramp is
 * something a reader picks and not something their desktop picks for them.
 */
function ThemeSwitch(): ReactNode {
  const [dark, setDark] = useState(
    () =>
      document.body.closest("[data-perch-theme]")?.getAttribute("data-perch-theme") ===
      "dark",
  );

  return (
    <button
      type="button"
      className="perch-button perch-button--icon"
      aria-label="Dark theme"
      aria-pressed={dark}
      onClick={() => {
        const theme = dark ? "light" : "dark";
        document.body.dataset["perchTheme"] = theme;
        remember("perch_theme", theme);
        setDark(!dark);
      }}
    >
      <ThemeMark dark={dark} />
    </button>
  );
}
