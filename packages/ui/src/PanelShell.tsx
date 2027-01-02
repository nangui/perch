/**
 * The frame round every page: the menu, the bar, and the page between them.
 *
 * One component for a list and for a form, because whether the menu is folded
 * is said by a button in one of them and shown by the other.
 */
import type { ReactNode } from "react";
import { useState } from "react";
import { RenderHooks } from "./hooks.js";
import type { PanelNavProps } from "./PanelNav.js";
import { PanelNav } from "./PanelNav.js";
import type { AskSearch } from "./PanelSearch.js";
import { PanelTopbar } from "./PanelTopbar.js";
import { remember } from "./preference.js";

export interface PanelShellProps extends PanelNavProps {
  /** Whether a reader may change the theme. They may, unless the host said no. */
  readonly themeSwitch?: boolean;
  /** Asks the server what a term finds. Absent, there is no search to open. */
  readonly search?: AskSearch;
  readonly children: ReactNode;
}

export function PanelShell({
  themeSwitch = true,
  search,
  children,
  folded: foldedAtFirst = false,
  ...menu
}: PanelShellProps): ReactNode {
  const [folded, setFolded] = useState(foldedAtFirst);
  // The menu's own rule for whether it is there at all.
  const drawn = menu.groups.length > 0 || menu.user !== undefined;

  return (
    <div className="perch-shell">
      <RenderHooks at="shell.start" />
      <div className="perch-shell__body">
        <PanelNav {...menu} folded={folded} />
        <div className="perch-shell__column">
          <PanelTopbar
            themeSwitch={themeSwitch}
            {...(search === undefined || !drawn
              ? {}
              : { search: { ask: search, groups: menu.groups } })}
            {...(drawn
              ? {
                  menu: {
                    folded,
                    onFold: () => {
                      remember("perch_menu", folded ? undefined : "folded");
                      setFolded(!folded);
                    },
                  },
                }
              : {})}
          />
          {/* Where a screen reader jumps to past the menu, on every page. */}
          <main className="perch-shell__main">{children}</main>
        </div>
      </div>
      <RenderHooks at="shell.end" />
    </div>
  );
}
