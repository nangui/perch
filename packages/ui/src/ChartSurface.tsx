/**
 * A chart: its name, its drawing, its legend and its numbers.
 *
 * In a chunk of its own, fetched by a page that has one. D3 says where things
 * go and this says what they are, so every part is an element with a class, and
 * a theme reaches a bar the way it reaches a button.
 *
 * Read three ways, and each has all of it. A pointer shows the values nearest
 * to it. The arrow keys walk the same values, said aloud as they are shown. And
 * a table holds every one, for whoever sees no drawing at all.
 */
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ChartNode } from "@perchjs/core";
import type { AxisPlan, SlicePlan } from "./chart-plan.js";
import { HEIGHT, placed, planAxis, planPie } from "./chart-plan.js";
import { formatted, reads } from "./figure.js";

/** Until the card has been measured, which is before anybody sees it. */
const UNMEASURED = 640;

interface Reading {
  readonly at: number;
  readonly shown: boolean;
  /** By the keys, so said as well as shown. */
  readonly aloud: boolean;
}

export function ChartSurface({ chart }: { readonly chart: ChartNode }): ReactNode {
  const whole = chart.kind === "pie" || chart.kind === "doughnut";

  return (
    <div className="perch-chart__root">
      <div className="perch-chart__head">
        <span className="perch-chart__title">{chart.label}</span>
        {chart.description === undefined ? null : (
          <span className="perch-chart__description">{chart.description}</span>
        )}
      </div>
      {isEmpty(chart, whole) ? (
        <p className="perch-chart__empty">Nothing to show yet.</p>
      ) : (
        <>
          <Plot chart={chart} whole={whole} />
          <Legend chart={chart} whole={whole} />
          <Numbers chart={chart} whole={whole} />
        </>
      )}
    </div>
  );
}

/** Nothing was answered. Noughts along a line are an answer; a whole of
    nought has nothing to divide. */
function isEmpty(chart: ChartNode, whole: boolean): boolean {
  const values = chart.series.flatMap((one) => one.values);
  return whole
    ? values.every((one) => (placed(one) ?? 0) === 0)
    : values.every((one) => one === null);
}

function Plot({
  chart,
  whole,
}: {
  readonly chart: ChartNode;
  readonly whole: boolean;
}): ReactNode {
  const [box, width] = useWidth();
  const [reading, setReading] = useState<Reading>({
    at: 0,
    shown: false,
    aloud: false,
  });

  const axis = useMemo(
    () => (whole ? undefined : planAxis(chart, width, tickReader(chart))),
    [chart, whole, width],
  );
  const radius = Math.max(1, Math.min(width, HEIGHT) / 2 - 4);
  const slices = useMemo(
    () => (whole ? planPie(chart, radius) : []),
    [chart, whole, radius],
  );

  const active = reading.shown ? reading.at : undefined;
  const last = chart.labels.length - 1;

  const point = (event: PointerEvent<HTMLDivElement>): void => {
    // A slice is pointed at by itself, below. Along an axis the nearest label
    // is, so nobody has to land on a line two pixels thick.
    if (axis === undefined) return;
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    show(nearest(axis.centres, x));
  };
  const show = (at: number): void => {
    setReading((was) =>
      was.shown && was.at === at ? was : { at, shown: true, aloud: false },
    );
  };
  const hide = (): void => {
    setReading((was) => ({ ...was, shown: false, aloud: false }));
  };

  const walk = (event: KeyboardEvent): void => {
    const to = {
      ArrowRight: reading.at + 1,
      ArrowDown: reading.at + 1,
      ArrowLeft: reading.at - 1,
      ArrowUp: reading.at - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (to === undefined) {
      if (event.key === "Escape") hide();
      return;
    }
    // The arrows scroll a page, and here they are reading a chart.
    event.preventDefault();
    setReading({ at: Math.max(0, Math.min(last, to)), shown: true, aloud: true });
  };

  const middle =
    axis === undefined
      ? width / 2 + (slices.find((one) => one.at === active)?.x ?? 0)
      : (axis.centres[active ?? 0] ?? 0);

  return (
    <div
      ref={box}
      className="perch-chart__plot"
      role="application"
      aria-roledescription="chart"
      aria-label={`${chart.label}. The arrow keys read its values.`}
      tabIndex={0}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={(event) => {
        // A finger leaves as it lifts, and what it asked for would go with it.
        if (event.pointerType !== "touch") hide();
      }}
      onFocus={() => {
        setReading((was) => ({ ...was, shown: true, aloud: true }));
      }}
      onBlur={hide}
      onKeyDown={walk}
    >
      <svg
        className="perch-chart__drawing"
        width={width}
        height={HEIGHT}
        aria-hidden="true"
      >
        {axis === undefined ? (
          <g transform={`translate(${String(width / 2)},${String(HEIGHT / 2)})`}>
            <Slices slices={slices} active={active} onPoint={show} />
          </g>
        ) : (
          <Axis plan={axis} kind={chart.kind} width={width} active={active} />
        )}
      </svg>
      {active === undefined ? null : (
        <div
          className="perch-chart__tip"
          aria-hidden="true"
          data-side={middle > width / 2 ? "before" : "after"}
          style={{ "--perch-chart-at": `${String(Math.round(middle))}px` } as object}
        >
          <span className="perch-chart__tip-label">{chart.labels[active]}</span>
          {chart.series.map((one, index) => (
            <span key={index} className="perch-chart__tip-row">
              <i className={`perch-chart__key ${colour(whole ? active : index)}`} />
              <strong>{says(chart, one.values[active] ?? null)}</strong>
              <span>{whole ? share(chart, active) : one.name}</span>
            </span>
          ))}
        </div>
      )}
      <span className="perch-visually-hidden" role="status">
        {active !== undefined && reading.aloud ? aloud(chart, whole, active) : ""}
      </span>
    </div>
  );
}

function Axis({
  plan,
  kind,
  width,
  active,
}: {
  readonly plan: AxisPlan;
  readonly kind: string;
  readonly width: number;
  readonly active: number | undefined;
}): ReactNode {
  const centre = active === undefined ? undefined : plan.centres[active];
  const lined = kind !== "bar";

  return (
    <>
      {plan.ticks.map(({ y, text }) => (
        <g key={y}>
          <line className="perch-chart__grid" x1={plan.left} x2={width} y1={y} y2={y} />
          <text className="perch-chart__tick" x={plan.left - 10} y={y} dy="0.32em">
            {text}
          </text>
        </g>
      ))}
      {centre === undefined ? null : lined ? (
        <line
          className="perch-chart__cross"
          x1={centre}
          x2={centre}
          y1={0}
          y2={plan.foot}
        />
      ) : (
        <rect
          className="perch-chart__band"
          x={centre - plan.band / 2}
          width={plan.band}
          y={0}
          height={plan.foot}
        />
      )}
      {kind === "area"
        ? plan.series.map((one, index) => (
            <path
              key={index}
              className={`perch-chart__area ${colour(index)}`}
              d={one.area}
            />
          ))
        : null}
      {plan.series.map((one, index) =>
        lined ? (
          <g key={index}>
            <path className={`perch-chart__line ${colour(index)}`} d={one.line} />
            {[...one.alone, ...one.dots.filter((dot) => dot.at === active)].map(
              (dot, at) => (
                <circle
                  key={at}
                  className={`perch-chart__dot ${colour(index)}`}
                  cx={dot.x}
                  cy={dot.y}
                  r={4}
                />
              ),
            )}
          </g>
        ) : (
          one.bars.map((bar) => (
            <path
              key={`${String(index)}-${String(bar.at)}`}
              className={`perch-chart__bar ${colour(index)}`}
              d={bar.path}
            />
          ))
        ),
      )}
      {/* Over the bars, which stand on it. */}
      <line
        className="perch-chart__nought"
        x1={plan.left}
        x2={width}
        y1={plan.nought}
        y2={plan.nought}
      />
      {plan.labels.map(({ x, text }) => (
        <text key={x} className="perch-chart__label" x={x} y={HEIGHT - 6}>
          {text}
        </text>
      ))}
    </>
  );
}

function Slices({
  slices,
  active,
  onPoint,
}: {
  readonly slices: readonly SlicePlan[];
  readonly active: number | undefined;
  readonly onPoint: (at: number) => void;
}): ReactNode {
  return slices.map(({ at, path }) => (
    <path
      key={at}
      className={`perch-chart__slice ${colour(at)}`}
      d={path}
      {...(active === undefined || active === at ? {} : { "data-quiet": "true" })}
      onPointerMove={() => {
        onPoint(at);
      }}
      onPointerDown={() => {
        onPoint(at);
      }}
    />
  ));
}

/** What each colour is. One series is named by the title, so it needs none. */
function Legend({
  chart,
  whole,
}: {
  readonly chart: ChartNode;
  readonly whole: boolean;
}): ReactNode {
  const names = whole ? chart.labels : chart.series.map((one) => one.name);
  if (!whole && names.length < 2) return null;

  return (
    // Said by the table already, name by name and beside its values.
    <ul className="perch-chart__legend" aria-hidden="true">
      {names.map((name, at) => (
        <li key={at} className="perch-chart__legend-item">
          <i
            className={`perch-chart__key ${colour(at)}`}
            {...(chart.kind === "line" ? {} : { "data-filled": "true" })}
          />
          <span>{name}</span>
          {whole ? <strong>{share(chart, at)}</strong> : null}
        </li>
      ))}
    </ul>
  );
}

/** Every value, for whoever reads no drawing. */
function Numbers({
  chart,
  whole,
}: {
  readonly chart: ChartNode;
  readonly whole: boolean;
}): ReactNode {
  return (
    <div className="perch-visually-hidden">
      <table>
        <caption>{chart.label}</caption>
        <thead>
          <tr>
            <td />
            {chart.series.map((one, index) => (
              <th key={index} scope="col">
                {one.name}
              </th>
            ))}
            {whole ? <th scope="col">Share</th> : null}
          </tr>
        </thead>
        <tbody>
          {chart.labels.map((label, at) => (
            <tr key={at}>
              <th scope="row">{label}</th>
              {chart.series.map((one, index) => (
                <td key={index}>{says(chart, one.values[at] ?? null)}</td>
              ))}
              {whole ? <td>{share(chart, at)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The width there is, and again whenever it changes. */
function useWidth(): readonly [React.RefObject<HTMLDivElement | null>, number] {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(UNMEASURED);

  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) return undefined;
    const measure = (): void => {
      // Nought is a card nobody has laid out, such as one in a closed tab.
      if (element.clientWidth > 0) setWidth(element.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  return [box, width];
}

/** The class that carries a series' colour, which every mark of it draws in. */
function colour(at: number): string {
  return `perch-chart__colour--${String(at + 1)}`;
}

function nearest(centres: readonly number[], x: number): number {
  let best = 0;
  centres.forEach((one, at) => {
    if (Math.abs(one - x) < Math.abs((centres[best] ?? 0) - x)) best = at;
  });
  return best;
}

/**
 * A value as it is read, which is every digit it has unless the chart said
 * otherwise. Grouped, which a card's plain number is not: nothing in a chart is
 * a year or a code.
 */
function says(
  chart: ChartNode,
  value: ChartNode["series"][number]["values"][number],
): string {
  if (chart.format !== undefined || value === null || typeof value === "object") {
    return reads({ ...chart, value });
  }
  return formatted(value, { maximumFractionDigits: 20 });
}

function share(chart: ChartNode, at: number): string {
  const values = (chart.series[0]?.values ?? []).map((one) => placed(one) ?? 0);
  const total = values.reduce((sum, one) => sum + one, 0);
  return formatted((values[at] ?? 0) / total, {
    style: "percent",
    maximumFractionDigits: 1,
  });
}

function aloud(chart: ChartNode, whole: boolean, at: number): string {
  const label = chart.labels[at] ?? "";
  if (whole) {
    const value = chart.series[0]?.values[at] ?? null;
    return value === null
      ? `${label}: —`
      : `${label}: ${says(chart, value)}, ${share(chart, at)}`;
  }
  const values = chart.series.map(
    (one) => `${one.name} ${says(chart, one.values[at] ?? null)}`,
  );
  return `${label}: ${values.join(", ")}`;
}

/**
 * An axis' own numbers: round, and short once they reach ten thousand.
 *
 * In as many decimals as tell one tick from the next, whatever the values are
 * read in. An axis in steps of a fifth says so, and one of thousands of euros
 * does not write its cents.
 */
function tickReader(
  chart: ChartNode,
): (tick: number, step: number, largest: number) => string {
  return (tick, step, largest) => {
    const short = largest >= 10_000;
    const digits = short ? 1 : Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    return formatted(tick, {
      ...(short ? { notation: "compact" as const } : {}),
      ...(chart.format === "money"
        ? { style: "currency" as const, currency: chart.currency ?? "" }
        : {}),
      minimumFractionDigits: short ? 0 : Math.min(20, digits),
      maximumFractionDigits: Math.min(20, digits),
    });
  };
}
