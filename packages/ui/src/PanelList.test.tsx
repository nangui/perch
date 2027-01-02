/**
 * @vitest-environment jsdom
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { registerBuiltInColumns, resetColumnRegistry } from "./index.js";
import type { PageRequest, RecordsPage } from "./PanelList.js";
import { PanelList } from "./PanelList.js";

const PAGE: RecordsPage = {
  rows: [
    { id: 1, title: "Ada" },
    { id: 2, title: "Grace" },
  ],
  total: 2,
  page: 1,
  perPage: 25,
  columns: {
    columns: [{ type: "TextColumn", path: "title", label: "Headline", sortable: true }],
    actions: [
      { type: "EditAction", name: "EditAction", trigger: "link", page: "edit" },
    ],
    filters: [],
    headerActions: [{ type: "CreateAction", name: "CreateAction", trigger: "link" }],
    bulkActions: [],
    defaultSort: { path: "title", direction: "asc" },
  },
  // What the server answers with: the order it applied, the table's default
  // when nobody asked for another.
  sort: { path: "title", direction: "asc" },
  recordKey: "id",
  resourcePath: "/admin/posts",
};

/** A page as the server answers when it applied no order at all. */
function unsorted(page: RecordsPage): RecordsPage {
  return Object.fromEntries(
    Object.entries(page).filter(([key]) => key !== "sort"),
  ) as unknown as RecordsPage;
}

beforeEach(() => {
  resetColumnRegistry();
  registerBuiltInColumns();
});

afterEach(cleanup);

/**
 * Opens a row's menu the way a keyboard does, and finds one item in it.
 *
 * A closed `<details>` held every item; a menu draws its items only once it
 * is open, and only one row's at a time.
 */
function rowItem(name: string | RegExp, row = 0): HTMLElement {
  const open = screen.queryByRole("menu");
  if (open !== null) fireEvent.keyDown(open, { key: "Escape" });
  const trigger = screen.getAllByRole("button", { name: "Actions" })[row];
  if (trigger === undefined) throw new Error(`no row menu on row ${String(row)}`);
  fireEvent.keyDown(trigger, { key: "Enter" });
  return screen.getByRole("menuitem", { name });
}

/** Opens what the filters are kept behind. */
function openFilters(): void {
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
}

describe("the list page", () => {
  it("shows the rows it was handed, and how many there are", () => {
    render(<PanelList initial={PAGE} title="Posts" />);

    expect(screen.getByText("Ada")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("2 records");
  });

  it("counts one record without the plural", () => {
    render(<PanelList initial={{ ...PAGE, total: 1 }} title="Posts" />);

    expect(screen.getByRole("status").textContent).toBe("1 record");
  });

  it("marks the order the server says it applied", () => {
    render(<PanelList initial={PAGE} title="Posts" fetchPage={vi.fn()} />);

    expect(screen.getAllByRole("columnheader")[0]?.getAttribute("aria-sort")).toBe(
      "ascending",
    );
  });

  it("marks no order the server did not apply, whatever the table declared", () => {
    // The declaration is the server's to apply. Read here as well, it marked a
    // header as sorted over rows that arrived in the database's own order.
    render(<PanelList initial={unsorted(PAGE)} title="Posts" fetchPage={vi.fn()} />);

    // `none` is what a sortable header says while it is not the order.
    expect(screen.getAllByRole("columnheader")[0]?.getAttribute("aria-sort")).toBe(
      "none",
    );
  });

  it("asks the server to reorder rather than sorting what it holds", async () => {
    // Sorting in the browser would be a second implementation of
    // the ordering, and one that cannot see past the page it holds.
    const fetchPage = vi.fn(() =>
      Promise.resolve({ ...PAGE, rows: [{ id: 2, title: "Grace" }], total: 1 }),
    );
    render(<PanelList initial={PAGE} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: /Headline/ }));

    expect(fetchPage).toHaveBeenCalledWith({
      sort: { path: "title", direction: "desc" },
      page: 1,
      perPage: PAGE.perPage,
    });
    await waitFor(() => {
      expect(screen.queryByText("Ada")).toBeNull();
    });
  });

  it("draws the indicator from the answer, not from what it asked", async () => {
    // The server drops a sort on an undeclared column in silence. Believing the
    // request would leave the header claiming an order nobody applied.
    const fetchPage = vi.fn(() =>
      // No `sort` in the answer: the request was refused.
      Promise.resolve({
        ...unsorted(PAGE),
        columns: {
          columns: PAGE.columns.columns,
          filters: [],
          actions: [],
          headerActions: [],
          bulkActions: [],
        },
      }),
    );
    render(<PanelList initial={PAGE} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: /Headline/ }));

    await waitFor(() => {
      expect(screen.getAllByRole("columnheader")[0]?.getAttribute("aria-sort")).toBe(
        "none",
      );
    });
  });

  it("follows the answer when the server applied a different order", async () => {
    const fetchPage = vi.fn(() =>
      Promise.resolve({ ...PAGE, sort: { path: "title", direction: "desc" as const } }),
    );
    render(<PanelList initial={PAGE} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: /Headline/ }));

    await waitFor(() => {
      expect(screen.getAllByRole("columnheader")[0]?.getAttribute("aria-sort")).toBe(
        "descending",
      );
    });
  });

  it("keeps the rows it has when the server refuses, and says so", async () => {
    // Replacing them with an empty table would read as "there is nothing here".
    const fetchPage = vi.fn(() => Promise.reject(new Error("500")));
    render(<PanelList initial={PAGE} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: /Headline/ }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeTruthy();
    });
    expect(screen.getByText("Ada")).toBeTruthy();
  });

  it("links each row to its own edit page, by the key the server named", () => {
    // Not `id` by convention: the response says which column addresses a row,
    // and a model keyed on `uuid` is addressed by `uuid`.
    render(<PanelList initial={PAGE} title="Posts" />);

    expect(screen.getAllByRole("button", { name: "Actions" })).toHaveLength(2);
    expect(rowItem("Edit", 0).getAttribute("href")).toBe("/admin/posts/1/edit");
    expect(rowItem("Edit", 1).getAttribute("href")).toBe("/admin/posts/2/edit");
  });

  it("keeps the panel's own prefix", () => {
    render(
      <PanelList
        initial={{ ...PAGE, resourcePath: "/api/v1/admin/posts" }}
        title="Posts"
      />,
    );

    expect(rowItem("Edit").getAttribute("href")).toBe("/api/v1/admin/posts/1/edit");
  });

  it("addresses a row by whatever the model calls its key", () => {
    render(
      <PanelList
        initial={{
          ...PAGE,
          recordKey: "uuid",
          rows: [{ uuid: "a-b-c", title: "Ada" }],
        }}
        title="Posts"
      />,
    );

    expect(rowItem("Edit").getAttribute("href")).toBe("/admin/posts/a-b-c/edit");
  });

  it("offers nothing when the server would not vouch for the address", () => {
    // The server withholds `resourcePath` when the root it was built from is not
    // one this origin owns. A client that filled the gap in would undo it.
    const withoutPath: RecordsPage = { ...PAGE };
    delete (withoutPath as { resourcePath?: string }).resourcePath;
    render(<PanelList initial={withoutPath} title="Posts" />);

    expect(screen.queryByRole("link")).toBeNull();
  });

  it("offers nothing on a row the server gave no key for", () => {
    // A dead link is worse than no link.
    render(<PanelList initial={{ ...PAGE, rows: [{ title: "Ada" }] }} title="Posts" />);

    expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
  });

  it("offers a create link above the table, from the same path", () => {
    render(<PanelList initial={PAGE} title="Posts" />);
    const create = screen.getByRole("link", { name: "Create" });

    expect(create.getAttribute("href")).toBe("/admin/posts/create");
    // The page main action, which is what the primary variant is for. It read
    // as one only because a duplicate rule painted every button that colour.
    expect(create.className).toContain("perch-button--primary");
  });

  it("leaves no empty header when every action is skipped", () => {
    render(
      <PanelList
        initial={{
          ...PAGE,
          columns: {
            ...PAGE.columns,
            headerActions: [
              { type: "ImportAction", name: "ImportAction", trigger: "run" },
            ],
          },
        }}
        title="Posts"
      />,
    );

    expect(document.querySelector(".perch-list__actions")).toBeNull();
  });

  it("skips a header action the renderer has no meaning for", () => {
    render(
      <PanelList
        initial={{
          ...PAGE,
          columns: {
            ...PAGE.columns,
            headerActions: [
              { type: "ImportAction", name: "ImportAction", trigger: "run" },
            ],
          },
        }}
        title="Posts"
      />,
    );

    expect(screen.queryByRole("link", { name: /Import/ })).toBeNull();
  });

  it("offers no reordering when nothing can answer it", () => {
    render(<PanelList initial={PAGE} title="Posts" />);

    // The row menus are buttons; a header that sorts would be one too.
    expect(screen.queryByRole("button", { name: /Headline/ })).toBeNull();
  });
});

describe("turning a page", () => {
  /** Three pages of two, so there is a previous and a next to reach. */
  const paged = (page: number): RecordsPage => ({
    ...PAGE,
    total: 6,
    perPage: 2,
    page,
  });

  it("shows no controls when everything fits on one page", () => {
    render(<PanelList initial={PAGE} title="Posts" fetchPage={vi.fn()} />);

    expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("2 records");
  });

  it("says which page of how many, next to the count", () => {
    render(<PanelList initial={paged(2)} title="Posts" fetchPage={vi.fn()} />);

    expect(screen.getByRole("status").textContent).toBe("Page 2 of 3, 6 records");
  });

  it("says it on the line of the controls that change it, before them", () => {
    // A line of its own under the pager read as a caption nobody asked for,
    // and the count is what a reader looks for first.
    const { container } = render(
      <PanelList initial={paged(2)} title="Posts" fetchPage={vi.fn()} />,
    );

    const foot = container.querySelector(".perch-list__foot");
    const pager = screen.getByRole("navigation", { name: "Pagination" });
    expect(foot?.firstElementChild).toBe(screen.getByRole("status"));
    expect(pager.parentElement).toBe(foot);
  });

  it("asks the server for the next page rather than slicing what it holds", async () => {
    // The same reason sorting is a round trip: the client cannot
    // see past the page it was given.
    const fetchPage = vi.fn(() => Promise.resolve(paged(3)));
    render(<PanelList initial={paged(2)} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Page 3 of 3, 6 records");
    });
    expect(fetchPage).toHaveBeenCalledWith({
      page: 3,
      perPage: 2,
      sort: { path: "title", direction: "asc" },
    });
  });

  it("keeps the order it is in while turning", () => {
    // Turning a page in a different order than the one on screen would reorder
    // the table without being asked.
    const fetchPage = vi.fn(() => Promise.resolve(paged(1)));
    render(<PanelList initial={paged(2)} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: "Previous" }));

    expect(fetchPage).toHaveBeenCalledWith({
      page: 1,
      perPage: 2,
      sort: { path: "title", direction: "asc" },
    });
  });

  it("starts over when the order changes", async () => {
    // Page 5 of one order is not page 5 of another.
    const fetchPage = vi.fn(() => Promise.resolve(paged(1)));
    render(<PanelList initial={paged(3)} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: /Headline/ }));

    await waitFor(() => {
      expect(fetchPage).toHaveBeenCalledWith({
        page: 1,
        sort: { path: "title", direction: "desc" },
        perPage: paged(3).perPage,
      });
    });
  });

  it("keeps what the list was narrowed to when the order changes", () => {
    // Asked without them, two part-timers ordered by salary came back as the
    // whole company.
    const fetchPage = vi.fn(() => Promise.resolve(paged(1)));
    render(
      <PanelList
        initial={{ ...paged(3), search: "ada", filters: { status: "draft" } }}
        title="Posts"
        fetchPage={fetchPage}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Headline/ }));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ search: "ada", filters: { status: "draft" }, page: 1 }),
    );
  });

  it("offers no way off either end", () => {
    const { unmount } = render(
      <PanelList initial={paged(1)} title="Posts" fetchPage={vi.fn()} />,
    );
    expect(
      screen.getByRole("button", { name: "Previous" }).getAttribute("aria-disabled"),
    ).toBe("true");
    unmount();

    render(<PanelList initial={paged(3)} title="Posts" fetchPage={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: "Next" }).getAttribute("aria-disabled"),
    ).toBe("true");
  });

  it("shows the page the server served, not the one that was clicked", async () => {
    // The server caps the paging depth, so what comes back is not always what
    // was asked for. A counter advanced locally would disagree with the rows.
    const fetchPage = vi.fn(() => Promise.resolve(paged(2)));
    render(<PanelList initial={paged(2)} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Page 2 of 3, 6 records");
    });
  });

  it("ignores an answer overtaken by a later one", async () => {
    // Click Next, then Previous, and let the first answer arrive last. Without
    // a guard the stale page wins and the reader is somewhere they left. This
    // is the ordering bug the form transport solves with sequence numbers; the
    // list had no equivalent.
    const answers: ((value: RecordsPage) => void)[] = [];
    const fetchPage = vi.fn(
      () => new Promise<RecordsPage>((resolve) => answers.push(resolve)),
    );
    render(<PanelList initial={paged(2)} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));

    // Out of order on purpose: the newer request answers first.
    answers[1]?.(paged(1));
    answers[0]?.(paged(3));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Page 1 of 3, 6 records");
    });
  });

  it("does not raise an alarm about a request nobody is waiting on", async () => {
    // Next fails, Previous succeeds, and the refusal lands last. Without the
    // same guard the answers get, the page that loaded fine wears an alert.
    const outcomes: { resolve: (v: RecordsPage) => void; reject: () => void }[] = [];
    const fetchPage = vi.fn(
      () =>
        new Promise<RecordsPage>((resolve, reject) => {
          outcomes.push({
            resolve,
            reject: () => {
              reject(new Error("500"));
            },
          });
        }),
    );
    render(<PanelList initial={paged(2)} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));

    outcomes[1]?.resolve(paged(1));
    outcomes[0]?.reject();

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Page 1 of 3, 6 records");
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says the same thing whichever round trip failed", async () => {
    // The message covers both now. "Could not reorder" read as a lie the first
    // time a page failed to turn.
    const fetchPage = vi.fn(() => Promise.reject(new Error("500")));
    render(<PanelList initial={paged(2)} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).not.toContain("reorder");
    });
    expect(screen.getByText("Ada")).toBeTruthy();
  });

  it("keeps a control with nowhere to go in the tab order", () => {
    // `disabled` takes an element out of the tab order, and a browser drops the
    // focus it was holding to the body — so a keyboard reader who pressed Next
    // to the last page is left nowhere, and the next Tab starts again from the
    // top of the document.
    //
    // The focus itself is not asserted here: jsdom does not move it on disable,
    // measured, so that test passes whichever way this is written. What is
    // asserted is the mechanism that avoids the question — the control stays a
    // real, focusable button and says it is unavailable.
    render(<PanelList initial={paged(3)} title="Posts" fetchPage={vi.fn()} />);
    const next = screen.getByRole("button", { name: "Next" });

    // The semantics say unavailable; the property that would remove it from the
    // tab order is the one that must stay off.
    expect(next.getAttribute("aria-disabled")).toBe("true");
    expect(next).toHaveProperty("disabled", false);
    // And the stylesheet's own hook, or it looks as pressable as a live one.
    expect(next.getAttribute("data-disabled")).toBe("true");
  });

  it("does nothing when a control with nowhere to go is pressed anyway", () => {
    // It stays focusable, so it stays pressable. What it must not do is ask.
    const fetchPage = vi.fn(() => Promise.resolve(paged(3)));
    render(<PanelList initial={paged(3)} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(fetchPage).not.toHaveBeenCalled();
  });

  it("keeps the page size it was given while turning", () => {
    // An address can carry `perPage`, and the server honours it. Asking for the
    // next page without repeating it gets the default back, and then the
    // address says one size while the table shows another.
    const fetchPage = vi.fn(() => Promise.resolve(paged(3)));
    render(<PanelList initial={paged(2)} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(fetchPage).toHaveBeenCalledWith({
      page: 3,
      perPage: 2,
      sort: { path: "title", direction: "asc" },
    });
  });

  it("cannot be turned at all when nothing fetches", () => {
    render(<PanelList initial={paged(2)} title="Posts" />);

    expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();
  });
});

describe("searching", () => {
  /** A table whose columns declare a search reaches something. */
  const searchable = (over: Partial<RecordsPage> = {}): RecordsPage => ({
    ...PAGE,
    columns: { ...PAGE.columns, searchable: true },
    ...over,
  });

  it("offers nothing when a search reaches nothing", () => {
    // The server says whether one does. A box that filters nothing is a
    // promise the panel cannot keep.
    render(<PanelList initial={PAGE} title="Posts" fetchPage={vi.fn()} />);

    expect(screen.queryByRole("search")).toBeNull();
  });

  it("offers nothing when nothing can answer it", () => {
    render(<PanelList initial={searchable()} title="Posts" />);

    expect(screen.queryByRole("search")).toBeNull();
  });

  it("asks the server rather than filtering what it holds", () => {
    // Again: the rows on screen are one page of many, so filtering
    // them here would search the page instead of the table.
    const fetchPage = vi.fn(() => Promise.resolve(searchable()));
    render(<PanelList initial={searchable()} title="Posts" fetchPage={fetchPage} />);

    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "ada" } });
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith({
      search: "ada",
      page: 1,
      perPage: 25,
      sort: { path: "title", direction: "asc" },
    });
  });

  describe("without being told to", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const type = (value: string): void => {
      fireEvent.change(screen.getByLabelText("Search"), { target: { value } });
    };
    const wait = async (ms: number): Promise<void> => {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });
    };
    const box = (): string => screen.getByLabelText<HTMLInputElement>("Search").value;
    /** Answers the term it was asked, the way the server names it back. */
    const echo = () =>
      vi.fn(({ search }: PageRequest) =>
        Promise.resolve(searchable(search === undefined ? {} : { search })),
      );

    it("asks once the reader stops typing, and once", async () => {
      const fetchPage = echo();
      render(<PanelList initial={searchable()} title="Posts" fetchPage={fetchPage} />);

      type("a");
      await wait(200);
      type("ada");
      await wait(399);
      expect(fetchPage).not.toHaveBeenCalled();

      await wait(1000);
      expect(fetchPage).toHaveBeenCalledTimes(1);
      expect(fetchPage).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, search: "ada" }),
      );
    });

    it("says nothing on arrival, whatever the address was searching", async () => {
      const fetchPage = echo();
      render(
        <PanelList
          initial={searchable({ search: "ada" })}
          title="Posts"
          fetchPage={fetchPage}
        />,
      );

      await wait(1000);
      expect(fetchPage).not.toHaveBeenCalled();
    });

    it("does not ask again for what Enter already asked", async () => {
      const fetchPage = echo();
      render(<PanelList initial={searchable()} title="Posts" fetchPage={fetchPage} />);

      type("ada");
      fireEvent.submit(screen.getByRole("search"));
      await wait(1000);

      expect(fetchPage).toHaveBeenCalledTimes(1);
    });

    it("puts every row back when the box is emptied", async () => {
      const fetchPage = echo();
      render(
        <PanelList
          initial={searchable({ search: "ada" })}
          title="Posts"
          fetchPage={fetchPage}
        />,
      );

      type("");
      await wait(1000);

      expect(fetchPage).toHaveBeenCalledTimes(1);
      expect(fetchPage.mock.calls[0]?.[0]).not.toHaveProperty("search");
    });

    it("leaves alone what was typed while an answer was on its way", async () => {
      // The answer names "ada" and the reader has gone on to "ada l". Following
      // it would take letters out from under their fingers.
      const answers: (() => void)[] = [];
      const fetchPage = vi.fn(
        ({ search }: PageRequest) =>
          new Promise<RecordsPage>((resolve) => {
            answers.push(() => {
              resolve(searchable({ search: search ?? "" }));
            });
          }),
      );
      render(<PanelList initial={searchable()} title="Posts" fetchPage={fetchPage} />);

      type("ada ");
      await wait(400);
      type("ada l");
      answers[0]?.();
      await wait(0);
      expect(box()).toBe("ada l");

      await wait(400);
      expect(fetchPage).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "ada l" }),
      );
    });

    it("follows a term the server changed, and does not argue with it", async () => {
      const fetchPage = vi.fn(() => Promise.resolve(searchable({ search: "ad" })));
      render(<PanelList initial={searchable()} title="Posts" fetchPage={fetchPage} />);

      type("adamant");
      await wait(3000);

      expect(box()).toBe("ad");
      expect(fetchPage).toHaveBeenCalledTimes(1);
    });

    it("still asks when a sort went out over it", async () => {
      // The sort is asked with the term on screen, so it takes the place of the
      // search and answers without it.
      const fetchPage = echo();
      render(<PanelList initial={searchable()} title="Posts" fetchPage={fetchPage} />);

      type("ada");
      fireEvent.submit(screen.getByRole("search"));
      fireEvent.click(screen.getByRole("button", { name: /Headline/ }));
      await wait(1000);

      expect(box()).toBe("ada");
      expect(fetchPage).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "ada" }),
      );
    });

    it("does not ask again by itself after a failure", async () => {
      const fetchPage = vi.fn(() => Promise.reject(new Error("offline")));
      render(<PanelList initial={searchable()} title="Posts" fetchPage={fetchPage} />);

      type("ada");
      await wait(5000);

      expect(fetchPage).toHaveBeenCalledTimes(1);
    });
  });

  it("starts over on a new term", () => {
    // Page 5 of one result set is not page 5 of another.
    const fetchPage = vi.fn(() => Promise.resolve(searchable()));
    render(
      <PanelList
        initial={searchable({ total: 6, perPage: 2, page: 3 })}
        title="Posts"
        fetchPage={fetchPage}
      />,
    );

    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "ada" } });
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, search: "ada" }),
    );
  });

  it("keeps the term while turning a page", () => {
    const fetchPage = vi.fn(() => Promise.resolve(searchable()));
    render(
      <PanelList
        initial={searchable({ total: 6, perPage: 2, page: 1, search: "ada" })}
        title="Posts"
        fetchPage={fetchPage}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, search: "ada" }),
    );
  });

  it("shows the term the server searched for, not the one that was typed", async () => {
    // The term is capped and can be dropped. A box showing what was typed over
    // results that ignored it is the client inventing a state.
    const fetchPage = vi.fn(() => Promise.resolve(searchable({ search: "ad" })));
    render(<PanelList initial={searchable()} title="Posts" fetchPage={fetchPage} />);

    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "adaaa" } });
    fireEvent.submit(screen.getByRole("search"));

    await waitFor(() => {
      expect(screen.getByLabelText("Search")).toHaveProperty("value", "ad");
    });
  });

  it("keeps the focus in the box it was searched from", async () => {
    // Resetting the field by changing its `key` remounts it, and a remounted
    // element takes the focus with it — the reader ends up on the body, having
    // just used the one control they were told to use.
    const fetchPage = vi.fn(() => Promise.resolve(searchable({ search: "ada" })));
    render(<PanelList initial={searchable()} title="Posts" fetchPage={fetchPage} />);

    const box = screen.getByLabelText("Search");
    box.focus();
    fireEvent.change(box, { target: { value: "ada" } });
    fireEvent.submit(screen.getByRole("search"));

    await waitFor(() => {
      expect(screen.getByLabelText("Search")).toHaveProperty("value", "ada");
    });
    expect(document.activeElement).toBe(screen.getByLabelText("Search"));
  });

  it("sends an emptied box as no search at all", () => {
    const fetchPage = vi.fn(() => Promise.resolve(searchable()));
    render(
      <PanelList
        initial={searchable({ search: "ada" })}
        title="Posts"
        fetchPage={fetchPage}
      />,
    );

    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "  " } });
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.not.objectContaining({ search: expect.anything() }),
    );
  });
});

describe("narrowing by a filter", () => {
  /** A table declaring one filter, and no search. */
  const filtered = (over: Partial<RecordsPage> = {}): RecordsPage => ({
    ...PAGE,
    columns: {
      ...PAGE.columns,
      filters: [{ type: "TextFilter", name: "headline", label: "Headline" }],
    },
    ...over,
  });

  it("offers nothing when a table declares neither a filter nor a search", () => {
    render(<PanelList initial={PAGE} title="Posts" fetchPage={vi.fn()} />);

    expect(screen.queryByRole("search")).toBeNull();
  });

  it("names the region for what it does, not for a control inside it", () => {
    // An unnamed landmark is announced as "search" among however many others a
    // panel grows, and naming it after its box left two things answering to
    // "Search".
    render(<PanelList initial={filtered()} title="Posts" fetchPage={vi.fn()} />);
    openFilters();

    expect(screen.getByRole("search", { name: "Narrow the list" })).toBeTruthy();
  });

  it("draws a control per declared filter, by the label it was given", () => {
    render(<PanelList initial={filtered()} title="Posts" fetchPage={vi.fn()} />);
    openFilters();

    expect(screen.getByLabelText("Headline")).toBeTruthy();
    // No search declared, so no search box beside it.
    expect(screen.queryByLabelText("Search")).toBeNull();
  });

  it("reads an unlabelled filter's name as a heading", () => {
    // Shown verbatim, `jobTitle` sat beside a box called "Search". Tracked
    // capitals hid it, which is why nothing noticed until they went.
    const page = filtered({
      columns: {
        ...PAGE.columns,
        filters: [{ type: "TextFilter", name: "jobTitle" }],
      },
    });
    render(<PanelList initial={page} title="Posts" fetchPage={vi.fn()} />);
    openFilters();

    expect(screen.getByLabelText("Job title")).toBeTruthy();
  });

  it("sends the value under the name the server named", () => {
    const fetchPage = vi.fn(() => Promise.resolve(filtered()));
    render(<PanelList initial={filtered()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    fireEvent.change(screen.getByLabelText("Headline"), { target: { value: "ada" } });
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { headline: "ada" }, page: 1 }),
    );
  });

  it("sends a blank control as no filter at all", () => {
    const fetchPage = vi.fn(() => Promise.resolve(filtered()));
    render(<PanelList initial={filtered()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    fireEvent.change(screen.getByLabelText("Headline"), { target: { value: "  " } });
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.not.objectContaining({ filters: expect.anything() }),
    );
  });

  it("keeps the filters while turning a page", () => {
    const fetchPage = vi.fn(() => Promise.resolve(filtered()));
    render(
      <PanelList
        initial={filtered({
          total: 6,
          perPage: 2,
          page: 1,
          filters: { headline: "ada" },
        })}
        title="Posts"
        fetchPage={fetchPage}
      />,
    );
    openFilters();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, filters: { headline: "ada" } }),
    );
  });

  it("shows what the server applied, not what was entered", async () => {
    // A filter the server declined — an undeclared name, a value it capped —
    // must not stay in the box as though it were working.
    const fetchPage = vi.fn(() =>
      Promise.resolve(filtered({ filters: { headline: "ad" } })),
    );
    render(<PanelList initial={filtered()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    fireEvent.change(screen.getByLabelText("Headline"), { target: { value: "adaaa" } });
    fireEvent.submit(screen.getByRole("search"));

    await screen.findByText("Headline: ad");
    openFilters();
    expect(screen.getByLabelText("Headline")).toHaveProperty("value", "ad");
  });

  it("empties a control the server dropped entirely", async () => {
    const fetchPage = vi.fn(() => Promise.resolve(filtered()));
    render(
      <PanelList
        initial={filtered({ filters: { headline: "ada" } })}
        title="Posts"
        fetchPage={fetchPage}
      />,
    );
    openFilters();

    fireEvent.submit(screen.getByRole("search"));

    await waitFor(() => {
      expect(screen.queryByText("Headline: ada")).toBeNull();
    });
    openFilters();
    expect(screen.getByLabelText("Headline")).toHaveProperty("value", "");
  });

  it("gives the focus back to the button the filters are behind", async () => {
    const fetchPage = vi.fn(() =>
      Promise.resolve(filtered({ filters: { headline: "ada" } })),
    );
    render(<PanelList initial={filtered()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    const box = screen.getByLabelText("Headline");
    box.focus();
    fireEvent.change(box, { target: { value: "ada" } });
    fireEvent.submit(screen.getByRole("search"));

    // The panel shuts on Apply, and what was focused in it goes with it.
    await screen.findByText("Headline: ada");
    expect(screen.queryByLabelText("Headline")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: /^Filters/ }),
    );
  });

  it("skips a filter type the renderer has no meaning for", () => {
    // The same rule the actions follow: draw what is understood, skip the rest.
    render(
      <PanelList
        initial={filtered({
          columns: {
            ...PAGE.columns,
            filters: [{ type: "SelectFilter", name: "status" }],
          },
        })}
        title="Posts"
        fetchPage={vi.fn()}
      />,
    );

    expect(screen.queryByLabelText("status")).toBeNull();
  });
});

describe("narrowing by a range of dates", () => {
  /** A table declaring one range and nothing else. */
  const ranged = (over: Partial<RecordsPage> = {}): RecordsPage => ({
    ...PAGE,
    columns: {
      ...PAGE.columns,
      filters: [{ type: "DateRangeFilter", name: "createdAt", label: "Created" }],
    },
    ...over,
  });

  it("draws two boxes under one name, each named for a screen reader", () => {
    // A row of date boxes all reading "Created" is a row a screen reader cannot
    // tell apart, and one that reads nothing at all is worse.
    render(<PanelList initial={ranged()} title="Posts" fetchPage={vi.fn()} />);
    openFilters();

    expect(screen.getByRole("group", { name: "Created" })).toBeTruthy();
    expect(screen.getByLabelText("Created from")).toBeTruthy();
    expect(screen.getByLabelText("Created to")).toBeTruthy();
  });

  it("sends both ends as one value, under one name", () => {
    // One parameter, so a narrowed page is still one link a reader can send.
    const fetchPage = vi.fn(() => Promise.resolve(ranged()));
    render(<PanelList initial={ranged()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    fireEvent.change(screen.getByLabelText("Created from"), {
      target: { value: "2026-01-01" },
    });
    fireEvent.change(screen.getByLabelText("Created to"), {
      target: { value: "2026-06-30" },
    });
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { createdAt: "2026-01-01..2026-06-30" } }),
    );
  });

  it("sends one end as a range with the other left open", () => {
    const fetchPage = vi.fn(() => Promise.resolve(ranged()));
    render(<PanelList initial={ranged()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    fireEvent.change(screen.getByLabelText("Created from"), {
      target: { value: "2026-01-01" },
    });
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { createdAt: "2026-01-01.." } }),
    );
  });

  it("sends both boxes emptied as no filter at all", () => {
    // Otherwise `..` crosses the wire and the control cannot be put back.
    const fetchPage = vi.fn(() => Promise.resolve(ranged()));
    render(<PanelList initial={ranged()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    const from = screen.getByLabelText("Created from");
    fireEvent.change(from, { target: { value: "2026-01-01" } });
    fireEvent.change(from, { target: { value: "" } });
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.not.objectContaining({ filters: expect.anything() }),
    );
  });

  it("shows the range the server applied, split back into its two ends", () => {
    // What comes back names what was applied. A control drawn from the value
    // the reader typed rather than the one that was honoured would keep a
    // refused range on screen as though it had worked.
    render(
      <PanelList
        initial={ranged({ filters: { createdAt: "2026-01-01..2026-06-30" } })}
        title="Posts"
        fetchPage={vi.fn()}
      />,
    );
    openFilters();

    expect(screen.getByLabelText<HTMLInputElement>("Created from").value).toBe(
      "2026-01-01",
    );
    expect(screen.getByLabelText<HTMLInputElement>("Created to").value).toBe(
      "2026-06-30",
    );
  });

  it("bounds neither box by the other, so the bar always applies", () => {
    // `min` and `max` between the two ends made both boxes invalid the moment
    // a reader picked the far end first — and the bar is one form, so the
    // browser refused to submit it and the search box and every other filter
    // stopped working with it.
    const fetchPage = vi.fn(() => Promise.resolve(ranged()));
    render(<PanelList initial={ranged()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    const from = screen.getByLabelText("Created from");
    const to = screen.getByLabelText("Created to");
    fireEvent.change(from, { target: { value: "2026-06-30" } });
    fireEvent.change(to, { target: { value: "2026-01-01" } });

    expect(from.hasAttribute("max")).toBe(false);
    expect(to.hasAttribute("min")).toBe(false);

    fireEvent.submit(screen.getByRole("search"));
    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { createdAt: "2026-06-30..2026-01-01" } }),
    );
  });

  it("leaves out an end no box can hold, rather than claiming it", () => {
    // A hand-edited link. A date input silently blanks a value it refuses, so
    // without this the reader saw an empty box while the address bar and the
    // state behind it both still said 30 February.
    const fetchPage = vi.fn(() => Promise.resolve(ranged()));
    render(
      <PanelList
        initial={ranged({ filters: { createdAt: "not-a-day..2026-06-30" } })}
        title="Posts"
        fetchPage={fetchPage}
      />,
    );
    openFilters();

    expect(screen.getByLabelText<HTMLInputElement>("Created from").value).toBe("");
    expect(screen.getByLabelText<HTMLInputElement>("Created to").value).toBe(
      "2026-06-30",
    );

    fireEvent.change(screen.getByLabelText("Created to"), {
      target: { value: "2026-07-31" },
    });
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { createdAt: "..2026-07-31" } }),
    );
  });
});

describe("narrowing by a range of numbers", () => {
  const ranged = (over: Partial<RecordsPage> = {}): RecordsPage => ({
    ...PAGE,
    columns: {
      ...PAGE.columns,
      filters: [{ type: "NumberRangeFilter", name: "price", label: "Price" }],
    },
    ...over,
  });

  it("draws two boxes under one name, each named for a screen reader", () => {
    render(<PanelList initial={ranged()} title="Posts" fetchPage={vi.fn()} />);
    openFilters();

    expect(screen.getByRole("group", { name: "Price" })).toBeTruthy();
    expect(screen.getByLabelText("Price from")).toBeTruthy();
    expect(screen.getByLabelText("Price to")).toBeTruthy();
  });

  it("asks for a numeric keypad without asking for a number input", () => {
    // A number input brings spinners, silent locale parsing and a scroll-wheel
    // trap — and it holds `1e` as an empty value it calls bad input, which
    // makes it invalid. One invalid box in this form stops every filter in it.
    render(<PanelList initial={ranged()} title="Posts" fetchPage={vi.fn()} />);
    openFilters();

    for (const name of ["Price from", "Price to"]) {
      const box = screen.getByLabelText(name);
      expect(box.getAttribute("type")).toBe("text");
      expect(box.getAttribute("inputmode")).toBe("decimal");
    }
  });

  it("sends both ends as one value, under one name", () => {
    const fetchPage = vi.fn(() => Promise.resolve(ranged()));
    render(<PanelList initial={ranged()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    fireEvent.change(screen.getByLabelText("Price from"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Price to"), { target: { value: "20" } });
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { price: "10..20" } }),
    );
  });

  it("sends both boxes emptied as no filter at all", () => {
    const fetchPage = vi.fn(() => Promise.resolve(ranged()));
    render(<PanelList initial={ranged()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    const from = screen.getByLabelText("Price from");
    fireEvent.change(from, { target: { value: "10" } });
    fireEvent.change(from, { target: { value: "" } });
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.not.objectContaining({ filters: expect.anything() }),
    );
  });

  it("leaves out an end no box can hold, rather than claiming it", () => {
    render(
      <PanelList
        initial={ranged({ filters: { price: "1e3..20" } })}
        title="Posts"
        fetchPage={vi.fn()}
      />,
    );
    openFilters();

    expect(screen.getByLabelText<HTMLInputElement>("Price from").value).toBe("");
    expect(screen.getByLabelText<HTMLInputElement>("Price to").value).toBe("20");
  });

  it("lets a decimal and a negative be typed, a character at a time", () => {
    // The boxes used to be tidied on every render, so a half-typed value was
    // erased as it was written: `1.` is not a number yet and `-` is not yet
    // anything, which made `1.5` come out as `15` and `-4` as `4`. Both are
    // values the server accepts.
    const fetchPage = vi.fn(() => Promise.resolve(ranged()));
    render(<PanelList initial={ranged()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    const from = screen.getByLabelText<HTMLInputElement>("Price from");
    for (const so_far of ["1", "1.", "1.5"]) {
      fireEvent.change(from, { target: { value: so_far } });
      expect(from.value).toBe(so_far);
    }

    const to = screen.getByLabelText<HTMLInputElement>("Price to");
    for (const so_far of ["-", "-4"]) {
      fireEvent.change(to, { target: { value: so_far } });
      expect(to.value).toBe(so_far);
    }

    fireEvent.submit(screen.getByRole("search"));
    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { price: "1.5..-4" } }),
    );
  });

  it("holds a decimal and a number below nothing", () => {
    render(
      <PanelList
        initial={ranged({ filters: { price: "-40..2.75" } })}
        title="Posts"
        fetchPage={vi.fn()}
      />,
    );
    openFilters();

    expect(screen.getByLabelText<HTMLInputElement>("Price from").value).toBe("-40");
    expect(screen.getByLabelText<HTMLInputElement>("Price to").value).toBe("2.75");
  });
});

describe("narrowing by a choice", () => {
  // What Radix asks of an element and jsdom does not draw.
  beforeAll(() => {
    const element = Element.prototype as unknown as Record<string, unknown>;
    element["hasPointerCapture"] = () => false;
    element["setPointerCapture"] = () => undefined;
    element["releasePointerCapture"] = () => undefined;
    element["scrollIntoView"] = () => undefined;
  });

  const status = (): HTMLElement => screen.getByRole("combobox", { name: "Status" });

  /** Opens the list and picks one, the way a reader does. */
  const pick = (label: string): void => {
    fireEvent.click(status());
    fireEvent.click(screen.getByRole("option", { name: label }));
  };

  const chooser = (over: Partial<RecordsPage> = {}): RecordsPage => ({
    ...PAGE,
    columns: {
      ...PAGE.columns,
      filters: [
        {
          type: "SelectFilter",
          name: "status",
          label: "Status",
          options: [
            { value: "draft", label: "Draft" },
            { value: "published", label: "Published" },
          ],
        },
      ],
    },
    ...over,
  });

  it("draws the choices the server declared, and no others", () => {
    render(<PanelList initial={chooser()} title="Posts" fetchPage={vi.fn()} />);
    openFilters();
    fireEvent.click(status());

    expect(
      screen.getAllByRole("option").map((one) => one.textContent.replace("✓", "")),
    ).toEqual(["Any", "Draft", "Published"]);
  });

  it("offers a way back to no choice at all", () => {
    // Without it a filter can be set and never unset, and the reader is stuck
    // with a narrower table than they asked for.
    const fetchPage = vi.fn(() => Promise.resolve(chooser()));
    render(
      <PanelList
        initial={chooser({ filters: { status: "draft" } })}
        title="Posts"
        fetchPage={fetchPage}
      />,
    );
    openFilters();

    expect(status().textContent).toBe("Draft");
    pick("Any");
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.not.objectContaining({ filters: expect.anything() }),
    );
  });

  it("sends the value it was given, which the server turns back", () => {
    const fetchPage = vi.fn(() => Promise.resolve(chooser()));
    render(<PanelList initial={chooser()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    pick("Draft");
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { status: "draft" } }),
    );
  });

  it("shows the choice the server applied", async () => {
    const fetchPage = vi.fn(() =>
      Promise.resolve(chooser({ filters: { status: "published" } })),
    );
    render(<PanelList initial={chooser()} title="Posts" fetchPage={fetchPage} />);
    openFilters();

    pick("Draft");
    fireEvent.submit(screen.getByRole("search"));

    await screen.findByText("Status: Published");
    openFilters();
    expect(status().textContent).toBe("Published");
  });

  it("draws nothing for a select the server sent no choices for", () => {
    render(
      <PanelList
        initial={chooser({
          columns: {
            ...PAGE.columns,
            filters: [
              { type: "SelectFilter", name: "status", label: "Status", options: [] },
            ],
          },
        })}
        title="Posts"
        fetchPage={vi.fn()}
      />,
    );

    expect(screen.queryByRole("combobox", { name: "Status" })).toBeNull();
  });
});

describe("the controls that narrow a list", () => {
  const narrowed: RecordsPage = {
    ...PAGE,
    columns: {
      ...PAGE.columns,
      searchable: true,
      filters: [
        {
          type: "SelectFilter",
          name: "country",
          label: "Country",
          options: [{ value: "fr", label: "France" }],
        },
        {
          type: "SelectFilter",
          name: "role",
          label: "Role",
          options: [{ value: "lead", label: "Lead" }],
        },
      ],
    },
  };

  it("each carry their name where a reader can see it", () => {
    // Measured on screen before this: three boxes reading "Any", side by side,
    // with nothing to say which was which unless you read the page by ear.
    render(<PanelList initial={narrowed} title="People" fetchPage={vi.fn()} />);
    openFilters();

    expect(screen.getByText("Country")).toBeTruthy();
    expect(screen.getByText("Role")).toBeTruthy();
    expect(screen.getByText("Search")).toBeTruthy();
  });

  it("are still named for a reader who is not looking at them", () => {
    render(<PanelList initial={narrowed} title="People" fetchPage={vi.fn()} />);
    openFilters();

    expect(screen.getByRole("combobox", { name: "Country" })).toBeTruthy();
    expect(screen.getByRole("searchbox", { name: "Search" })).toBeTruthy();
  });

  it("falls back to the name, read as a heading, where a filter declared no label", () => {
    render(
      <PanelList
        initial={{
          ...narrowed,
          columns: {
            ...narrowed.columns,
            filters: [{ type: "TextFilter", name: "email" }],
          },
        }}
        title="People"
        fetchPage={vi.fn()}
      />,
    );
    openFilters();

    expect(screen.getByRole("textbox", { name: "Email" })).toBeTruthy();
  });
});

describe("a table with nothing to show", () => {
  const listed = (empty?: RecordsPage["columns"]["empty"]) =>
    render(
      <PanelList
        initial={{
          ...PAGE,
          rows: [],
          total: 0,
          columns: { ...PAGE.columns, ...(empty === undefined ? {} : { empty }) },
        }}
        title="People"
      />,
    ).container;

  it("says so in the plainest words it has, where nothing was declared", () => {
    expect(listed().textContent).toContain("Nothing to show.");
  });

  it("says why, and what to do about it, where something was", () => {
    // The difference between an empty page and a page that looks broken.
    const container = listed({
      heading: "No people yet",
      description: "Add the first one to get started.",
      icon: "users",
    });

    expect(screen.getByText("No people yet")).toBeTruthy();
    expect(screen.getByText("Add the first one to get started.")).toBeTruthy();
    // The shape its name stands for, not the name and not a character.
    const mark = container.querySelector(".perch-table__empty-icon");
    expect(mark?.tagName.toLowerCase()).toBe("svg");
    expect(mark?.textContent).toBe("");
  });

  it("hides the mark beside the words from a reader who has the words", () => {
    const container = listed({ heading: "No people yet", icon: "users" });

    expect(
      container.querySelector(".perch-table__empty-icon")?.getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("draws only what was declared, not empty lines for the rest", () => {
    const container = listed({ heading: "No people yet" });

    expect(container.querySelectorAll(".perch-table__empty p")).toHaveLength(1);
    expect(container.querySelector(".perch-table__empty-icon")).toBeNull();
  });
});

describe("the toolbar over a list", () => {
  const narrowed = (over: Partial<RecordsPage> = {}): RecordsPage => ({
    ...PAGE,
    columns: {
      ...PAGE.columns,
      searchable: true,
      filters: [
        {
          type: "SelectFilter",
          name: "status",
          label: "Status",
          options: [{ value: "draft", label: "Draft" }],
        },
        { type: "NumberRangeFilter", name: "price", label: "Price" },
        { type: "TextFilter", name: "headline", label: "Headline" },
      ],
    },
    ...over,
  });
  const applied = narrowed({
    search: "ada",
    filters: { status: "draft", price: "10..", headline: "gra" },
  });

  it("keeps the filters behind one button until they are asked for", () => {
    render(<PanelList initial={narrowed()} title="Posts" fetchPage={vi.fn()} />);

    expect(screen.queryByLabelText("Headline")).toBeNull();
    openFilters();
    expect(screen.getByLabelText("Headline")).toBeTruthy();
  });

  it("says how many are at work, on the button that hides them", () => {
    render(<PanelList initial={applied} title="Posts" fetchPage={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Filters, 3 applied" })).toBeTruthy();
  });

  it("offers no filter button where only a search was declared", () => {
    const page = narrowed({
      columns: { ...PAGE.columns, searchable: true },
    });
    render(<PanelList initial={page} title="Posts" fetchPage={vi.fn()} />);

    expect(screen.queryByRole("button", { name: /^Filters/ })).toBeNull();
    expect(screen.getByRole("searchbox", { name: "Search" })).toBeTruthy();
  });

  it("runs the search from a button as well as from Enter", () => {
    const fetchPage = vi.fn(() => Promise.resolve(narrowed()));
    render(<PanelList initial={narrowed()} title="Posts" fetchPage={fetchPage} />);

    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "ada" } });
    fireEvent.click(screen.getByRole("button", { name: "Run the search" }));

    expect(fetchPage).toHaveBeenCalledWith(expect.objectContaining({ search: "ada" }));
  });

  it("names each filter at work in the words a reader chose it by", () => {
    render(<PanelList initial={applied} title="Posts" fetchPage={vi.fn()} />);

    const said = screen.getByRole("list", { name: "Filters applied" });
    expect(
      [...said.querySelectorAll(".perch-list__chip-text")].map(
        (one) => one.textContent,
      ),
    ).toEqual(["Status: Draft", "Price: from 10", "Headline: gra"]);
  });

  it("takes one off and keeps the others and the search", () => {
    const fetchPage = vi.fn(() => Promise.resolve(narrowed()));
    render(<PanelList initial={applied} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: "Remove filter: Price" }));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({
        search: "ada",
        filters: { status: "draft", headline: "gra" },
        page: 1,
      }),
    );
    // The button pressed is about to go, and the focus with it.
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: /^Filters/ }),
    );
  });

  it("takes them all off at once and keeps the search", () => {
    const fetchPage = vi.fn(() => Promise.resolve(narrowed()));
    render(<PanelList initial={applied} title="Posts" fetchPage={fetchPage} />);

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.objectContaining({ search: "ada", page: 1 }),
    );
    expect(fetchPage).toHaveBeenCalledWith(
      expect.not.objectContaining({ filters: expect.anything() }),
    );
  });

  it("counts a filter with a form of its own once, by its own names", () => {
    const page = narrowed({
      columns: {
        ...PAGE.columns,
        filters: [
          {
            type: "SchemaFilter",
            name: "last",
            label: "Last name",
            narrows: true,
            schema: {
              id: "s",
              type: "Schema",
              children: [
                { id: "a", type: "TextInput", path: "term", label: "Term" },
                {
                  id: "b",
                  type: "Select",
                  path: "how",
                  label: "Read as",
                  options: [{ value: "contains", label: "Contains" }],
                },
              ],
            },
          },
        ],
      },
      // As an address may carry them, which is not the order they are drawn in.
      filters: { "last.how": "contains", "last.term": "hop" },
    });
    const fetchPage = vi.fn(() => Promise.resolve(page));
    render(<PanelList initial={page} title="Posts" fetchPage={fetchPage} />);

    expect(screen.getByRole("button", { name: "Filters, 1 applied" })).toBeTruthy();
    expect(screen.getByText("Last name: hop, Contains")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove filter: Last name" }));
    expect(fetchPage).toHaveBeenCalledWith(
      expect.not.objectContaining({ filters: expect.anything() }),
    );
  });

  it("counts no filter that only holds its own defaults", () => {
    const page = narrowed({
      columns: {
        ...PAGE.columns,
        filters: [
          {
            type: "SchemaFilter",
            name: "last",
            schema: {
              id: "s",
              type: "Schema",
              children: [{ id: "b", type: "TextInput", path: "how" }],
            },
          },
        ],
      },
      filters: { "last.how": "contains" },
    });
    render(<PanelList initial={page} title="Posts" fetchPage={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Filters" })).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Filters applied" })).toBeNull();
  });

  it("forgets what was entered and never applied", () => {
    // Left in the closed panel, it would be sent by the next search, by a
    // reader who had walked away from it.
    const fetchPage = vi.fn(() => Promise.resolve(narrowed()));
    render(<PanelList initial={narrowed()} title="Posts" fetchPage={fetchPage} />);

    openFilters();
    fireEvent.change(screen.getByLabelText("Headline"), { target: { value: "x" } });
    openFilters();
    fireEvent.submit(screen.getByRole("search"));

    expect(fetchPage).toHaveBeenCalledWith(
      expect.not.objectContaining({ filters: expect.anything() }),
    );
  });

  it("draws no empty header over a table inside another page", () => {
    const { container } = render(
      <PanelList
        initial={{ ...PAGE, columns: { ...PAGE.columns, headerActions: [] } }}
        title="Tasks"
        within
        fetchPage={vi.fn()}
      />,
    );

    expect(container.querySelector(".perch-list__header")).toBeNull();
  });
});
