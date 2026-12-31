/**
 * `perch resource <Model>`.
 *
 * The differentiating criterion: a generated resource has to be *immediately
 * good, not an empty skeleton*. So it is not a template with holes. Every line
 * below comes from `inferModel`, which is the same inference the panel itself
 * runs — one source, so a generated file and a hand-written one cannot disagree
 * about what a column means.
 *
 * A field the form does not offer is written out as a comment carrying its
 * reason. `inferModel` returns those deliberately: showing them commented is
 * more useful than pretending the column does not exist, and it tells whoever
 * reads the file why the generator left it alone.
 */
import type {
  ComponentKind,
  FieldMeta,
  InferredField,
  Ir,
  ModelMeta,
} from "@perchjs/core";
import { findModel, inferModel, titled, tokenize } from "@perchjs/core";
import type { Entry } from "./module-edit.js";
import { importFrom, normaliseRoot } from "./module-edit.js";

/**
 * The components this writes, each of which `@perchjs/core` exports a builder
 * for.
 *
 * `inferModel` names one that is not built yet, `CodeEditor`. Emitting it would
 * import a name that does not exist, and what is generated has to compile. So a
 * field that needs one is written as a comment saying which component it wants,
 * which is a line to finish rather than a build to fix.
 */
const BUILDABLE = new Set<ComponentKind>([
  "TextInput",
  "Textarea",
  "Toggle",
  "Select",
  "DateTimePicker",
]);

export interface ResourceSource {
  readonly path: string;
  readonly contents: string;
  /** What the panel module has to name to put it on the panel. */
  readonly className: string;
}

/**
 * The file's name, hyphenated: `OrderLine` → `order-line`.
 *
 * Not the URL. `@PanelResource` derives that from the model — `order-lines`,
 * pluralised — and this file writes no `slug`, so that convention holds. The
 * first draft wrote `slug: "user"`, which quietly overrode the framework's own
 * default with a different one.
 */
export function slugOf(model: string): string {
  return model.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

export function generateResource(ir: Ir, model: string, src = "src"): ResourceSource {
  const meta = findModel(ir, model);
  if (meta === undefined) {
    throw new Error(
      `no model named ${model} in the IR. Run \`prisma generate\` if the schema ` +
        `has changed, or check the spelling against schema.prisma.`,
    );
  }

  const fields = inferModel(meta, ir);
  const table = tableOf(meta, fields);

  return {
    path: `${normaliseRoot(src)}/admin/resources/${slugOf(model)}.resource.ts`,
    contents: file(meta, fields, table),
    className: `${meta.name}Resource`,
  };
}

/**
 * What registers it on the panel: the entry `perch panel`'s module gains.
 *
 * Named here rather than by the caller because the class name and the file name
 * are decided here — two rules kept apart drift, and the symptom would be an
 * import of a class that does not exist.
 */
export function resourceEntry(generated: ResourceSource, src = "src"): Entry {
  return {
    className: generated.className,
    from: importFrom(`${normaliseRoot(src)}/admin/admin.module.ts`, generated.path),
    key: "resources",
  };
}

function file(
  meta: ModelMeta,
  fields: readonly InferredField[],
  table: GeneratedTable,
): string {
  const used = new Set<string>(
    fields.filter((field) => offered(meta, field)).map((field) => field.component),
  );
  used.add("Schema");
  used.add("Table");
  for (const line of [...table.columns, ...table.filters, ...table.actions]) {
    const name = /^(\w+)\.make\(/.exec(line)?.[1];
    if (name !== undefined) used.add(name);
  }
  used.add("CreateAction");

  return `import {
${[...used]
  .sort()
  .map((name) => `  ${name},`)
  .join("\n")}
} from "@perchjs/core";
import { PanelResource } from "@perchjs/nest";

@PanelResource({ model: "${meta.name}" })
export class ${meta.name}Resource {
  table(): Table {
${tableBody(table)}
  }

  form(): Schema {
    return Schema.make([
${fields.map((field) => formLine(meta, field)).join("\n")}
    ]);
  }
${passwordHooks(meta, fields)}}
`;
}

/**
 * What stands between a typed password and a column holding it in clear.
 *
 * The algorithm is whatever checks the password at sign-in, which this cannot
 * know, so each hook refuses until somebody writes it. The one place where a
 * generated file does not work as it is, and it says where to finish it.
 */
function passwordHooks(meta: ModelMeta, fields: readonly InferredField[]): string {
  const names = fields
    .filter((field) => field.flavour === "password" && offered(meta, field))
    .map((field) => field.name);
  if (names.length === 0) return "";

  return ["mutateFormDataBeforeCreate", "mutateFormDataBeforeSave"]
    .map(
      (hook) => `
  ${hook}(data: Record<string, unknown>): Record<string, unknown> {
${names
  .map(
    (name) => `    if ("${name}" in data) {
      // Replace with the hash your sign-in checks, and return it in \`data\`.
      throw new Error(
        "Hash ${meta.name}.${name} in ${hook} before it is written.",
      );
    }`,
  )
  .join("\n")}
    return data;
  }
`,
    )
    .join("");
}

/** What the table holds, each entry a line of the file without its margin. */
interface GeneratedTable {
  /** Columns, and a comment for each one left out on purpose. */
  readonly columns: readonly string[];
  readonly filters: readonly string[];
  readonly actions: readonly string[];
  readonly sort: string;
}

/** As many as fit a laptop without scrolling sideways. */
const MAX_COLUMNS = 6;

/**
 * Words that name something only a program should hold.
 *
 * A guess, and one that costs a line to undo. The other way round is an API key
 * in a list everybody with a login can read.
 */
const SECRET_WORDS: ReadonlySet<string> = new Set([
  "token",
  "secret",
  "hash",
  "salt",
  "key",
  "otp",
]);

/** Words a column of identifiers ends in. */
const IDENTIFIER_WORDS: ReadonlySet<string> = new Set(["id", "uuid", "guid"]);

/**
 * The columns a row is told apart by, then what can be asked of them.
 *
 * In the order a reader recognises a record: its name, what is unique about it,
 * who it belongs to, what state it is in, when. What is left goes to the plain
 * columns, and the day a row was made is there for whoever asks for it.
 */
function tableOf(meta: ModelMeta, fields: readonly InferredField[]): GeneratedTable {
  const secrets = fields.filter((field) => isSecret(field) && shown(meta, field));
  const plain = fields.filter(
    (field) =>
      shown(meta, field) &&
      !isSecret(field) &&
      field.name !== meta.labelField &&
      field.excludedFromForm === undefined,
  );
  const named = (ask: (field: InferredField) => boolean): readonly InferredField[] =>
    plain.filter(ask);

  // The key where the name would be a secret: `labelField` falls back on the
  // first unique text, and on a session that is its token.
  const label = fields.find((field) => field.name === meta.labelField);
  const opening =
    label === undefined || isSecret(label) || !shown(meta, label)
      ? meta.primaryKey.name
      : meta.labelField;

  const chosen = new Set<InferredField>([
    ...named((field) => field.unique),
    ...named((field) => field.relationship !== undefined),
    ...named((field) => field.options !== undefined),
    ...named((field) => field.component === "Toggle"),
    ...named((field) => field.component === "DateTimePicker"),
    ...named((field) => field.component === "TextInput"),
  ]);
  const made = fields.filter(
    (field) => field.name === "createdAt" && columnOf(meta, field)?.type === "DateTime",
  );

  return {
    columns: [
      openingLine(meta, opening),
      ...[...chosen, ...made]
        .slice(0, MAX_COLUMNS - 1)
        .map((field) => columnLine(meta, field)),
      ...secrets.map((field) => `// ${field.name} — left out: it reads as a secret`),
    ],
    filters: [
      ...plain.flatMap((field) => {
        if (field.options !== undefined) {
          return [`SelectFilter.make("${field.name}")${optionsOf(field.options)},`];
        }
        return field.component === "Toggle"
          ? [`TernaryFilter.make("${field.name}"),`]
          : [];
      }),
      ...(meta.hasSoftDelete ? ["TrashedFilter.make(),"] : []),
    ],
    actions: [
      "EditAction.make()",
      "DeleteAction.make()",
      ...(meta.hasSoftDelete ? ["RestoreAction.make()"] : []),
    ],
    sort: opening,
  };
}

/** True when a cell can say what this field holds. */
function shown(meta: ModelMeta, field: InferredField): boolean {
  const column = columnOf(meta, field);
  if (field.relationship !== undefined) {
    // Held here, or the column is somebody else's to describe; and read by a
    // name, which on a model with nothing better can be a token.
    return (
      keysOf(meta, field).length > 0 && !isSecretName(field.relationship.labelField)
    );
  }
  if (column === undefined || column.isList || column.type === "Bytes") return false;
  return field.component !== "Textarea" && field.component !== "CodeEditor";
}

function isSecret(field: InferredField): boolean {
  if (field.relationship !== undefined) return false;
  if (field.flavour === "password") return true;
  return field.component === "TextInput" && isSecretName(field.name);
}

function isSecretName(name: string): boolean {
  return tokenize(name).some((word) => SECRET_WORDS.has(word));
}

function openingLine(meta: ModelMeta, name: string): string {
  const field = meta.fields.find((one) => one.name === name);
  return `TextColumn.make("${name}")${isText(field) ? ".searchable()" : ""}.sortable(),`;
}

function columnLine(meta: ModelMeta, field: InferredField): string {
  const { name } = field;
  if (field.relationship !== undefined) {
    const path = `${name}.${field.relationship.labelField}`;
    return `TextColumn.make("${path}").label("${titled(name)}"),`;
  }
  if (field.options !== undefined) return `BadgeColumn.make("${name}"),`;
  if (field.component === "Toggle") return `IconColumn.make("${name}").boolean(),`;

  const column = columnOf(meta, field);
  if (column?.type === "DateTime") {
    // A day is midnight in UTC, which is the evening before for half the world.
    const zone = field.dateOnly === true ? '{ timezone: "UTC" }' : "";
    const hidden = name === "createdAt" ? ".toggleable(true)" : "";
    return `TextColumn.make("${name}").dateTime(${zone}).sortable()${hidden},`;
  }
  const searched = field.unique && isText(column) ? ".searchable()" : "";
  return `TextColumn.make("${name}")${searched}.sortable(),`;
}

/**
 * Whether a search can look for letters in this column.
 *
 * `@db.Uuid` is a string to the schema and not to PostgreSQL, which refuses the
 * question. The representation does not carry the difference, so a name ending
 * like an identifier's is taken for one.
 */
function isText(field: FieldMeta | undefined): boolean {
  if (field?.type !== "String" || field.kind === "enum" || field.isList) return false;
  const last = tokenize(field.name).at(-1);
  return last === undefined || !IDENTIFIER_WORDS.has(last);
}

function tableBody(table: GeneratedTable): string {
  const listed = (lines: readonly string[]): string =>
    lines.map((line) => `        ${line}`).join("\n");
  const filters =
    table.filters.length === 0
      ? ""
      : `
      .filters([
${listed(table.filters)}
      ])`;

  return `    return Table.make()
      .columns([
${listed(table.columns)}
      ])${filters}
      .actions([${table.actions.join(", ")}])
      .headerActions([CreateAction.make()])
      .defaultSort("${table.sort}");`;
}

/** True when this field can be written as a line that compiles and boots. */
function offered(meta: ModelMeta, field: InferredField): boolean {
  return refusal(meta, field) === undefined && BUILDABLE.has(field.component);
}

/**
 * Why the form does not offer this field, where it does not.
 *
 * What inference refuses, then a list, which none of these fields holds, and
 * then the relations no select can write. Half of a one-to-one keeps its key on the other table, so there is no column here; and
 * a key of several columns is more than the one value a select holds.
 */
function refusal(meta: ModelMeta, field: InferredField): string | undefined {
  if (field.excludedFromForm !== undefined) return field.excludedFromForm;
  if (columnOf(meta, field)?.isList === true) {
    return "it holds a list, and this field one value";
  }
  if (field.relationship === undefined) return undefined;

  const keys = keysOf(meta, field);
  if (keys.length === 0) return `its key is on ${field.relationship.model}`;
  if (keys.length > 1) {
    return `its key is ${keys.join(" + ")}, and a select writes one column`;
  }
  return undefined;
}

/** The column behind a field, where it is not a relation. */
function columnOf(meta: ModelMeta, field: InferredField): FieldMeta | undefined {
  return meta.fields.find((one) => one.name === field.name);
}

/** The columns of this model a relation is held by. */
function keysOf(meta: ModelMeta, field: InferredField): readonly string[] {
  const relation = meta.relations.find((one) => one.name === field.name);
  return relation?.foreignKeyFields ?? [];
}

/** A field the form does not offer, written where it would have been. */
function formLine(meta: ModelMeta, field: InferredField): string {
  const refused = refusal(meta, field);
  if (refused !== undefined) {
    return `      // ${field.name} — not offered: ${refused}`;
  }
  if (!BUILDABLE.has(field.component)) {
    return `      // ${field.name} — wants ${field.component}, which is not built yet`;
  }
  // Inference names a relation, and a form writes a column.
  const [name = field.name] = keysOf(meta, field);
  return `      ${field.component}.make("${name}")${modifiers(meta, field)},`;
}

/**
 * What the schema already knows, spelled out. Nothing here is a guess: each
 * call answers a piece of metadata the IR carries.
 */
function modifiers(meta: ModelMeta, field: InferredField): string {
  const out: string[] = [];

  if (field.relationship !== undefined) {
    // Labelled after the relation, or the heading is read off the column and
    // says "Country id".
    out.push(`.label("${titled(field.name)}")`);
    out.push(`.relationship("${field.name}", "${field.relationship.labelField}")`);
  }
  if (field.flavour === "email") out.push(".email()");
  if (field.flavour === "url") out.push(".url()");
  if (field.flavour === "password") out.push(".password()");
  if (field.flavour === "numeric") out.push(".numeric()");
  if (field.options !== undefined) {
    out.push(optionsOf(field.options));
  }
  if (field.maxLength !== undefined) out.push(`.maxLength(${String(field.maxLength)})`);
  if (field.dateOnly === true) out.push(".date()");
  if (field.component === "Toggle") {
    const opens = opensOn(field, columnOf(meta, field));
    if (opens !== undefined) out.push(`.default(${String(opens)})`);
  } else if (field.required) {
    out.push(".required()");
  }
  // The one field with a word for it.
  if (field.unique && field.component === "TextInput") out.push(".unique()");
  if (field.helperText !== undefined) {
    out.push(`.helperText(${JSON.stringify(field.helperText)})`);
  }

  return out.join("");
}

/**
 * The choices of an enum.
 *
 * `OptionsInput` is a list of `{ value, label }` or a record, not a list of
 * strings. The record form reads best: the value is what is stored, the label is
 * what a human sees, and both are visible on one line.
 */
function optionsOf(values: readonly string[]): string {
  const pairs = values.map((value) => `"${value}": "${value}"`).join(", ");
  return `.options({ ${pairs} })`;
}

/**
 * What a switch opens on, where the schema has an opinion.
 *
 * The column's own default, or the form shows off, sends nothing, and the
 * database writes on. And off for a column that takes no null and declares
 * nothing: a switch has no way to say it was never touched. Not `.required()`,
 * which on a switch means it has to be on.
 */
function opensOn(
  field: InferredField,
  column: FieldMeta | undefined,
): boolean | undefined {
  if (typeof column?.default === "boolean") return column.default;
  return field.required ? false : undefined;
}
