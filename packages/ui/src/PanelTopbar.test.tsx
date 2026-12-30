/**
 * @vitest-environment jsdom
 *
 * Whether there is a bar across the top at all.
 *
 * An empty one is not a neutral thing: it takes a strip off the top of every
 * page for something nobody asked for. Who is signed in is at the foot of the
 * menu, so the bar is a plugin's, and a panel with no plugin has none.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { PanelTopbar } from "./PanelTopbar.js";
import { registerRenderHook, resetRenderHooks } from "./hooks.js";

beforeEach(() => {
  resetRenderHooks();
  cleanup();
});

const bar = (): Element | null =>
  render(<PanelTopbar />).container.querySelector(".perch-topbar");

describe("the bar", () => {
  it("is not drawn at all where there is nothing to put in it", () => {
    expect(bar()).toBeNull();
  });

  it("is drawn for a plugin at either end", () => {
    registerRenderHook("topbar.start", () => "a notice");
    registerRenderHook("topbar.end", () => "a bell");
    const drawn = bar();

    expect(drawn?.textContent).toBe("a noticea bell");
    expect(drawn?.querySelector(".perch-topbar__end")?.textContent).toBe("a bell");
  });
});
