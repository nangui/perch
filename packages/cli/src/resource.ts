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
import { findModel, inferModel, titled } from "@perchjs/core";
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

  return {
    path: `${normaliseRoot(src)}/admin/resources/${slugOf(model)}.resource.ts`,
    contents: file(meta, fields),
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

function file(meta: ModelMeta, fields: readonly InferredField[]): string {
  const used = new Set<string>(
    fields.filter((field) => offered(meta, field)).map((field) => field.component),
  );
  used.add("Schema");
  used.add("Table");
  used.add("TextColumn");
  used.add("CreateAction");
  used.add("EditAction");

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
${tableBody(meta, fields)}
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

/**
 * The first few columns a human reads, and never one they should not.
 *
 * Built from the inferred fields rather than the raw ones, so everything the
 * form refuses is refused here too — and a password is dropped on top. The
 * first draft took the first three `String` columns and put `passwordHash` in
 * the table, which is the same oracle the adapter's search and the route's sort
 * were each narrowed to avoid.
 */
function tableBody(meta: ModelMeta, fields: readonly InferredField[]): string {
  const columns = fields
    .filter(
      (field) =>
        refusal(meta, field) === undefined &&
        field.flavour !== "password" &&
        field.relationship === undefined &&
        field.component === "TextInput",
    )
    .slice(0, 3)
    .map((field) => field.name);
  const shown = columns.length === 0 ? [meta.labelField] : columns;

  return `    return Table.make()
      .columns([
${shown
  .map(
    (name) =>
      `        TextColumn.make("${name}")${name === meta.labelField ? ".sortable()" : ""},`,
  )
  .join("\n")}
      ])
      .actions([EditAction.make()])
      .headerActions([CreateAction.make()])
      .defaultSort("${meta.labelField}");`;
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
    // `OptionsInput` is a list of `{ value, label }` or a record — not a list
    // of strings. The record form reads best for an enum: the value is what is
    // stored, the label is what a human sees, and both are visible on one line.
    const pairs = field.options.map((value) => `"${value}": "${value}"`).join(", ");
    out.push(`.options({ ${pairs} })`);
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
