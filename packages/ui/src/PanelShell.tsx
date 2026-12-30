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
import { PanelTopbar } from "./PanelTopbar.js";
import { remember } from "./preference.js";

export interface PanelShellProps extends PanelNavProps {
  /** Whether a reader may change the theme. They may, unless the host said no. */
  readonly themeSwitch?: boolean;
  readonly children: ReactNode;
}

export function PanelShell({
  themeSwitch = true,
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
          <div className="perch-shell__main">{children}</div>
        </div>
      </div>
      <RenderHooks at="shell.end" />
    </div>
  );
}
