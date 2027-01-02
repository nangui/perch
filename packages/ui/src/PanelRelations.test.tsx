/**
 * @vitest-environment jsdom
 *
 * A record's children, under the form that edits it.
 *
 * The rule the tests are about: a tab's rows are fetched when it is opened.
 * A record with six managers has to cost one page, not seven, and a tab nobody
 * looked at has to cost nothing at all.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { Mock } from "vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  registerBuiltInColumns,
  registerBuiltInComponents,
  resetColumnRegistry,
  resetRegistry,
} from "./index.js";
import type { SchemaPayload } from "@perchjs/core";
import type { RecordsPage } from "./PanelList.js";
import { PanelRelations } from "./PanelRelations.js";

const RELATIONS = [
  { relation: "comments", label: "Comments" },
  { relation: "notes", label: "Notes" },
];

const page = (title: string): RecordsPage => ({
  rows: [{ id: 1, body: title }],
  total: 1,
  page: 1,
  perPage: 25,
  columns: {
    columns: [{ type: "TextColumn", path: "body", label: "Body" }],
    actions: [{ type: "DeleteAction", name: "DeleteAction", trigger: "run" }],
    filters: [],
    headerActions: [],
    bulkActions: [],
  },
  recordKey: "id",
});

/** Which relations were asked for, in the order they were asked. */
const asked = (fetchPage: Mock): string[] =>
  fetchPage.mock.calls.map((call) => String(call[0]));

const nothing = {
  runAction: vi.fn(),
  actionForm: vi.fn(),
  actionState: vi.fn(),
};

const FORM: SchemaPayload = {
  schema: {
    id: "root",
    type: "Schema",
    children: [{ id: "body", type: "TextInput", path: "body", label: "Body" }],
  },
  state: {},
  errors: {},
};

/** Everything a writable tab needs, so a test names only what it is about. */
const writing = () => ({
  childForm: vi.fn().mockResolvedValue(FORM),
  childState: vi.fn().mockReturnValue(vi.fn()),
  saveChild: vi.fn().mockResolvedValue({ record: { id: 9 } }),
});

beforeEach(() => {
  resetColumnRegistry();
  registerBuiltInColumns();
  // A modal renders fields, not only cells.
  resetRegistry();
  registerBuiltInComponents();
  // jsdom has the element but not its modal behaviour.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
  vi.clearAllMocks();
});

afterEach(cleanup);

/**
 * Opens a row's menu the way a keyboard does, and finds one item in it.
 *
 * A closed `<details>` held every item; a menu draws its items only once it
 * is open.
 */
async function rowItem(name: string | RegExp, row = 0): Promise<HTMLElement> {
  const trigger = (await screen.findAllByRole("button", { name: "Actions" }))[row];
  if (trigger === undefined) throw new Error(`no row menu on row ${String(row)}`);
  if (trigger.getAttribute("data-state") !== "open") {
    fireEvent.keyDown(trigger, { key: "Enter" });
  }
  return screen.getByRole("menuitem", { name });
}

/**
 * Presses one of a row's actions, then waits the turn the menu takes to hand
 * the focus back to its button, which is when the action runs.
 */
async function pressRow(name: string | RegExp, row = 0): Promise<void> {
  fireEvent.click(await rowItem(name, row));
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
}

describe("the tabs under a form", () => {
  it("draws one per manager, named by its label", () => {
    render(
      <PanelRelations
        relations={RELATIONS}
        fetchPage={vi.fn().mockResolvedValue(page("First"))}
        {...nothing}
      />,
    );

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Comments",
      "Notes",
    ]);
  });

  it("draws nothing at all where there are no managers", () => {
    const { container } = render(
      <PanelRelations relations={[]} fetchPage={vi.fn()} {...nothing} />,
    );

    expect(container.textContent).toBe("");
  });

  it("fetches the first tab's rows and no others", async () => {
    const fetchPage = vi.fn().mockResolvedValue(page("On the first"));
    render(<PanelRelations relations={RELATIONS} fetchPage={fetchPage} {...nothing} />);

    await waitFor(() => {
      expect(screen.getByText("On the first")).toBeTruthy();
    });
    expect(asked(fetchPage)).toEqual(["comments"]);
  });

  it("fetches a tab's rows when it is opened, and once", async () => {
    const fetchPage = vi
      .fn()
      .mockImplementation((relation: string) => Promise.resolve(page(relation)));
    render(<PanelRelations relations={RELATIONS} fetchPage={fetchPage} {...nothing} />);
    await waitFor(() => {
      expect(screen.getByText("comments")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("tab", { name: "Notes" }));
    await waitFor(() => {
      expect(screen.getByText("notes")).toBeTruthy();
    });

    // Back to the first, which was already loaded: no second request for it.
    fireEvent.click(screen.getByRole("tab", { name: "Comments" }));
    await waitFor(() => {
      expect(screen.getByText("comments")).toBeTruthy();
    });
    expect(asked(fetchPage)).toEqual(["comments", "notes"]);
  });

  it("says so when a tab's rows will not load", async () => {
    render(
      <PanelRelations
        relations={RELATIONS}
        fetchPage={vi.fn().mockRejectedValue(new Error("That did not work."))}
        {...nothing}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("That did not work.");
    });
  });
});

describe("what a tab sends", () => {
  it("names its own relation, not the one that happens to be first", async () => {
    const runAction = vi.fn().mockResolvedValue({ processed: 1, refused: 0 });
    const fetchPage = vi
      .fn()
      .mockImplementation((relation: string) => Promise.resolve(page(relation)));
    render(
      <PanelRelations
        relations={RELATIONS}
        fetchPage={fetchPage}
        runAction={runAction}
        actionForm={vi.fn()}
        actionState={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Notes" }));
    await waitFor(() => {
      expect(screen.getByText("notes")).toBeTruthy();
    });

    await pressRow("Delete");

    await waitFor(() => {
      expect(runAction).toHaveBeenCalled();
    });
    expect(runAction.mock.calls[0]?.[0]).toBe("notes");
  });
});

describe("a tab nobody is on", () => {
  it("puts none of its controls in the tab order", async () => {
    const fetchPage = vi
      .fn()
      .mockImplementation((relation: string) => Promise.resolve(page(relation)));
    render(<PanelRelations relations={RELATIONS} fetchPage={fetchPage} {...nothing} />);
    await waitFor(() => {
      expect(screen.getByText("comments")).toBeTruthy();
    });

    // One table on the page, not two: the closed tab is not built at all, so
    // its buttons are not reachable by tabbing past the open one.
    expect(screen.getAllByRole("table")).toHaveLength(1);
  });
});

describe("adding a child", () => {
  const WRITABLE = [
    { relation: "comments", label: "Comments", writable: true } as const,
  ];

  it("offers nothing where the manager declares no form", async () => {
    render(
      <PanelRelations
        relations={RELATIONS}
        fetchPage={vi.fn().mockResolvedValue(page("First"))}
        {...nothing}
        {...writing()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("First")).toBeTruthy();
    });

    expect(screen.queryByRole("button", { name: "Add to Comments" })).toBeNull();
  });

  it("asks the server for the form, and opens it over the tab", async () => {
    const write = writing();
    render(
      <PanelRelations
        relations={WRITABLE}
        fetchPage={vi.fn().mockResolvedValue(page("First"))}
        {...nothing}
        {...write}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("First")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Add to Comments" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Body")).toBeTruthy();
    });
    // No child named: this is a create, and the server is told so by silence.
    expect(write.childForm.mock.calls[0]).toEqual(["comments", undefined]);
  });

  it("writes it and asks for the page again, because the page is now stale", async () => {
    const write = writing();
    const fetchPage = vi.fn().mockResolvedValue(page("First"));
    render(
      <PanelRelations
        relations={WRITABLE}
        fetchPage={fetchPage}
        {...nothing}
        {...write}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("First")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Add to Comments" }));
    await waitFor(() => {
      expect(screen.getByLabelText("Body")).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(write.saveChild).toHaveBeenCalled();
    });
    expect(write.saveChild.mock.calls[0]?.[1]).toBeUndefined();
    await waitFor(() => {
      expect(fetchPage.mock.calls).toHaveLength(2);
    });
  });
});

describe("what a write does to the page", () => {
  const WRITABLE = [
    { relation: "comments", label: "Comments", writable: true } as const,
  ];

  it("asks for it as it was, not from the top", async () => {
    // A write invalidates the rows and nothing else. Asked for from scratch, a
    // reader who edited a row on the third page of a filtered tab came back to
    // the first page of an unfiltered one.
    const write = writing();
    const narrowed: RecordsPage = {
      ...page("First"),
      page: 3,
      search: "compiler",
      sort: { path: "body", direction: "desc" },
      filters: { state: "open" },
    };
    const fetchPage = vi.fn().mockResolvedValue(narrowed);
    render(
      <PanelRelations
        relations={WRITABLE}
        fetchPage={fetchPage}
        {...nothing}
        {...write}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("First")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Add to Comments" }));
    await waitFor(() => {
      expect(screen.getByLabelText("Body")).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(fetchPage.mock.calls).toHaveLength(2);
    });
    expect(fetchPage.mock.calls[1]?.[1]).toEqual({
      page: 3,
      perPage: 25,
      search: "compiler",
      sort: { path: "body", direction: "desc" },
      filters: { state: "open" },
    });
  });
});

describe("a form opened on a row that holds rows", () => {
  it("gives back the ones it opened on", async () => {
    const opened = { rows: { tags: ["4"] }, marks: {} };
    const write = writing();
    write.childForm.mockResolvedValue({ ...FORM, opened });
    render(
      <PanelRelations
        relations={[{ relation: "comments", label: "Comments", writable: true }]}
        fetchPage={vi.fn().mockResolvedValue(page("First"))}
        {...nothing}
        {...write}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Add to Comments" }));
    await screen.findByLabelText("Body");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(write.saveChild).toHaveBeenCalled();
    });
    expect(write.saveChild.mock.calls[0]?.[3]).toEqual(opened);
  });
});

describe("what a write says", () => {
  const WRITABLE = [
    { relation: "comments", label: "Comments", writable: true } as const,
  ];

  it("shows what the server said, because the row may land out of sight", async () => {
    // A create sorts where it sorts. On page three of a filtered tab it is not
    // on screen, and a table that comes back looking the same is the only
    // other thing the reader would have to go on.
    const write = writing();
    write.saveChild.mockResolvedValue({
      record: { id: 9 },
      notification: { title: "Comments added", tone: "success" },
    });
    render(
      <PanelRelations
        relations={WRITABLE}
        fetchPage={vi.fn().mockResolvedValue(page("First"))}
        {...nothing}
        {...write}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("First")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Add to Comments" }));
    await waitFor(() => {
      expect(screen.getByLabelText("Body")).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(screen.getByText("Comments added")).toBeTruthy();
    });
  });
});

describe("a file in a manager's form", () => {
  const WRITABLE = [
    { relation: "comments", label: "Comments", writable: true } as const,
  ];

  const WITH_FILE: SchemaPayload = {
    schema: {
      id: "root",
      type: "Schema",
      children: [
        { id: "cover", type: "FileUpload", path: "cover", label: "Cover", props: {} },
      ],
    },
    state: {},
    errors: {},
  };

  it("is staged against the manager's own route, naming the child", async () => {
    // The field is declared on the manager, so the resource's upload route
    // would not find the path at all — and a control that stages nothing is
    // one the reader fills for nothing.
    const write = writing();
    write.childForm.mockResolvedValue(WITH_FILE);
    const uploadChildFile = vi.fn().mockResolvedValue({ key: "k", name: "a.png" });
    render(
      <PanelRelations
        relations={WRITABLE}
        fetchPage={vi.fn().mockResolvedValue(page("First"))}
        {...nothing}
        {...write}
        uploadChildFile={uploadChildFile}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("First")).toBeTruthy();
    });

    await pressRow("Edit");
    await waitFor(() => {
      expect(screen.getByLabelText("Cover")).toBeTruthy();
    });

    const file = new File(["x"], "a.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Cover"), { target: { files: [file] } });

    await waitFor(() => {
      expect(uploadChildFile).toHaveBeenCalled();
    });
    const [relation, childId, path, sent] = uploadChildFile.mock.calls[0] as unknown[];
    expect([relation, childId, path]).toEqual(["comments", "1", "cover"]);
    expect(sent).toBe(file);
  });
});

describe("a dialog holding a form", () => {
  const WRITABLE = [
    { relation: "comments", label: "Comments", writable: true } as const,
  ];

  it("can be left with a pointer, not only with Escape", async () => {
    // It ignores a click on the backdrop on purpose — what that would throw
    // away is the reader's — and it draws no Cancel of its own, because the
    // form submits itself. That left nothing to press.
    const write = writing();
    render(
      <PanelRelations
        relations={WRITABLE}
        fetchPage={vi.fn().mockResolvedValue(page("First"))}
        {...nothing}
        {...write}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("First")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Add to Comments" }));
    await waitFor(() => {
      expect(screen.getByLabelText("Body")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByLabelText("Body")).toBeNull();
  });
});

describe("a write that is still in flight", () => {
  const WRITABLE = [
    { relation: "comments", label: "Comments", writable: true } as const,
  ];

  it("holds the dialog open, so a refusal has somewhere to land", async () => {
    const write = writing();
    write.saveChild.mockImplementation(() => new Promise(() => undefined));
    const { container } = render(
      <PanelRelations
        relations={WRITABLE}
        fetchPage={vi.fn().mockResolvedValue(page("First"))}
        {...nothing}
        {...write}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("First")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Add to Comments" }));
    await waitFor(() => {
      expect(screen.getByLabelText("Body")).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(write.saveChild).toHaveBeenCalled();
    });

    // Escape, which is what a `<dialog>` answers with a cancel event.
    const dialog = container.querySelector("dialog");
    fireEvent(
      dialog as Element,
      new Event("cancel", { bubbles: true, cancelable: true }),
    );

    expect(screen.queryByLabelText("Body")).not.toBeNull();
  });
});

describe("a form that will not open", () => {
  const WRITABLE = [
    { relation: "comments", label: "Comments", writable: true } as const,
  ];

  it("says so, rather than closing as if nothing was pressed", async () => {
    const write = writing();
    write.childForm.mockRejectedValue(new Error("Could not reach the server."));
    render(
      <PanelRelations
        relations={WRITABLE}
        fetchPage={vi.fn().mockResolvedValue(page("First"))}
        {...nothing}
        {...write}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("First")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Add to Comments" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Could not reach the server.");
    });
  });
});

describe("editing a child", () => {
  const WRITABLE = [
    { relation: "comments", label: "Comments", writable: true } as const,
  ];

  it("opens the form on the row it was pressed on", async () => {
    const write = writing();
    render(
      <PanelRelations
        relations={WRITABLE}
        fetchPage={vi.fn().mockResolvedValue(page("First"))}
        {...nothing}
        {...write}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("First")).toBeTruthy();
    });

    await pressRow("Edit");

    await waitFor(() => {
      expect(screen.getByLabelText("Body")).toBeTruthy();
    });
    // The row's key, which is what makes it an edit rather than a second child.
    expect(write.childForm.mock.calls[0]).toEqual(["comments", "1"]);
  });

  it("offers no edit where the manager declares no form", async () => {
    render(
      <PanelRelations
        relations={RELATIONS}
        fetchPage={vi.fn().mockResolvedValue(page("First"))}
        {...nothing}
        {...writing()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText("First")).toBeTruthy();
    });

    fireEvent.click(await screen.findByLabelText("Actions"));
    expect(screen.queryByText("Edit")).toBeNull();
  });
});

/**
 * A tab whose rows this record does not own.
 *
 * They are attached and detached, never created and deleted: the row exists on
 * its own, and what changes is whether it is joined here. So the tab offers
 * detaching and no edit at all — there is nothing on such a row that belongs to
 * this record to change.
 */
describe("a tab over a join", () => {
  const JOINED = [{ relation: "tags", label: "Tags", joined: true as const }];

  /**
   * A joined tab's page, which declares no actions at all — the boot refuses
   * them there, because a selection nothing narrows could not be told from
   * anybody else's rows. The fixture has to say so, or these tests pass on a
   * column the server happened to have asked for.
   */
  const joinedPage = (title: string): RecordsPage => ({
    ...page(title),
    columns: { ...page(title).columns, actions: [] },
  });

  it("offers detaching on every row", async () => {
    render(
      <PanelRelations
        relations={JOINED}
        fetchPage={vi.fn().mockResolvedValue(joinedPage("green"))}
        detachChild={vi.fn().mockResolvedValue(undefined)}
        {...nothing}
      />,
    );

    expect(await rowItem(/detach/i)).toBeDefined();
  });

  it("offers no edit, there being nothing of this record's on the row", async () => {
    render(
      <PanelRelations
        relations={JOINED}
        fetchPage={vi.fn().mockResolvedValue(joinedPage("green"))}
        childForm={vi.fn()}
        detachChild={vi.fn().mockResolvedValue(undefined)}
        {...nothing}
      />,
    );

    await rowItem(/detach/i);
    expect(screen.queryByRole("menuitem", { name: /^edit$/i })).toBeNull();
  });

  it("shows the row gone once it has been let go of", async () => {
    // The server having done it is not enough. A list reads the page it was
    // given once and keeps its own from then on, so a tab handed a newer page
    // goes on showing the old one — and a row still on screen after a detach
    // tells the reader the opposite of what happened.
    const two = joinedPage("green");
    const one = {
      ...two,
      rows: [{ id: 2, body: "blue" }],
      total: 1,
    };
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        ...two,
        rows: [
          { id: 1, body: "green" },
          { id: 2, body: "blue" },
        ],
        total: 2,
      })
      .mockResolvedValue(one);

    const detachChild = vi.fn().mockResolvedValue(undefined);
    render(
      <PanelRelations
        relations={JOINED}
        fetchPage={fetchPage}
        detachChild={detachChild}
        {...nothing}
      />,
    );

    await screen.findByText("green");
    await pressRow(/detach/i);

    // Both halves, because either alone passes on the other's work: a list
    // that redraws without the request having gone is a row that comes back on
    // the next reload, and a request with no redraw is a page that lies.
    await waitFor(() => {
      expect(detachChild).toHaveBeenCalledWith("tags", [1]);
    });
    await waitFor(() => {
      expect(screen.queryByText("green")).toBeNull();
    });
    expect(screen.getByText("blue")).toBeDefined();
  });

  it("offers what could be joined, and joins the one that was picked", async () => {
    const attachChild = vi.fn().mockResolvedValue(undefined);
    const candidates = vi.fn().mockResolvedValue({
      ...joinedPage("free"),
      rows: [{ id: 9, body: "free" }],
      total: 1,
    });
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ ...joinedPage("green"), rows: [], total: 0 })
      .mockResolvedValue({
        ...joinedPage("free"),
        rows: [{ id: 9, body: "free" }],
        total: 1,
      });

    render(
      <PanelRelations
        relations={JOINED}
        fetchPage={fetchPage}
        candidates={candidates}
        attachChild={attachChild}
        {...nothing}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: /attach to tags/i }));
    fireEvent.click(await screen.findByRole("button", { name: "free" }));

    // Both halves again: the request, and the tab reading itself afterwards.
    // A picker that closed without either looks exactly like one that worked.
    await waitFor(() => {
      expect(attachChild).toHaveBeenCalledWith("tags", [9]);
    });
    await waitFor(() => {
      expect(screen.getByText("free")).toBeDefined();
    });
  });

  it("says so where there is nothing left to attach", async () => {
    // Told apart from a list still loading: an empty dialog reads as one that
    // failed to fill.
    render(
      <PanelRelations
        relations={JOINED}
        fetchPage={vi.fn().mockResolvedValue(joinedPage("green"))}
        candidates={vi
          .fn()
          .mockResolvedValue({ ...joinedPage("x"), rows: [], total: 0 })}
        attachChild={vi.fn()}
        {...nothing}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: /attach to tags/i }));
    expect(await screen.findByText(/nothing left to attach/i)).toBeDefined();
  });

  it("offers no way to attach where the host cannot ask", async () => {
    render(
      <PanelRelations
        relations={JOINED}
        fetchPage={vi.fn().mockResolvedValue(joinedPage("green"))}
        {...nothing}
      />,
    );

    await screen.findByText("green");
    expect(screen.queryByRole("button", { name: /attach/i })).toBeNull();
  });

  it("draws nothing to detach with where the host cannot ask", async () => {
    // A button whose capability is absent is a button that fails when pressed.
    render(
      <PanelRelations
        relations={JOINED}
        fetchPage={vi.fn().mockResolvedValue(joinedPage("green"))}
        {...nothing}
      />,
    );

    await screen.findByText("green");
    expect(screen.queryByRole("button", { name: /detach/i })).toBeNull();
  });
});

describe("a tab whose own buttons the manager refuses", () => {
  const draw = async (
    relation: Parameters<typeof PanelRelations>[0]["relations"][number],
  ): Promise<void> => {
    render(
      <PanelRelations
        relations={[relation]}
        fetchPage={vi.fn().mockResolvedValue({
          ...page("First"),
          columns: { ...page("First").columns, actions: [] },
        })}
        {...nothing}
        {...writing()}
        candidates={vi.fn()}
        attachChild={vi.fn()}
        detachChild={vi.fn()}
      />,
    );
    await screen.findByText("First");
  };
  const menus = (): number =>
    screen.queryAllByRole("button", { name: "Actions" }).length;

  it("draws no Add and no Edit", async () => {
    await draw({
      relation: "comments",
      label: "Comments",
      writable: true,
      refuses: ["create", "edit"],
    });

    expect(screen.queryByRole("button", { name: "Add to Comments" })).toBeNull();
    expect(menus()).toBe(0);
  });

  it("draws the one that is left", async () => {
    await draw({
      relation: "comments",
      label: "Comments",
      writable: true,
      refuses: ["create"],
    });

    expect(screen.queryByRole("button", { name: "Add to Comments" })).toBeNull();
    expect(menus()).toBe(1);
  });

  it("draws no Attach and no Detach", async () => {
    await draw({
      relation: "tags",
      label: "Tags",
      joined: true,
      refuses: ["attach", "detach"],
    });

    expect(screen.queryByRole("button", { name: "Attach to Tags" })).toBeNull();
    expect(menus()).toBe(0);
  });
});
