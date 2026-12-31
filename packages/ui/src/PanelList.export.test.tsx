/**
 * @vitest-environment jsdom
 *
 * Taking the list away as a file.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerBuiltInColumns, resetColumnRegistry } from "./index.js";
import type { RecordsPage } from "./PanelList.js";
import { PanelList } from "./PanelList.js";

const EXPORT = {
  type: "ExportAction",
  name: "ExportAction",
  trigger: "export",
} as const;
const EXCEL = { ...EXPORT, name: "excel", label: "For Excel" } as const;
const CREATE = { type: "CreateAction", name: "CreateAction", trigger: "link" } as const;

const page = (over: Partial<RecordsPage> = {}): RecordsPage => ({
  rows: [{ id: 1, title: "Ada" }],
  total: 60,
  page: 2,
  perPage: 25,
  sort: { path: "title", direction: "desc" },
  search: "a",
  filters: { team: "red" },
  columns: {
    columns: [{ type: "TextColumn", path: "title", label: "Headline", sortable: true }],
    actions: [],
    filters: [],
    headerActions: [EXPORT, EXCEL, CREATE],
    bulkActions: [],
  },
  recordKey: "id",
  resourcePath: "/admin/people",
  ...over,
});

beforeEach(() => {
  resetColumnRegistry();
  registerBuiltInColumns();
});
afterEach(cleanup);

const button = (name: string): HTMLElement => screen.getByRole("button", { name });

describe("the export button", () => {
  it("stands beside the create link, one for each export declared", () => {
    render(<PanelList title="People" initial={page()} exportList={vi.fn()} />);

    expect(button("Export")).toBeDefined();
    expect(button("For Excel")).toBeDefined();
    expect(screen.getByRole("link", { name: "Create" })).toBeDefined();
  });

  it("is not drawn where nothing would carry it out", () => {
    render(<PanelList title="People" initial={page()} />);
    expect(screen.queryByRole("button", { name: "Export" })).toBeNull();
    expect(screen.getByRole("link", { name: "Create" })).toBeDefined();
  });

  it("asks for the rows on screen, whichever page of them it is", async () => {
    const exportList = vi.fn(() => Promise.resolve());
    render(<PanelList title="People" initial={page()} exportList={exportList} />);
    await act(async () => {
      fireEvent.click(button("For Excel"));
      await Promise.resolve();
    });

    expect(exportList).toHaveBeenCalledExactlyOnceWith("excel", {
      sort: { path: "title", direction: "desc" },
      search: "a",
      filters: { team: "red" },
    });
  });

  it("asks once while a file is on its way, and says that it is", async () => {
    let done = (): void => undefined;
    const exportList = vi.fn(() => new Promise<void>((resolve) => (done = resolve)));
    render(<PanelList title="People" initial={page()} exportList={exportList} />);

    button("Export").focus();
    fireEvent.click(button("Export"));
    fireEvent.click(button("Export"));
    fireEvent.click(button("For Excel"));
    expect(exportList).toHaveBeenCalledTimes(1);
    expect(button("Export").getAttribute("aria-busy")).toBe("true");
    expect(button("Export").getAttribute("aria-disabled")).toBe("true");
    expect(button("For Excel").getAttribute("aria-busy")).toBeNull();
    // Disabled for real, it would drop the focus a keyboard is holding.
    expect(document.activeElement).toBe(button("Export"));

    act(() => {
      done();
    });
    await waitFor(() => {
      expect(button("Export").getAttribute("aria-disabled")).toBeNull();
    });
    fireEvent.click(button("Export"));
    expect(exportList).toHaveBeenCalledTimes(2);
  });

  it("says why there is no file, and can be pressed again", async () => {
    const exportList = vi.fn(() => Promise.reject(new Error("More than 3 rows.")));
    render(<PanelList title="People" initial={page()} exportList={exportList} />);
    fireEvent.click(button("Export"));

    expect(await screen.findByText("More than 3 rows.")).toBeDefined();
    expect(button("Export").getAttribute("aria-disabled")).toBeNull();
  });

  it("is not offered again where the list is empty", () => {
    const empty = page({ rows: [], total: 0 });
    render(
      <PanelList
        title="People"
        exportList={vi.fn()}
        initial={{
          ...empty,
          columns: {
            ...empty.columns,
            empty: { heading: "Nobody", actions: ["CreateAction", "ExportAction"] },
          },
        }}
      />,
    );
    expect(screen.getAllByRole("button", { name: "Export" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "Create" })).toHaveLength(2);
  });
});
