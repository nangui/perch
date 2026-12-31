/**
 * The bar: `perch resource User` produces a file that compiles, passes the lint
 * and works with no editing. These assert the shape; the compiling half is
 * `generated.test.ts`, which runs the real compiler over it.
 */
import { describe, expect, it } from "vitest";
import type { FieldMeta, Ir, ModelMeta, RelationMeta } from "@perchjs/core";
import { generateResource, slugOf } from "./resource.js";

function field(name: string, over: Partial<FieldMeta> = {}): FieldMeta {
  return {
    name,
    kind: "scalar",
    type: "String",
    isRequired: true,
    isList: false,
    isId: false,
    isUnique: false,
    isReadOnly: false,
    hasDefault: false,
    isLongText: false,
    ...over,
  };
}

const COUNTRY: ModelMeta = {
  name: "Country",
  dbName: "Country",
  primaryKey: field("id", { type: "Int", isId: true, isUnique: true }),
  fields: [field("id", { type: "Int", isId: true, isUnique: true }), field("name")],
  relations: [],
  uniqueConstraints: [["id"]],
  hasSoftDelete: false,
  labelField: "name",
};

const country: RelationMeta = {
  name: "country",
  type: "one",
  targetModel: "Country",
  relationName: "CountryToUser",
  foreignKeyFields: ["countryId"],
  referencedFields: ["id"],
  isRequired: false,
  isList: false,
};

const USER: ModelMeta = {
  name: "User",
  dbName: "users",
  primaryKey: field("id", { type: "Int", isId: true, isUnique: true }),
  fields: [
    field("id", { type: "Int", isId: true, isUnique: true }),
    field("email", { isUnique: true, maxLength: 255 }),
    field("name", { isRequired: false, maxLength: 120 }),
    field("password"),
    field("updatedAt", { type: "DateTime", isReadOnly: true }),
    field("deletedAt", { type: "DateTime", isRequired: false }),
    field("countryId", { type: "Int", isRequired: false }),
  ],
  relations: [country],
  uniqueConstraints: [["id"], ["email"]],
  hasSoftDelete: true,
  labelField: "name",
};

const IR: Ir = { models: [USER, COUNTRY] };
const generated = generateResource(IR, "User");

describe("where it lands", () => {
  it("writes under src/admin/resources, named after the model", () => {
    expect(generated.path).toBe("src/admin/resources/user.resource.ts");
  });

  it("hyphenates a camel-cased model", () => {
    expect(slugOf("OrderLine")).toBe("order-line");
    expect(slugOf("User")).toBe("user");
  });

  it("says which model it is missing rather than writing an empty file", () => {
    expect(() => generateResource(IR, "Ghost")).toThrow(/no model named Ghost/);
  });
});

describe("what it writes", () => {
  it("names the model and leaves the slug to the framework", () => {
    // `@PanelResource` derives `users` from the model. Writing `slug: "user"`
    // here — which the first draft did — overrides that with a different
    // convention, and the panel's URL stops matching its own default.
    expect(generated.contents).toContain('@PanelResource({ model: "User" })');
    expect(generated.contents).not.toContain("slug:");
    expect(generated.contents).toContain("export class UserResource {");
  });

  it("spells out what the schema already knows", () => {
    // Immediately good, not an empty skeleton. None of this is a guess — every
    // call answers a piece of metadata the IR carries.
    expect(generated.contents).toContain(
      'TextInput.make("email").email().maxLength(255).required().unique(),',
    );
    expect(generated.contents).toContain('TextInput.make("name").maxLength(120),');
  });

  it("saves the password it asks for", () => {
    // `.dehydrated(false)` stood here, which is "never saved": the form asked
    // for a password and threw it away.
    expect(generated.contents).toContain(
      'TextInput.make("password").password().required(),',
    );
    expect(generated.contents).not.toContain(".dehydrated(false)");
  });

  it("writes no hook on a model with no password", () => {
    const { contents } = generateResource(IR, "Country");

    expect(contents).not.toContain("mutateFormData");
  });

  it("writes no hook over a password the form does not offer", () => {
    const listed = { ...USER, fields: [field("passwords", { isList: true })] };
    const { contents } = generateResource({ models: [listed, COUNTRY] }, "User");

    expect(contents).toContain("// passwords — not offered");
    expect(contents).not.toContain("mutateFormData");
  });

  it("turns a to-one relation into a select on the key it writes", () => {
    // Named after the column and labelled after the relation: the panel refuses
    // a field that names no column, and nobody reads "Country id".
    expect(generated.contents).toContain(
      'Select.make("countryId").label("Country").relationship("country", "name"),',
    );
  });

  it("comments a to-one whose key is on the other side", () => {
    // Half of a one-to-one. This table has nothing to write.
    const inverse: RelationMeta = {
      ...country,
      name: "passport",
      foreignKeyFields: [],
      referencedFields: [],
    };
    const { contents } = generateResource(
      { models: [{ ...USER, relations: [inverse] }, COUNTRY] },
      "User",
    );

    expect(contents).toContain("// passport — not offered: its key is on Country");
    expect(contents).not.toContain("Select");
  });

  it("comments a to-one held by several columns", () => {
    const composite: RelationMeta = {
      ...country,
      foreignKeyFields: ["countryId", "regionId"],
      referencedFields: ["id", "region"],
    };
    const { contents } = generateResource(
      { models: [{ ...USER, relations: [composite] }, COUNTRY] },
      "User",
    );

    expect(contents).toContain(
      "// country — not offered: its key is countryId + regionId, and a select writes one column",
    );
    expect(contents).not.toContain("Select");
  });

  it("comments an excluded field where it would have been, with the reason", () => {
    // `inferModel` returns them on purpose. Showing them commented is more
    // useful than pretending the column does not exist.
    expect(generated.contents).toContain("// id — not offered: identifier");
    expect(generated.contents).toContain("// updatedAt — not offered: read-only");
    expect(generated.contents).toContain("// deletedAt — not offered: soft-delete");
  });

  it("offers a foreign key once, through its relation", () => {
    expect(generated.contents.match(/countryId/g)).toHaveLength(1);
  });

  it("never puts a password in the table", () => {
    // Third time this default has reached for one in this project: the
    // adapter's search and the route's sort allowlist were narrowed for the
    // same reason. A column is read by a human, and nobody reads a hash.
    expect(generated.contents).not.toContain('TextColumn.make("password")');
  });

  /** The form line written for one column, on a model of nothing else. */
  function lineFor(column: FieldMeta): string | undefined {
    const model = { ...COUNTRY, fields: [column] };
    const { contents } = generateResource({ models: [model] }, "Country");
    return contents
      .slice(contents.indexOf("form():"))
      .split("\n")
      .find((line) => line.includes(`make("${column.name}")`) || line.includes("//"))
      ?.trim();
  }

  it("writes long text as a textarea", () => {
    expect(lineFor(field("bio", { isLongText: true }))).toBe(
      'Textarea.make("bio").required(),',
    );
  });

  it("writes a date as a picker, without a time where the name is a day's", () => {
    expect(lineFor(field("startsAt", { type: "DateTime" }))).toBe(
      'DateTimePicker.make("startsAt").required(),',
    );
    expect(lineFor(field("birthDate", { type: "DateTime", isRequired: false }))).toBe(
      'DateTimePicker.make("birthDate").date(),',
    );
  });

  it("opens a toggle on what the schema fills the column with", () => {
    // Left unsaid, the switch reads off, nothing is sent, and the database
    // writes true: a row that is not what the form showed.
    expect(
      lineFor(field("isActive", { type: "Boolean", hasDefault: true, default: true })),
    ).toBe('Toggle.make("isActive").default(true),');
    expect(lineFor(field("isActive", { type: "Boolean", isRequired: false }))).toBe(
      'Toggle.make("isActive"),',
    );
  });

  it("never requires a toggle, which would be requiring it on", () => {
    // The column refuses null and not false, so off is what it opens on.
    expect(lineFor(field("isActive", { type: "Boolean" }))).toBe(
      'Toggle.make("isActive").default(false),',
    );
  });

  it("asks for uniqueness only of the field that has a word for it", () => {
    expect(lineFor(field("bio", { isLongText: true, isUnique: true }))).toBe(
      'Textarea.make("bio").required(),',
    );
  });

  it("comments a column that holds a list", () => {
    expect(lineFor(field("aliases", { isList: true }))).toBe(
      "// aliases — not offered: it holds a list, and this field one value",
    );
  });

  it("imports exactly the components it used", () => {
    const imports = generated.contents.slice(0, generated.contents.indexOf("}"));

    expect(imports).toContain("TextInput");
    expect(imports).toContain("Select");
    // Nothing it did not reach for: an unused import fails the project's lint,
    // and what is generated has to pass it.
    expect(imports).not.toContain("Toggle");
    expect(imports).not.toContain("DateTimePicker");
  });
});

describe("the table it opens on", () => {
  const POST: ModelMeta = {
    name: "Post",
    dbName: "Post",
    primaryKey: field("id", { type: "Int", isId: true, isUnique: true }),
    fields: [
      field("id", { type: "Int", isId: true, isUnique: true }),
      field("body", { isLongText: true }),
      field("views", { type: "Int" }),
      field("title"),
      field("slug", { isUnique: true }),
      field("status", { kind: "enum", enumValues: ["draft", "live"] }),
      field("pinned", { type: "Boolean" }),
      field("publishAt", { type: "DateTime", isRequired: false }),
      field("createdAt", { type: "DateTime", isReadOnly: true }),
      field("updatedAt", { type: "DateTime", isReadOnly: true }),
      field("countryId", { type: "Int" }),
    ],
    relations: [country],
    uniqueConstraints: [],
    hasSoftDelete: false,
    labelField: "title",
  };

  /** What the table of one model says, a line each and without its margin. */
  function table(over: Partial<ModelMeta> = {}, country = COUNTRY): readonly string[] {
    const model = { ...POST, ...over };
    const { contents } = generateResource({ models: [model, country] }, "Post");
    return contents
      .slice(contents.indexOf("table():"), contents.indexOf("form():"))
      .split("\n")
      .map((line) => line.trim());
  }
  const columns = (over: Partial<ModelMeta> = {}): readonly string[] =>
    table(over).filter((line) => /^\w+Column\./.test(line));
  const only = (...fields: readonly FieldMeta[]): Partial<ModelMeta> => ({
    fields: [field("title"), ...fields],
    relations: [],
  });

  it("shows six columns, the ones a row is told apart by first", () => {
    expect(columns()).toEqual([
      'TextColumn.make("title").searchable().sortable(),',
      'TextColumn.make("slug").searchable().sortable(),',
      'TextColumn.make("country.name").label("Country"),',
      'BadgeColumn.make("status"),',
      'IconColumn.make("pinned").boolean(),',
      'TextColumn.make("publishAt").dateTime().sortable(),',
    ]);
  });

  it("fills what is left with the plain columns", () => {
    expect(columns(only(field("views", { type: "Int" })))).toEqual([
      'TextColumn.make("title").searchable().sortable(),',
      'TextColumn.make("views").sortable(),',
    ]);
  });

  it("keeps the date a row was made for whoever asks for it", () => {
    const made = field("createdAt", { type: "DateTime", isReadOnly: true });
    const changed = field("updatedAt", { type: "DateTime", isReadOnly: true });

    expect(columns(only(changed, made, field("views", { type: "Int" })))).toEqual([
      'TextColumn.make("title").searchable().sortable(),',
      'TextColumn.make("views").sortable(),',
      'TextColumn.make("createdAt").dateTime().sortable().toggleable(true),',
    ]);
  });

  it("reads a day in the zone it was written in", () => {
    // Midnight UTC is the evening before for half the world.
    expect(columns(only(field("birthDate", { type: "DateTime" })))).toContain(
      'TextColumn.make("birthDate").dateTime({ timezone: "UTC" }).sortable(),',
    );
  });

  it("searches text and nothing else, which the boot would refuse", () => {
    expect(columns(only(field("number", { type: "Int", isUnique: true })))).toContain(
      'TextColumn.make("number").sortable(),',
    );
  });

  it("does not search a column of identifiers", () => {
    // `@db.Uuid` is a string to the schema and not to PostgreSQL, and nothing
    // here can tell the two apart.
    expect(columns(only(field("externalId", { isUnique: true })))).toContain(
      'TextColumn.make("externalId").sortable(),',
    );
  });

  it("leaves a secret out and says so", () => {
    const secrets = ["resetToken", "apiKey", "clientSecret", "pinHash"].map((name) =>
      field(name, { isUnique: true }),
    );
    const lines = table(only(...secrets));

    expect(lines.filter((line) => /^\w+Column\./.test(line))).toHaveLength(1);
    expect(lines).toContain("// apiKey — left out: it reads as a secret");
  });

  it("opens on the key where the name of the row would be a secret", () => {
    const lines = table({
      fields: [POST.primaryKey, field("token", { isUnique: true })],
      relations: [],
      labelField: "token",
    });

    expect(lines).toContain('TextColumn.make("id").sortable(),');
    expect(lines).toContain('.defaultSort("id");');
    expect(lines.join("\n")).not.toContain('make("token")');
  });

  it("shows no relation that is read by a secret", () => {
    const secret = {
      ...COUNTRY,
      fields: [POST.primaryKey, field("token")],
      labelField: "token",
    };

    expect(table({}, secret).join("\n")).not.toContain("country.token");
  });

  it("filters by what holds a few values", () => {
    const lines = table();

    expect(lines).toContain(
      'SelectFilter.make("status").options({ "draft": "draft", "live": "live" }),',
    );
    expect(lines).toContain('TernaryFilter.make("pinned"),');
  });

  it("writes no filters where there is nothing to filter by", () => {
    expect(table(only()).join("\n")).not.toContain(".filters(");
  });

  it("edits, deletes and creates", () => {
    expect(table()).toContain(".actions([EditAction.make(), DeleteAction.make()])");
    expect(table()).toContain(".headerActions([CreateAction.make()])");
    expect(table()).toContain('.defaultSort("title");');
  });

  it("gives back what a soft delete hid", () => {
    // Without these the row is still there and nobody can reach it.
    const lines = table({ hasSoftDelete: true });

    expect(lines).toContain("TrashedFilter.make(),");
    expect(lines).toContain(
      ".actions([EditAction.make(), DeleteAction.make(), RestoreAction.make()])",
    );
  });
});
