/**
 * @vitest-environment jsdom
 *
 * A chart as a reader meets it: drawn, read with a pointer, read with the
 * arrow keys, and read by somebody who sees none of it.
 *
 * jsdom lays nothing out, so the drawing is as wide as it is before anybody
 * has measured it. What is asked here is what is drawn and what is said.
 */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ChartNode } from "@perchjs/core";
import { afterEach, describe, expect, it } from "vitest";
import { ChartSurface } from "./ChartSurface.js";
import { planAxis } from "./chart-plan.js";

afterEach(cleanup);

const node = (more: Partial<ChartNode> = {}): ChartNode => ({
  label: "Sightings",
  kind: "bar",
  labels: ["Jan", "Feb", "Mar"],
  series: [{ name: "Seen", values: [4, null, 1200] }],
  ...more,
});

const two = [
  { name: "Seen", values: [4, 5, 6] },
  { name: "Confirmed", values: [1, 2, 3] },
];

const draw = (more: Partial<ChartNode> = {}): HTMLElement =>
  render(<ChartSurface chart={node(more)} />).container;

const count = (drawn: HTMLElement, one: string): number =>
  drawn.querySelectorAll(`.perch-chart__${one}`).length;

const plot = (): HTMLElement => screen.getByRole("application");
const press = (key: string): void => {
  fireEvent.keyDown(plot(), { key });
};
const said = (): string => screen.getByRole("status").textContent;

describe("the drawing", () => {
  it("has a bar for each value, and none where there is no value", () => {
    expect(count(draw(), "bar")).toBe(2);
  });

  it("breaks a line at a gap, and marks a value with no neighbour", () => {
    // Joined across, the line would say February was somewhere between the
    // two. Left at that, a value alone between two gaps would be no line at
    // all, and so would be nowhere.
    const drawn = draw({
      kind: "line",
      labels: ["a", "b", "c", "d", "e"],
      series: [{ name: "Seen", values: [1, 2, null, 4, null] }],
    });
    const line = drawn.querySelector(".perch-chart__line")?.getAttribute("d") ?? "";

    expect(line.match(/M/g)).toHaveLength(2);
    expect(count(drawn, "dot")).toBe(1);
  });

  it("fills under an area and draws its line over it", () => {
    const drawn = draw({ kind: "area", series: two });
    expect(count(drawn, "area")).toBe(2);
    expect(count(drawn, "line")).toBe(2);
  });

  it("cuts a pie by its values, and draws no slice for nought", () => {
    const drawn = draw({
      kind: "doughnut",
      series: [{ name: "Rows", values: [3, 0, 1] }],
    });
    expect(count(drawn, "slice")).toBe(2);
  });

  it("gives every series its own colour, by a class a theme can reach", () => {
    const drawn = draw({ series: two });
    expect(
      drawn.querySelector(".perch-chart__bar.perch-chart__colour--1"),
    ).toBeTruthy();
    expect(
      drawn.querySelector(".perch-chart__bar.perch-chart__colour--2"),
    ).toBeTruthy();
    expect(drawn.innerHTML).not.toMatch(/(?:fill|stroke)="#/);
  });

  it("draws bars that go below nought down from it", () => {
    const drawn = draw({ series: [{ name: "Change", values: [5, -5, 2] }] });
    expect(count(drawn, "bar")).toBe(3);
    expect(count(drawn, "nought")).toBe(1);
  });

  it("thins labels rather than writing them over one another", () => {
    const labels = Array.from({ length: 90 }, (_, at) => `Day ${String(at + 1)}`);
    const drawn = draw({
      kind: "line",
      labels,
      series: [{ name: "Seen", values: labels.map((_, at) => at) }],
    });
    const written = count(drawn, "label");

    expect(written).toBeGreaterThan(3);
    expect(written).toBeLessThan(20);
  });

  it("cuts a few long names rather than leaving some of them out", () => {
    // Days left out can be counted between the ones that are there. A habitat
    // left out is a bar nobody can name. At the width of half a dashboard,
    // which is where two of these five went missing.
    const labels = [
      "Woodland and forest edge",
      "Marsh",
      "Coastal cliffs and islands",
      "Moorland and upland heath",
      "Garden",
    ];
    const chart = node({ labels, series: [{ name: "Seen", values: [2, 1, 0, 1, 2] }] });
    const written = planAxis(chart, 430, String).labels.map((one) => one.text);

    expect(written).toHaveLength(5);
    expect(written[0]).toMatch(/^Woodland.*…$/);
    expect(written[1]).toBe("Marsh");
  });

  it("puts no half of a thing on an axis that counts things", () => {
    const drawn = draw({ series: [{ name: "Seen", values: [1, 0, 1] }] });
    const ticks = [...drawn.querySelectorAll(".perch-chart__tick")].map(
      (one) => one.textContent,
    );
    expect(ticks).toEqual(["0", "1"]);
  });
});

describe("the legend", () => {
  it("is there from the second series on", () => {
    expect(count(draw(), "legend")).toBe(0);
    cleanup();
    const drawn = draw({ series: two });
    expect(drawn.querySelector(".perch-chart__legend")?.textContent).toBe(
      "SeenConfirmed",
    );
  });

  it("names the slices of a pie, and the share each one has", () => {
    const drawn = draw({
      kind: "pie",
      series: [{ name: "Rows", values: [3, 0, 1] }],
    });
    expect(drawn.querySelector(".perch-chart__legend")?.textContent).toBe(
      "Jan75%Feb0%Mar25%",
    );
  });
});

describe("read with the arrow keys", () => {
  it("is one stop, and walks the labels from end to end", () => {
    draw({ series: two });
    expect(plot().tabIndex).toBe(0);

    fireEvent.focus(plot());
    expect(said()).toBe("Jan: Seen 4, Confirmed 1");
    press("ArrowRight");
    expect(said()).toBe("Feb: Seen 5, Confirmed 2");
    press("End");
    expect(said()).toContain("Mar");
    // Stops there: going round would tell somebody listening that there is more.
    press("ArrowRight");
    expect(said()).toContain("Mar");
    press("Home");
    expect(said()).toContain("Jan");
  });

  it("walks the slices of a pie alike, and says the share", () => {
    draw({ kind: "pie", series: [{ name: "Rows", values: [3, null, 1] }] });
    fireEvent.focus(plot());
    expect(said()).toBe("Jan: 3, 75%");
    press("ArrowRight");
    expect(said()).toBe("Feb: —");
  });

  it("shows what a pointer shows, and puts it away", () => {
    const drawn = draw();
    expect(count(drawn, "tip")).toBe(0);
    fireEvent.focus(plot());
    press("End");
    expect(drawn.querySelector(".perch-chart__tip")?.textContent).toContain("Mar");
    press("Escape");
    expect(count(drawn, "tip")).toBe(0);
    press("ArrowLeft");
    expect(count(drawn, "tip")).toBe(1);
    fireEvent.blur(plot());
    expect(count(drawn, "tip")).toBe(0);
  });
});

describe("read with a pointer", () => {
  it("shows the nearest label's values, and says nothing aloud", () => {
    const drawn = draw({ series: two });
    fireEvent.pointerMove(plot(), { clientX: 2000 });

    const tip = drawn.querySelector(".perch-chart__tip");
    expect(tip?.textContent).toBe("Mar6Seen3Confirmed");
    // A pointer crossing a chart would otherwise read out every value in it.
    expect(said()).toBe("");

    fireEvent.pointerLeave(plot());
    expect(count(drawn, "tip")).toBe(0);
  });
});

describe("read by somebody who does not see it", () => {
  it("is a table with every value in it", () => {
    draw({ series: two });
    const table = screen.getByRole("table", { name: "Sightings" });
    const rows = within(table)
      .getAllByRole("row")
      .map((row) => [...row.children].map((cell) => cell.textContent));

    expect(rows).toEqual([
      ["", "Seen", "Confirmed"],
      ["Jan", "4", "1"],
      ["Feb", "5", "2"],
      ["Mar", "6", "3"],
    ]);
  });

  it("keeps a decimal's own digits, and says nothing as nothing", () => {
    // Past what a double holds: read as a number it would end in 992.
    draw({
      labels: ["a", "b"],
      series: [{ name: "Paid", values: ["9007199254740993.25", null] }],
    });
    // Past the corner, which is a cell with nothing to head.
    const cells = screen
      .getAllByRole("cell")
      .slice(1)
      .map((one) => one.textContent);

    expect(cells[0]?.replace(/\D/g, "")).toBe("900719925474099325");
    expect(cells[1]).toBe("—");
  });
});

describe("a chart with nothing in it", () => {
  it.each([
    ["no label", { labels: [], series: [{ name: "Seen", values: [] }] }],
    ["no series", { series: [] }],
    ["no value", { series: [{ name: "Seen", values: [null, null, null] }] }],
    ["a whole of nought", { kind: "pie", series: [{ name: "R", values: [0, 0, 0] }] }],
  ])("says so for %s", (_, more) => {
    const drawn = draw(more);
    expect(drawn.textContent).toContain("Nothing to show yet.");
    expect(drawn.querySelector("svg")).toBeNull();
  });

  it("draws a line of noughts, which is an answer", () => {
    expect(count(draw({ series: [{ name: "S", values: [0, 0, 0] }] }), "plot")).toBe(1);
  });
});
