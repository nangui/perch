/**
 * Writing one of a parent's children.
 *
 * One operation at a time, which is what separates this from a repeater: a
 * repeater writes every row with the parent in one transaction, and this writes
 * one child on its own.
 *
 * Two things the request never carries. Which parent the child belongs to — the
 * server fills that column from the address — and, on an edit, whether the
 * child it names is one of this parent's at all: a key is a number anybody can
 * type, so the row is read and checked rather than trusted.
 */
import { NotFoundException } from "@nestjs/common";
import type { DataAdapter, Id, Row, SchemaPayload, WriteTree } from "@perchjs/core";
import { resolveSchema, serialise } from "@perchjs/core";
import type { ChildHooks } from "./child-hooks.js";
import { childHooks } from "./child-hooks.js";
import { filled } from "./filled.js";
import { announce, createRecord, updateRecord } from "./handle-record.js";
import { commitUploads, dropReplaced, undoCommitted } from "./commit-uploads.js";
import { fileUrls } from "./file-urls.js";
import { rowsFor } from "./form-plan.js";
import { judgeSave } from "./judge-save.js";
import type { SaveResponse } from "./save-response.js";
import { withOptions } from "./relationship-options.js";
import type { RelationScope } from "./relation-scope.js";
import { childOf, reachManager } from "./relation-reach.js";
import type { RegisteredResource } from "./resource-registry.js";
import { projectOne } from "./row-projection.js";
import type { PanelDisks } from "./storage.token.js";
import { unfilled, withColumns } from "./column-fit.js";
import { withUniqueness } from "./unique-values.js";

export interface ChildWrite {
  readonly data: DataAdapter | null;
  readonly resource: RegisteredResource | undefined;
  readonly parentId: string;
  readonly relation: string;
  /** Absent creates; present edits, and only if the child is this parent's. */
  readonly childId?: string;
  readonly body: unknown;
  readonly user: unknown;
  readonly disks: PanelDisks;
  /** The resources standing for a model, whose hooks the row goes through. */
  readonly forModel: ForModel;
}

type ForModel = (model: string) => readonly RegisteredResource[];

export async function saveChild(request: ChildWrite): Promise<SaveResponse> {
  const { data, manager, scope, owner } = await reachManager({
    ...request,
    // Adding a child and changing one are separate permissions, and a manager
    // declaring `create` means it. Decided from the address, before the row is
    // read.
    needs: request.childId === undefined ? "create" : "edit",
  });

  // A manager with no form neither creates nor edits. Answered like a route
  // that is not there, because from outside that is what it is.
  const form = manager.state.form;
  if (form === undefined) throw new NotFoundException();

  const found =
    request.childId === undefined
      ? null
      : await childOf(data, scope, owner, request.childId, form);
  const record = found?.row ?? null;
  const hooks = childHooks(request.forModel(scope.model), manager.state.writer);
  const host = hooks.writer?.instance;

  const judged = await judgeSave({
    schema: form,
    body: request.body,
    user: request.user,
    record,
    fill: (row) => filled(hooks.writer, row),
    // Both read against the child's model, which is whose columns this form
    // declares. The parent's would offer a dropdown of the wrong table.
    ...withOptions(data, scope.model),
    ...withUniqueness(data, scope.model),
    ...withColumns(data, scope.model),
    ...fileUrls(request.disks),
  });

  // Before the write, not after: a form with errors touches nothing.
  if ("refused" in judged) return judged.refused;
  // Handed the parent's key as well: what shapes an order often has to know
  // whose it is.
  const given = owned(judged.write, scope, owner);
  const set =
    (await (found === null
      ? host?.mutateFormDataBeforeCreate?.({ ...given.set })
      : host?.mutateFormDataBeforeSave?.({ ...given.set }))) ??
    given.set ??
    {};
  const handled =
    found === null ? host?.handleRecordCreation : host?.handleRecordUpdate;
  // A resource that writes the record itself knows what it can leave out.
  if (handled === undefined) {
    const empty = unfilled(data, scope.model, judged.blanks, {
      set,
      ...(scope.kind === "owned" ? { given: scope.foreignKey } : {}),
    });
    if (Object.keys(empty).length > 0) return judged.refuse(empty);
  }

  // Files first, the row last: a failure between them leaves a file nobody
  // points at rather than a row pointing at nothing.
  const { write, committed } = await commitUploads(
    form,
    { ...judged.write, set },
    record,
    request.disks,
  );

  let saved: Row;
  try {
    // Put back over whatever a hook made of it.
    const settled = owned(write, scope, owner);
    saved =
      found === null
        ? await createChild(hooks, data, scope.model, settled)
        : await updateChild(hooks, data, scope.model, found, settled);
  } catch (error) {
    await undoCommitted(committed, request.disks);
    const kept = judged.kept(error);
    if (kept !== undefined) return kept;
    throw error;
  }
  await dropReplaced(committed, { data, model: scope.model, disks: request.disks });
  for (const one of told(hooks)) {
    await announce(one, found === null ? "afterCreate" : "afterSave", saved);
  }

  // The key alone, for the reason every other write answers with the key
  // alone: the row carries columns nothing on the client reads, and one of
  // them may be what a hook just hashed.
  const primaryKey = data.meta(scope.model).primaryKey.name;
  // Said by the server, because the wording is the server's — and said at all
  // because a create can land on a page the reader is not looking at. Without
  // it, a write that worked and a write that did nothing look the same.
  return {
    record: projectOne(saved, new Set([primaryKey])),
    ...(found === null
      ? {}
      : await judged.reopen(() =>
          data.findOne(scope.model, found.key, rowsFor(data.ir(), scope.model, form)),
        )),
    notification: {
      title: `${manager.state.label ?? manager.state.relation} ${
        found === null ? "added" : "saved"
      }`,
      tone: "success",
    },
  };
}

/** Everybody standing for the row's model, and last the one that writes it. */
function told(hooks: ChildHooks<RegisteredResource>): readonly RegisteredResource[] {
  return hooks.writer === undefined ? hooks.others : [...hooks.others, hooks.writer];
}

/** The writer's own `beforeCreate` is asked by `createRecord`, like a page's. */
async function createChild(
  hooks: ChildHooks<RegisteredResource>,
  data: DataAdapter,
  model: string,
  write: WriteTree,
): Promise<Row> {
  for (const one of hooks.others) await one.instance.beforeCreate?.(write);
  return hooks.writer === undefined
    ? await data.transaction(async (tx) => tx.create(model, write))
    : await createRecord(hooks.writer, data, write);
}

async function updateChild(
  hooks: ChildHooks<RegisteredResource>,
  data: DataAdapter,
  model: string,
  found: { readonly row: Row; readonly key: Id },
  write: WriteTree,
): Promise<Row> {
  for (const one of hooks.others) await one.instance.beforeSave?.(found.row, write);
  return hooks.writer === undefined
    ? await data.transaction(async (tx) => tx.update(model, found.key, write))
    : await updateRecord(hooks.writer, data, found.key, found.row, write);
}

/**
 * The write, with the column the address decided put back over it.
 *
 * Last, and unconditionally, so nothing between here and the database can
 * reassign a child to another parent — not a form that declared the column, and
 * not a step that rewrote the values on the way through.
 */
function owned(write: WriteTree, scope: RelationScope, owner: unknown): WriteTree {
  // A join has no such column, and nothing here could invent one. A manager
  // over one neither creates nor edits its rows — they exist on their own and
  // are attached — and the boot says so, which is why this is unreachable
  // rather than a case with an answer.
  if (scope.kind !== "owned") throw new NotFoundException();
  return {
    ...write,
    set: { ...write.set, [scope.foreignKey]: owner },
  };
}

/**
 * The form a manager opens, resolved against this reader.
 *
 * Asked for rather than shipped with the tab, for the reason an action's modal
 * is: a schema means nothing until it has been resolved against a principal,
 * and a tab is drawn for every reader who opens one.
 *
 * On an edit it is filled from the row — but only after the row has been
 * checked against the parent, so reading somebody else's child through this is
 * the same refusal writing one is.
 */
export async function childForm(request: {
  readonly data: DataAdapter | null;
  readonly resource: RegisteredResource | undefined;
  readonly parentId: string;
  readonly relation: string;
  readonly childId?: string;
  readonly user: unknown;
  readonly disks: PanelDisks;
  readonly forModel: ForModel;
}): Promise<SchemaPayload> {
  const { data, manager, scope, owner } = await reachManager({
    ...request,
    needs: request.childId === undefined ? "create" : "edit",
  });

  const form = manager.state.form;
  if (form === undefined) throw new NotFoundException();

  const record =
    request.childId === undefined
      ? null
      : (await childOf(data, scope, owner, request.childId, form)).row;

  // Resolved, never admitted. Admission is the boundary client state crosses,
  // and it drops what a read-only or invisible field carries — which is right
  // for a browser and wrong for a row the server just read. Put through it, a
  // `.readOnly()` field came back empty and required.
  //
  // `serialise` still narrows the answer to the paths the tree makes visible,
  // so a column the form does not carry never reaches the browser.
  const { writer } = childHooks(request.forModel(scope.model), manager.state.writer);
  const shown = record === null ? {} : await filled(writer, record);
  const tree = await resolveSchema(form, shown, {
    operation: record === null ? "create" : "edit",
    user: request.user,
    ...(record === null ? {} : { record }),
    ...withOptions(data, scope.model),
    ...fileUrls(request.disks),
  });

  return serialise(tree);
}
