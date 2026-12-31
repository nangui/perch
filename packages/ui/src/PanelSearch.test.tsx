/**
 * @vitest-environment jsdom
 *
 * The box that finds a page or a record from wherever a reader is.
 *
 * What it finds is the server's. What is here is the box: when it asks, what
 * the keyboard does, and that Enter never opens something nobody was looking at.
 *
 * jsdom does not implement `showModal` or `scrollIntoView`, so they are stood in for.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SearchAnswer } from "./PanelSearch.js";
import { PanelShell } from "./PanelShell.js";

const GROUPS = [
  { items: [{ label: "Dashboard", href: "/admin/home", current: true as const }] },
  {
    label: "Records",
    items: [
      { label: "People", href: "/admin/people", icon: "users" },
      { label: "Sites", href: "/admin/sites", badge: "3" },
    ],
  },
];

const found = (term: string): SearchAnswer => ({
  term,
  pages: [{ label: `${term} page`, href: "/admin/a-page" }],
  groups: [
    {
      label: "People",
      icon: "users",
      results: [
        {
          title: `${term} Lovelace`,
          href: "/admin/people/1",
          details: [{ path: "homeAddress", value: "ada@example.com" }],
        },
        { title: "Ada Byron", href: "/admin/people/2", details: [] },
      ],
      more: `/admin/people?search=${term}`,
    },
  ],
});

const NOTHING = (term: string): SearchAnswer => ({ term, pages: [], groups: [] });

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";

let machine = MAC;

beforeEach(() => {
  vi.useFakeTimers();
  machine = MAC;
  vi.spyOn(navigator, "userAgent", "get").mockImplementation(() => machine);
  Element.prototype.scrollIntoView = () => undefined;
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type Ask = (term: string) => Promise<SearchAnswer>;

function draw(ask: Ask = (term) => Promise.resolve(found(term)), page = ""): void {
  render(
    <PanelShell groups={GROUPS} search={ask}>
      <input aria-label="A field of the page" />
      {page}
    </PanelShell>,
  );
}

const button = (): HTMLElement => screen.getByRole("button", { name: "Search" });
const dialog = (): HTMLElement | null => screen.queryByRole("dialog");
const box = (): HTMLInputElement => screen.getByRole("combobox");
const options = (): string[] =>
  screen.getAllByRole("option").map((one) => one.getAttribute("href") ?? "");
const marked = (): string | null | undefined =>
  screen
    .getAllByRole("option")
    .find((one) => one.getAttribute("aria-selected") === "true")
    ?.getAttribute("href");

const type = (value: string): void => {
  fireEvent.change(box(), { target: { value } });
};
const press = (key: string, more: object = {}): void => {
  fireEvent.keyDown(box(), { key, ...more });
};
const wait = async (ms = 1000): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

/** Which addresses were followed, jsdom having nowhere to go. */
function followed(): string[] {
  const went: string[] = [];
  document.addEventListener(
    "click",
    (event) => {
      const link = (event.target as Element).closest("a");
      if (link === null) return;
      event.preventDefault();
      went.push(link.getAttribute("href") ?? "");
    },
    { once: false },
  );
  return went;
}

describe("opening it", () => {
  it("opens from the bar, on the menu, without asking anything", async () => {
    const ask = vi.fn<Ask>();
    draw(ask);
    expect(dialog()).toBeNull();

    fireEvent.click(button());
    await wait();

    expect(dialog()).not.toBeNull();
    expect(options()).toEqual(["/admin/home", "/admin/people", "/admin/sites"]);
    expect(marked()).toBe("/admin/home");
    expect(ask).not.toHaveBeenCalled();
  });

  it("opens and closes on the keys of the machine it is on", () => {
    draw();
    fireEvent.keyDown(document.body, { key: "k", metaKey: true });
    expect(dialog()).not.toBeNull();
    fireEvent.keyDown(box(), { key: "k", metaKey: true });
    expect(dialog()).toBeNull();

    // On a Mac, Ctrl+K cuts to the end of the line in any field.
    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true });
    expect(dialog()).toBeNull();
    expect(button().getAttribute("aria-keyshortcuts")).toBe("Meta+K");

    cleanup();
    machine = WINDOWS;
    draw();
    fireEvent.keyDown(document.body, { key: "K", ctrlKey: true });
    expect(dialog()).not.toBeNull();
    expect(screen.getAllByText("Ctrl K")).not.toHaveLength(0);
  });

  it("leaves the keys to whatever on the page has answered to them", () => {
    draw();
    const field = screen.getByLabelText("A field of the page");
    field.addEventListener("keydown", (event) => {
      event.preventDefault();
    });
    fireEvent.keyDown(field, { key: "k", metaKey: true });
    expect(dialog()).toBeNull();
  });

  it("stays shut over a dialog somebody is filling in", () => {
    draw();
    const other = document.createElement("dialog");
    other.setAttribute("open", "");
    document.body.append(other);
    fireEvent.keyDown(document.body, { key: "k", metaKey: true });
    other.remove();

    expect(dialog()).toBeNull();
  });

  it("closes on Escape and on the backdrop, and opens empty the next time", async () => {
    draw();
    fireEvent.click(button());
    type("ada");
    await wait();
    fireEvent(dialog() as HTMLElement, new Event("cancel", { cancelable: true }));
    expect(dialog()).toBeNull();

    fireEvent.click(button());
    expect(box().value).toBe("");
    expect(options()[0]).toBe("/admin/home");
    // Inside is not the backdrop.
    fireEvent.click(box());
    expect(dialog()).not.toBeNull();
    fireEvent.click(dialog() as HTMLElement);
    expect(dialog()).toBeNull();
  });

  it("is not there where the page was not told where to ask", () => {
    render(<PanelShell groups={GROUPS}>a page</PanelShell>);
    expect(screen.queryByRole("button", { name: "Search" })).toBeNull();
    fireEvent.keyDown(document.body, { key: "k", metaKey: true });
    expect(dialog()).toBeNull();
  });
});

describe("asking", () => {
  it("waits for a pause, and asks once for what is then in the box", async () => {
    const ask = vi.fn<Ask>((term) => Promise.resolve(found(term)));
    draw(ask);
    fireEvent.click(button());
    type("a");
    await wait(50);
    type("ad");
    await wait(50);
    type("ada ");
    await wait();
    // A space on the way to the next word is the same question.
    type("ada");
    await wait();

    expect(ask.mock.calls).toEqual([["ada"]]);
  });

  it("keeps one request in the air, and sends the last thing typed after it", async () => {
    const settle: ((answer: SearchAnswer) => void)[] = [];
    const ask = vi.fn<Ask>(
      () =>
        new Promise((resolve) => {
          settle.push(resolve);
        }),
    );
    draw(ask);
    fireEvent.click(button());
    type("a");
    await wait();
    type("ad");
    await wait();
    type("ada");
    await wait();
    expect(ask.mock.calls).toEqual([["a"]]);

    await act(async () => {
      settle[0]?.(found("a"));
      await Promise.resolve();
    });
    expect(ask.mock.calls).toEqual([["a"], ["ada"]]);
    // What nobody is looking for any more is not drawn on the way.
    expect(screen.queryByText("a Lovelace")).toBeNull();

    await act(async () => {
      settle[1]?.(found("ada"));
      await Promise.resolve();
    });
    expect(screen.getByText("ada Lovelace")).toBeDefined();
  });

  it("says that it failed, and asks again when somebody types", async () => {
    let up = false;
    draw((term) =>
      up ? Promise.resolve(found(term)) : Promise.reject(new Error("503")),
    );
    fireEvent.click(button());
    type("ada");
    await wait();
    expect(screen.getByRole("status").textContent).toMatch(/could not/i);
    expect(screen.queryAllByRole("option")).toEqual([]);

    up = true;
    type("adal");
    await wait();
    expect(screen.getByText("adal Lovelace")).toBeDefined();
  });
});

describe("what is found", () => {
  it("is under the name of what it is, with a way to the rest", async () => {
    draw();
    fireEvent.click(button());
    type("ada");
    await wait();

    const people = screen.getByRole("group", { name: "People" });
    expect(people.textContent).toContain("ada Lovelace");
    // A column nobody named is headed as the list heads it.
    expect(people.textContent).toContain("Home address");
    expect(people.textContent).toContain("ada@example.com");
    expect(options()).toEqual([
      "/admin/a-page",
      "/admin/people/1",
      "/admin/people/2",
      "/admin/people?search=ada",
    ]);
    expect(screen.getByRole("status").textContent).toMatch(/3 results/);
  });

  it("says when there is nothing, and when a part could not be searched", async () => {
    draw((term) =>
      Promise.resolve(
        term === "zzz"
          ? NOTHING(term)
          : {
              ...NOTHING(term),
              groups: [{ label: "People", results: [], failed: true }],
            },
      ),
    );
    fireEvent.click(button());
    type("zzz");
    await wait();
    expect(screen.getByRole("status").textContent).toMatch(/nothing/i);

    // Not the same thing: "nothing found" would say the record is not there.
    type("ada");
    await wait();
    expect(screen.getByRole("group", { name: "People" }).textContent).toMatch(
      /could not be searched/i,
    );
    expect(screen.getByRole("status").textContent).not.toMatch(/nothing/i);
  });
});

describe("the keyboard", () => {
  it("moves through the results, round both ends, with the focus in the box", async () => {
    draw();
    fireEvent.click(button());
    type("ada");
    await wait();
    expect(marked()).toBe("/admin/a-page");
    expect(box().getAttribute("aria-activedescendant")).toBe(
      screen.getAllByRole("option")[0]?.id,
    );

    press("ArrowDown");
    expect(marked()).toBe("/admin/people/1");
    press("ArrowUp");
    press("ArrowUp");
    expect(marked()).toBe("/admin/people?search=ada");
    press("ArrowDown");
    expect(marked()).toBe("/admin/a-page");
  });

  it("follows the marked one on Enter", async () => {
    const went = followed();
    draw();
    fireEvent.click(button());
    type("ada");
    await wait();
    press("ArrowDown");
    press("Enter");

    expect(went).toEqual(["/admin/people/1"]);
    expect(dialog()).toBeNull();
  });

  it("does not follow what was found for something else", async () => {
    const went = followed();
    draw();
    fireEvent.click(button());
    // The menu is on screen and this is not what was asked for.
    type("a");
    press("Enter");
    await wait();
    type("bob");
    press("Enter");
    // Half of a word being composed, and this Enter accepts it.
    await wait();
    press("Enter", { isComposing: true });

    expect(went).toEqual([]);
  });
});
