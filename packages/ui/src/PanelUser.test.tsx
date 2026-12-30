/**
 * @vitest-environment jsdom
 *
 * Who is signed in, drawn.
 *
 * Nothing is decided here — the name was read on the server, the items were
 * filtered there and the addresses were checked there. What this half owes is
 * a control that behaves like the controls beside it, and one that does not
 * pretend to open something when there is nothing to open.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PanelUser } from "./PanelUser.js";
import type { PanelUserMenu } from "./PanelUser.js";

beforeEach(cleanup);

const draw = (menu: PanelUserMenu): HTMLElement =>
  render(<PanelUser menu={menu} />).container;

/** Opened the way a keyboard opens it: jsdom lays nothing out to point at. */
const open = (menu: PanelUserMenu): HTMLElement => {
  draw(menu);
  fireEvent.keyDown(screen.getByRole("button"), { key: "Enter" });
  return screen.getByRole("menu");
};

const ada: PanelUserMenu = {
  name: "Ada Lovelace",
  items: [
    { label: "Profile", href: "/me" },
    { label: "Sign out", href: "/auth/logout" },
  ],
};

describe("the menu", () => {
  it("says who is signed in", () => {
    expect(draw(ada).querySelector(".perch-user__name")?.textContent).toBe(
      "Ada Lovelace",
    );
  });

  it("draws the line under the name where there is one", () => {
    const container = draw({ ...ada, description: "ada@example.com" });

    expect(container.querySelector(".perch-user__description")?.textContent).toBe(
      "ada@example.com",
    );
  });

  it("has none where none was declared", () => {
    expect(draw(ada).querySelector(".perch-user__description")).toBeNull();
  });

  it("offers each item as a link, at the address the server checked", () => {
    const links = [
      ...open(ada).querySelectorAll<HTMLAnchorElement>(".perch-user__link"),
    ];

    expect(links.map((one) => [one.textContent, one.getAttribute("href")])).toEqual([
      ["Profile", "/me"],
      ["Sign out", "/auth/logout"],
    ]);
  });

  it("draws the mark an item named", () => {
    const container = open({
      name: "Ada",
      items: [{ label: "Profile", href: "/me", icon: "user" }],
    });

    expect(container.querySelector(".perch-user__icon")?.tagName.toLowerCase()).toBe(
      "svg",
    );
  });

  it("draws no mark for a name the panel cannot draw", () => {
    const container = open({
      name: "Ada",
      items: [{ label: "Profile", href: "/me", icon: "aubergine" }],
    });

    expect(container.querySelector(".perch-user__icon")).toBeNull();
    expect(container.querySelector(".perch-user__link")?.textContent).toBe("Profile");
  });
});

describe("what opens it", () => {
  it("is shut until somebody opens it, and Escape shuts it again", () => {
    // It was a `details`, which was said to close on Escape and does not.
    const menu = open(ada);
    fireEvent.keyDown(menu, { key: "Escape" });

    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("is named for what pressing it does, the name being visible anyway", () => {
    draw(ada);

    expect(screen.getByRole("button", { name: "Account: Ada Lovelace" })).toBeTruthy();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("draws the reader's initials, for the eye alone", () => {
    const mark = draw(ada).querySelector(".perch-user__initials");

    expect(mark?.textContent).toBe("AL");
    expect(mark?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("a reader with nothing to open", () => {
  it("is told who they are without being offered a control", () => {
    // A button that opens an empty panel is a promise the panel did not make.
    const container = draw({ name: "Ada Lovelace" });

    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector(".perch-user__name")?.textContent).toBe(
      "Ada Lovelace",
    );
  });

  it("is the same where the server filtered every item away", () => {
    draw({ name: "Ada", items: [] });

    expect(screen.queryByRole("button")).toBeNull();
  });
});
