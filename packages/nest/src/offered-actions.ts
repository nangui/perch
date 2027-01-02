/**
 * The actions a list draws for the reader looking at it.
 *
 * Nothing here protects anything. Every route asks again when a button is
 * pressed, and that is where a refusal is decided. This is the other half: a
 * button the route is going to refuse is a button that fails.
 */
import type { Action, ActionNode, ColumnTree, Id, Row, Table } from "@perchjs/core";
import { ActionGroup, CreateAction, ExportAction } from "@perchjs/core";
import type { Authorization, Permission, Verdict } from "./authorization.js";
import { authorize, permissionFor } from "./authorization.js";

/** What a policy answers while a page is drawn, with or without a record. */
export type Asked = (permission: Permission) => Promise<Verdict>;

/**
 * A policy, asked before anybody pressed anything.
 *
 * One that raises is drawn as if it had allowed. It may read something this
 * row was not loaded with, or a user nobody signed in, and a list that opened
 * before these were asked while drawing has to go on opening. The press asks
 * again, and there the mistake is heard.
 */
export async function askedEarly(
  can: Authorization | undefined,
  permission: Permission,
  user: unknown,
  record?: Row,
): Promise<Verdict> {
  try {
    return await authorize(can, permission, user, record);
  } catch {
    return "allowed";
  }
}

/**
 * What a button is held to, or nothing where the list itself has answered.
 *
 * Reading a row and taking the list away are both settled by being here. An
 * action's own `.authorize()` is not asked at all: somebody may write down
 * there who did what, and it would write down everybody who opened the page.
 */
function heldTo(action: Action): Permission | undefined {
  if (action instanceof CreateAction) return "create";
  if (action instanceof ExportAction) return undefined;
  if (action.page === "view" || action.trigger === "show") return undefined;
  return permissionFor(action);
}

/**
 * The table without what this reader is refused, and the rows a button that
 * changes one is not for.
 */
export async function offeredActions(
  columns: ColumnTree,
  table: Table,
  asked: Asked,
): Promise<ColumnTree> {
  // Once for each question, however many buttons turn on it.
  const answers = new Map<Permission, Promise<Verdict>>();
  const verdict = (permission: Permission): Promise<Verdict> => {
    const known = answers.get(permission) ?? asked(permission);
    answers.set(permission, known);
    return known;
  };

  const one = async (action: Action, node: ActionNode): Promise<ActionNode[]> => {
    const permission = heldTo(action);
    if (permission === undefined) return [node];
    const answer = await verdict(permission);
    if (answer === "denied") return [];
    // It turns on the row, so it is said of the button and settled row by row.
    return answer === "needs-record" ? [{ ...node, changes: true }] : [node];
  };

  const kept = async (
    declared: readonly (Action | ActionGroup)[],
    nodes: readonly ActionNode[],
  ): Promise<readonly ActionNode[]> => {
    const each = declared.map(async (action, at): Promise<ActionNode[]> => {
      const node = nodes[at];
      if (node === undefined) return [];
      if (!(action instanceof ActionGroup)) return await one(action, node);
      const children = await kept(action.state.actions, node.children ?? []);
      return children.length === 0 ? [] : [{ ...node, children }];
    });
    return (await Promise.all(each)).flat();
  };

  const [actions, headerActions, bulkActions] = await Promise.all([
    kept(table.state.actions, columns.actions),
    kept(table.state.headerActions, columns.headerActions),
    kept(table.state.bulkActions, columns.bulkActions),
  ]);
  return { ...columns, actions, headerActions, bulkActions };
}

/**
 * The table with the buttons that end a row saying so.
 *
 * A delete is one of them only where the model has no mark to put on the row.
 */
export function saidFinal(columns: ColumnTree, marks: boolean): ColumnTree {
  const said = (node: ActionNode): ActionNode => {
    if (node.children !== undefined) {
      return { ...node, children: node.children.map(said) };
    }
    const ends =
      node.type === "ForceDeleteAction" || (node.type === "DeleteAction" && !marks);
    return ends ? { ...node, final: true } : node;
  };
  return {
    ...columns,
    actions: columns.actions.map(said),
    bulkActions: columns.bulkActions.map(said),
  };
}

/**
 * The rows of this page the reader may not change, by key.
 *
 * Asked only where a button turns on it, and of `update` alone: who may reach
 * the resource has been answered once for the page.
 */
export async function lockedRows(
  actions: readonly ActionNode[],
  rows: readonly Row[],
  key: string,
  may: (row: Row) => Promise<Verdict>,
): Promise<readonly Id[]> {
  const turns = (one: ActionNode): boolean =>
    one.changes === true || (one.children ?? []).some(turns);
  if (!actions.some(turns)) return [];

  const verdicts = await Promise.all(rows.map(may));
  return rows
    .filter((_, at) => verdicts[at] !== "allowed")
    .map((row) => row[key] as Id);
}

/** `update` and nothing else, still called on the policy it was written in. */
export function onlyUpdate(can: Authorization | undefined): Authorization {
  const update = can?.update?.bind(can);
  return update === undefined ? {} : { update };
}
