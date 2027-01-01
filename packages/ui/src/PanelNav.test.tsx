/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { NavigationGroup } from "./PanelNav.js";
import { PanelNav } from "./PanelNav.js";

afterEach(cleanup);

const GROUPS: readonly NavigationGroup[] = [
  { items: [{ label: "Dashboard", href: "/admin/dashboard" }] },
  {
    label: "Content",
    items: [
      { label: "Posts", href: "/admin/posts", current: true },
      { label: "Tags", href: "/admin/tags", icon: "tag" },
    ],
  },
];

describe("the panel menu", () => {
  it("is a landmark, so a screen reader can skip it", () => {
    render(<PanelNav groups={GROUPS} />);

    expect(screen.getByRole("navigation", { name: "Panel" })).toBeTruthy();
  });

  it("heads a group that has a name, and not one that does not", () => {
    render(<PanelNav groups={GROUPS} />);

    expect(screen.getByRole("heading", { name: "Content" })).toBeTruthy();
    expect(screen.getAllByRole("heading")).toHaveLength(1);
  });

  it("says which page you are on rather than only drawing it", () => {
    render(<PanelNav groups={GROUPS} />);

    expect(
      screen.getByRole("link", { name: "Posts" }).getAttribute("aria-current"),
    ).toBe("page");
    expect(
      screen.getByRole("link", { name: "Tags" }).getAttribute("aria-current"),
    ).toBeNull();
  });

  it("hides the icon from the accessible name", () => {
    // "tag Tags" is not what the link is called — and now that the name
    // resolves to a drawing, the word is not in the link at all.
    render(<PanelNav groups={GROUPS} />);
    const link = screen.getByRole("link", { name: "Tags" });

    expect(link.textContent).toBe("Tags");
    expect(link.querySelector(".perch-nav__icon")?.getAttribute("aria-hidden")).toBe(
      "true",
    );
  });

  it("renders nothing at all when there is nothing to reach", () => {
    // An empty landmark is a landmark a screen reader offers and then finds
    // empty.
    render(<PanelNav groups={[]} />);

    expect(screen.queryByRole("navigation")).toBeNull();
  });
});

describe("a count beside a name", () => {
  /** Its own groups: the shared ones are what the tests above read by name. */
  const COUNTED: readonly NavigationGroup[] = [
    {
      items: [
        { label: "Posts", href: "/admin/posts" },
        { label: "Tags", href: "/admin/tags", badge: "12" },
      ],
    },
  ];

  it("is drawn, and is part of what the link is called", () => {
    // The opposite of the icon beside it. A mark says nothing a reader needs;
    // a number is the whole reason the entry looks different today, and hiding
    // it from a screen reader would hide the only news in the menu.
    render(<PanelNav groups={COUNTED} />);

    // Loose on the spacing, exact on the fact: the name computation joins the
    // label and the count without one, and where the space falls is not what
    // this is about.
    expect(screen.getByRole("link", { name: /Tags\s*12/ })).toBeTruthy();
    expect(screen.getByText("12").getAttribute("aria-hidden")).toBeNull();
  });

  it("is absent from an entry that has none", () => {
    render(<PanelNav groups={COUNTED} />);
    const posts = screen.getByRole("link", { name: "Posts" });

    expect(posts.querySelector(".perch-nav__badge")).toBeNull();
  });
});

describe("the menu where there is no room for it", () => {
  // jsdom draws no media query, so what is held here is the behaviour; that
  // the button shows and the list folds only below the fold is held by the
  // sheet, in `narrow-layout.test.ts`.
  const toggle = (): HTMLElement => screen.getByRole("button", { name: /Menu/ });

  it("is opened by a button named for the menu and the page you are on", () => {
    render(<PanelNav groups={GROUPS} />);

    expect(toggle().textContent).toContain("Posts");
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(document.getElementById(toggle().getAttribute("aria-controls") ?? "")).toBe(
      document.querySelector(".perch-nav__groups"),
    );
  });

  it("says it is open, and closes again", () => {
    render(<PanelNav groups={GROUPS} />);

    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("navigation").getAttribute("data-open")).toBe("true");

    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByRole("navigation").getAttribute("data-open")).toBeNull();
  });

  it("is called Menu on a page the menu does not list", () => {
    render(
      <PanelNav groups={[{ items: [{ label: "Posts", href: "/admin/posts" }] }]} />,
    );

    expect(toggle().textContent).toContain("Menu");
  });
});

describe("a group put away", () => {
  const away: readonly NavigationGroup[] = [
    ...GROUPS,
    { label: "System", items: [{ label: "Settings", href: "/admin/settings" }] },
  ];
  const heading = (name: string): HTMLElement => screen.getByRole("button", { name });
  const link = (name: string): HTMLElement | null =>
    screen.queryByRole("link", { name });

  beforeEach(() => {
    localStorage.clear();
  });

  it("hides its links, and says so on the heading that brings them back", () => {
    render(<PanelNav groups={away} />);
    expect(heading("System").getAttribute("aria-expanded")).toBe("true");
    expect(heading("System").closest("h2")).not.toBeNull();

    fireEvent.click(heading("System"));
    expect(heading("System").getAttribute("aria-expanded")).toBe("false");
    expect(link("Settings")).toBeNull();
    expect(link("Posts")).not.toBeNull();

    fireEvent.click(heading("System"));
    expect(link("Settings")).not.toBeNull();
  });

  it("is still away on the next page", () => {
    render(<PanelNav groups={away} />);
    fireEvent.click(heading("System"));
    cleanup();

    render(<PanelNav groups={away} />);
    expect(link("Settings")).toBeNull();
  });

  it("opens for the page the reader is on, and stays away on the others", () => {
    // A menu that hides where somebody is has lost the one thing it says.
    const on = (href: string): readonly NavigationGroup[] =>
      away.map((group) => ({
        ...group,
        items: group.items.map(({ label, href: to }) => ({
          label,
          href: to,
          ...(to === href ? { current: true as const } : {}),
        })),
      }));
    render(<PanelNav groups={away} />);
    fireEvent.click(heading("System"));
    cleanup();

    render(<PanelNav groups={on("/admin/settings")} />);
    expect(link("Settings")).not.toBeNull();
    // Putting another away does not forget this one was.
    fireEvent.click(heading("Content"));
    cleanup();

    render(<PanelNav groups={on("/admin/dashboard")} />);
    expect(link("Settings")).toBeNull();
    expect(link("Posts")).toBeNull();
  });

  it("is open where the browser keeps nothing, or something else", () => {
    localStorage.setItem("perch.menu", "{not json");
    render(<PanelNav groups={away} />);
    expect(link("Settings")).not.toBeNull();
  });
});

describe("the head of the menu", () => {
  const brand = { name: "Acme Admin", href: "/admin" };

  it("names the panel, and leads to its front door", () => {
    render(<PanelNav groups={GROUPS} brand={brand} />);

    const link = screen.getByRole("link", { name: "Acme Admin" });
    expect(link.getAttribute("href")).toBe("/admin");
  });

  it("draws the logo beside the name, and does not read the name twice", () => {
    render(<PanelNav groups={GROUPS} brand={{ ...brand, logo: "/logo.svg" }} />);

    const link = screen.getByRole("link", { name: "Acme Admin" });
    expect(link.querySelector("img")?.getAttribute("src")).toBe("/logo.svg");
    expect(link.querySelector("img")?.getAttribute("alt")).toBe("");
  });

  it("stands initials in for a logo nobody gave", () => {
    render(<PanelNav groups={GROUPS} brand={brand} />);

    const mark = document.querySelector(".perch-brand__mark");
    expect(mark?.textContent).toBe("AA");
    expect(mark?.getAttribute("aria-hidden")).toBe("true");
  });

  it("is not drawn where the panel has no name", () => {
    render(<PanelNav groups={GROUPS} />);

    expect(document.querySelector(".perch-brand")).toBeNull();
  });
});

describe("the foot of the menu", () => {
  it("says who is signed in", () => {
    render(<PanelNav groups={GROUPS} user={{ name: "Ada" }} />);

    expect(document.querySelector(".perch-nav__foot")?.textContent).toContain("Ada");
  });

  it("is there for a reader who may reach nothing, or they could not sign out", () => {
    render(
      <PanelNav
        groups={[]}
        user={{ name: "Ada", items: [{ label: "Sign out", href: "/out" }] }}
      />,
    );

    expect(screen.getByRole("button", { name: "Account: Ada" })).toBeTruthy();
  });

  it("is not drawn where nobody is named", () => {
    render(<PanelNav groups={GROUPS} />);

    expect(document.querySelector(".perch-nav__foot")).toBeNull();
  });
});
