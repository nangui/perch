import { describe, expect, it } from "vitest";
import { ExportAction } from "./action.js";
import { auditTable } from "./audit.js";
import type { Column } from "./column.js";
import {
  AvatarColumn,
  BadgeColumn,
  IconColumn,
  ImageColumn,
  TextColumn,
} from "./column.js";
import type { Row } from "./data-adapter.js";
import { writeCsv } from "./export-file.js";
import type { FieldMeta, Ir, ModelMeta } from "./ir.js";
import { DeleteAction } from "./action.js";
import { Schema } from "./layout.js";
import { serialiseTable, Table } from "./table.js";

const field = (name: string, type: FieldMeta["type"]): FieldMeta => ({
  name,
  kind: "scalar",
  type,
  isRequired: true,
  isList: false,
  isId: name === "id",
  isUnique: name === "id",
  isReadOnly: false,
  hasDefault: false,
  isLongText: false,
});

const model = (over: Pick<ModelMeta, "name" | "fields" | "relations">): ModelMeta => ({
  dbName: over.name,
  primaryKey: field("id", "Int"),
  uniqueConstraints: [],
  labelField: "name",
  hasSoftDelete: false,
  ...over,
});

const IR: Ir = {
  models: [
    model({
      name: "Order",
      fields: [
        field("id", "Int"),
        field("name", "String"),
        field("total", "Decimal"),
        field("serial", "BigInt"),
        field("paid", "Boolean"),
        field("placedAt", "DateTime"),
        field("meta", "Json"),
      ],
      relations: [],
    }),
  ],
};

const MARK = "\uFEFF";

function lines(columns: readonly Column[], rows: readonly Row[], delimiter?: string) {
  const text = writeCsv({
    ir: IR,
    model: "Order",
    table: Table.make().columns(columns),
    rows,
    ...(delimiter === undefined ? {} : { delimiter }),
  });
  expect(text.startsWith(MARK)).toBe(true);
  expect(text.endsWith("\r\n")).toBe(true);
  return text.slice(1, -2).split("\r\n");
}

const cell = (column: Column, row: Row): string | undefined =>
  lines([column], [row])[1];

describe("the file", () => {
  it("opens with the headings the list shows, in its order", () => {
    expect(
      lines([TextColumn.make("name").label("Customer"), TextColumn.make("id")], []),
    ).toEqual(["Customer,Id"]);
  });

  it("quotes what would otherwise be read as two cells", () => {
    expect(cell(TextColumn.make("name"), { name: 'Ada, "the first"' })).toBe(
      '"Ada, ""the first"""',
    );
    const broken = writeCsv({
      ir: IR,
      model: "Order",
      table: Table.make().columns([TextColumn.make("name")]),
      rows: [{ name: "one\ntwo" }],
    });
    expect(broken).toBe(`${MARK}Name\r\n"one\ntwo"\r\n`);
  });

  it("separates with what it is told, and quotes for that one", () => {
    const columns = [TextColumn.make("name"), TextColumn.make("id")];
    expect(lines(columns, [{ id: 1, name: "a;b" }], ";")).toEqual([
      "Name;Id",
      '"a;b";1',
    ]);
  });
});

describe("a value", () => {
  it("is what the row holds and not how the list draws it", () => {
    const row = { total: 1234.5, name: "open", paid: false };
    expect(cell(TextColumn.make("total").money("EUR"), row)).toBe("1234.5");
    expect(cell(BadgeColumn.make("name").color("success"), row)).toBe("open");
    expect(cell(IconColumn.make("paid").boolean(), row)).toBe("false");
  });

  it("keeps every digit of a number a double would round", () => {
    // What Prisma answers: an object that prints an exponent unless it is asked
    // for plain notation.
    const decimal = { toString: () => "1e-8", toFixed: () => "0.00000001" };
    expect(cell(TextColumn.make("total"), { total: decimal })).toBe("0.00000001");
    expect(cell(TextColumn.make("serial"), { serial: "9007199254740993" })).toBe(
      "9007199254740993",
    );
  });

  it("is nothing where the row holds nothing, whatever the list says there", () => {
    expect(cell(TextColumn.make("name").placeholder("Unknown"), { name: null })).toBe(
      "",
    );
    // A default is a value to read, not words to show.
    expect(cell(TextColumn.make("total").default(0), { total: null })).toBe("0");
  });

  it("is every value of a column that holds a list", () => {
    expect(cell(TextColumn.make("tags"), { tags: ["tea", "milk"] })).toBe(
      '"tea, milk"',
    );
    expect(cell(TextColumn.make("tags"), { tags: [] })).toBe("");
    expect(cell(TextColumn.make("tags"), { tags: ["=1", "b"] })).toBe(`"'=1, b"`);
    expect(cell(TextColumn.make("tags"), { tags: [-1, 2] })).toBe(`"'-1, 2"`);
  });

  it("is the document of a column of JSON", () => {
    expect(cell(TextColumn.make("meta"), { meta: { a: 1 } })).toBe('"{""a"":1}"');
  });
});

describe("a date", () => {
  const placedAt = new Date("2026-07-14T22:05:09.123Z");

  it("reads as a spreadsheet reads one, in UTC, and says so", () => {
    expect(lines([TextColumn.make("placedAt")], [{ placedAt }])).toEqual([
      "Placed at (UTC)",
      "2026-07-14 22:05:09",
    ]);
  });

  it("follows the zone its column names, across midnight", () => {
    const column = TextColumn.make("placedAt").dateTime({ timezone: "Europe/Paris" });
    expect(lines([column], [{ placedAt }])).toEqual([
      "Placed at (Europe/Paris)",
      "2026-07-15 00:05:09",
    ]);
  });

  it("is read from text where an adapter answers text", () => {
    expect(
      cell(TextColumn.make("placedAt"), { placedAt: "2026-07-14T22:05:09.000Z" }),
    ).toBe("2026-07-14 22:05:09");
  });
});

describe("a day", () => {
  const bornOn = new Date("2026-07-14T00:00:00.000Z");

  it("is written without an hour, and without a zone it does not have", () => {
    expect(lines([TextColumn.make("placedAt").date()], [{ placedAt: bornOn }])).toEqual(
      ["Placed at", "2026-07-14"],
    );
  });

  it("is the one its own zone was on", () => {
    // Midnight in Paris, which is still the evening before in UTC.
    const paris = new Date("2026-07-13T22:00:00.000Z");
    const column = TextColumn.make("placedAt");
    expect(cell(column.date({ timezone: "Europe/Paris" }), { placedAt: paris })).toBe(
      "2026-07-14",
    );
    expect(cell(column.date(), { placedAt: paris })).toBe("2026-07-13");
  });

  it("stays itself where the value was a day already", () => {
    const column = TextColumn.make("day")
      .value(() => "2026-07-14")
      .date({ timezone: "America/New_York" });
    expect(cell(column, { day: "2026-07-14" })).toBe("2026-07-14");
  });
});

describe("a text a spreadsheet would run", () => {
  it.each([
    "=1+1",
    "+33612345678",
    "-2+3",
    "@SUM(A1)",
    "\tx",
    "＝1",
    "＋1",
    "－1",
    "＠A",
  ])("is preceded by an apostrophe: %j", (name) => {
    expect(cell(TextColumn.make("name"), { name })?.replaceAll('"', "")).toBe(
      `'${name}`,
    );
  });

  it("counts a line break at the front, which is quoted as well", () => {
    for (const start of ["\r", "\n"]) {
      const text = writeCsv({
        ir: IR,
        model: "Order",
        table: Table.make().columns([TextColumn.make("name")]),
        rows: [{ name: `${start}=1` }],
      });
      expect(text).toBe(`${MARK}Name\r\n"'${start}=1"\r\n`);
    }
  });

  it("leaves a negative number alone, however it arrives", () => {
    expect(cell(TextColumn.make("total"), { total: -5 })).toBe("-5");
    expect(cell(TextColumn.make("total"), { total: "-5.10" })).toBe("-5.10");
    expect(cell(TextColumn.make("serial"), { serial: "-12" })).toBe("-12");
  });

  it("does not take a column's word for it that text is a number", () => {
    expect(cell(TextColumn.make("total"), { total: "-1+cmd" })).toBe("'-1+cmd");
  });

  it("reaches headings and computed cells", () => {
    const column = TextColumn.make("made")
      .label("=A1")
      .value(() => "=A1");
    expect(lines([column], [{ made: "=A1" }])).toEqual(["'=A1", "'=A1"]);
  });
});

describe("a column that draws several values", () => {
  it("gives the name and its second line a column each, and no picture", () => {
    const column = AvatarColumn.make("name").image("face").description("email");
    const row = { name: "Ada", face: "k/1.png", email: "ada@x.test" };
    expect(lines([column], [row])).toEqual(["Name,Email", "Ada,ada@x.test"]);
  });

  it("writes the address of an image, and only one a browser may fetch", () => {
    const table = Table.make().columns([ImageColumn.make("name").disk("public")]);
    const text = writeCsv({
      ir: IR,
      model: "Order",
      table,
      rows: [{ name: "k/1.png" }],
      context: { fileUrl: (disk, key) => `https://cdn.test/${disk}/${key}` },
    });
    expect(text).toContain("https://cdn.test/public/k/1.png");
    expect(cell(ImageColumn.make("name"), { name: "javascript:alert(1)" })).toBe("");
  });
});

describe("the action", () => {
  const complaints = (table: Table): string[] =>
    auditTable(table).map((one) => `${one.field}: ${one.problem}`);

  it("tells the client what it is, and none of how it is made", () => {
    const table = Table.make().headerActions([
      ExportAction.make()
        .delimiter(";")
        .limit(5)
        .authorize(() => true),
    ]);
    expect(serialiseTable(table).headerActions).toEqual([
      { type: "ExportAction", name: "ExportAction", trigger: "export" },
    ]);
  });

  it("holds ten thousand rows and a comma unless told otherwise", () => {
    expect(ExportAction.make().state).toMatchObject({ rows: 10_000, delimiter: "," });
    expect(
      ExportAction.make().limit(50).delimiter(";").label("CSV").state,
    ).toMatchObject({ rows: 50, delimiter: ";", label: "CSV" });
  });

  it("asks its guard about the reader", async () => {
    const mine = ExportAction.make().authorize((user) => user === "ada");
    expect(await mine.allows("ada")).toBe(true);
    expect(await mine.allows("bob")).toBe(false);
    expect(await ExportAction.make().allows("bob")).toBe(true);
  });

  it("is refused at boot where it could not work", () => {
    const one = ExportAction.make();
    expect(complaints(Table.make().headerActions([one]))).toEqual([]);
    expect(complaints(Table.make().actions([one]))[0]).toContain("header action");
    expect(complaints(Table.make().bulkActions([one]))[0]).toContain("header action");
    for (const wrong of ["", ";;", '"', "\n", "é", "a", "1", "-", "."]) {
      expect(
        complaints(Table.make().headerActions([one.delimiter(wrong)]))[0],
        JSON.stringify(wrong),
      ).toContain("separate");
    }
    expect(complaints(Table.make().headerActions([one.delimiter("\t")]))).toEqual([]);
    for (const wrong of [0, -1, 1.5, Number.NaN, Infinity]) {
      expect(complaints(Table.make().headerActions([one.limit(wrong)]))[0]).toContain(
        "limit",
      );
    }
    expect(
      complaints(Table.make().headerActions([one.form(Schema.make([]))]))[0],
    ).toContain("form");
    expect(
      complaints(Table.make().headerActions([one.action(() => undefined)]))[0],
    ).toContain("action()");
    expect(
      complaints(
        Table.make().columns([
          TextColumn.make("placedAt").dateTime({ timezone: "Europe/Pariss" }),
        ]),
      )[0],
    ).toContain("Europe/Pariss");
    expect(complaints(Table.make().actions([DeleteAction.make()]))).toEqual([]);
  });
});
