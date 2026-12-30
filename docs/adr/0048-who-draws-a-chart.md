# ADR 0048 — Who draws a chart

**Status:** accepted · **Scope:** Perch (`@perchjs/core`, `@perchjs/nest`, `@perchjs/ui`)

## Context

PRD 09 §3.1 asks for a `ChartWidget`: line, bar, pie, doughnut and area, *"through a single charting library"*. ADR 0036 left it out by name, because it *"waits on a charting library nobody has chosen"*. This is that choice.

Two decisions already taken bound it. ARCH 13 §8 puts charts in a lazy chunk, so the main bundle is not what is at stake. ARCH 13 §9 asks for *"CSS variables only — no theming in JavaScript"* and for a stable class on every structural element, and that one is.

The panel has just been redrawn after shadcn-admin, whose charts are Recharts. So Recharts is the candidate to beat rather than one among eight.

## What verification established

Measured on 30 December 2026, in a folder outside this repository. Nothing was added to it.

1. **The weights are an order of magnitude apart.** Each candidate bundled with only what the five kinds need, minified, React external, gzipped, in thousands of bytes. The last column is every package an install brings, itself included.

| | Version | Licence | gzip | Packages |
|---|---|---|---|---|
| `d3-shape` + `d3-scale` | 3.2.1, 4.0.3 | ISC | 17.7 kB | 10 |
| uPlot | 1.6.32 | MIT | 23.0 kB | 1 |
| visx, five packages | 4.0.0 | MIT | 27.2 kB | 40 |
| Unovis | 1.9.0 | Apache-2.0 | 70.6 kB | 95 |
| Chart.js | 4.6.4 | MIT | 71.6 kB | 2 |
| Nivo, three packages | 0.99.0 | MIT | 119.3 kB | 49 |
| Recharts | 3.11.3 | MIT | 149.4 kB | 36 |
| ECharts | 6.1.0 | Apache-2.0 | 196.4 kB | 3 |

   The panel's own main bundle is 129.2 kB by the same measure, React and Radix included. Recharts alone is larger than the panel. ApexCharts and Highcharts were not measured: neither is under a licence a package published as open source can pass on without a second reading.

2. **A canvas does not read the panel's colours.** Chart.js was given `var(--c1)` for a bar and drew it black. A canvas takes a colour and not a property, so a theme would have to be resolved in JavaScript and every chart redrawn when it changed. uPlot draws on a canvas too, and has no pie.

3. **An SVG does.** The same property given to Recharts and to a path drawn by hand followed the page from light to dark with no code running.

4. **Recharts is good at the part that is easy to forget.** Its drawing takes one tab stop, the arrows walk the points on a line, a bar and a pie alike, and the tooltip they move is a live region. Read in a browser, not in its documentation.

5. **Its appearance is its own until each part is replaced.** The three charts drawn for this carried 76 elements with an inline style and 76 colours written in the markup: `#666`, `#ccc` and `#fff`. An attribute can be beaten by a rule. An inline style, which is where the tooltip's box is, cannot be without `!important`, or without handing Recharts a tooltip of our own.

6. **What is hard in a chart is arithmetic, and it comes apart from the drawing.** Round ticks, bands, stacking, arcs and a curve that does not overshoot are what `d3-shape` and `d3-scale` answer, and they touch no DOM. All five kinds were drawn over them in React in about thirty lines, with axes, a grid and the arrow keys. That was a trial and not a component: it had no legend, no tooltip, no thinning of crowded labels and one fixed width.

7. **The port can feed a chart by category and not by date.** `groupBy` answers a key and a count, and ADR 0033 refuses a `DateTime` for want of a bucket. Twelve months are twelve `aggregate` calls, each narrowed by two clauses on the date. It works, and it is not one query.

## Options

| | What it gives | Kept or not |
|---|---|---|
| **A. Recharts** | The most used with React, what shadcn/ui draws with, and verification 4 for nothing. | Not kept. 149.4 kB and 36 packages for five kinds, and verification 5: to look like this panel its tooltip, its legend and its axes would each be replaced, which is most of what it was taken for. |
| **B. Chart.js or uPlot** | Light for what they do, and fast on thousands of points. | Not kept. Verification 2, against a written decision, and a canvas holds nothing a screen reader or a stylesheet can reach. |
| **C. ECharts, Nivo or Unovis** | More kinds than anybody here has asked for. | Not kept. Weight or packages for kinds PRD 09 does not list, and a theme that is a JavaScript object in the first two. |
| **D. visx** | React components over the same arithmetic as E. | Not kept. The components are thin, and axes and tooltips would still be restyled: 9.5 kB and thirty packages to save a few `<path>` elements. |
| **E. `d3-shape` and `d3-scale`, drawn by the panel** | The arithmetic from people who have had it right for a decade, and markup that is this panel's. | **Kept.** |

## Decision

**1. `d3-shape` and `d3-scale` compute, and the panel draws.** Two packages of one family, which is how *"a single charting library"* is read here: one source for the arithmetic, and no second one beside it. No other part of D3 is imported, `d3-selection` least of all, because React owns the DOM.

ADR 0037 refused to hand-write a date grid, and this is not that case turned round. There the hard part was an interaction pattern, and a library held it. Here the hard part is the arithmetic, and a library holds it. What is left is markup, which this panel writes for everything else.

**2. In a chunk of its own**, fetched when a page has a chart on it. The bundle guard holds the split the way it holds the editor's and the calendar's.

**3. Every part has a class, and every colour is a token.** `.perch-chart__bar`, `.perch-chart__axis`, `.perch-chart__line`. The series take five new published names, `--perch-chart-1` to `--perch-chart-5`, with a value in each ramp and 3:1 against a card in both. A sixth series, or a sixth slice, is refused when the widget answers: a reader cannot tell six colours apart by a legend, and the author is the one who can gather the rest into one.

**4. The figures are there for whoever does not see the drawing, or does not use a mouse.** Each chart carries its numbers in a table that assistive technology reads. The drawing is one tab stop, the arrows walk its categories, and what they show is what a pointer shows. Verification 4 is the bar, and this has to meet it.

**5. The server sends labels and values, and never a drawing.** A `Chart` is an immutable builder beside `Stat`: a kind, its labels, and its named series. The client turns values into positions, which is formatting and not logic, so invariant 1 holds. A null is a gap in a line and never a nought. A `Decimal` stays the string it arrived as wherever it is read, and becomes a number only to be placed.

**6. A chart is a widget like the first one.** Its own request, its own failure, its own authorisation. ADR 0036 decides all of that and nothing here changes it.

**7. Deliberately not here**, each named so a reader learns it was decided rather than forgotten: a bucket for dates on the port, the sparkline on a stat, stacked bars, two axes, zooming, and any kind PRD 09 does not list.

## Consequences

- **`@perchjs/ui` gains two dependencies**, and their types while it is built. A dashboard with a chart fetches about 18 kB more, plus the panel's own drawing. A page without one fetches nothing.
- **The panel owns its charts, and their faults.** A legend that wraps, labels too many for their axis, a card changing width: Recharts has met them all, and this has to meet them one at a time. That is the price of option E, and it is work rather than bytes.
- **A chart over time costs a query a point** until the port can bucket a date. Twelve is bearable and three hundred and sixty-five is not, and the guide has to say so beside the first example. Holding the client to write one raw statement is what ADR 0032 warns against, since that statement is outside whatever scopes a tenant.
- **A theme reaches a chart as it reaches a button**, and nobody learns a second way.
- **The count of tokens in the guide moves**, by five.

## Reopening rule

**One:** a kind is accepted into a PRD whose arithmetic is not in those two packages, such as a treemap, a map or a sankey. Then what is kept here answers less than the question, and option A or C is worth re-pricing for all of the kinds at once.

**Two:** a chart has to draw more than about two thousand points. An SVG has an element for each and a canvas has none, so option B's cost in theming is then the smaller one.

**Three:** the panel's own drawing passes 40 kB gzipped in its chunk, or the arrow keys of decision 4 are not there when the widget ships. Then the panel has rewritten a charting library, or failed to, and Recharts was the honest answer.

Does not reopen this: that shadcn/ui uses Recharts. The panel takes its look from there and not its parts, as it does everywhere else.
