/**
 * @vitest-environment jsdom
 *
 * Pressing an action from the table.
 *
 * jsdom does not implement `<dialog>`'s `showModal`, so it is stood in for
 * here. Everything else — which button is drawn, what is sent, what is shown
 * afterwards — is the real component.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  registerBuiltInColumns,
  registerBuiltInComponents,
  resetColumnRegistry,
  resetRegistry,
} from "./index.js";
import type { SchemaPayload } from "@perchjs/core";
import type { ActionAnswer, RecordsPage } from "./PanelList.js";
import { PanelList } from "./PanelList.js";

const ARCHIVE = {
  type: "ArchiveAction",
  name: "ArchiveAction",
  trigger: "run",
  label: "Archive",
} as const;

const REMOVE = {
  type: "DeleteAction",
  name: "DeleteAction",
  trigger: "run",
  danger: true,
  confirmation: { heading: "Delete this person?", confirmLabel: "Delete" },
} as const;

const page = (
  actions: RecordsPage["columns"]["actions"],
  bulkActions: RecordsPage["columns"]["bulkActions"] = [],
): RecordsPage => ({
  rows: [{ id: 1, title: "Ada" }],
  total: 1,
  page: 1,
  perPage: 25,
  columns: {
    columns: [{ type: "TextColumn", path: "title", label: "Headline", sortable: true }],
    actions,
    filters: [],
    headerActions: [],
    bulkActions,
  },
  recordKey: "id",
  resourcePath: "/admin/people",
});

const ANSWER: ActionAnswer = { processed: 1, refused: 0 };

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
});

afterEach(cleanup);

/**
 * Opens a row's menu the way a keyboard does, and finds one item in it.
 *
 * A closed `<details>` held every item, so a test could press one without
 * opening anything; a menu draws its items only once it is open.
 */
function rowItem(name: string | RegExp, row = 0): HTMLElement {
  const trigger = screen.getAllByRole("button", { name: "Actions" })[row];
  if (trigger === undefined) throw new Error(`no row menu on row ${String(row)}`);
  if (trigger.getAttribute("data-state") !== "open") {
    fireEvent.keyDown(trigger, { key: "Enter" });
  }
  return screen.getByRole("menuitem", { name });
}

/** The dialog an action opened, under `root`. */
function dialogOf(root: HTMLElement): HTMLElement {
  const dialog = root.querySelector("dialog");
  if (dialog === null) throw new Error("no dialog was opened");
  return dialog;
}

/**
 * Presses one of a row's actions, as a reader does: open, then choose.
 *
 * Waits a turn afterwards, because the action runs once the menu has handed
 * the focus back to its button, which the menu does on the next tick.
 */
async function pressRow(name: string | RegExp, row = 0): Promise<void> {
  fireEvent.click(rowItem(name, row));
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
}

describe("an action that needs no confirmation", () => {
  it("runs on the press, naming itself and the row", async () => {
    const runAction = vi.fn().mockResolvedValue(ANSWER);
    render(
      <PanelList initial={page([ARCHIVE])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");

    await waitFor(() => {
      expect(runAction).toHaveBeenCalledWith(
        "ArchiveAction",
        [1],
        undefined,
        expect.any(String),
      );
    });
  });

  it("sends the name, never the type: two of a kind differ by name alone", async () => {
    const runAction = vi.fn().mockResolvedValue(ANSWER);
    const renamed = { ...ARCHIVE, name: "archive-hard" };
    render(
      <PanelList initial={page([renamed])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");

    await waitFor(() => {
      expect(runAction).toHaveBeenCalledWith(
        "archive-hard",
        [1],
        undefined,
        expect.any(String),
      );
    });
  });

  it("says what came back, when the action said nothing itself", async () => {
    const runAction = vi.fn().mockResolvedValue({ processed: 1, refused: 0 });
    render(
      <PanelList initial={page([ARCHIVE])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");

    expect(await screen.findByText("Done: 1 record.")).toBeTruthy();
  });

  it("says both counts, so neither half is hidden by the other", async () => {
    const runAction = vi.fn().mockResolvedValue({ processed: 3, refused: 2 });
    render(
      <PanelList initial={page([ARCHIVE])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");

    expect(await screen.findByText("Done: 3 records. 2 could not be.")).toBeTruthy();
  });

  it("prefers what the action said over anything it would have said itself", async () => {
    const runAction = vi.fn().mockResolvedValue({
      processed: 1,
      refused: 0,
      notification: {
        title: "Archived",
        body: "It is out of the list.",
        tone: "success",
      },
    });
    render(
      <PanelList initial={page([ARCHIVE])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");

    expect(await screen.findByText("Archived")).toBeTruthy();
    expect(screen.queryByText("Done: 1 record.")).toBeNull();
  });

  it("shows a failure as the failure it was, not as a success", async () => {
    const runAction = vi
      .fn()
      .mockRejectedValue(new Error("That selection is too large."));
    render(
      <PanelList initial={page([ARCHIVE])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");

    expect(await screen.findByText("That selection is too large.")).toBeTruthy();
  });

  it("asks the server again afterwards, because the rows have changed", async () => {
    const runAction = vi.fn().mockResolvedValue(ANSWER);
    const fetchPage = vi.fn().mockResolvedValue(page([ARCHIVE]));
    render(
      <PanelList
        initial={page([ARCHIVE])}
        title="People"
        runAction={runAction}
        fetchPage={fetchPage}
      />,
    );

    await pressRow("Archive");

    await waitFor(() => {
      expect(fetchPage).toHaveBeenCalled();
    });
  });
});

describe("what an earlier action said", () => {
  it("does not outlive the page it was said about", async () => {
    // The reader archives a row, then turns a page or searches. A notice still
    // reading "Done" describes something that is no longer on screen.
    const runAction = vi.fn().mockResolvedValue(ANSWER);
    const fetchPage = vi.fn().mockResolvedValue(page([ARCHIVE]));
    render(
      <PanelList
        initial={page([ARCHIVE])}
        title="People"
        runAction={runAction}
        fetchPage={fetchPage}
      />,
    );

    await pressRow("Archive");
    expect(await screen.findByText("Done: 1 record.")).toBeTruthy();

    // The sort trigger is a button inside the header. Clicking the header
    // itself lands on nothing, which is how this test first passed for the
    // wrong reason.
    fireEvent.click(screen.getByRole("button", { name: /Headline/ }));

    await waitFor(() => {
      expect(screen.queryByText("Done: 1 record.")).toBeNull();
    });
  });
});

describe("an action that declared a confirmation", () => {
  it("asks before it does anything at all", async () => {
    const runAction = vi.fn().mockResolvedValue(ANSWER);
    render(<PanelList initial={page([REMOVE])} title="People" runAction={runAction} />);

    await pressRow("Delete");

    expect(screen.getByText("Delete this person?")).toBeTruthy();
    expect(runAction).not.toHaveBeenCalled();
  });

  it("uses the wording the server sent, not a default", async () => {
    render(<PanelList initial={page([REMOVE])} title="People" runAction={vi.fn()} />);

    await pressRow("Delete");

    expect(screen.getByRole("heading", { name: "Delete this person?" })).toBeTruthy();
  });

  it("names the record where the server sent no wording", async () => {
    const silent = { ...REMOVE, confirmation: {} };
    render(<PanelList initial={page([silent])} title="People" runAction={vi.fn()} />);

    await pressRow("Delete");

    expect(screen.getByRole("heading", { name: "Delete this record?" })).toBeTruthy();
    expect(dialogOf(document.body).textContent).toContain("Ada");
  });

  it("does it once the reader agrees", async () => {
    const runAction = vi.fn().mockResolvedValue(ANSWER);
    render(<PanelList initial={page([REMOVE])} title="People" runAction={runAction} />);

    await pressRow("Delete");
    // The dialog's own confirm button, which carries the declared label. The
    // row's item is a menu item, gone with its menu, so it is the only one.
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(runAction).toHaveBeenCalledWith(
        "DeleteAction",
        [1],
        undefined,
        expect.any(String),
      );
    });
  });

  it("does nothing at all when the reader backs out", async () => {
    const runAction = vi.fn();
    render(<PanelList initial={page([REMOVE])} title="People" runAction={runAction} />);

    await pressRow("Delete");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(runAction).not.toHaveBeenCalled();
    expect(screen.queryByText("Delete this person?")).toBeNull();
  });

  it("is not in the page at all until something is pending", () => {
    render(<PanelList initial={page([REMOVE])} title="People" runAction={vi.fn()} />);

    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });
});

describe("a second press while the first is in flight", () => {
  it("says so on the row button too, not only in the bulk bar", async () => {
    // The ref already stops a second request. What is missing is telling the
    // reader why nothing happened when they pressed again.
    const runAction = vi.fn().mockImplementation(() => new Promise(() => undefined));
    render(
      <PanelList initial={page([ARCHIVE])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");

    expect(rowItem("Archive").getAttribute("aria-disabled")).toBe("true");
  });

  it("starts nothing for an action that asks nothing first either", async () => {
    // Criterion 7: an action triggered twice by a double click performs the
    // mutation once. The dialog holds itself, but a press with no dialog has
    // nothing holding it.
    const runAction = vi.fn().mockImplementation(() => new Promise(() => undefined));
    render(
      <PanelList initial={page([ARCHIVE])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");
    await pressRow("Archive");

    expect(runAction).toHaveBeenCalledTimes(1);
  });

  it("starts nothing, so a double click acts once", async () => {
    let settle: ((answer: ActionAnswer) => void) | undefined;
    const runAction = vi
      .fn()
      .mockImplementation(() => new Promise<ActionAnswer>((r) => (settle = r)));
    render(<PanelList initial={page([REMOVE])} title="People" runAction={runAction} />);

    await pressRow("Delete");
    const confirm = screen.getByRole("button", { name: "Delete" });
    fireEvent.click(confirm);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Working…" })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "Working…" }));

    expect(runAction).toHaveBeenCalledTimes(1);
    settle?.(ANSWER);
  });
});

describe("an action the host cannot carry out", () => {
  it("is not drawn, rather than drawn and dead", () => {
    render(<PanelList initial={page([ARCHIVE])} title="People" />);

    expect(screen.queryByRole("button", { name: "Archive" })).toBeNull();
  });

  it("leaves no column behind either", () => {
    // The button being absent is not enough: the column it would have sat in
    // is drawn from the same list, and an empty one reads as a rendering fault.
    render(<PanelList initial={page([ARCHIVE])} title="People" />);

    expect(screen.getAllByRole("columnheader")).toHaveLength(1);
    expect(screen.getAllByRole("cell")).toHaveLength(1);
  });

  it("keeps the column when something in it can still be drawn", () => {
    const link = {
      type: "EditAction",
      name: "EditAction",
      trigger: "link",
      page: "edit",
    } as const;
    render(<PanelList initial={page([ARCHIVE, link])} title="People" />);

    expect(screen.getAllByRole("columnheader")).toHaveLength(2);
    // Still a link inside the menu, so a new tab and a copied address work.
    expect(rowItem("Edit").tagName).toBe("A");
  });
});

describe("ticking rows", () => {
  const many = (): RecordsPage => ({
    ...page([], [ARCHIVE]),
    rows: [
      { id: 1, title: "Ada" },
      { id: 2, title: "Grace" },
      { id: 3, title: "Alan" },
    ],
    total: 3,
  });

  it("offers no checkbox at all when nothing could be done with a selection", () => {
    render(<PanelList initial={page([ARCHIVE])} title="People" runAction={vi.fn()} />);

    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("offers none either when no host would carry the action out", () => {
    render(<PanelList initial={page([], [ARCHIVE])} title="People" />);

    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("says nothing until something is ticked", () => {
    render(<PanelList initial={many()} title="People" runAction={vi.fn()} />);

    expect(screen.queryByText(/selected/)).toBeNull();
  });

  it("counts what is ticked, and offers the action over it", () => {
    render(<PanelList initial={many()} title="People" runAction={vi.fn()} />);

    fireEvent.click(screen.getByRole("checkbox", { name: "Select row 2" }));
    expect(screen.getByText("1 selected")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Archive" })).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox", { name: "Select row 3" }));
    expect(screen.getByText("2 selected")).toBeTruthy();
  });

  it("sends every ticked key, not just the last one", async () => {
    const runAction = vi.fn().mockResolvedValue({ processed: 2, refused: 0 });
    render(<PanelList initial={many()} title="People" runAction={runAction} />);

    fireEvent.click(screen.getByRole("checkbox", { name: "Select row 1" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select row 3" }));
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));

    await waitFor(() => {
      expect(runAction).toHaveBeenCalledWith(
        "ArchiveAction",
        [1, 3],
        undefined,
        expect.any(String),
      );
    });
  });

  it("ticks every row on the page at once, and unticks them again", () => {
    render(<PanelList initial={many()} title="People" runAction={vi.fn()} />);
    const all = screen.getByRole("checkbox", { name: "Select every row on this page" });

    fireEvent.click(all);
    expect(screen.getByText("3 selected")).toBeTruthy();

    fireEvent.click(all);
    expect(screen.queryByText(/selected/)).toBeNull();
  });

  it("says all rows are ticked only when they are", () => {
    render(<PanelList initial={many()} title="People" runAction={vi.fn()} />);
    const all = screen.getByRole<HTMLInputElement>("checkbox", {
      name: "Select every row on this page",
    });

    fireEvent.click(screen.getByRole("checkbox", { name: "Select row 1" }));

    // Some but not all: the platform's third state, rather than a tick that
    // would claim the other two rows were chosen.
    expect(all.checked).toBe(false);
    expect(all.indeterminate).toBe(true);
  });

  it("forgets the selection once the page it described is gone", async () => {
    const runAction = vi.fn().mockResolvedValue({ processed: 1, refused: 0 });
    const fetchPage = vi.fn().mockResolvedValue(many());
    render(
      <PanelList
        initial={many()}
        title="People"
        runAction={runAction}
        fetchPage={fetchPage}
      />,
    );

    fireEvent.click(screen.getByRole("checkbox", { name: "Select row 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));

    // The rows it named have just been acted on; keeping the ticks would offer
    // to do it again to rows that may no longer be there.
    await waitFor(() => {
      expect(screen.queryByText(/selected/)).toBeNull();
    });
  });

  it("does not leave the reader on a page the rows have left", async () => {
    // Delete everything on page 3 of 3 and page 3 stops existing. Asking for it
    // again answers with nothing, and the reader is looking at an empty table
    // that says there are records.
    const emptied: RecordsPage = { ...many(), rows: [], total: 6, page: 3, perPage: 3 };
    const first: RecordsPage = { ...many(), total: 6, page: 2, perPage: 3 };
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(emptied)
      .mockResolvedValueOnce(first);
    const runAction = vi.fn().mockResolvedValue({ processed: 3, refused: 0 });
    render(
      <PanelList
        initial={{ ...many(), total: 9, page: 3, perPage: 3 }}
        title="People"
        runAction={runAction}
        fetchPage={fetchPage}
      />,
    );

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select every row on this page" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));

    await waitFor(() => {
      expect(fetchPage).toHaveBeenCalledTimes(2);
    });
    expect(fetchPage.mock.calls[1]?.[0]).toMatchObject({ page: 2 });
  });

  it("takes an empty page at its word when it is the last one there is", async () => {
    // A server saying "six records" and handing back nothing for the last page
    // is contradicting itself. Asking again would not fix it and would spend a
    // round trip finding that out.
    const emptied: RecordsPage = { ...many(), rows: [], total: 6, page: 2, perPage: 3 };
    const fetchPage = vi.fn().mockResolvedValue(emptied);
    const runAction = vi.fn().mockResolvedValue({ processed: 3, refused: 0 });
    render(
      <PanelList
        initial={{ ...many(), total: 6, page: 2, perPage: 3 }}
        title="People"
        runAction={runAction}
        fetchPage={fetchPage}
      />,
    );

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select every row on this page" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));

    await waitFor(() => {
      expect(fetchPage).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText("Nothing to show.")).toBeTruthy();
  });

  it("counts the rows where the server sent no wording", () => {
    const silent = { ...REMOVE, confirmation: {} };
    render(
      <PanelList
        initial={{ ...many(), columns: { ...many().columns, bulkActions: [silent] } }}
        title="People"
        runAction={vi.fn()}
      />,
    );

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select every row on this page" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(screen.getByRole("heading", { name: "Delete 3 records?" })).toBeTruthy();
  });

  it("asks before a bulk action that declared a confirmation", async () => {
    const runAction = vi.fn().mockResolvedValue({ processed: 2, refused: 0 });
    render(
      <PanelList
        initial={{ ...many(), columns: { ...many().columns, bulkActions: [REMOVE] } }}
        title="People"
        runAction={runAction}
      />,
    );

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select every row on this page" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(screen.getByText("Delete this person?")).toBeTruthy();
    expect(runAction).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Delete" })[1] as HTMLElement,
    );
    await waitFor(() => {
      expect(runAction).toHaveBeenCalledWith(
        "DeleteAction",
        [1, 2, 3],
        undefined,
        expect.any(String),
      );
    });
  });
});

describe("an action that collects something first", () => {
  const WITH_FORM = {
    type: "ArchiveAction",
    name: "ArchiveAction",
    trigger: "run",
    label: "Archive",
    hasForm: true,
    confirmation: { heading: "Why?", confirmLabel: "Archive it" },
  } as const;

  const SCHEMA = {
    schema: {
      id: "0",
      type: "Schema",
      children: [{ id: "reason", type: "TextInput", path: "reason", label: "Reason" }],
    },
    // A resolved tree carries an entry per field. Left empty, nothing is ever
    // marked as seen and no error the server sends can be shown.
    state: { reason: "" },
    errors: {},
  };

  const draw = (over: Partial<Record<string, unknown>> = {}) => {
    const runAction = vi.fn().mockResolvedValue({ processed: 1, refused: 0 });
    const actionForm = vi.fn().mockResolvedValue(SCHEMA);
    render(
      <PanelList
        initial={page([WITH_FORM])}
        title="People"
        runAction={runAction}
        actionForm={actionForm}
        actionState={() => () => Promise.resolve({ payload: SCHEMA })}
        {...over}
      />,
    );
    return { runAction, actionForm };
  };

  it("asks the server what to show, rather than showing what the table said", async () => {
    const { actionForm } = draw();

    await pressRow("Archive");

    expect(actionForm).toHaveBeenCalledWith("ArchiveAction", [1]);
  });

  it("runs nothing until the form is submitted", async () => {
    const { runAction } = draw();

    await pressRow("Archive");

    expect(runAction).not.toHaveBeenCalled();
  });

  it("shows the fields the server resolved", async () => {
    draw();

    await pressRow("Archive");

    expect(await screen.findByLabelText("Reason")).toBeTruthy();
  });

  it("sends what was typed, with the selection it was opened for", async () => {
    const { runAction } = draw();

    await pressRow("Archive");
    fireEvent.change(await screen.findByLabelText("Reason"), {
      target: { value: "stale" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Archive it" }));

    await waitFor(() => {
      expect(runAction).toHaveBeenCalledWith(
        "ArchiveAction",
        [1],
        { reason: "stale" },
        expect.any(String),
      );
    });
  });

  it("keeps the dialog open when the server would not accept the form", async () => {
    const runAction = vi.fn().mockResolvedValue({
      processed: 0,
      refused: 0,
      errors: { reason: "This field is required." },
      payload: { ...SCHEMA, errors: { reason: "This field is required." } },
    });
    draw({ runAction });

    await pressRow("Archive");
    fireEvent.click(await screen.findByRole("button", { name: "Archive it" }));

    expect(await screen.findByText("This field is required.")).toBeTruthy();
    expect(screen.getByLabelText("Reason")).toBeTruthy();
  });

  it("still closes a plain confirmation on a click outside it", async () => {
    // The other half of the rule: nothing is lost by dismissing a question, so
    // dismissing it stays as easy as it was.
    render(<PanelList initial={page([REMOVE])} title="People" runAction={vi.fn()} />);

    await pressRow("Delete");
    fireEvent.click(document.querySelector("dialog") as HTMLElement);

    expect(screen.queryByText("Delete this person?")).toBeNull();
  });

  it("does not throw away what was typed on a click outside it", async () => {
    // A question can be dismissed by clicking away from it. A form somebody has
    // filled in cannot: the click is as likely to be a miss as a decision.
    draw();

    await pressRow("Archive");
    fireEvent.change(await screen.findByLabelText("Reason"), {
      target: { value: "stale" },
    });
    fireEvent.click(document.querySelector("dialog") as HTMLElement);

    expect(screen.getByLabelText("Reason")).toBeTruthy();
  });

  it("is not opened when the host cannot carry its round trips either", async () => {
    // Half a host is worse than none: the fields render and every keystroke
    // fails, which reads as the panel being broken rather than unavailable.
    const runAction = vi.fn();
    const actionForm = vi.fn().mockResolvedValue(SCHEMA);
    render(
      <PanelList
        initial={page([WITH_FORM])}
        title="People"
        runAction={runAction}
        actionForm={actionForm}
      />,
    );

    await pressRow("Archive");

    await waitFor(() => {
      expect(actionForm).not.toHaveBeenCalled();
    });
    expect(screen.queryByText("Archive them")).toBeNull();
  });

  it("is not opened at all when the host cannot ask for the schema", async () => {
    const runAction = vi.fn();
    render(
      <PanelList initial={page([WITH_FORM])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");

    expect(runAction).not.toHaveBeenCalled();
    expect(screen.queryByText("Why?")).toBeNull();
  });
});

describe("what the page that sent the reader here said", () => {
  it("is shown on arrival", () => {
    render(
      <PanelList
        initial={page([])}
        title="People"
        flash={{ title: "Person created", tone: "success" }}
      />,
    );

    expect(screen.getByText("Person created")).toBeTruthy();
  });

  it("goes as soon as the reader asks for different rows", async () => {
    // It was about the page that was there when it was written.
    const fetchPage = vi.fn().mockResolvedValue(page([]));
    render(
      <PanelList
        initial={{
          ...page([]),
          columns: {
            ...page([]).columns,
            columns: [
              { type: "TextColumn", path: "title", label: "Headline", sortable: true },
            ],
          },
        }}
        title="People"
        fetchPage={fetchPage}
        flash={{ title: "Person created", tone: "success" }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Headline/ }));

    await waitFor(() => {
      expect(screen.queryByText("Person created")).toBeNull();
    });
  });
});

describe("naming what the reader asked for", () => {
  it("sends a key, so a replayed request is recognised", async () => {
    const runAction = vi.fn().mockResolvedValue(ANSWER);
    render(
      <PanelList initial={page([ARCHIVE])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");

    await waitFor(() => {
      expect(runAction).toHaveBeenCalled();
    });
    expect(runAction.mock.calls[0]?.[3]).toEqual(expect.any(String));
  });

  it("names each press separately, because each is its own intent", async () => {
    const runAction = vi.fn().mockResolvedValue(ANSWER);
    render(
      <PanelList initial={page([ARCHIVE])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");
    // What the first press put on screen, not the call it made: a press while
    // the first is in flight is ignored on purpose, so waiting on the call
    // races the answer being handled.
    expect(await screen.findByText(/^Done/)).toBeTruthy();

    await pressRow("Archive");
    await waitFor(() => {
      expect(runAction).toHaveBeenCalledTimes(2);
    });

    expect(runAction.mock.calls[0]?.[3]).not.toBe(runAction.mock.calls[1]?.[3]);
  });

  it("keeps the name when the request itself failed", async () => {
    // The one case the whole mechanism is for: the request may have reached
    // the server and been carried out, with only the answer lost. Retrying
    // under the same name is what lets the server recognise it.
    const runAction = vi
      .fn()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValue(ANSWER);
    render(
      <PanelList initial={page([ARCHIVE])} title="People" runAction={runAction} />,
    );

    await pressRow("Archive");
    // Waited for what the failure put on screen, not for the call: a press
    // while the first is in flight is ignored on purpose, and waiting on the
    // call alone races the rejection being handled.
    expect(await screen.findByText("network")).toBeTruthy();

    await pressRow("Archive");
    await waitFor(() => {
      expect(runAction).toHaveBeenCalledTimes(2);
    });

    expect(runAction.mock.calls[0]?.[3]).toBe(runAction.mock.calls[1]?.[3]);
  });

  it("keeps the name across a form the server sent back", async () => {
    // The same intent, corrected. The server remembers nothing about a refused
    // form, so reusing the name costs nothing and a network retry in between
    // is still recognised.
    const runAction = vi
      .fn()
      .mockResolvedValueOnce({
        processed: 0,
        refused: 0,
        errors: { reason: "This field is required." },
        payload: { ...SCHEMA_FOR_KEY, errors: { reason: "This field is required." } },
      })
      .mockResolvedValue(ANSWER);
    render(
      <PanelList
        initial={page([WITH_FORM_FOR_KEY])}
        title="People"
        runAction={runAction}
        actionForm={vi.fn().mockResolvedValue(SCHEMA_FOR_KEY)}
        actionState={() => () => Promise.resolve({ payload: SCHEMA_FOR_KEY })}
      />,
    );

    await pressRow("Archive");
    fireEvent.click(await screen.findByRole("button", { name: "Archive it" }));
    // The refusal, on the field it is about. Waiting on the call instead would
    // race the form coming back and the dialog being pressable again.
    expect(await screen.findByText("This field is required.")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "stale" } });
    fireEvent.click(screen.getByRole("button", { name: "Archive it" }));
    await waitFor(() => {
      expect(runAction).toHaveBeenCalledTimes(2);
    });

    // A refusal changed nothing, so the second attempt is its own intent.
    expect(runAction.mock.calls[0]?.[3]).not.toBe(runAction.mock.calls[1]?.[3]);
  });
});

const WITH_FORM_FOR_KEY = {
  type: "ArchiveAction",
  name: "ArchiveAction",
  trigger: "run",
  label: "Archive",
  hasForm: true,
  confirmation: { heading: "Why?", confirmLabel: "Archive it" },
} as const;

const SCHEMA_FOR_KEY = {
  schema: {
    id: "0",
    type: "Schema",
    children: [{ id: "reason", type: "TextInput", path: "reason", label: "Reason" }],
  },
  state: { reason: "" },
  errors: {},
};

describe("a view opened in place", () => {
  const showing = (): RecordsPage => ({
    rows: [{ id: 1, title: "Ada" }],
    total: 1,
    page: 1,
    perPage: 25,
    recordKey: "id",
    columns: {
      columns: [{ type: "TextColumn", path: "title", label: "Title" }],
      filters: [],
      headerActions: [],
      bulkActions: [],
      actions: [
        { type: "ViewAction", name: "ViewAction", label: "View", trigger: "show" },
      ],
    },
  });

  const infolist: SchemaPayload = {
    schema: {
      id: "0",
      type: "Schema",
      children: [
        { id: "one", type: "TextEntry", path: "title", label: "Title", value: "Ada" },
      ],
    },
    state: { title: "Ada" },
    errors: {},
  };

  const press = async (
    actionContent = vi.fn().mockResolvedValue(infolist),
  ): Promise<{ container: HTMLElement; actionContent: ReturnType<typeof vi.fn> }> => {
    const { container } = render(
      <PanelList
        initial={showing()}
        title="Posts"
        runAction={vi.fn()}
        actionContent={actionContent}
      />,
    );
    await pressRow("View");
    return { container, actionContent };
  };

  it("asks the server what to show, for that row", async () => {
    const { actionContent } = await press();

    await waitFor(() => {
      expect(actionContent).toHaveBeenCalledWith("ViewAction", [1]);
    });
  });

  it("draws what came back, and asks for nothing", async () => {
    const { container } = await press();

    // In the dialog: the row's own cell says "Ada" too, and found anywhere the
    // word proved nothing about what the dialog drew.
    expect(await within(dialogOf(container)).findByText("Ada")).toBeTruthy();
    // Nothing is carried out, so there is nothing to agree to — no footer, and
    // no confirm button that would be agreeing to be shown something.
    expect(container.querySelector(".perch-modal__actions")).toBeNull();
  });

  it("runs nothing at all", async () => {
    // A press on a `show` opens a dialog. The route that carries actions out
    // refuses this one, and the client must not ask it to.
    const runAction = vi.fn();
    render(
      <PanelList
        initial={showing()}
        title="Posts"
        runAction={runAction}
        actionContent={vi.fn().mockResolvedValue(infolist)}
      />,
    );
    await pressRow("View");
    await within(dialogOf(document.body)).findByText("Ada");

    expect(runAction).not.toHaveBeenCalled();
  });

  it("closes on a click outside, having nothing to throw away", async () => {
    // The opposite of a form, which ignores one because the click is as likely
    // a miss as a decision and what it would lose is the reader's.
    const { container } = await press();
    await within(dialogOf(container)).findByText("Ada");
    fireEvent.click(container.querySelector("dialog") as HTMLDialogElement);

    await waitFor(() => {
      expect(container.querySelector("dialog")).toBeNull();
    });
  });

  it("says so while it is on its way", async () => {
    let settle: (payload: SchemaPayload) => void = () => undefined;
    await press(vi.fn().mockReturnValue(new Promise((r) => (settle = r))));

    expect(await screen.findByText("Loading…")).toBeTruthy();
    settle(infolist);
  });
});

describe("how an action's modal opens", () => {
  const asking = (over: Record<string, unknown>): RecordsPage => ({
    rows: [{ id: 1, title: "Ada" }],
    total: 1,
    page: 1,
    perPage: 25,
    recordKey: "id",
    columns: {
      columns: [{ type: "TextColumn", path: "title", label: "Title" }],
      filters: [],
      headerActions: [],
      bulkActions: [],
      actions: [
        {
          type: "ArchiveAction",
          name: "ArchiveAction",
          label: "Archive",
          trigger: "run",
          confirmation: { heading: "Sure?" },
          ...over,
        },
      ],
    },
  });

  const pressed = async (over: Record<string, unknown>): Promise<HTMLElement> => {
    const { container } = render(
      <PanelList
        initial={asking(over)}
        title="Posts"
        runAction={vi.fn().mockResolvedValue({ processed: 1, refused: 0 })}
      />,
    );
    await pressRow("Archive");
    return container;
  };

  it("opens as wide as the action said", async () => {
    const container = await pressed({ modalWidth: "3xl" });

    expect(container.querySelector("dialog")?.getAttribute("data-width")).toBe("3xl");
  });

  it("opens against the side where the action said so", async () => {
    const container = await pressed({ slideOver: true });

    expect(container.querySelector("dialog")?.getAttribute("data-slide-over")).toBe(
      "true",
    );
  });

  it("says nothing where the action said nothing", async () => {
    const container = await pressed({});
    const dialog = container.querySelector("dialog");

    expect(dialog?.hasAttribute("data-width")).toBe(false);
    expect(dialog?.getAttribute("data-slide-over")).toBe("false");
  });
});

describe("an action offered where it can do nothing", () => {
  const page = (deleted?: (string | number)[]): RecordsPage => ({
    rows: [{ id: 1, title: "Ada" }],
    total: 1,
    page: 1,
    perPage: 25,
    recordKey: "id",
    resourcePath: "/admin/posts",
    ...(deleted === undefined ? {} : { deleted }),
    columns: {
      columns: [{ type: "TextColumn", path: "title", label: "Title" }],
      filters: [],
      headerActions: [],
      bulkActions: [],
      actions: [
        // `actsOn` is the server's answer to "which rows does this mean
        // anything on". The client used to work it out from a list of two type
        // names, which is a list that goes wrong on the third action to need it.
        { type: "DeleteAction", name: "DeleteAction", trigger: "run", actsOn: "live" },
        {
          type: "RestoreAction",
          name: "RestoreAction",
          trigger: "run",
          actsOn: "marked",
        },
        // One the client has never heard of, offered on live rows only because
        // the server said so and for no other reason.
        {
          type: "ReplicateAction",
          name: "ReplicateAction",
          label: "Duplicate",
          trigger: "run",
          actsOn: "live",
        },
      ],
    },
  });

  const opened = async (deleted?: (string | number)[]): Promise<HTMLElement> => {
    render(
      <PanelList
        initial={page(deleted)}
        title="Posts"
        runAction={vi.fn().mockResolvedValue({ processed: 1, refused: 0 })}
      />,
    );
    // Opened, and the menu handed back: it is drawn outside the table, against
    // the viewport, so the container no longer holds it.
    fireEvent.keyDown(await screen.findByLabelText("Actions"), { key: "Enter" });
    return screen.getByRole("menu");
  };

  it("does not offer a restore on a row that is not marked", async () => {
    // Measured on screen before this: Restore sat on every row, and pressing it
    // moved nothing — the port answers that no row changed and the page comes
    // back the same.
    const container = await opened();

    expect(within(container).queryByText("Restore")).toBeNull();
    expect(within(container).queryByText("Delete")).not.toBeNull();
  });

  it("does not offer a delete on one that is already marked", async () => {
    const container = await opened([1]);

    expect(within(container).queryByText("Delete")).toBeNull();
    expect(within(container).queryByText("Restore")).not.toBeNull();
  });

  it("hides one it has never heard of, on the server's word alone", async () => {
    // The whole point of moving the rule: a copy cannot reach a marked row —
    // the read that finds its subject leaves those out — and the client knows
    // that without knowing what a copy is.
    expect(within(await opened()).queryByText("Duplicate")).not.toBeNull();
    cleanup();
    expect(within(await opened([1])).queryByText("Duplicate")).toBeNull();
  });
});

describe("a row's actions", () => {
  it("are behind one control rather than spelled out beside the values", async () => {
    render(
      <PanelList
        initial={{
          rows: [{ id: 1, title: "Ada" }],
          total: 1,
          page: 1,
          perPage: 25,
          recordKey: "id",
          resourcePath: "/admin/posts",
          columns: {
            columns: [{ type: "TextColumn", path: "title", label: "Title" }],
            filters: [],
            headerActions: [],
            bulkActions: [],
            actions: [{ type: "DeleteAction", name: "DeleteAction", trigger: "run" }],
          },
        }}
        title="Posts"
        runAction={vi.fn().mockResolvedValue({ processed: 1, refused: 0 })}
      />,
    );

    // Shut to start with: a closed menu draws none of its items, so the words
    // are not on the page at all until a reader asks for them.
    const trigger = await screen.findByLabelText("Actions");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.keyDown(trigger, { key: "Enter" });

    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const menu = screen.getByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: "Delete" })).toBeDefined();
    // Drawn outside the table. The table scrolls sideways for a wide one, and a
    // scrolling box clips in both directions whatever the z-index says —
    // measured on screen: a menu inside it was cut off at the last row.
    expect(document.querySelector(".perch-table")?.contains(menu)).toBe(false);
  });
});

describe("a group of actions over a selection", () => {
  const page = (): RecordsPage => ({
    rows: [{ id: 1, title: "Ada" }],
    total: 1,
    page: 1,
    perPage: 25,
    recordKey: "id",
    columns: {
      columns: [{ type: "TextColumn", path: "title", label: "Title" }],
      filters: [],
      headerActions: [],
      actions: [],
      bulkActions: [
        {
          type: "ArchiveAction",
          name: "ArchiveAction",
          label: "Archive",
          trigger: "run",
        },
        {
          type: "ActionGroup",
          name: "Recovery",
          label: "Recovery",
          icon: "restore",
          trigger: "group",
          children: [
            { type: "RestoreAction", name: "RestoreAction", trigger: "run" },
            {
              type: "ForceDeleteAction",
              name: "ForceDeleteAction",
              trigger: "run",
              danger: true,
            },
          ],
        },
      ],
    },
  });

  const withSelection = async (
    runAction = vi.fn().mockResolvedValue({ processed: 1, refused: 0 }),
  ): Promise<{ container: HTMLElement; runAction: ReturnType<typeof vi.fn> }> => {
    const { container } = render(
      <PanelList initial={page()} title="Posts" runAction={runAction} />,
    );
    fireEvent.click(await screen.findByLabelText("Select row 1"));
    return { container, runAction };
  };

  it("becomes a menu, there being none to sit in", async () => {
    // The opposite of a row, where the actions are already behind one control
    // and a group folds into a section. These are laid out flat, and folding
    // several under one button is the whole point of asking.
    const { container } = await withSelection();

    expect(container.querySelector(".perch-list__bulk-group")).not.toBeNull();
    expect(await screen.findByText("Recovery")).toBeTruthy();
  });

  it("draws the shape its mark names, on the button that opens it", async () => {
    // The same drawing a row's group gets, in a bar where the group is the
    // control rather than a heading inside one.
    const { container } = await withSelection();
    const summary = container.querySelector(".perch-list__bulk-group summary");

    expect(
      summary?.querySelector(".perch-list__bulk-icon")?.tagName.toLowerCase(),
    ).toBe("svg");
    expect(summary?.textContent).toBe("Recovery");
  });

  it("leaves the ones outside it where they were", async () => {
    const { container } = await withSelection();
    const bar = container.querySelector(".perch-list__bulk");

    expect(bar?.querySelector(".perch-button")?.textContent).toBe("Archive");
  });

  it("runs what was pressed, never the group", async () => {
    const { container, runAction } = await withSelection();
    fireEvent.click(
      container.querySelector(".perch-list__bulk-menu button") as HTMLElement,
    );

    await waitFor(() => {
      expect(runAction).toHaveBeenCalledWith(
        "RestoreAction",
        [1],
        undefined,
        expect.anything(),
      );
    });
  });
});

describe("a group on a row the actions inside it do not suit", () => {
  const page = (deleted?: (string | number)[]): RecordsPage => ({
    rows: [{ id: 1, title: "Ada" }],
    total: 1,
    page: 1,
    perPage: 25,
    recordKey: "id",
    ...(deleted === undefined ? {} : { deleted }),
    columns: {
      columns: [{ type: "TextColumn", path: "title", label: "Title" }],
      filters: [],
      headerActions: [],
      bulkActions: [],
      actions: [
        {
          type: "ActionGroup",
          name: "Recovery",
          label: "Recovery",
          trigger: "group",
          children: [
            {
              type: "RestoreAction",
              name: "RestoreAction",
              trigger: "run",
              actsOn: "marked",
            },
            { type: "ForceDeleteAction", name: "ForceDeleteAction", trigger: "run" },
          ],
        },
      ],
    },
  });

  const opened = async (deleted?: (string | number)[]): Promise<HTMLElement> => {
    render(<PanelList initial={page(deleted)} title="Posts" runAction={vi.fn()} />);
    // Opened, and the menu handed back: it is drawn outside the table, against
    // the viewport, so the container no longer holds it.
    fireEvent.keyDown(await screen.findByLabelText("Actions"), { key: "Enter" });
    return screen.getByRole("menu");
  };

  it("asks the question of what it holds, not of the group", async () => {
    // A group has no `actsOn` of its own — it is not the thing that acts. Left
    // unasked, grouping an action was a way of getting it drawn on a row the
    // route refuses it for.
    const container = await opened();

    expect(within(container).queryByText("Restore")).toBeNull();
    expect(within(container).queryByText("Force delete")).not.toBeNull();
  });

  it("keeps the one that suits the row it is on", async () => {
    const container = await opened([1]);

    expect(within(container).queryByText("Restore")).not.toBeNull();
  });

  it("draws no heading where nothing inside it survived", () => {
    // A heading over an empty list is a control saying there is something
    // behind it when there is not.
    const only = page();
    const { container } = render(
      <PanelList
        initial={{
          ...only,
          columns: {
            ...only.columns,
            actions: [
              {
                type: "ActionGroup",
                name: "Recovery",
                label: "Recovery",
                trigger: "group",
                children: [
                  {
                    type: "RestoreAction",
                    name: "RestoreAction",
                    trigger: "run",
                    actsOn: "marked",
                  },
                ],
              },
            ],
          },
        }}
        title="Posts"
        runAction={vi.fn()}
      />,
    );

    expect(container.querySelector(".perch-table__action-group")).toBeNull();
  });
});

describe("the menu a row's actions live in", () => {
  /** The menu opened from the first row, with its button. */
  const opened = (): HTMLElement => {
    render(<PanelList initial={page([ARCHIVE])} title="People" runAction={vi.fn()} />);
    const trigger = screen.getByRole("button", { name: "Actions" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(screen.getByRole("menu")).toBeTruthy();
    return trigger;
  };

  it("closes when the pointer goes down somewhere else", async () => {
    // Reported from the demo: opened, thought better of, clicked away, and
    // still standing over the rows below.
    opened();
    // The menu listens for a press outside it from the next tick on, so the
    // press that opened it is not taken for one.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    // The page itself, which is as far outside the menu as a reader gets.
    fireEvent.pointerDown(document.body);

    await waitFor(() => {
      expect(screen.queryByRole("menu")).toBeNull();
    });
  });

  it("closes on Escape, and gives the focus back to its button", async () => {
    // A menu a mouse can dismiss and a keyboard cannot is one somebody is
    // trapped in, and the focus goes back where it came from.
    const trigger = opened();

    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("menu")).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  });

  it("gives the focus back to its button before what it opened takes it", async () => {
    // Run at once, an action opened its dialog while the menu was still
    // closing, and the focus the dialog would hand back on closing was an
    // item that had already left the page.
    const runAction = vi.fn().mockResolvedValue(ANSWER);
    render(<PanelList initial={page([REMOVE])} title="People" runAction={runAction} />);
    const trigger = screen.getByRole("button", { name: "Actions" });

    await pressRow("Delete");

    expect(screen.getByRole("heading", { name: "Delete this person?" })).toBeTruthy();
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});

describe("where the focus goes once an action has taken its row away", () => {
  // Measured in a browser: the row's menu button went with the row, the focus
  // dropped to the top of the document, and a keyboard reader started again
  // from the navigation.
  const three = (ids: readonly number[]): RecordsPage => ({
    ...page([REMOVE, ARCHIVE]),
    rows: ids.map((id) => ({ id, title: `Row ${String(id)}` })),
    total: ids.length,
  });

  async function remove(row: number, left: readonly number[]): Promise<void> {
    const fetchPage = vi.fn().mockResolvedValue(three(left));
    const runAction = vi.fn().mockResolvedValue(ANSWER);
    render(
      <PanelList
        initial={three([1, 2, 3].slice(0, left.length + 1))}
        title="People"
        runAction={runAction}
        fetchPage={fetchPage}
      />,
    );

    await pressRow("Delete", row);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    // Counted by their menu buttons: a table that empties draws its empty
    // state instead, with no rows at all to count.
    await waitFor(() => {
      expect(screen.queryAllByRole("button", { name: "Actions" })).toHaveLength(
        left.length,
      );
    });
  }

  it("lands on the row that moved up into its place", async () => {
    await remove(1, [1, 3]);

    expect(document.activeElement).toBe(
      screen.getAllByRole("button", { name: "Actions" })[1],
    );
  });

  it("lands on the last row when it was the last one", async () => {
    await remove(2, [1, 2]);

    expect(document.activeElement).toBe(
      screen.getAllByRole("button", { name: "Actions" })[1],
    );
  });

  it("lands on the title when the table has emptied", async () => {
    await remove(0, []);

    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "People" }),
    );
  });

  it("stays where it was when the row is still there", async () => {
    const fetchPage = vi.fn().mockResolvedValue(three([1, 2, 3]));
    const runAction = vi.fn().mockResolvedValue(ANSWER);
    render(
      <PanelList
        initial={three([1, 2, 3])}
        title="People"
        runAction={runAction}
        fetchPage={fetchPage}
      />,
    );

    await pressRow("Archive", 2);
    await waitFor(() => {
      expect(fetchPage).toHaveBeenCalled();
    });

    expect(document.activeElement).toBe(
      screen.getAllByRole("button", { name: "Actions" })[2],
    );
  });
});

describe("a row this reader may not change", () => {
  const EDIT = {
    type: "EditAction",
    name: "EditAction",
    trigger: "link",
    page: "edit",
    changes: true,
  } as const;
  const two = (actions: RecordsPage["columns"]["actions"]): RecordsPage => ({
    ...page(actions),
    rows: [
      { id: 1, title: "Ada" },
      { id: 2, title: "Grace" },
    ],
    total: 2,
    locked: [1],
  });

  it("keeps what does not change it, and loses what does", () => {
    render(
      <PanelList
        initial={two([
          REMOVE,
          { type: "ActionGroup", name: "More", trigger: "group", children: [EDIT] },
        ])}
        title="People"
        runAction={vi.fn().mockResolvedValue(ANSWER)}
      />,
    );

    expect(rowItem("Delete", 0)).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Edit" })).toBeNull();
  });

  it("leaves the other rows alone, and draws no empty menu", () => {
    render(<PanelList initial={two([EDIT])} title="People" />);

    expect(screen.getAllByRole("button", { name: "Actions" })).toHaveLength(1);
    expect(rowItem("Edit").getAttribute("href")).toBe("/admin/people/2/edit");
  });
});
