/**
 * A chart as it is declared, as it is sent, and what it cannot be drawn with.
 */
import { describe, expect, it } from "vitest";
import { Chart, serialiseChart } from "./chart.js";
import { auditChart } from "./chart-audit.js";

const months = Chart.make("Sightings", "line").labels(["Jan", "Feb"]);

const problems = (chart: Chart): string =>
  auditChart(chart)
    .map((one) => `${one.field}: ${one.problem}`)
    .join("\n");

describe("a chart", () => {
  it("is never changed by the call that adds to it", () => {
    const one = months.series("Seen", [1, 2]);
    const two = one.series("Confirmed", [1, 1]);

    expect(months.state.series).toEqual([]);
    expect(one.state.series).toHaveLength(1);
    expect(two.state.series.map((series) => series.name)).toEqual([
      "Seen",
      "Confirmed",
    ]);
  });

  it("keeps its own copy of the arrays it was handed", () => {
    // A caller filling one array in a loop would otherwise go on changing a
    // chart it had already finished with.
    const values = [1, 2];
    const chart = months.series("Seen", values);
    values.push(3);

    expect(chart.state.series[0]?.values).toEqual([1, 2]);
  });

  it("is sent as labels and values, and nothing that was not set", () => {
    expect(serialiseChart(months.series("Seen", [1, null]))).toStrictEqual({
      label: "Sightings",
      kind: "line",
      labels: ["Jan", "Feb"],
      series: [{ name: "Seen", values: [1, null] }],
    });
    expect(
      serialiseChart(
        Chart.make("Sales", "bar").description("This year").money("EUR").labels([]),
      ),
    ).toStrictEqual({
      label: "Sales",
      kind: "bar",
      description: "This year",
      format: "money",
      currency: "EUR",
      labels: [],
      series: [],
    });
    expect(serialiseChart(Chart.make("Mean", "bar").numeric(1))).toMatchObject({
      format: "numeric",
      decimals: 1,
    });
  });
});

describe("what a chart is refused for", () => {
  it("is nothing, for one that can be drawn", () => {
    expect(problems(months.series("Seen", [1, null]))).toBe("");
    // A decimal column's own digits, and a table with no row in it yet.
    expect(problems(months.series("Paid", ["10.50", "-3"]))).toBe("");
    expect(problems(Chart.make("Sightings", "bar"))).toBe("");
  });

  it("is a series with more or fewer values than there are labels", () => {
    expect(problems(months.series("Seen", [1, 2, 3]))).toContain("3 values for 2");
  });

  it("is a sixth series, or a sixth slice", () => {
    let many = months;
    for (const name of ["a", "b", "c", "d", "e"]) many = many.series(name, [1, 2]);
    expect(problems(many)).toBe("");
    expect(problems(many.series("f", [1, 2]))).toContain("6 series");

    const pie = (count: number): Chart =>
      Chart.make("Share", "pie")
        .labels(Array.from({ length: count }, (_, at) => String(at)))
        .series(
          "Rows",
          Array.from({ length: count }, () => 1),
        );
    expect(problems(pie(5))).toBe("");
    expect(problems(pie(6))).toContain("6 slices");
  });

  it("is a whole divided twice, or by less than nothing", () => {
    const pie = Chart.make("Share", "doughnut").labels(["a", "b"]);
    expect(problems(pie.series("One", [1, 2]).series("Two", [1, 2]))).toContain(
      "2 series",
    );
    expect(problems(pie.series("One", [1, -2]))).toContain("below nought");
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, "a lot", 1n, undefined])(
    "is a value no axis has a place for: %s",
    (value) => {
      // `NaN` most of all: JSON writes it as null, which a line draws as a gap,
      // and a division that went wrong would read as a month with no answer.
      expect(problems(months.series("Seen", [1, value as never]))).toContain("Feb");
    },
  );

  it("is a kind the panel does not draw", () => {
    expect(problems(Chart.make("Sales", "radar" as never))).toContain("radar");
  });
});
