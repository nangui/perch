/**
 * The bar across the top, and whether there is one.
 *
 * A plugin's, and nobody else's: who is signed in is at the foot of the menu.
 * Drawn only when something is in it. An empty bar is not a neutral thing: it
 * takes a strip off the top of every page for something nobody asked for.
 */
import type { ReactNode } from "react";
import { hasRenderHooks, RenderHooks } from "./hooks.js";

export function PanelTopbar(): ReactNode {
  if (!hasRenderHooks("topbar.start") && !hasRenderHooks("topbar.end")) return null;

  return (
    <header className="perch-topbar">
      <RenderHooks at="topbar.start" />
      <div className="perch-topbar__end">
        <RenderHooks at="topbar.end" />
      </div>
    </header>
  );
}
