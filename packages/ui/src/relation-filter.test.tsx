/**
 * @vitest-environment jsdom
 *
 * Narrowing a list to the rows of one other row, from the filters' panel.
 *
 * What is held: that nothing is asked for before the panel is opened, that a
 * reader sees names and a link carries keys, and that a row the first choices
 * do not hold is still named.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { FilterNode } from "@perchjs/core";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { registerBuiltInColumns, resetColumnRegistry } from "./index.js";
import type { RecordsPage } from "./PanelList.js";
import { PanelList } from "./PanelList.js";
import { PanelRelations } from "./PanelRelations.js";

beforeAll(() => {
  const element = Element.prototype as unknown as Record<string, unknown>;
  element["hasPointerCapture"] = () => false;
  element["setPointerCapture"] = () => undefined;
  element["releasePointerCapture"] = () => undefined;
  element["scrollIntoView"] = () => undefined;
});
beforeEach(() => {
  resetColumnRegistry();
  registerBuiltInColumns();
});
afterEach(cleanup);

const CUSTOMER: FilterNode = {
  type: "SelectFilter",
  name: "customerId",
  label: "Customer",
  relationship: true,
  searchable: true,
};
const PLAIN: FilterNode = {
  type: "SelectFilter",
  name: "customerId",
  label: "Customer",
  relationship: true,
};
const FIRST = [
  { value: "1", label: "Ada" },
  { value: "2", label: "Grace" },
];

const page = (filter: FilterNode, over: Partial<RecordsPage> = {}): RecordsPage => ({
  rows: [{ id: 1, reference: "A" }],
  total: 1,
  page: 1,
  perPage: 25,
  columns: {
    columns: [{ type: "TextColumn", path: "reference" }],
    actions: [],
    filters: [filter],
    headerActions: [],
    bulkActions: [],
  },
  recordKey: "id",
  ...over,
});

/** A server holding the first two, and one more that has to be searched for. */
const server = () =>
  vi.fn((_: string, term?: string) =>
    Promise.resolve(term === undefined ? FIRST : [{ value: "60", label: "Zoé" }]),
  );

const settle = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
  });
};
const openFilters = async (): Promise<void> => {
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  await settle();
};
const control = (): HTMLElement => screen.getByLabelText("Customer");
const offered = (): (string | null)[] =>
  screen.getAllByRole("option").map((one) => one.textContent);
const take = (name: string): void => {
  fireEvent.mouseDown(screen.getByRole("option", { name }));
};
const apply = async (): Promise<void> => {
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await settle();
};

describe("a filter by a relation, searched", () => {
  it("asks for its choices once the panel is opened, and not before", async () => {
    const filterOptions = server();
    render(
      <PanelList
        title="Orders"
        initial={page(CUSTOMER)}
        fetchPage={vi.fn()}
        filterOptions={filterOptions}
      />,
    );
    await settle();
    expect(filterOptions).not.toHaveBeenCalled();

    await openFilters();
    expect(filterOptions).toHaveBeenCalledExactlyOnceWith("customerId");
    expect(control().textContent).toBe("Any");
    fireEvent.click(control());
    expect(offered()).toEqual(["Any", "Ada", "Grace"]);
  });

  it("sends the key of the row chosen by its name", async () => {
    const fetchPage = vi.fn(() => Promise.resolve(page(CUSTOMER)));
    render(
      <PanelList
        title="Orders"
        initial={page(CUSTOMER)}
        fetchPage={fetchPage}
        filterOptions={server()}
      />,
    );
    await openFilters();
    fireEvent.click(control());
    take("Grace");
    expect(control().textContent).toBe("Grace");
    // Choosing is not applying: the other filters may not be filled in yet.
    expect(fetchPage).not.toHaveBeenCalled();

    await apply();
    expect(fetchPage).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ filters: { customerId: "2" }, page: 1 }),
    );
  });

  it("keeps the name of a row only a search found", async () => {
    const filterOptions = server();
    render(
      <PanelList
        title="Orders"
        initial={page(CUSTOMER)}
        fetchPage={vi.fn()}
        filterOptions={filterOptions}
      />,
    );
    await openFilters();
    fireEvent.click(control());
    fireEvent.change(screen.getByRole("combobox", { name: "Search Customer" }), {
      target: { value: "zo" },
    });
    await waitFor(() => {
      expect(offered()).toEqual(["Zoé"]);
    });
    expect(filterOptions).toHaveBeenLastCalledWith("customerId", "zo");

    take("Zoé");
    expect(control().textContent).toBe("Zoé");
    fireEvent.click(control());
    expect(offered()).toEqual(["Any", "Zoé", "Ada", "Grace"]);
  });

  it("names the row in use, on its chip and in the panel, and lets go of it", async () => {
    const used = page(
      { ...CUSTOMER, options: [{ value: "60", label: "Zoé" }] },
      { filters: { customerId: "60" } },
    );
    const fetchPage = vi.fn(() => Promise.resolve(page(CUSTOMER)));
    render(
      <PanelList
        title="Orders"
        initial={used}
        fetchPage={fetchPage}
        filterOptions={server()}
      />,
    );
    expect(screen.getByText(/Zoé/)).toBeDefined();

    await openFilters();
    expect(control().textContent).toBe("Zoé");
    fireEvent.click(control());
    take("Any");
    expect(control().textContent).toBe("Any");
    await apply();
    expect(fetchPage).toHaveBeenCalledExactlyOnceWith(
      expect.not.objectContaining({ filters: expect.anything() }),
    );
  });

  it("shows the key of a row that is gone", async () => {
    render(
      <PanelList
        title="Orders"
        initial={page(CUSTOMER, { filters: { customerId: "99" } })}
        fetchPage={vi.fn()}
        filterOptions={server()}
      />,
    );
    await openFilters();
    expect(control().textContent).toBe("99");
  });

  it("says that the choices could not be had, and asks again when reopened", async () => {
    const filterOptions = vi
      .fn()
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValue(FIRST);
    render(
      <PanelList
        title="Orders"
        initial={page(CUSTOMER)}
        fetchPage={vi.fn()}
        filterOptions={filterOptions}
      />,
    );
    await openFilters();
    expect(screen.getByRole("alert").textContent).toContain("Could not load");

    await openFilters();
    await openFilters();
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(control());
    expect(offered()).toEqual(["Any", "Ada", "Grace"]);
  });
});

describe("a filter by a relation, without a search", () => {
  it("is the plain list, with the row in use in it", async () => {
    const used = page(
      { ...PLAIN, options: [{ value: "60", label: "Zoé" }] },
      { filters: { customerId: "60" } },
    );
    render(
      <PanelList
        title="Orders"
        initial={used}
        fetchPage={vi.fn()}
        filterOptions={server()}
      />,
    );
    await openFilters();
    expect(control().textContent).toBe("Zoé");
    fireEvent.keyDown(control(), { key: "Enter" });
    expect(screen.queryByRole("combobox", { name: /Search/ })).toBeNull();
    expect(offered().map((one) => one?.replace("✓", ""))).toEqual([
      "Any",
      "Zoé",
      "Ada",
      "Grace",
    ]);
  });
});

it("is not drawn where nobody can be asked", () => {
  render(<PanelList title="Orders" initial={page(CUSTOMER)} fetchPage={vi.fn()} />);
  expect(screen.queryByRole("button", { name: /^Filters/ })).toBeNull();
});

it("asks a relation manager's own list", async () => {
  const filterOptions = vi.fn(() => Promise.resolve(FIRST));
  render(
    <PanelRelations
      relations={[{ relation: "orders", label: "Orders" }]}
      fetchPage={() => Promise.resolve(page(CUSTOMER))}
      runAction={vi.fn()}
      actionForm={vi.fn()}
      actionState={vi.fn()}
      filterOptions={filterOptions}
    />,
  );
  await settle();
  await openFilters();
  expect(filterOptions).toHaveBeenCalledExactlyOnceWith("orders", "customerId");
});
