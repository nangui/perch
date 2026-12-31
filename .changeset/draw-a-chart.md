---
"@perchjs/core": minor
"@perchjs/nest": minor
"@perchjs/ui": minor
---

A widget can answer a chart: `ChartWidget`, whose `chart()` returns a `Chart` of labels and named series, drawn as a line, an area, bars, a pie or a doughnut. It is read with a pointer, with the arrow keys, or as a table by assistive technology, and its colours are five new tokens, `--perch-chart-1` to `--perch-chart-5`. The drawing is a chunk of its own, fetched only by a page with a chart on it. A widget declaring both `stats()` and `chart()`, or neither, is now refused at boot.
