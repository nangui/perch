/**
 * What a chart cannot be drawn with, or could be drawn with and not read.
 *
 * Asked when it is answered, as a stat's is and for the same reason. No label
 * and no series at all is not among them: a table with no row in it yet is an
 * ordinary answer, and the card says there is nothing to show.
 */
import type { Complaint } from "./audit.js";
import type { Chart } from "./chart.js";
import { CHART_KINDS } from "./chart.js";

/**
 * As many as a reader can tell apart by a legend, and as many colours as the
 * panel declares. What is over can be gathered into one by whoever knows which
 * ones matter.
 */
const MOST = 5;

/** A decimal column's own digits, which is the one text that has a place. */
const DIGITS = /^[+-]?\d+(?:\.\d+)?$/;

/** Every complaint a chart earns. Empty means it can be drawn and read. */
export function auditChart(chart: Chart): readonly Complaint[] {
  const { label, kind, labels, series } = chart.state;
  const problems: string[] = [];

  if (!CHART_KINDS.includes(kind)) {
    problems.push(
      `is a "${kind}", which the panel has no drawing for. ` +
        `It draws ${CHART_KINDS.join(", ")}`,
    );
  }

  const whole = kind === "pie" || kind === "doughnut";
  if (whole && series.length > 1) {
    problems.push(
      `has ${String(series.length)} series. A ${kind} divides one whole, so it ` +
        `takes one, and two are compared in a bar chart`,
    );
  }
  if (whole && labels.length > MOST) {
    problems.push(
      `has ${String(labels.length)} slices, and nobody tells more than ` +
        `${String(MOST)} colours apart by a legend. Gather the small ones into ` +
        `one, or draw bars`,
    );
  }
  if (!whole && series.length > MOST) {
    problems.push(
      `has ${String(series.length)} series, and nobody tells more than ` +
        `${String(MOST)} colours apart by a legend. Gather some into one`,
    );
  }

  for (const { name, values } of series) {
    if (values.length !== labels.length) {
      problems.push(
        `has ${String(values.length)} values for ${String(labels.length)} labels ` +
          `in "${name}". Each value belongs to one label, and null is how to say ` +
          `there is none`,
      );
      continue;
    }

    values.forEach((value: unknown, at) => {
      const where = `at "${labels[at] ?? ""}" in "${name}"`;
      if (value === null) return;
      const placed =
        typeof value === "number"
          ? Number.isFinite(value)
          : typeof value === "string" && DIGITS.test(value);
      if (!placed) {
        problems.push(
          `holds ${written(value)} ` +
            `${where}, which has no place on an axis. ` +
            `A value is a number, a decimal's digits, or null`,
        );
      } else if (whole && Number(value) < 0) {
        problems.push(`is below nought ${where}, and no slice is`);
      }
    });
  }

  return problems.map((problem) => ({
    field: label === "" ? "the chart" : label,
    problem,
  }));
}

/** What the value was, as far as a sentence can say it. */
function written(value: unknown): string {
  if (typeof value === "number") return String(value);
  return typeof value === "string"
    ? JSON.stringify(value)
    : `a value of type ${typeof value}`;
}
