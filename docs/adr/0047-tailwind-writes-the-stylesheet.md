# ADR 0047 — Tailwind writes the stylesheet

**Status:** accepted · **Scope:** Perch (`@perchjs/ui`) · **Supersedes:** ADR 0038

## Context

ADR 0038 chose Panda CSS and refused Tailwind for one reason: utilities would replace `.perch-input` with `flex h-9 w-full rounded-md border`, and ARCH 13 §9 promises a stable class on every structural element. It closed by saying that the popularity of utilities does not reopen the question.

It is reopened here by its owner, and for a better reason than popularity. ADR 0038 weighed Tailwind written in the markup and never the other way of using it, which is Filament's: utilities applied inside a stylesheet, under a class of its own. Filament is what this project measures itself against, it is built on Tailwind, and it has the `fi-*` classes ARCH 13 §9 names as its model. The two were never in opposition.

What it buys is people. The appearance is 5 780 lines of a TypeScript object in a dialect few readers of this repository know, and changing a padding means learning it first.

## What verification established

Measured on Tailwind 4.3.5, on one card written twice.

1. **The class survives.** `.perch-stat { @apply flex rounded-lg border … }` compiles to a rule named `.perch-stat` holding plain declarations. No utility reaches the markup, and with `source(none)` none reaches the sheet either.

2. **The published properties survive.** `@theme inline` maps `bg-surface` to `var(--perch-surface)` in the output, with no alias property between the two. A step of the spacing scale is read as `p-(--perch-space-7)`, by its published name.

3. **A name that does not exist stops the build.** `bg-surfce` is refused, and so is `bg-green-500` once the default palette is cleared. Panda wrote `gap: "9"` out as `gap: 9`, which no browser reads, and the space between a form's sections was missing for as long as that rule existed.

4. **A number is not refused.** `p-9` compiles, to Tailwind's own scale and not to this panel's.

5. **There is no runtime in JavaScript.** Panda's is about 3.5 kB gzip on the panel's entry, by ADR 0038's measurement, and two recipes still need it.

6. **It writes properties of its own.** Shadows, borders and font weights go through `--tw-*`, registered with `@property`, and a fallback for older browsers sets them on every element of the page.

7. **Its reset is a separate import**, so leaving it out is not a setting but a line nobody writes.

8. **A reader's own utilities are not in the panel's sheet.** Filament has the same limit and says so: its compiled stylesheet holds no arbitrary class, and using them takes a theme of one's own.

## Options

| | What it gives | Kept or not |
|---|---|---|
| **A. Stay on Panda** | Nothing to move. | Not kept. It works, and few people can change it. |
| **B. Tailwind in the markup** | The usual way of writing it. | Not kept. It breaks ARCH 13 §9, exactly as ADR 0038 said. |
| **C. Tailwind applied under the panel's classes** | Filament's shape: the engine most people know, and every published name kept. | **Kept.** |
| **D. C, with daisyUI or another kit** | A look somebody else maintains. | Not kept. It brings class names and properties of its own beside the published ones. |

## Decision

**1. Tailwind v4 writes the stylesheet, from CSS files.** `panda.config.ts`, the generated `styled-system` and the three `@pandacss/*` packages go. `tailwindcss` and `@tailwindcss/cli` come in as development dependencies. The panel still ships a compiled sheet, and nobody installing Perch installs Tailwind.

**2. Utilities are applied in the stylesheet and never written in a component.** A component carries `.perch-*` and nothing else. A test reads the components and holds it.

**3. No published name moves.** Neither a class nor a `--perch-*` property. The `--perch-colors-*` family and its like were Panda's aliases, documented nowhere, and go with it.

**4. The default palette, radii and shadows are cleared**, so that the only colours that compile are the panel's. Spacing is written with the published name, and a test refuses a bare number, because of verification 4.

**5. The reset stays out**, for ADR 0038's reason: the panel resets what it owns.

**6. The engine changes in one step and the look in others.** The first change compares every rule of the two compiled sheets and moves no pixel on purpose. Two sheets side by side is what cost ADR 0041 its twenty-seven moves. The comparison is run first on a pair known to differ, because that record also found its tools blind.

## Consequences

- **The guards that read `panda.css` read the new file.** Those that read a rule's text need its new spelling, and none is deleted to make the change pass.
- **The light and dark values are no longer a pair the compiler checks.** They are two blocks of CSS again, and a test has to hold that both name the same colours.
- **`CLAUDE.md`, PRD 03 §4 and the styling guide name Panda or refuse a utility framework.** They are corrected with the change of engine, not before it.
- **Tailwind does not change how the panel looks.** It is how the look is written. What still reads as unfinished is a list of its own.

## Reopening rule

**One:** a published class or property cannot be kept under Tailwind. Then decision 3 has failed, and it is the reason this option was acceptable.

**Two:** the `--tw-*` properties of verification 6 are found to disturb an application that shares the panel's page. Then the declarations that need them are written by hand.

**Three:** readers ask to write utilities in their own fields and pages. Then publishing the theme file for their build to import is worth deciding, with what it freezes.

Does not reopen this: that a new engine is faster or better liked.
