/**
 * @vitest-environment jsdom
 *
 * What the served bundle actually puts on the wire.
 *
 * Every other test here writes both ends of the conversation, so both ends
 * agreed by construction. This one drives the real mount and reads the request
 * off a stubbed `fetch` — the browser found what that could not.
 */
import type { Mock } from "vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { act } from "react";
import type * as Client from "react-dom/client";
import type { Root } from "react-dom/client";
import type { SchemaPayload } from "@perchjs/core";
import { mount } from "./panel.js";
import { lookupColumn, resetColumnRegistry } from "./column-registry.js";
import { resetRegistry } from "./registry.js";

/**
 * The roots `mount` made, which nothing else hands back.
 *
 * A page lives as long as its tab, so the panel never unmounts. A test does:
 * emptied under a root still at work, the document has nodes that React comes
 * back to remove a moment later and no longer finds.
 */
const roots = vi.hoisted((): Root[] => []);
vi.mock("react-dom/client", async (original) => {
  const real = await original<typeof Client>();
  return {
    ...real,
    createRoot: (...args: Parameters<typeof real.createRoot>) => {
      const root = real.createRoot(...args);
      roots.push(root);
      return root;
    },
  };
});

const payload: SchemaPayload = {
  schema: {
    id: "0",
    type: "Schema",
    children: [
      {
        id: "title",
        type: "TextInput",
        path: "title",
        label: "Title",
        live: { debounce: 0, onBlur: false },
      },
    ],
  },
  state: { title: "" },
  errors: {},
};

type FetchArgs = [string, { method?: string; body?: string }];
let fetchMock: ReturnType<typeof vi.fn>;

const callArgs = (index: number): FetchArgs =>
  fetchMock.mock.calls[index] as unknown as FetchArgs;

beforeEach(() => {
  resetRegistry();
  fetchMock = vi.fn(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      // Exactly what the route answers: the tree itself, no envelope. Wrapping
      // it here would be writing both ends again, which is what let the last
      // two defects through.
      json: () => Promise.resolve(payload),
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  act(() => {
    for (const root of roots.splice(0)) root.unmount();
  });
  cleanup();
  // The mount points are appended by hand, so they outlive cleanup().
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

/** Three pages of two, so there is a page to turn to. */
function paged(page: number) {
  return {
    rows: [{ id: 1, title: "Ada" }],
    total: 6,
    page,
    perPage: 2,
    // What the server sends back when it applied one, which is what the
    // address is written from.
    sort: { path: "title", direction: "asc" },
    columns: {
      columns: [
        { type: "TextColumn", path: "title", label: "Headline", sortable: true },
      ],
      actions: [],
      filters: [],
      headerActions: [],
      bulkActions: [],
      defaultSort: { path: "title", direction: "asc" },
    },
    recordKey: "id",
    resourcePath: "/admin/people",
  };
}

function element(dataset: Record<string, string>): HTMLElement {
  const node = document.createElement("div");
  node.id = "perch-panel";
  for (const [key, value] of Object.entries(dataset)) node.dataset[key] = value;
  document.body.append(node);
  return node;
}

const bodyOf = (call: number): Record<string, unknown> =>
  JSON.parse(String(callArgs(call)[1].body)) as Record<string, unknown>;

describe("a round trip from the create page", () => {
  it("says which operation it is for", async () => {
    // Without this the server has no operation to resolve against and refuses
    // the request, which is what the browser showed and no test did.
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "create",
          payload: JSON.stringify(payload),
        }),
      );
    });

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Hello" } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(callArgs(0)[0]).toBe("/admin/api/people/state");
    expect(bodyOf(0)["operation"]).toBe("create");
    expect(bodyOf(0)["dirtyPath"]).toBe("title");
  });
});

describe("a round trip from the edit page", () => {
  it("names the row as well", async () => {
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "edit",
          id: "7",
          payload: JSON.stringify(payload),
        }),
      );
    });

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Hello" } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(bodyOf(0)["operation"]).toBe("edit");
    expect(bodyOf(0)["id"]).toBe("7");
  });
});

describe("submitting", () => {
  it("posts to the collection on a create", async () => {
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "create",
          payload: JSON.stringify(payload),
        }),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(callArgs(0)[0]).toBe("/admin/api/people");
    expect(callArgs(0)[1].method).toBe("POST");
  });

  it("patches the row on an edit", async () => {
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "edit",
          id: "7",
          payload: JSON.stringify(payload),
        }),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(callArgs(0)[0]).toBe("/admin/api/people/7");
    expect(callArgs(0)[1].method).toBe("PATCH");
  });
});

describe("absorbing the answer", () => {
  it("survives a second round trip, which means it kept a tree", async () => {
    // The route answers with the tree itself. Treating that as an envelope
    // stored `undefined` and the next render threw — which is what the browser
    // reported and nothing here saw.
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "create",
          payload: JSON.stringify(payload),
        }),
      );
    });

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "one" } });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "two" } });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByLabelText("Title")).toBeDefined();
  });
});

/** What the browser keeps for the next page. */
const kept = (): string | null => globalThis.sessionStorage.getItem("perch:flash");

describe("what the server says once a form is written", () => {
  const SAID = { title: "Person saved", tone: "success" };
  afterEach(() => {
    globalThis.sessionStorage.clear();
  });

  const open = (operation: string, over: Record<string, string> = {}): void => {
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation,
          id: "7",
          payload: JSON.stringify(payload),
          ...over,
        }),
      );
    });
  };
  const answers = (body: object): void => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve(body),
    });
  };
  const press = (): void => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  };

  it("is said on the page that stays, and not on the next one", async () => {
    open("edit");
    answers({ record: { id: 7 }, notification: SAID });
    press();

    expect(await screen.findByText("Person saved")).toBeDefined();
    // Kept, it would come up on whatever list was opened next, minutes later.
    expect(kept()).toBeNull();
  });

  it("is kept for the page a save leads to", async () => {
    // jsdom does not navigate, and says so on the console.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    open("create");
    answers({ redirect: "/admin/people/7/edit", notification: SAID });
    press();

    await waitFor(() => {
      expect(JSON.parse(kept() ?? "null")).toEqual(SAID);
    });
    expect(screen.queryByText("Person saved")).toBeNull();
    vi.restoreAllMocks();
  });

  it.each(["edit", "view"])(
    "is read by a page that is no list (%s), and once",
    async (operation) => {
      globalThis.sessionStorage.setItem("perch:flash", JSON.stringify(SAID));
      open(operation);

      expect(await screen.findByText("Person saved")).toBeDefined();
      expect(kept()).toBeNull();
    },
  );

  it("is said where a page of the application answers with a sentence", async () => {
    open("create");
    answers({ notification: "Settings saved." });
    press();

    expect(await screen.findByText("Settings saved.")).toBeDefined();
  });
});

describe("a form that could not be written", () => {
  const open = (): void => {
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "edit",
          id: "7",
          payload: JSON.stringify(payload),
        }),
      );
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  };
  const unreadable = () => Promise.reject(new SyntaxError("Unexpected token <"));

  it.each([
    [
      "the server failed",
      () => Promise.resolve({ ok: false, status: 500 }),
      "Something went wrong on the server. Your changes are still here.",
    ],
    [
      "the reader is signed out",
      () => Promise.resolve({ ok: false, status: 401 }),
      "You are signed out. Your changes are still here: sign in again in another tab, then try again.",
    ],
    [
      "the server would not have it",
      () => Promise.resolve({ ok: false, status: 403 }),
      "The server refused this. Your changes are still here.",
    ],
    [
      "what came back is a page and not an answer",
      () => Promise.resolve({ ok: true, status: 200, json: unreadable }),
      "Something went wrong on the server. Your changes are still here.",
    ],
    [
      "nothing answered",
      () => Promise.reject(new TypeError("Failed to fetch")),
      "Could not reach the server. Your changes are still here.",
    ],
  ])("says so where %s", async (_when, answer, said) => {
    fetchMock.mockReturnValueOnce(answer());
    open();

    expect((await screen.findByRole("alert")).textContent).toContain(said);
  });

  it("is written by trying again, which is what was being tried", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(callArgs(1)[0]).toBe("/admin/api/people/7");
    expect(callArgs(1)[1].method).toBe("PATCH");
  });
});

describe("taking the list away", () => {
  const listing = {
    ...paged(2),
    search: "ada",
    filters: { team: "red" },
    columns: {
      ...paged(2).columns,
      headerActions: [{ type: "ExportAction", name: "for excel", trigger: "export" }],
    },
  };

  /** What the browser was handed: an address and a name to save it under. */
  let saved: { href: string; name: string }[];
  let wrapped: Mock<(file: Blob | MediaSource) => string>;

  beforeEach(() => {
    saved = [];
    wrapped = vi.fn(() => "blob:the-file");
    // jsdom has the class and neither of these.
    vi.stubGlobal(
      "URL",
      class extends URL {
        static override createObjectURL = wrapped;
        static override revokeObjectURL = vi.fn();
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push({ href: this.href, name: this.download });
    });
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "list",
          title: "People",
          payload: JSON.stringify(listing),
        }),
      );
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const answer = (over: object): void => {
    fetchMock.mockResolvedValueOnce(over);
  };

  it("asks for what the list shows and saves it under the server's name", async () => {
    const file = new Blob(["Name"]);
    answer({
      ok: true,
      status: 200,
      headers: new Headers({
        "content-disposition": 'attachment; filename="people-2026-12-31.csv"',
      }),
      blob: () => Promise.resolve(file),
    });
    fireEvent.click(screen.getByRole("button", { name: "Export" }));

    await waitFor(() => {
      expect(saved).toEqual([{ href: "blob:the-file", name: "people-2026-12-31.csv" }]);
    });
    expect(callArgs(0)[0]).toBe(
      "/admin/api/people/actions/for%20excel/export?sort=title%3Aasc&search=ada&filter.team=red",
    );
    expect(wrapped).toHaveBeenCalledWith(file);
  });

  it("repeats what the server says about a list too long, and saves nothing", async () => {
    answer({
      ok: false,
      status: 422,
      json: () => Promise.resolve({ message: "This list has more than 3 rows." }),
    });
    fireEvent.click(screen.getByRole("button", { name: "Export" }));

    expect(await screen.findByText("This list has more than 3 rows.")).toBeDefined();
    expect(saved).toEqual([]);
  });

  it("does not repeat a refusal written for a protocol", async () => {
    answer({
      ok: false,
      status: 404,
      json: () => Promise.resolve({ message: "Nope" }),
    });
    fireEvent.click(screen.getByRole("button", { name: "Export" }));

    expect(await screen.findByText("The list could not be exported.")).toBeDefined();
    expect(saved).toEqual([]);
  });
});

describe("a shell that says too little", () => {
  it("registers the column renderers too, not only the fields", () => {
    // `columns.tsx` does not register on import — the package declares no
    // JavaScript side effects, so a bundler may drop a module-scope call. Which
    // makes this the only thing standing between a built panel and a table of
    // question marks.
    resetColumnRegistry();
    expect(lookupColumn("TextColumn")).toBeUndefined();

    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "create",
          payload: JSON.stringify(payload),
        }),
      );
    });

    expect(lookupColumn("TextColumn")).toBeDefined();
    expect(lookupColumn("IconColumn")).toBeDefined();
  });

  it("mounts the panel menu from the element, on a form page", () => {
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "create",
          title: "Create Person",
          navigation: JSON.stringify([
            { items: [{ label: "People", href: "/admin/people" }] },
          ]),
          payload: JSON.stringify(payload),
        }),
      );
    });

    expect(screen.getByRole("navigation", { name: "Panel" })).toBeTruthy();
  });

  it("shows no menu when the shell sent none", () => {
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "create",
          title: "Create Person",
          payload: JSON.stringify(payload),
        }),
      );
    });

    expect(screen.queryByRole("navigation", { name: "Panel" })).toBeNull();
  });

  it("puts the trail back on a form page, from the element", () => {
    // Removing the breadcrumb from `mount` failed no test at all, which is the
    // same gap the column registration had: a component nobody asserts is
    // mounted is a component that can quietly stop being.
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "create",
          title: "Create Person",
          listPath: "/admin/people",
          listLabel: "People",
          payload: JSON.stringify(payload),
        }),
      );
    });

    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "People" }).getAttribute("href")).toBe(
      "/admin/people",
    );
  });

  it("shows no trail when the server sent no path for one", () => {
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "create",
          title: "Create Person",
          payload: JSON.stringify(payload),
        }),
      );
    });

    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("takes the list's title from the element, not from the document", () => {
    // `panel-shell.ts` states the contract: everything the bundle needs travels
    // on the mount element. Reading `document.title` worked and was a coupling
    // that file rules out.
    document.title = "not this";
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "list",
          title: "People",
          payload: JSON.stringify({
            rows: [],
            total: 0,
            // What `serialiseTable` always emits, including the two lists it
            // sends even when they are empty.
            columns: {
              columns: [],
              filters: [],
              actions: [],
              headerActions: [],
              bulkActions: [],
            },
          }),
        }),
      );
    });

    expect(screen.getByRole("heading", { name: "People" })).toBeTruthy();
  });

  it("puts the page and the order in the query string it fetches", async () => {
    // The seam between the controls and the route. `PanelList` asks for a page
    // through a callback; nothing but mounting says the callback turns that
    // into a URL `records-query.ts` can read.
    const listing = {
      rows: [{ id: 1, title: "Ada" }],
      total: 6,
      page: 1,
      perPage: 2,
      // The order the server applied, which it says now that it applies the
      // table's default itself.
      sort: { path: "title", direction: "asc" },
      columns: {
        columns: [
          { type: "TextColumn", path: "title", label: "Headline", sortable: true },
        ],
        actions: [],
        filters: [],
        headerActions: [],
        bulkActions: [],
        defaultSort: { path: "title", direction: "asc" },
      },
      recordKey: "id",
      resourcePath: "/admin/people",
    };
    // Restubbed rather than re-implemented: `/records` answers with a listing,
    // not with the schema payload the other tests here are about.
    fetchMock = vi.fn(() =>
      Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(listing) }),
    );
    vi.stubGlobal("fetch", fetchMock);

    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "list",
          title: "People",
          payload: JSON.stringify(listing),
        }),
      );
    });

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    const [url] = callArgs(0);
    expect(url).toContain("/admin/api/people/records?");
    expect(url).toContain("page=2");
    expect(url).toContain(`sort=${encodeURIComponent("title:asc")}`);
  });

  it("writes the page it is showing into the address", async () => {
    // Reloading comes back to the same place, and the address can be sent to
    // somebody else. Written from the answer, not the request: the server caps
    // the paging depth, so an address built from what was asked can name a page
    // nobody was served.
    const listing = paged(1);
    fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(paged(3)),
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    globalThis.history.replaceState(null, "", "/admin/people");

    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "list",
          title: "People",
          payload: JSON.stringify(listing),
        }),
      );
    });

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
    });
    await waitFor(() => {
      expect(globalThis.location.search).toContain("page=3");
    });
    expect(globalThis.location.pathname).toBe("/admin/people");
    expect(globalThis.location.search).toContain(
      `sort=${encodeURIComponent("title:asc")}`,
    );
  });

  it("says nothing about the first page, which is what no page means", async () => {
    fetchMock = vi.fn(() =>
      Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(paged(1)) }),
    );
    vi.stubGlobal("fetch", fetchMock);
    globalThis.history.replaceState(null, "", "/admin/people?page=3");

    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "list",
          title: "People",
          payload: JSON.stringify(paged(2)),
        }),
      );
    });

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    });
    await waitFor(() => {
      expect(globalThis.location.search).not.toContain("page=");
    });
  });

  it("leaves alone what it did not put there", async () => {
    // A search or a filter, once either exists, is nobody's business here.
    fetchMock = vi.fn(() =>
      Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(paged(2)) }),
    );
    vi.stubGlobal("fetch", fetchMock);
    globalThis.history.replaceState(null, "", "/admin/people?q=ada");

    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "list",
          title: "People",
          payload: JSON.stringify(paged(1)),
        }),
      );
    });

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
    });
    // The turn first: `q=ada` is already there, so asserting it alone passes
    // on the first tick, before the address is ever rewritten.
    await waitFor(() => {
      expect(globalThis.location.search).toContain("page=2");
    });
    expect(globalThis.location.search).toContain("q=ada");
  });

  it("does not let an overtaken answer write the address", async () => {
    // The table already drops a stale answer. The address is written where the
    // fetch happens, one layer below that, so it could still be rewritten by a
    // page the reader has moved on from — the table showing one page and the
    // address naming another.
    const answers: ((value: unknown) => void)[] = [];
    fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          answers.push((value) => {
            resolve({ ok: true, status: 200, json: () => Promise.resolve(value) });
          });
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    globalThis.history.replaceState(null, "", "/admin/people");

    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "list",
          title: "People",
          payload: JSON.stringify(paged(2)),
        }),
      );
    });

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
      fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    });

    // Out of order on purpose: the newer request answers first.
    await act(async () => {
      answers[1]?.(paged(1));
      answers[0]?.(paged(3));
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain("Page 1");
    });
    expect(globalThis.location.search).not.toContain("page=3");
  });

  it("puts the term in the query string, and in the address", async () => {
    // The seam again: the box calls a callback, and nothing but mounting says
    // that callback becomes a URL `records-query.ts` can read.
    const listing = { ...paged(1), columns: { ...paged(1).columns, searchable: true } };
    fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ ...listing, search: "ada" }),
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    globalThis.history.replaceState(null, "", "/admin/people");

    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "list",
          title: "People",
          payload: JSON.stringify(listing),
        }),
      );
    });

    act(() => {
      fireEvent.change(screen.getByLabelText("Search"), { target: { value: "ada" } });
      fireEvent.submit(screen.getByRole("search"));
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(callArgs(0)[0]).toContain("search=ada");
    await waitFor(() => {
      expect(globalThis.location.search).toContain("search=ada");
    });
  });

  it("asks for the rows a filter by a relation may be set to", async () => {
    const list = paged(1);
    const declared = {
      ...list,
      columns: {
        ...list.columns,
        filters: [
          {
            type: "SelectFilter",
            name: "teamId",
            relationship: true,
            searchable: true,
          },
        ],
      },
    };
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ options: [{ value: "7", label: "Red" }] }),
    });
    act(() => {
      mount(
        element({
          payload: JSON.stringify(declared),
          api: "/admin/api/people",
          operation: "list",
          title: "People",
        }),
      );
    });
    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(callArgs(0)[0]).toBe("/admin/api/people/filters/teamId/options");

    fireEvent.click(screen.getByLabelText("Team id"));
    await screen.findByRole("option", { name: "Red" });
    fireEvent.change(screen.getByRole("combobox", { name: /^Search/ }), {
      target: { value: "a&b" },
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(callArgs(1)[0]).toBe("/admin/api/people/filters/teamId/options?term=a%26b");
  });

  it("puts a filter's value in the query string, and in the address", async () => {
    const declared = {
      ...paged(1),
      columns: {
        ...paged(1).columns,
        filters: [{ type: "TextFilter", name: "headline", label: "Headline" }],
      },
    };
    fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ ...declared, filters: { headline: "ada" } }),
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    globalThis.history.replaceState(null, "", "/admin/people");

    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "list",
          title: "People",
          payload: JSON.stringify(declared),
        }),
      );
    });

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    });
    act(() => {
      fireEvent.change(screen.getByLabelText("Headline"), { target: { value: "ada" } });
      fireEvent.submit(screen.getByRole("search"));
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(callArgs(0)[0]).toContain("filter.headline=ada");
    await waitFor(() => {
      expect(globalThis.location.search).toContain("filter.headline=ada");
    });
  });

  it("takes a filter the server declined out of the address", async () => {
    // Otherwise reloading asks for it again, and the address describes a table
    // nobody was shown.
    const declared = {
      ...paged(1),
      columns: {
        ...paged(1).columns,
        filters: [{ type: "TextFilter", name: "headline" }],
      },
    };
    fetchMock = vi.fn(() =>
      Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(declared) }),
    );
    vi.stubGlobal("fetch", fetchMock);
    globalThis.history.replaceState(null, "", "/admin/people?filter.headline=ada");

    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation: "list",
          title: "People",
          payload: JSON.stringify({ ...declared, filters: { headline: "ada" } }),
        }),
      );
    });

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
    });

    await waitFor(() => {
      expect(globalThis.location.search).not.toContain("filter.headline");
    });
  });

  it("refuses to mount rather than half working", () => {
    expect(() => {
      mount(element({ api: "/admin/api/people" }));
    }).toThrow(/data-api, data-operation and data-payload/);
  });
});

describe("the main part of a page", () => {
  const PAGE = {
    rows: [],
    total: 0,
    page: 1,
    perPage: 25,
    recordKey: "id",
    columns: {
      columns: [],
      filters: [],
      actions: [],
      headerActions: [],
      bulkActions: [],
    },
  };

  it.each([
    ["list", PAGE],
    ["create", payload],
    ["view", payload],
  ])("is marked once on a %s", (operation, held) => {
    act(() => {
      mount(
        element({
          api: "/admin/api/people",
          operation,
          title: "People",
          payload: JSON.stringify(held),
        }),
      );
    });

    // One, and only one: a reader jumps to it past the menu.
    expect(screen.getByRole("main").textContent).toContain("People");
  });
});
