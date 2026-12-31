/**
 * Where everything in a chart goes, worked out before any of it is drawn.
 *
 * The arithmetic is D3's: round ticks, bands, a curve that does not overshoot,
 * the angles of a pie. What is here is the part that is this panel's, which is
 * how much room a label takes and which ones are left out.
 *
 * Everything becomes a number on the way in, a decimal's digits included. That
 * is for placing it, where a pixel is far coarser than what a double loses, and
 * never for reading it.
 */
import type { AggregateValue, ChartNode } from "@perchjs/core";
import { scaleBand, scaleLinear } from "d3-scale";
import { arc, area, curveMonotoneX, line, pie } from "d3-shape";
import type { PieArcDatum } from "d3-shape";
import { countGraphemes, graphemesOf } from "./graphemes.js";

export const HEIGHT = 240;

/** What a character of a label takes, near enough to keep two apart. */
const CHARACTER = 6.8;
/** The longest a label is written along the axis, in characters. */
const LONGEST = 16;
/** The fewest a name can be cut to and still be told from the next. */
const SHORTEST = 6;
const AXIS = 26;
const TOP = 8;
/** No bar is wider: past this the ink says "big" before the height does. */
const WIDEST_BAR = 24;
const BETWEEN_BARS = 2;

export interface Bar {
  readonly at: number;
  readonly path: string;
}

export interface Dot {
  readonly at: number;
  readonly x: number;
  readonly y: number;
}

export interface PlannedSeries {
  readonly bars: readonly Bar[];
  readonly line: string;
  readonly area: string;
  readonly dots: readonly Dot[];
  /** The values with none on either side, which no line passes through. */
  readonly alone: readonly Dot[];
}

export interface AxisPlan {
  /** The middle of each label's own band. */
  readonly centres: readonly number[];
  readonly band: number;
  readonly left: number;
  readonly foot: number;
  readonly nought: number;
  readonly ticks: readonly { readonly y: number; readonly text: string }[];
  readonly labels: readonly { readonly x: number; readonly text: string }[];
  readonly series: readonly PlannedSeries[];
}

export interface SlicePlan {
  readonly at: number;
  readonly path: string;
  /** The middle of the slice, from the centre of the pie. */
  readonly x: number;
}

export const placed = (value: AggregateValue): number | null =>
  value === null ? null : Number(value);

export function planAxis(
  chart: ChartNode,
  width: number,
  reads: (tick: number, step: number, largest: number) => string,
): AxisPlan {
  const series = chart.series.map((one) => one.values.map(placed));
  const all = series.flat().filter((one) => one !== null);

  // From nought, always. A bar's length is its value, and a line that starts
  // its axis at the lowest point turns a drift of one in a hundred into a fall.
  const low = Math.min(0, ...all);
  const high = Math.max(0, ...all);
  const foot = HEIGHT - AXIS;
  const y = scaleLinear([low, low === high ? 1 : high], [foot, TOP]).nice(4);

  // Things that are counted have no halves, and an axis offering one says the
  // numbers are of some other kind.
  const counted = all.every((one) => Number.isInteger(one));
  const values = y.ticks(4).filter((one) => !counted || Number.isInteger(one));
  const step = Math.abs((values[1] ?? 1) - (values[0] ?? 0));
  const largest = Math.max(...values.map(Math.abs));
  const ticks = values.map((one) => ({
    y: y(one),
    text: reads(one, step, largest),
  }));

  const left =
    Math.max(...ticks.map((one) => countGraphemes(one.text))) * CHARACTER + 14;
  const x = scaleBand(
    chart.labels.map((_, at) => at),
    [left, Math.max(width, left + 1)],
  );
  const band = x.bandwidth();
  const centres = chart.labels.map((_, at) => (x(at) ?? left) + band / 2);

  return {
    centres,
    band,
    left,
    foot,
    nought: y(0),
    ticks,
    labels: spread(chart.labels, centres, band, width),
    series: series.map((one, index) => {
      const dots = one.flatMap((value, at) =>
        value === null ? [] : [{ at, x: centres[at] ?? 0, y: y(value) }],
      );
      const point = one.map((value, at) => ({ value, x: centres[at] ?? 0 }));
      const there = ({ value }: { value: number | null }): boolean => value !== null;

      return {
        bars: chart.kind === "bar" ? bars(dots, index, series.length, band, y(0)) : [],
        line:
          line<(typeof point)[number]>()
            .defined(there)
            .x((one) => one.x)
            .y((one) => y(one.value ?? 0))
            .curve(curveMonotoneX)(point) ?? "",
        area:
          area<(typeof point)[number]>()
            .defined(there)
            .x((one) => one.x)
            .y0(y(0))
            .y1((one) => y(one.value ?? 0))
            .curve(curveMonotoneX)(point) ?? "",
        dots,
        alone: dots.filter(
          ({ at }) => (one[at - 1] ?? null) === null && (one[at + 1] ?? null) === null,
        ),
      };
    }),
  };
}

/** A group of bars in the middle of its band, one for each series. */
function bars(
  dots: readonly Dot[],
  index: number,
  of: number,
  band: number,
  nought: number,
): readonly Bar[] {
  // Where a year of days leaves three pixels a band, the gap is what goes.
  const gap = band * 0.7 > of * 4 * BETWEEN_BARS ? BETWEEN_BARS : 0;
  const gaps = gap * (of - 1);
  const wide = Math.max(1, Math.min(WIDEST_BAR, (band * 0.7 - gaps) / of));

  return dots.map(({ at, x, y }) => {
    const from = x - (wide * of + gaps) / 2 + index * (wide + gap);
    return { at, path: bar(from, wide, nought, y) };
  });
}

/** Round at the end the value is at, and square on the line it stands on. */
function bar(from: number, wide: number, nought: number, to: number): string {
  const tall = Math.abs(nought - to);
  const round = Math.min(4, wide / 2, tall);
  // Away from the end, which is down for a bar that rises.
  const back = to <= nought ? round : -round;
  const until = from + wide;
  return [
    ["M", from, nought, "V", to + back],
    ["Q", from, to, from + round, to],
    ["H", until - round],
    ["Q", until, to, until, to + back],
    ["V", nought, "Z"],
  ]
    .flat()
    .join(" ");
}

/**
 * The labels there is room for, each cut to a length and none on another.
 *
 * Cut to their own band while that leaves something to read, because a bar with
 * no name under it is a bar nobody can name. Past that some are left out.
 *
 * Every nth rather than whichever fit, so what is left out can be counted: a
 * reader seeing January and April knows what is between them.
 */
function spread(
  labels: readonly string[],
  centres: readonly number[],
  band: number,
  width: number,
): AxisPlan["labels"] {
  const fits = Math.floor((band - 8) / CHARACTER);
  const longest = fits < SHORTEST ? LONGEST : Math.min(LONGEST, fits);
  const cut = labels.map((one) => {
    const letters = graphemesOf(one);
    return letters.length > longest
      ? `${letters
          .slice(0, longest - 1)
          .join("")
          .trimEnd()}…`
      : one;
  });
  const room = (one: string): number => countGraphemes(one) * CHARACTER;
  const every = Math.max(1, Math.ceil((Math.max(...cut.map(room)) + 8) / band));

  let taken = Number.NEGATIVE_INFINITY;
  return cut.flatMap((one, at) => {
    if (at % every !== 0) return [];
    const half = room(one) / 2;
    // Nudged in from either edge rather than cut off by it.
    const x = Math.max(half, Math.min(width - half, centres[at] ?? 0));
    if (x - half < taken) return [];
    taken = x + half + 4;
    return [{ x, text: one }];
  });
}

export function planPie(chart: ChartNode, radius: number): readonly SlicePlan[] {
  const values = (chart.series[0]?.values ?? []).map((one) => placed(one) ?? 0);
  const shape = arc<PieArcDatum<number>>()
    .innerRadius(chart.kind === "doughnut" ? radius * 0.62 : 0)
    .outerRadius(radius);

  // In the order given, not by size: the order is the author's, and it is the
  // one the legend and the table are in.
  return pie<number>()
    .sort(null)(values)
    .flatMap((one) =>
      one.value === 0
        ? []
        : [{ at: one.index, path: shape(one) ?? "", x: shape.centroid(one)[0] }],
    );
}
