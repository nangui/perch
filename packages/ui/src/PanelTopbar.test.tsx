/**
 * @vitest-environment jsdom
 *
 * The bar over a page: what folds the menu, what changes the theme, and where
 * a plugin puts its own.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PanelShell } from "./PanelShell.js";
import type { PanelShellProps } from "./PanelShell.js";
import { registerRenderHook, resetRenderHooks } from "./hooks.js";

beforeEach(() => {
  resetRenderHooks();
  cleanup();
  delete document.body.dataset["perchTheme"];
  for (const name of ["perch_theme", "perch_menu"]) {
    document.cookie = `${name}=; path=/; max-age=0`;
  }
});

const GROUPS = [{ items: [{ label: "Posts", href: "/admin/posts" }] }];

const draw = (props: Partial<PanelShellProps> = {}): HTMLElement =>
  render(
    <PanelShell groups={GROUPS} {...props}>
      the page
    </PanelShell>,
  ).container;

const nav = (): HTMLElement => screen.getByRole("navigation", { hidden: true });

describe("the menu's button", () => {
  const button = (): HTMLElement => screen.getByRole("button", { name: "Side menu" });

  it("folds the menu and brings it back, and says which it is", () => {
    draw();
    expect(button().getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(button());
    expect(button().getAttribute("aria-expanded")).toBe("false");
    expect(nav().getAttribute("data-folded")).toBe("true");

    fireEvent.click(button());
    expect(nav().getAttribute("data-folded")).toBeNull();
  });

  it("is remembered where the server will read it", () => {
    draw();
    fireEvent.click(button());
    expect(document.cookie).toContain("perch_menu=folded");

    fireEvent.click(button());
    expect(document.cookie).not.toContain("perch_menu");
  });

  it("starts from what the server read", () => {
    draw({ folded: true });
    expect(nav().getAttribute("data-folded")).toBe("true");
  });

  it("is not drawn where there is no menu to fold", () => {
    draw({ groups: [] });
    expect(screen.queryByRole("button", { name: "Side menu" })).toBeNull();
  });
});

describe("the theme's button", () => {
  const button = (): HTMLElement => screen.getByRole("button", { name: "Dark theme" });

  it("changes the page at once, and is remembered", () => {
    draw();
    expect(button().getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(button());
    expect(document.body.dataset["perchTheme"]).toBe("dark");
    expect(button().getAttribute("aria-pressed")).toBe("true");
    expect(document.cookie).toContain("perch_theme=dark");

    fireEvent.click(button());
    expect(document.body.dataset["perchTheme"]).toBe("light");
    expect(document.cookie).toContain("perch_theme=light");
  });

  it("starts from the theme on the page, whoever put it there", () => {
    document.body.dataset["perchTheme"] = "dark";
    draw();

    expect(button().getAttribute("aria-pressed")).toBe("true");
  });

  it("is not drawn where the host has one theme and said so", () => {
    draw({ themeSwitch: false });
    expect(screen.queryByRole("button", { name: "Dark theme" })).toBeNull();
  });
});

describe("the bar", () => {
  it("is not drawn at all where there is nothing to put in it", () => {
    const drawn = draw({ groups: [], themeSwitch: false });
    expect(drawn.querySelector(".perch-topbar")).toBeNull();
  });

  it("holds a plugin's at either end, inside the panel's own", () => {
    registerRenderHook("topbar.start", () => "a notice");
    registerRenderHook("topbar.end", () => "a bell");
    const bar = draw().querySelector(".perch-topbar");

    expect(bar?.textContent).toBe("a noticea bell");
    expect(bar?.querySelector(".perch-topbar__end")?.textContent).toBe("a bell");
  });
});
