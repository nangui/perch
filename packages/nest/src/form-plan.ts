/**
 * What a read has to load for a form to have its rows.
 *
 * A repeater writes a relation, and what its keys mean is decided by the rows
 * that were loaded with the record. Read without them, the form opens empty and
 * every row sent back is a new one.
 */
import type { Component, IncludePlan, Ir, ReadOptions } from "@perchjs/core";
import { findModel, Repeater } from "@perchjs/core";

/** The options a record behind this form is read with. */
export function rowsFor(
  ir: Ir,
  model: string,
  form: Component | undefined,
): ReadOptions {
  const include = form === undefined ? {} : planFor(ir, model, form);
  return Object.keys(include).length === 0 ? {} : { include };
}

function planFor(ir: Ir, model: string, schema: Component): IncludePlan {
  const plan: Record<string, true | IncludePlan> = {};
  for (const repeater of repeatersIn(schema)) {
    const name = repeater.state.relationship ?? repeater.name;
    // A page of its own may repeat something that is no relation, and what the
    // schema has never heard of is not a thing to ask the database for.
    const target = findModel(ir, model)?.relations.find(
      (one) => one.name === name && one.isList,
    )?.targetModel;
    if (target === undefined) continue;

    const inner = planFor(ir, target, repeater);
    plan[name] = Object.keys(inner).length === 0 ? true : inner;
  }
  return plan;
}

/** The repeaters at one level: a layout is transparent, a repeater is the end. */
function repeatersIn(component: Component): readonly Repeater[] {
  return component.children.flatMap((child) =>
    child instanceof Repeater ? [child] : repeatersIn(child),
  );
}
