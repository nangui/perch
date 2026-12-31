/**
 * A few series of numbers over one list of labels, and how to draw them.
 *
 * Built per request beside `Stat`, and for the same reason: the numbers do not
 * exist until somebody asks. What it holds is labels and values and never a
 * position. Where a value lands depends on a width only the browser has, so
 * turning one into the other is the browser's formatting and nobody's logic.
 *
 * Immutable and fluent like every other builder here.
 */
import type { AggregateValue } from "./data-adapter.js";

/** Closed: a kind is something the panel has a drawing for, or it is refused. */
export const CHART_KINDS = ["line", "area", "bar", "pie", "doughnut"] as const;

export type ChartKind = (typeof CHART_KINDS)[number];

export interface ChartSeries {
  readonly name: string;
  /**
   * One for each label, in the labels' order.
   *
   * What an aggregate answers, so a `Decimal` stays its own digits. Null is no
   * answer rather than nought, and a line breaks there instead of falling.
   */
  readonly values: readonly AggregateValue[];
}

export interface ChartState {
  /** What the card is called. */
  readonly label: string;
  readonly kind: ChartKind;
  readonly labels: readonly string[];
  readonly series: readonly ChartSeries[];
  /** The quieter line under the name: a period, a unit. */
  readonly description?: string;
  /** How a value reads. Applied in the browser, where the locale is. */
  readonly format?: "money" | "numeric";
  readonly currency?: string;
  readonly decimals?: number;
}

export class Chart {
  readonly state: ChartState;

  private constructor(state: ChartState) {
    this.state = state;
  }

  /** The name and the kind, which are the two a chart cannot do without. */
  static make(label: string, kind: ChartKind): Chart {
    return new Chart({ label, kind, labels: [], series: [] });
  }

  private with(state: ChartState): Chart {
    return new Chart(state);
  }

  /** What runs along the axis, or names the slices of a pie. */
  labels(labels: readonly string[]): Chart {
    return this.with({ ...this.state, labels: [...labels] });
  }

  /** One more series, drawn in the next of the chart's five colours. */
  series(name: string, values: readonly AggregateValue[]): Chart {
    return this.with({
      ...this.state,
      series: [...this.state.series, { name, values: [...values] }],
    });
  }

  description(text: string): Chart {
    return this.with({ ...this.state, description: text });
  }

  money(currency: string): Chart {
    return this.with({ ...this.state, format: "money", currency });
  }

  numeric(decimals?: number): Chart {
    return this.with({
      ...this.state,
      format: "numeric",
      ...(decimals === undefined ? {} : { decimals }),
    });
  }
}

/** What crosses the wire for one chart. */
export interface ChartNode {
  readonly label: string;
  readonly kind: string;
  readonly labels: readonly string[];
  readonly series: readonly ChartSeries[];
  readonly description?: string;
  readonly format?: string;
  readonly currency?: string;
  readonly decimals?: number;
}

/** The chart, as the client gets it. No key is copied that was not set. */
export function serialiseChart({ state }: Chart): ChartNode {
  return {
    label: state.label,
    kind: state.kind,
    labels: state.labels,
    series: state.series,
    ...(state.description === undefined ? {} : { description: state.description }),
    ...(state.format === undefined ? {} : { format: state.format }),
    ...(state.currency === undefined ? {} : { currency: state.currency }),
    ...(state.decimals === undefined ? {} : { decimals: state.decimals }),
  };
}
