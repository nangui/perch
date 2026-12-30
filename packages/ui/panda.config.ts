/**
 * The styling system, and the design it carries.
 *
 * Panda reads the source and writes one plain CSS file. Nothing is injected at
 * run time, which is what lets the panel keep shipping precompiled.
 *
 * Every colour, size, radius and shadow is declared below, once, with its dark
 * value beside its light one. The values sit in `globalCss` under the published
 * `--perch-*` names and the tokens only alias them: those names are the public
 * theming API, and letting Panda own them would have renamed all hundred and
 * eight after their category and broken every theme in existence.
 *
 * `preflight: false`, because the panel resets what it owns under `.perch-root`;
 * a document-wide reset would be this package deciding how the rest of
 * somebody's page looks. The dark condition is the panel's own attribute, not
 * the desktop's preference. And every recipe names its own class, because the
 * architecture promises a stable one on every structural element.
 *
 * Park UI is not here, and it was the reason to choose this engine: its preset
 * admits Panda 2 and contributes array conditions, which 2 removed.
 */
import { defineConfig } from "@pandacss/dev";

/**
 * A colour that changes with the ramp, written once.
 *
 * Light first, dark second, and the tuple is why this exists: the sheet this
 * replaces kept the two in blocks seventy lines apart, so every one of these
 * thirty-five was written twice and each was a chance to change one and forget
 * the other. A pair cannot be half written — the type refuses it — and the two
 * blocks below are derived from it rather than maintained beside it.
 */
const RAMP: Readonly<
  Record<`--perch-${string}`, readonly [light: string, dark: string]>
> = {
  "--perch-accent": ["#18181b", "#fafafa"],
  "--perch-accent-border": ["#d4d4d8", "#3f3f46"],
  "--perch-accent-hover": ["#3f3f46", "#d4d4d8"],
  "--perch-accent-ring": ["rgb(113 113 122 / 0.45)", "rgb(161 161 170 / 0.45)"],
  "--perch-accent-surface": ["#f1f1f3", "#27272a"],
  "--perch-accent-track": ["#a1a1aa", "#71717a"],
  "--perch-accent-track-border": ["#8f8f98", "#8b8b94"],
  "--perch-border": ["#e4e4e7", "#2e2e33"],
  "--perch-border-hover": ["#6b6b74", "#a1a1aa"],
  "--perch-border-strong": ["#92929a", "#6c6c76"],
  "--perch-border-subtle": ["#f1f1f3", "#26262a"],
  "--perch-content": ["#09090b", "#fafafa"],
  "--perch-content-inverse": ["#ffffff", "#18181b"],
  "--perch-content-muted": ["#6b6b74", "#a1a1aa"],
  "--perch-content-secondary": ["#3f3f46", "#d4d4d8"],
  "--perch-content-subtle": ["#71717a", "#8b8b94"],
  "--perch-danger": ["#c81e1e", "#f87171"],
  "--perch-danger-border": ["#f5c6c6", "#5b2323"],
  "--perch-danger-content": ["#991b1b", "#fca5a5"],
  "--perch-danger-surface": ["#fef2f2", "#2a1515"],
  "--perch-danger-surface-strong": ["#fee2e2", "#3a1a1a"],
  "--perch-overlay-scrim": ["rgb(9 9 11 / 0.5)", "rgb(0 0 0 / 0.65)"],
  "--perch-pending-border": ["#e2d9b5", "#4a4430"],
  "--perch-pending-surface": ["#fefcf3", "#201e16"],
  "--perch-shadow-dragging": [
    "0 8px 18px rgb(9 9 11 / 0.14)",
    "0 8px 18px rgb(0 0 0 / 0.6)",
  ],
  "--perch-shadow-overlay": [
    "0 12px 32px rgb(9 9 11 / 0.14)",
    "0 14px 36px rgb(0 0 0 / 0.6)",
  ],
  "--perch-shadow-panel": [
    "0 1px 3px rgb(9 9 11 / 0.06), 0 1px 2px rgb(9 9 11 / 0.04)",
    "0 1px 2px rgb(0 0 0 / 0.35), 0 4px 12px rgb(0 0 0 / 0.45)",
  ],
  "--perch-shadow-popover": [
    "0 6px 16px rgb(9 9 11 / 0.1)",
    "0 6px 16px rgb(0 0 0 / 0.5)",
  ],
  "--perch-shadow-raised": [
    "0 1px 2px rgb(9 9 11 / 0.05)",
    "0 1px 2px rgb(0 0 0 / 0.3)",
  ],
  "--perch-success-content": ["#166534", "#86efac"],
  "--perch-success-surface": ["#e9f9ef", "#12261a"],
  "--perch-surface": ["#ffffff", "#18181b"],
  "--perch-surface-muted": ["#f4f4f5", "#242428"],
  "--perch-surface-page": ["#f1f1f3", "#09090b"],
  "--perch-surface-raised": ["#ffffff", "#232327"],
  "--perch-surface-skeleton": ["#e4e4e7", "#2a2a2f"],
  "--perch-surface-skeleton-strong": ["#eeeef0", "#27272a"],
  "--perch-surface-sunken": ["#eeeef0", "#1f1f23"],
  "--perch-warning-content": ["#854d0e", "#fcd34d"],
  "--perch-warning-surface": ["#fef6dc", "#2b210c"],
};

/**
 * What does not change with the ramp: the type stack, the scales, the sizes.
 */
const FIXED: Properties = {
  "--perch-control-height": "36px",
  "--perch-control-height-inner": "34px",
  "--perch-control-height-sm": "32px",
  "--perch-focus-ring":
    "0 0 0 1px var(--perch-surface), 0 0 0 3px var(--perch-accent-ring)",
  "--perch-font-mono": "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  "--perch-font-sans":
    'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  "--perch-help-line-height": "20px",
  "--perch-modal-width": "28rem",
  "--perch-radius": "8px",
  "--perch-radius-lg": "12px",
  "--perch-radius-sm": "6px",
  "--perch-space-1": "2px",
  "--perch-space-10": "32px",
  "--perch-space-2": "4px",
  "--perch-space-3": "6px",
  "--perch-space-4": "8px",
  "--perch-space-5": "10px",
  "--perch-space-6": "12px",
  "--perch-space-7": "16px",
  "--perch-space-8": "20px",
  "--perch-space-9": "24px",
  "--perch-text-2xl": "24px",
  "--perch-text-base": "14px",
  "--perch-text-control": "14px",
  "--perch-text-lg": "16px",
  "--perch-text-sm": "12px",
  "--perch-text-xl": "20px",
  "--perch-text-xs": "11px",
};

/**
 * One ramp's half of the pairs, as a style object.
 *
 * Typed by the same key shape as the table it reads, because a plain
 * `Record<string, string>` is not a style object: Panda admits a custom
 * property and refuses an arbitrary key, and that refusal is the point. The
 * one cast is `Object.fromEntries`, which widens every key it builds back to
 * `string` whatever it was handed.
 */
type Properties = Readonly<Record<`--perch-${string}`, string>>;

const ramp = (at: 0 | 1): Properties =>
  Object.fromEntries(
    Object.entries(RAMP).map(([name, pair]) => [name, pair[at]]),
  ) as Properties;

export default defineConfig({
  outdir: "src/styled-system",
  include: ["./src/**/*.{ts,tsx}"],
  exclude: [],

  /**
   * The base preset, named rather than assumed.
   *
   * It is what maps a property to a token category — `color` to `colors`,
   * `gap` to `spacing`. Without it the recipes compiled to the token names
   * themselves: `color: content-secondary`, which is not a colour and not CSS,
   * and which no browser reports.
   */
  /**
   * Namespaced, so the alias layer is visibly the panel's own.
   *
   * Without it the generated properties are `--colors-surface` and
   * `--spacing-7`: names general enough to be somebody else's, in a stylesheet
   * this package publishes.
   */
  prefix: { cssVar: "perch" },

  /**
   * Where the aliases are declared, which is everywhere a value can change.
   *
   * An alias is `var(--perch-surface)`, and a custom property holding a
   * `var()` resolves on the element declaring it. On `:root` alone every alias
   * froze at the light ramp, so the dark attribute on `<body>` and a theme on
   * `.perch-root` both reached only the rules reading a published name
   * directly. Still inside `:where()`, so a theme wins without a fight.
   */
  cssVarRoot: ":where(:root, :host, .perch-root, [data-perch-theme])",

  presets: ["@pandacss/preset-base"],
  preflight: false,

  /**
   * Emit the recipes whether or not a style call names them.
   *
   * Panda writes CSS for what it finds in the source. That is the right
   * default and the wrong one here while the migration is partway: a surface
   * still drawn by hand has no style call to find, and a recipe written for it
   * ahead of time would emit nothing.
   */
  staticCss: { recipes: { stat: ["*"], widgets: ["*"] } },

  conditions: {
    extend: {
      /** Stamped by a host that wants it, never read off the machine. */
      dark: '[data-perch-theme="dark"] &',
      /**
       * Where the panel already folds.
       *
       * `40rem`, which is the width five other rules in this panel narrow at.
       * The widget grid arrived with a `720px` of its own — the only one in the
       * stylesheet — which is a second breakpoint nobody designed, two
       * and a half rem from the first.
       */
      narrow: "@media (max-width: 40rem)",
      /**
       * Above where the panel folds, and a hundredth of a rem above it.
       *
       * The pair is deliberate: a filter bar lays its controls out in a row
       * only where there is room, and the rule that stacks everything below
       * `narrow` must not be fighting it at the same width.
       */
      wide: "@media (min-width: 40.0625rem)",
    },
  },

  /**
   * The public properties, which are the design.
   *
   * Written here and read by the aliases below, so the values exist in one
   * place and the names a theme overrides do not move.
   */
  globalCss: {
    // Inside a selector, not beside one: a declaration at the top level of
    // this object reads as a selector, and twenty-six of twenty-eight were
    // silently dropped before this line said where they go.
    ":where(:root)": FIXED,
    /**
     * The control, and everything that sits inside its frame.
     *
     * Through `globalCss` rather than as recipes, and that is the whole
     * decision here. These class names are published: a theme overrides
     * `.perch-control__affix--prefix`, and a recipe cannot emit that name —
     * Panda spells a variant `--kind_prefix` and there is no setting that
     * changes it. Written here they keep every name exactly, the sixteen
     * components that wear them do not change a line, and what is gained is
     * still real: the values are token references the compiler checks, so a
     * colour that is not a token does not build and a raw one cannot be
     * written at all.
     *
     * What is given up is a typed accessor per class. The components already
     * carry these as string literals and would have either way.
     */
    /**
     * The focus ring nothing else claimed, and the icon box.
     *
     * Both are `:where()` and carry no specificity at all: they are designed to
     * lose to every rule wanting the same property, which only holds inside one
     * cascade origin. Left unlayered, the ring would have outranked the
     * control's own focus style it was written to defer to.
     */
    /* A floor, not a list. Twenty-six focusable things had no ring of their own
       and fell back to the browser's outline — a blue ring in a panel that has a
       green one — and a list of them is a list somebody forgets. Matched on the
       class prefix rather than under `.perch-shell`, because a dialog and a
       popover are drawn against the body and are outside it. */
    ':where([class^="perch-"], [class*=" perch-"]):focus-visible': {
      outline: "none",
      boxShadow: "focus-ring",
    },

    /* Sized in `em` because the surface has already decided how big its words
       are, and a mark beside a word is the size of the word. `block` because an
       inline SVG sits on a text baseline, which in a line box of its own drew a
       mark three pixels high; every surface carrying one lays its children out
       with flex, so a block child is centred rather than starting a line. */
    ":where(.perch-icon)": {
      display: "block",
      flex: "none",
      width: "1em",
      height: "1em",
    },

    /**
     * The button.
     *
     * In source order, and that is load-bearing rather than tidy. Two of these
     * weigh the same: a modifier's hover and the disabled state are both a
     * class and one more thing. Between equals the later rule wins, so a
     * disabled primary button still lightens under a pointer — which is what it
     * did before this moved, and reordering would have quietly changed it.
     */

    /* Under the card and on the page's own ground: a card holding one button
       and nothing else weighed as much as the fields above it. The line sits
       close enough to the last of them to read as theirs. */

    /**
     * A value from a closed set: the shape says "one of a few things" before
     * the word is read.
     *
     * The radius is a spacing step rather than a radius token, and that is what
     * it was: a pill this small wants the tightest round in the scale, and the
     * radius scale starts larger. Written as the property it names rather than
     * as a token, because reading `radii` for it would be a lie about which
     * scale the value came from.
     */

    /**
     * The repeater: a card of rows, each with a grip, a name and its fields.
     *
     * Three of its selectors were declared twice in the sheet this replaces —
     * the item, the label and the fields — each time to put a later concern
     * beside the rule it belonged with rather than beside the selector. A
     * configuration object cannot hold a key twice, so the port merges them,
     * and merging is only safe because the pairs declare nothing in common.
     * Checked, property by property, before they were joined.
     */

    /**
     * The markdown editor: a toolbar, two panels, a writing surface and a
     * preview that styles the elements the markdown renders to.
     *
     * The preview's rules reach bare elements — a heading, a list, a quote — so
     * they are the lowest specificity in this surface by some distance. That is
     * safe here and worth saying why: nothing in the panel styles a bare
     * element, so there is no unlayered rule for these to lose to now that they
     * sit in a layer.
     */

    /**
     * The rich editor: a row of buttons over a page to write on.
     *
     * The page's rules reach bare elements, as the markdown preview's do, and
     * deliberately match them — moving between the two fields should not move
     * the text. Safe in a layer for the same reason: nothing in the panel
     * styles a bare element, so there is nothing unlayered for these to lose
     * to.
     */

    /**
     * An infolist entry: the value a record shows, read rather than typed.
     *
     * `.perch-entry` was declared twice in the sheet this replaces — once for
     * the line it keeps, once for the gap the copy button needs beside it. A
     * configuration object cannot hold a key twice, so they are joined; checked
     * first, and they declare nothing in common.
     */

    /**
     * The layouts a schema declares: a fieldset, a callout, a section, and the
     * grid body they all hold.
     *
     * `.perch-layout__body` reads `--perch-columns`, which a renderer sets as
     * an inline style from the count a declaration asked for. The fallback is
     * the whole point of it: a layout that named no count is one column.
     */

    /**
     * The list page: its header, the filter bar, the bulk strip, the table's
     * card and the pager's size control.
     *
     * Three rules are not here on purpose. The ones that give a native
     * `select` and a bare `input` the frame the rest of the panel has are
     * rooted in this surface, in the page-size control and in a table cell —
     * one rule each, three selectors wide. They move whole when the table does
     * rather than being split three ways and duplicated across both sheets for
     * one release.
     */
    /* The shell's main already holds the page off the edges, and a list
       padding itself inside it as well put its content 24px further in than
       every other page's, so the table jumped sideways on the way from the
       dashboard to a list. One gutter, the shell's, at every width. */
    ".perch-list": {
      flex: "1",
      minWidth: "0",
    },

    ".perch-list__header": {
      display: "flex",
      gap: "5",
      alignItems: "baseline",
      justifyContent: "space-between",
      // The space under every page's title, so what follows a list's starts
      // where a dashboard's cards and a form's first field do.
      marginBottom: "8",
    },

    ".perch-list__actions": { display: "flex", gap: "4" },

    /* A heading's own margin is the browser's, and nothing asked for it.
       Wide, the space above a page's title, so a list's title sits where the
       dashboard's and a form's do; on a phone, none, the gutter is the
       spacing there. Below it the header's own margin. */
    ".perch-list__title": {
      margin: "var(--perch-space-4) 0 0",
      _narrow: { margin: "0" },
      fontSize: "2xl",
      fontWeight: "600",
      letterSpacing: "-0.01em",
      color: "content",
    },

    /* The count at the start of the bar under the table, and everything that
       changes it pushed to the far end. */
    ".perch-list__total": {
      margin: "0 auto 0 0",
      fontSize: "sm",
      color: "content-muted",
    },

    /* The menu sits beside whatever the header already offered. */
    ".perch-list__tools": {
      display: "flex",
      alignItems: "center",
      gap: "3",
      marginLeft: "auto",
    },

    /**
     * The search sits above the table, not in its header: it acts on the whole
     * result set rather than on a column.
     *
     * A grid rather than a wrapping row, and not as a matter of taste. In a
     * wrapping row every item on a line takes that line's height, so one tall
     * filter — a schema filter is a whole fieldset — pushed every short one
     * beside it to the bottom of a 250px line. The bar took a third of the page
     * to hold eight boxes, with the short ones adrift in it. Each filter gets a
     * cell of its own and sits at the top of it, so a tall one grows downward
     * without moving anything else.
     */
    ".perch-list__search": {
      display: "grid",
      // Ten rem and not eleven, so that a search, a choice, a range and one more
      // leave Apply a cell on their own line at a laptop's width.
      gridTemplateColumns: "repeat(auto-fill, minmax(10rem, 1fr))",
      alignItems: "start",
      gap: "var(--perch-space-6) var(--perch-space-5)",
      // On the page rather than in a card: the controls carry their own frames,
      // and a card round them competed with the one holding the rows.
      marginBottom: "7",
    },

    /* Apply in the next cell after the last filter, on the line of the
       controls it confirms. A row of its own left a band of empty panel under
       two boxes and a button stranded at the far end of it. Against the foot
       of its cell, where a box sits under its name, and only as wide as its
       word. On a phone, where every filter is a line, it is a line too. */
    '.perch-list__search > button[type="submit"]': {
      alignSelf: "end",
      justifySelf: "start",
      _narrow: { justifySelf: "stretch" },
    },

    /* A field is taller than a button everywhere else in the panel, because a
       button is not a field. Side by side in one form they have to agree, and
       the button is the one that cannot grow: its size is a pointer target. */
    ".perch-list__search .perch-control": { height: "control-height-sm" },
    ".perch-list__search .perch-button": { height: "control-height-sm" },

    /**
     * A filter carrying a schema is several controls, so it is given the room
     * of two — and the whole width where there is only room for one.
     *
     * Its controls side by side rather than stacked: a schema renders in one
     * column by default, which is right in a form and wrong in a filter bar.
     * Two boxes one above the other made the fieldset 250px tall and every row
     * of the bar as tall as it.
     *
     * The two widths below are a hundredth of a rem apart and therefore never
     * both apply, which is what keeps the row layout and the narrow stacking
     * from fighting. That used to rest on which was written later in one file
     * as well; it does not any more, and it never needed to.
     */
    ".perch-list__form": {
      gridColumn: "span 2",
      // A fieldset's own padding is a browser default meant for a page-sized
      // form, and inside a filter bar it left a hand's width of nothing under
      // the controls — which made the whole row of the grid as tall as the gap.
      margin: "0",
      padding: "0 var(--perch-space-4) var(--perch-space-4)",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
      _narrow: { gridColumn: "1 / -1" },
    },

    ".perch-list__form .perch-layout__body": {
      _wide: {
        gridTemplateColumns: "repeat(auto-fit, minmax(8rem, 1fr))",
        gap: "4",
      },
    },

    /* Between the filters and the rows, where the reader's eye already is after
       ticking something. Not a floating bar: it must not cover a row. */
    ".perch-list__bulk": {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: "5",
      marginBottom: "6",
      padding: "var(--perch-space-5) var(--perch-space-6)",
      background: "accent-surface",
      border: "1px solid var(--perch-accent-border)",
      borderRadius: "lg",
    },

    ".perch-list__bulk-count": {
      margin: "0",
      marginRight: "auto",
      fontSize: "control",
      fontWeight: "500",
      color: "content",
      fontVariantNumeric: "tabular-nums",
    },

    ".perch-list__bulk-group": { position: "relative" },

    ".perch-list__bulk-group > summary": {
      display: "inline-flex",
      alignItems: "center",
      gap: "2",
      cursor: "pointer",
      listStyle: "none",
    },

    ".perch-list__bulk-group > summary::-webkit-details-marker": { display: "none" },

    ".perch-list__bulk-menu": {
      position: "absolute",
      zIndex: "20",
      bottom: "calc(100% + var(--perch-space-2))",
      // Anchored to its right edge, because the bar puts its buttons on the
      // right and a menu opening rightward from one of them runs off the
      // window — measured at 1280 wide, 25px past it.
      right: "0",
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch",
      minWidth: "10rem",
      padding: "2",
      gap: "1",
      background: "surface",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
      boxShadow: "popover",
    },

    /**
     * Its own card rather than a lid on the table's. Seaming the two meant a
     * rule that only holds while nothing comes between them — and something
     * does: the failure line is rendered right there, between the filters and
     * the rows, whenever a round trip fails.
     */
    ".perch-list__table": {
      overflowX: "auto",
      background: "surface",
      border: "1px solid var(--perch-border)",
      borderRadius: "lg",
      boxShadow: "panel",
      // Each row is a card of its own there, and this was a frame round them.
      _narrow: {
        background: "none",
        border: "0",
        borderRadius: "0",
        boxShadow: "none",
      },
    },

    ".perch-list__failure": { marginBottom: "5", color: "danger-content" },

    /* Each control under its own name. A row of boxes all reading "Any" is
       three identical controls to anybody reading the page by eye. */
    ".perch-list__narrow": { display: "flex", flexDirection: "column", gap: "2" },

    /* The same treatment a field's label gets, because it is the same thing:
       the name of the control under it. */
    ".perch-list__narrow-name": {
      color: "content-secondary",
      fontSize: "sm",
      fontWeight: "500",
    },

    /**
     * Two dates under one name, laid along the row rather than stacked, so the
     * pair reads as one control and the bar keeps its height.
     *
     * Two cells of the bar, for the reason the schema filter takes two: the bar
     * hands every filter one cell sized for one control, and this holds two
     * with a dash between. Sharing one cell left each box at about 79px, under
     * what a native date control needs — so the browser clipped it, taking the
     * calendar button off the end and leaving no way to open the picker by
     * clicking.
     *
     * Room to sit at their own width, not to be stretched across. The trailing
     * `1fr` is what keeps them their own size: with a track to take the free
     * space, the three that hold something size to what they hold.
     */
    ".perch-list__range": {
      gridColumn: "span 2",
      display: "grid",
      gridTemplateAreas: '"name name name name" "from dash to ."',
      gridTemplateColumns: "auto auto auto 1fr",
      alignItems: "center",
      gap: "2",
      minWidth: "0",
      // Both are the browser's, two pixels each, off the line of every other.
      margin: "0",
      padding: "0",
      border: "0",
      _narrow: { gridColumn: "1 / -1" },
    },

    ".perch-list__range > .perch-list__narrow-name": { gridArea: "name", padding: "0" },

    ".perch-list__range-end": { display: "block", minWidth: "0" },

    ".perch-list__range-end:first-of-type": { gridArea: "from" },

    ".perch-list__range-end:last-of-type": { gridArea: "to" },

    ".perch-list__range-end > .perch-control": { width: "100%" },

    ".perch-list__range-to": { gridArea: "dash", color: "content-muted" },

    /* The count, the page size and the pager on one line: they are the same
       question asked three ways, and a reader looking for one finds the
       others. */
    ".perch-list__foot": {
      display: "flex",
      alignItems: "center",
      gap: "var(--perch-space-4) var(--perch-space-6)",
      flexWrap: "wrap",
      marginTop: "4",
    },

    ".perch-list__size": {
      display: "inline-flex",
      alignItems: "center",
      gap: "2",
      fontSize: "sm",
      color: "content-muted",
    },

    ".perch-layout--fieldset": {
      minWidth: "0",
      margin: "0",
      padding: "var(--perch-space-4) var(--perch-space-5) var(--perch-space-5)",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
    },

    ".perch-layout__legend": {
      display: "flex",
      alignItems: "center",
      gap: "2",
      paddingInline: "2",
      color: "content",
      fontSize: "control",
      fontWeight: "500",
    },

    /* Under the title, above what the layout holds. */
    ".perch-layout__description": {
      margin: "0 0 var(--perch-space-4)",
      color: "content-secondary",
      fontSize: "control",
    },

    /**
     * A box that says something. Bordered on the leading edge rather than
     * filled edge to edge: a panel of coloured blocks stops meaning anything,
     * and the stripe reads as a tone at a glance without competing with the
     * fields inside.
     */
    ".perch-layout--callout": {
      padding: "var(--perch-space-4) var(--perch-space-5)",
      border: "1px solid var(--perch-border)",
      borderInlineStart: "3px solid var(--perch-content-muted)",
      borderRadius: "md",
      background: "surface",
    },

    /**
     * The tone on the stripe and on the words, never on the whole box: a filled
     * panel behind a form's fields fights the controls it is warning about.
     * Both, not the stripe alone — colour is not the only thing carrying it,
     * but it should not be the only thing carrying it twice either.
     */
    '.perch-layout--callout[data-tone="success"]': {
      borderInlineStartColor: "success-content",
      background: "success-surface",
    },
    '.perch-layout--callout[data-tone="warning"]': {
      borderInlineStartColor: "warning-content",
      background: "warning-surface",
    },
    '.perch-layout--callout[data-tone="danger"]': {
      borderInlineStartColor: "danger-content",
      background: "danger-surface",
    },

    /* Its own line of prose is the point of it, not an aside under a title. */
    ".perch-layout--callout .perch-layout__description": {
      marginBottom: "0",
      color: "content",
    },

    /* Only where it holds something: an empty body would push the box open. */
    ".perch-layout--callout .perch-layout__body:not(:empty)": { marginTop: "4" },

    /**
     * Below the width two fields need to be worth reading side by side, the
     * declaration stops being an instruction and becomes a wish. A count of
     * three honoured on a phone is three fields of eleven characters each, and
     * a date picker that cannot show a date — so the layout collapses and the
     * declaration goes back to meaning what it meant: these belong together.
     *
     * Closer together once stacked, too: the gap that separated columns reads
     * as a gap between unrelated things when everything is one column.
     */
    ".perch-layout__body": {
      display: "grid",
      gridTemplateColumns: "repeat(var(--perch-columns, 1), minmax(0, 1fr))",
      gap: "7",
      _narrow: { gridTemplateColumns: "minmax(0, 1fr)", gap: "5" },
    },

    /* `hidden` is `display: none` in the browser's own sheet, and a class beats
       it: the browser's sheet is a weaker origin than any author rule, layered
       or not. Without this the attribute is set, the arrow turns, and nothing
       moves. */
    ".perch-layout__body[hidden]": { display: "none" },

    /* A section is a card: it is the unit a reader scans by, and on a flat page
       the fields ran together into one long list with headings floating in it.
       The gap between cards is a step coarser than the gap between fields
       inside one, so the grouping reads before the content does. */
    ".perch-layout--section": {
      padding: "8",
      background: "surface",
      border: "1px solid var(--perch-border)",
      borderRadius: "lg",
      // Lifted rather than outlined: a border was the only thing separating
      // this from the page, and every other rectangle had the same one.
      boxShadow: "raised",
    },

    ".perch-layout--schema > .perch-layout__body": { gap: "9" },

    /* A form that declares no section is drawn on one card, the surface a
       section would have given it: its fields lay bare on the page ground.
       Under the shell's main, because a dialog is a surface already. */
    ".perch-shell__main .perch-form > .perch-layout--schema:not(:has(.perch-layout--section)):has(> .perch-layout__body > *)":
      {
        padding: "9",
        background: "surface",
        border: "1px solid var(--perch-border)",
        borderRadius: "lg",
        boxShadow: "raised",
      },
    /* Each field keeps a line under it for its message, which is most of the
       space between two already. */
    ".perch-shell__main .perch-form > .perch-layout--schema:not(:has(.perch-layout--section)) > .perch-layout__body":
      { rowGap: "4" },
    ".perch-layout__body > .perch-toggle-row": { paddingBottom: "7" },

    /* The whole heading is the control where a section folds: a title beside a
       small arrow is a target most people aim at and miss. */
    ".perch-layout__title--folds:focus-visible": {
      outline: "none",
      borderRadius: "md",
      // The panel's own ring rather than the browser's. A default outline drawn
      // around something the width of the card reads as an error box, which is
      // what it looked like.
      boxShadow: "focus-ring",
    },

    /* A row of a mark and some words is what a title already is; what the
       button adds is filling its line and looking like nothing. */
    ".perch-layout__title--folds": {
      width: "100%",
      padding: "0",
      border: "0",
      background: "none",
      font: "inherit",
      color: "inherit",
      textAlign: "left",
      cursor: "pointer",
    },

    /* Beside the words, never in their place: it is hidden from a screen
       reader. */
    ".perch-layout__caret": { color: "content-subtle" },

    ".perch-layout__title": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      marginBottom: "5",
      fontSize: "control",
      fontWeight: "500",
      color: "content",
    },

    /* Only where the card gives it an edge to sit against. A layout with no
       surface of its own has nothing for the rule to divide. */
    ".perch-layout--section > .perch-layout__title": {
      margin: "0 0 var(--perch-space-7)",
      paddingBottom: "5",
      borderBottom: "1px solid var(--perch-border-subtle)",
      fontSize: "lg",
      fontWeight: "600",
    },

    /* A folded section is its heading and nothing else. The rule above divides
       the heading from what follows, and the space under it is for what
       follows — with the body gone, both leave a card with a hole in it. */
    ".perch-layout--section:has(> .perch-layout__body[hidden]) > .perch-layout__title":
      { marginBottom: "0", paddingBottom: "0", borderBottom: "0" },

    ".perch-entry": {
      display: "flex",
      alignItems: "center",
      minHeight: "control-height",
      margin: "0",
      color: "content",
      fontSize: "control",
      // The value keeps its line; the button sits at the end of it.
      gap: "2",
    },

    /* Nothing there, said plainly rather than left as a blank line to puzzle
       over. */
    '.perch-entry[data-empty="true"]': { color: "content-secondary" },

    /* The mark an infolist shows in place of a word. Sized like the words it
       stands among, so a column of entries keeps one rhythm whether a row reads
       as a sentence or as a shape. */
    ".perch-entry__mark": { fontSize: "control" },

    '.perch-entry__mark[data-tone="success"]': { color: "success-content" },
    '.perch-entry__mark[data-tone="warning"]': { color: "warning-content" },
    '.perch-entry__mark[data-tone="danger"]': { color: "danger-content" },

    /**
     * Carried over as it stands, and worth a reader's attention: `flex-wrap`
     * and the gap below both need a flex container, and nothing here declares
     * `display` on this element. Both are therefore inert. Left exactly as
     * found — a port preserves, and a suspected fault in what it preserves is
     * reported rather than quietly repaired.
     */
    ".perch-entry__pictures": { flexWrap: "wrap" },

    ".perch-entry__picture": {
      width: "var(--perch-picture, 40px)",
      height: "var(--perch-picture, 40px)",
      flex: "none",
      objectFit: "cover",
      borderRadius: "md",
      background: "surface-muted",
    },

    '.perch-entry__picture[data-circular="true"]': { borderRadius: "50%" },

    /* Overlapping rather than in a line: it says "these belong together and
       there are this many" in the width of about two. The ring is what keeps
       the one behind from reading as a smudge on the one in front. */
    '.perch-entry__pictures[data-stacked="true"]': { gap: "0" },

    '.perch-entry__pictures[data-stacked="true"] .perch-entry__picture + .perch-entry__picture':
      { marginLeft: "calc(var(--perch-picture, 40px) / -3)" },

    '.perch-entry__pictures[data-stacked="true"] .perch-entry__picture': {
      boxShadow: "0 0 0 2px var(--perch-surface)",
    },

    ".perch-entry__colour": { display: "inline-flex", alignItems: "center", gap: "2" },

    ".perch-entry__swatch": {
      flex: "none",
      width: "16px",
      height: "16px",
      // A border, so a colour the same as the page still reads as a patch and
      // not as a gap where one failed to draw.
      border: "1px solid var(--perch-border)",
      borderRadius: "sm",
    },

    ".perch-entry__code": { fontFamily: "mono" },

    ".perch-entry__link": {
      color: "accent",
      textDecoration: "underline",
      textUnderlineOffset: "2px",
    },

    /* Quiet until wanted. A copy button beside every value on a dense page is a
       column of icons competing with the values themselves. */
    ".perch-entry__copy": {
      flex: "none",
      padding: "0 var(--perch-space-1)",
      border: "0",
      background: "none",
      color: "content-subtle",
      cursor: "pointer",
      opacity: "0",
      transition: "opacity 120ms ease",
      _motionReduce: { transition: "none" },
    },

    ".perch-entry:hover .perch-entry__copy, .perch-entry__copy:focus-visible": {
      opacity: "1",
    },

    /* A colour without a pill colours the words. The same four names either
       way. */
    '.perch-entry[data-tone="success"]': { color: "success-content" },
    '.perch-entry[data-tone="warning"]': { color: "warning-content" },
    '.perch-entry[data-tone="danger"]': { color: "danger-content" },
    '.perch-entry[data-tone="neutral"]': { color: "content-secondary" },

    ".perch-rich": {
      display: "flex",
      flexDirection: "column",
      minWidth: "0",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "md",
      background: "surface",
      overflow: "hidden",
    },

    ".perch-rich:focus-within": { borderColor: "accent", boxShadow: "focus-ring" },

    '.perch-rich[data-disabled="true"]': {
      borderColor: "border",
      background: "surface-muted",
    },

    /* A document this editor cannot draw. Not an empty page: an empty page over
       a document that exists is the mistake, not the fix. */
    ".perch-rich--unreadable": { borderStyle: "dashed", background: "surface-muted" },

    ".perch-rich__notice": {
      margin: "0",
      padding: "5",
      color: "content-secondary",
      fontSize: "control",
      lineHeight: "1.5",
    },

    /* The height a resting editor takes, so the page does not move when the
       chunk carrying it arrives. */
    ".perch-rich--waiting": { minHeight: "140px", background: "surface-muted" },

    ".perch-rich__toolbar": {
      display: "flex",
      flexWrap: "wrap",
      gap: "1",
      padding: "2",
      borderBottom: "1px solid var(--perch-border)",
      background: "surface-muted",
    },

    ".perch-rich__tool": {
      // The pointer target every other control here keeps.
      minWidth: "control-height-sm",
      minHeight: "control-height-sm",
      padding: "0 var(--perch-space-2)",
      border: "1px solid transparent",
      borderRadius: "sm",
      background: "none",
      color: "content-secondary",
      fontSize: "control",
      lineHeight: "1",
      cursor: "pointer",
    },

    ".perch-rich__tool:hover:not(:disabled)": {
      background: "surface-sunken",
      color: "content",
    },

    '.perch-rich__tool[aria-pressed="true"]': {
      borderColor: "accent-border",
      background: "accent-surface",
      color: "accent",
    },

    ".perch-rich__tool:focus-visible": {
      outline: "none",
      borderColor: "accent",
      boxShadow: "focus-ring",
    },

    ".perch-rich__tool:disabled": { color: "content-subtle", cursor: "not-allowed" },

    /* Where the address is asked for: on the page, under the buttons, rather
       than in a dialog the browser draws and a sandboxed frame refuses to. */
    ".perch-rich__link": {
      display: "flex",
      gap: "2",
      padding: "2",
      borderBottom: "1px solid var(--perch-border)",
      background: "surface-muted",
    },

    ".perch-rich__address": {
      flex: "1 1 auto",
      minWidth: "0",
      fontFamily: "mono",
    },

    /**
     * The editor's own element. Its ring is the frame's, drawn above.
     *
     * A ceiling of its own, with its own scrollbar. Without one the surface
     * grows with whatever is typed and the page grows under it: the toolbar
     * leaves the screen, and a long note is written with its buttons somewhere
     * above. The frame around this clips rather than scrolls, so anything past
     * the fold could not be reached at all.
     */
    ".perch-rich__page": {
      minHeight: "120px",
      maxHeight: "60vh",
      overflowY: "auto",
      padding: "5",
      color: "content",
      fontSize: "control",
      lineHeight: "1.6",
      outline: "none",
      overflowWrap: "anywhere",
    },

    ".perch-rich__page > * + *": { marginTop: "5" },

    ".perch-rich__page h2": { margin: "0", fontSize: "xl", fontWeight: "600" },

    ".perch-rich__page h3": { margin: "0", fontSize: "lg", fontWeight: "600" },

    ".perch-rich__page p": { margin: "0" },

    ".perch-rich__page ul, .perch-rich__page ol": { margin: "0", paddingLeft: "8" },

    ".perch-rich__page blockquote": {
      margin: "0",
      paddingLeft: "5",
      borderLeft: "2px solid var(--perch-border)",
      color: "content-secondary",
    },

    ".perch-rich__page pre": {
      margin: "0",
      padding: "4",
      borderRadius: "sm",
      background: "surface-sunken",
      fontFamily: "mono",
      overflowX: "auto",
    },

    ".perch-rich__page code": { fontFamily: "mono" },

    ".perch-rich__page a": { color: "accent" },

    ".perch-rich__page hr": {
      margin: "0",
      border: "0",
      borderTop: "1px solid var(--perch-border)",
    },

    ".perch-markdown": {
      display: "flex",
      flexDirection: "column",
      minWidth: "0",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "md",
      background: "surface",
      overflow: "hidden",
    },

    ".perch-markdown:focus-within": { borderColor: "accent", boxShadow: "focus-ring" },

    '.perch-markdown[data-disabled="true"]': {
      borderColor: "border",
      background: "surface-muted",
    },

    ".perch-markdown__bar": {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "4",
      padding: "2",
      borderBottom: "1px solid var(--perch-border)",
      background: "surface-muted",
    },

    ".perch-markdown__tools": { display: "flex", flexWrap: "wrap", gap: "1" },

    ".perch-markdown__tool": {
      // The pointer target every other control here keeps.
      minWidth: "control-height-sm",
      minHeight: "control-height-sm",
      padding: "0 var(--perch-space-2)",
      border: "1px solid transparent",
      borderRadius: "sm",
      background: "none",
      color: "content-secondary",
      fontSize: "control",
      lineHeight: "1",
      cursor: "pointer",
    },

    ".perch-markdown__tool:hover:not(:disabled)": {
      background: "surface-sunken",
      color: "content",
    },

    ".perch-markdown__tool:focus-visible": {
      outline: "none",
      borderColor: "accent",
      boxShadow: "focus-ring",
    },

    ".perch-markdown__tool:disabled": {
      color: "content-subtle",
      cursor: "not-allowed",
    },

    /* Which of the two panels is showing. Named as what they are, so a reader
       reads the one they are on rather than what pressing it would do. */
    ".perch-markdown__panels": { display: "flex", flex: "none", gap: "1" },

    ".perch-markdown__panel": {
      // Twenty-eight pixels, which is also what the small control height is.
      // Left as the number it was: the tool beside it reads the token and this
      // does not, and collapsing the two would be deciding that a tab is a
      // control rather than porting what is here.
      minHeight: "28px",
      padding: "0 var(--perch-space-4)",
      border: "1px solid transparent",
      borderRadius: "sm",
      background: "none",
      color: "content-muted",
      fontSize: "base",
      cursor: "pointer",
    },

    '.perch-markdown__panel[aria-selected="true"]': {
      borderColor: "accent-border",
      background: "accent-surface",
      color: "accent",
    },

    ".perch-markdown__panel:focus-visible": {
      outline: "none",
      borderColor: "accent",
      boxShadow: "focus-ring",
    },

    /**
     * A textarea is twenty columns wide until somebody says otherwise, and this
     * one sits in a block parent that will not stretch it — so the frame was
     * the field's and the writing surface was 196px in its corner. Block, too:
     * an inline-block textarea sits on a baseline and leaves a gap under
     * itself. The ceiling is the one its rich counterpart has, for the same
     * reason: a surface that grows without one takes the toolbar off the
     * screen, and `resize` stays so a reader who wants more can have it.
     */
    ".perch-markdown__box": {
      display: "block",
      width: "100%",
      minHeight: "120px",
      maxHeight: "60vh",
      padding: "5",
      border: "0",
      background: "none",
      color: "content",
      fontFamily: "mono",
      fontSize: "control",
      lineHeight: "1.6",
      outline: "none",
      resize: "vertical",
    },

    /* Its spacing matches the rich editor's page, so moving between the two
       fields does not move the text. */
    ".perch-markdown__footer": {
      display: "flex",
      padding: "var(--perch-space-3) var(--perch-space-5)",
      borderTop: "1px solid var(--perch-border)",
    },

    ".perch-markdown__count": {
      marginLeft: "auto",
      fontFamily: "mono",
      fontSize: "sm",
      fontVariantNumeric: "tabular-nums",
      color: "content-muted",
    },

    ".perch-markdown__count--error": { color: "danger-content" },

    ".perch-markdown__preview": {
      minHeight: "120px",
      padding: "5",
      color: "content",
      fontSize: "control",
      lineHeight: "1.6",
      overflowWrap: "anywhere",
    },

    ".perch-markdown__preview > * + *": { marginTop: "5" },

    ".perch-markdown__preview h2": { margin: "0", fontSize: "xl", fontWeight: "600" },

    ".perch-markdown__preview h3": { margin: "0", fontSize: "lg", fontWeight: "600" },

    ".perch-markdown__preview p": { margin: "0" },

    ".perch-markdown__preview ul, .perch-markdown__preview ol": {
      margin: "0",
      paddingLeft: "8",
    },

    ".perch-markdown__preview blockquote": {
      margin: "0",
      paddingLeft: "5",
      borderLeft: "2px solid var(--perch-border)",
      color: "content-secondary",
    },

    ".perch-markdown__preview pre": {
      margin: "0",
      padding: "4",
      borderRadius: "sm",
      background: "surface-sunken",
      fontFamily: "mono",
      overflowX: "auto",
    },

    ".perch-markdown__preview code": { fontFamily: "mono" },

    ".perch-markdown__preview a": { color: "accent" },

    ".perch-markdown__nothing": { margin: "0", color: "content-subtle" },

    ".perch-repeater": {
      overflow: "hidden",
      border: "1px solid var(--perch-border)",
      borderRadius: "lg",
      background: "surface",
    },

    ".perch-repeater__head": {
      display: "flex",
      alignItems: "center",
      gap: "5",
      minHeight: "52px",
      padding: "0 var(--perch-space-7)",
      borderBottom: "1px solid var(--perch-border)",
    },

    ".perch-repeater__title": { fontSize: "lg", fontWeight: "600", color: "content" },

    ".perch-repeater__count": {
      fontFamily: "mono",
      fontSize: "sm",
      color: "content-subtle",
    },

    ".perch-repeater__body": {
      display: "flex",
      flexDirection: "column",
      gap: "4",
      padding: "var(--perch-space-6) var(--perch-space-7)",
    },

    /* The frame, and the transition that was a second rule: rows step aside
       rather than jump. The dragged one is excluded below — it follows the
       pointer, and a transition on that lags behind the finger. */
    ".perch-repeater__item": {
      border: "1px solid var(--perch-border)",
      borderRadius: "lg",
      background: "surface",
      transition: "transform 160ms cubic-bezier(0.2, 0, 0, 1)",
      _motionReduce: { transition: "none" },
    },

    '.perch-repeater__item[data-invalid="true"]': { borderColor: "danger-border" },

    /* Off the page rather than merely outlined: lifted, above its neighbours,
       and carrying the shadow of something no longer lying flat. */
    '.perch-repeater__item[data-dragging="true"]': {
      position: "relative",
      zIndex: "1",
      transition: "none",
      borderColor: "border-strong",
      boxShadow: "dragging",
      background: "surface-raised",
    },

    '.perch-repeater__item[data-dragging="true"] .perch-repeater__handle': {
      cursor: "grabbing",
    },

    '.perch-repeater__item[data-pending="true"]': {
      borderColor: "pending-border",
      background: "pending-surface",
    },

    /**
     * The line that names a row: its controls at each end, its name between
     * them. As many parts as the field asked for — a fold arrow only where one
     * was declared — so a flex row rather than fixed tracks, which is what the
     * grid before it could not survive.
     */
    ".perch-repeater__line": {
      display: "flex",
      alignItems: "center",
      gap: "5",
      padding: "var(--perch-space-4) var(--perch-space-5)",
    },

    /* Takes what is left between the two ends, and says which row this is.
       Both were separate rules, for the two things a label does. */
    ".perch-repeater__label": {
      flex: "1",
      minWidth: "0",
      overflowWrap: "anywhere",
      fontSize: "control",
      fontWeight: "500",
      color: "content-secondary",
    },

    /* The fields below the line, one per column the row declares. Folding takes
       their height and leaves the line, which is how a folded row stays
       findable — and it keeps the row's width, not its place in the grid. */
    ".perch-repeater__fields": {
      display: "grid",
      gap: "6",
      padding: "0 var(--perch-space-5) var(--perch-space-5)",
      minWidth: "0",
    },

    /* `hidden` is `display: none` in the browser's own sheet, and a class beats
       it — the browser's sheet is a weaker origin than any author rule, layered
       or not. Without this the attribute is set, the arrow turns, and nothing
       moves. The layout's own half of this rule stays where it is until that
       surface moves. */
    ".perch-repeater__fields[hidden]": { display: "none" },

    ".perch-repeater__fold": {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      minWidth: "24px",
      minHeight: "24px",
      alignSelf: "start",
      border: "none",
      background: "none",
      color: "content-subtle",
      cursor: "pointer",
    },

    ".perch-repeater__fold:hover": { color: "content" },

    /* A grip that can be dragged says so under the pointer, and stops the
       browser turning the gesture into a text selection or a scroll. */
    ".perch-repeater__handle": {
      cursor: "grab",
      touchAction: "none",
      userSelect: "none",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      minWidth: "24px",
      minHeight: "24px",
      gap: "1px",
      border: "none",
      background: "none",
      color: "content-subtle",
    },

    ".perch-repeater__handle:focus-visible": {
      outline: "none",
      borderRadius: "sm",
      boxShadow: "focus-ring",
    },

    ".perch-repeater__index": { fontFamily: "mono", fontSize: "xs" },

    /* Pushed to the end, and never shrunk: three buttons at 28 px with 6 px
       between them need 96 px, and a flex item that may shrink gives that up
       first. Asserted in target-size.test.ts. */
    ".perch-repeater__actions": {
      display: "flex",
      gap: "3",
      justifyContent: "flex-end",
      marginLeft: "auto",
      flex: "none",
    },

    ".perch-repeater__note": {
      minHeight: "help-line",
      padding: "0 var(--perch-space-5) var(--perch-space-4) 50px",
      fontSize: "base",
      color: "content-muted",
      textWrap: "pretty",
    },

    '.perch-repeater__note[data-error="true"]': { color: "danger-content" },

    ".perch-repeater__dropzone": {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "4",
      height: "40px",
      border: "1px dashed var(--perch-border-strong)",
      borderRadius: "lg",
      background: "surface-muted",
      fontSize: "base",
      color: "content-muted",
    },

    ".perch-badge": {
      display: "inline-flex",
      alignItems: "center",
      padding: "var(--perch-space-1) var(--perch-space-3)",
      borderRadius: "sm",
      fontSize: "sm",
      fontWeight: "500",
    },

    ".perch-badge--success": {
      color: "success-content",
      background: "success-surface",
    },

    ".perch-badge--neutral": {
      color: "content-secondary",
      background: "surface-skeleton-strong",
    },

    ".perch-badge--warning": {
      color: "warning-content",
      background: "warning-surface",
    },

    ".perch-badge--danger": {
      color: "danger-content",
      background: "danger-surface",
    },

    /**
     * A form is as wide as a line worth reading, not as wide as the screen.
     *
     * One column of fields stretched across 1 100 pixels is a name typed into
     * a box four times longer than any name. A form that declared columns
     * asked for the width to put them side by side, and keeps it.
     */
    ".perch-form": {
      maxWidth: "48rem",
      "&:has(.perch-layout__body[style*='--perch-columns'])": {
        maxWidth: "80rem",
      },
    },

    ".perch-form-actions": {
      display: "flex",
      alignItems: "center",
      gap: "5",
      marginTop: "8",
    },

    ".perch-form-actions__status": { fontSize: "base", color: "content-muted" },

    /**
     * The modal, and the footer it reaches into.
     *
     * Both surfaces move together, and they had to. The modal overrides
     * `.perch-form-actions` twice — a footer inside a dialog is already on a
     * surface, so it drops its own card — and that override is two classes
     * against one. Specificity settles it only while both sit in the same
     * cascade origin. Moving the modal alone would have put its override in a
     * layer and left the footer's own rule unlayered, which beats every layer
     * however specific: the footer would have grown its card back inside every
     * dialog, and nothing would have said so.
     */
    /* The platform's own element, opened with `showModal()`. The focus trap,
       the Escape key and painting above everything else come with it. */
    ".perch-modal": {
      // A question of three words drew a box three words wide.
      minWidth: "min(24rem, calc(100vw - var(--perch-space-8) * 2))",
      maxWidth: "min(28rem, calc(100vw - var(--perch-space-8) * 2))",
      padding: "0",
      border: "1px solid var(--perch-border)",
      borderRadius: "lg",
      background: "surface",
      color: "content",
      // It came from somewhere and it will go away, which is what the deepest
      // step in the scale is for.
      boxShadow: "overlay",
    },

    /* A question fits in a sentence; a form does not. `width`, not
       `max-width`: a dialog shrinks to its content, and a form whose fields
       are as wide as their placeholders is not a form anybody wants. */
    '.perch-modal[data-form="true"]': {
      width: "min(34rem, calc(100vw - var(--perch-space-8) * 2))",
    },

    /* A declared width, which wins over the one the content implies. Ceilings
       rather than widths: each is the smaller of its own size and what the
       window has, so the largest is still a panel on a phone and not a page
       that scrolls sideways. */
    ".perch-modal[data-width]": {
      width: "min(var(--perch-modal-width), calc(100vw - var(--perch-space-8) * 2))",
      maxWidth: "none",
    },

    '.perch-modal[data-width="sm"]': { "--perch-modal-width": "24rem" },
    '.perch-modal[data-width="md"]': { "--perch-modal-width": "28rem" },
    '.perch-modal[data-width="lg"]': { "--perch-modal-width": "32rem" },
    '.perch-modal[data-width="xl"]': { "--perch-modal-width": "36rem" },
    '.perch-modal[data-width="2xl"]': { "--perch-modal-width": "42rem" },
    '.perch-modal[data-width="3xl"]': { "--perch-modal-width": "48rem" },
    '.perch-modal[data-width="4xl"]': { "--perch-modal-width": "56rem" },
    '.perch-modal[data-width="5xl"]': { "--perch-modal-width": "64rem" },
    '.perch-modal[data-width="6xl"]': { "--perch-modal-width": "72rem" },
    '.perch-modal[data-width="7xl"]': { "--perch-modal-width": "80rem" },

    /* The one that is not a ceiling. `screen` is the window, so the margin the
       others keep would be a promise it is not making. */
    '.perch-modal[data-width="screen"]': {
      width: "100vw",
      maxWidth: "100vw",
      height: "100vh",
      maxHeight: "100vh",
      borderRadius: "0",
    },

    /* Against the side rather than in the middle. The dialog is still the
       dialog — `showModal()` gives the focus trap, the Escape key and the inert
       background whatever this does with the box. */
    '.perch-modal[data-slide-over="true"]': {
      margin: "0 0 0 auto",
      height: "100dvh",
      maxHeight: "100dvh",
      borderRadius: "0",
      borderWidth: "0 0 0 1px",
    },

    '.perch-modal[data-slide-over="true"] .perch-modal__panel': {
      height: "100%",
      overflowY: "auto",
    },

    /* A full-height panel puts its footer at the foot of it. Left alone the
       fields sit at the top and the button lands halfway up an empty column,
       which reads as a panel that failed to finish rather than one with room
       to spare. */
    '.perch-modal[data-slide-over="true"] .perch-modal__panel > form': {
      display: "flex",
      flex: "1",
      flexDirection: "column",
      minHeight: "0",
    },

    '.perch-modal[data-slide-over="true"] .perch-form-actions': { marginTop: "auto" },

    /* Only where the reader has not asked for less. A panel arriving from off
       screen is motion, and motion is a thing some people have told their
       machine they do not want. */
    '.perch-modal[data-slide-over="true"][open]': {
      _motionSafe: { animation: "perch-slide-in 180ms ease-out" },
    },

    /* The footer is a card on a page, where it sits on the page ground. Inside
       a dialog it is already on a surface, and a second one reads as a box in a
       box. */
    ".perch-modal .perch-form-actions": {
      marginTop: "6",
      padding: "var(--perch-space-6) 0 0",
      background: "none",
      border: "0",
      borderTop: "1px solid var(--perch-border-subtle)",
      borderRadius: "0",
    },

    ".perch-modal::backdrop": { background: "overlay-scrim" },

    ".perch-modal__panel": {
      display: "flex",
      flexDirection: "column",
      gap: "5",
      padding: "8",
      // Scrolls rather than spills. A dialog is capped at the viewport by the
      // browser's own stylesheet, so a panel taller than that was clipped and
      // the rest could not be reached at all.
      maxHeight: "calc(100dvh - var(--perch-space-8) * 2)",
      overflowY: "auto",
    },

    ".perch-modal__bar": {
      display: "flex",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: "4",
    },

    /**
     * A dialog holding a form ignores a click on the backdrop on purpose, so
     * this and Escape are the only ways out of one — and a touch screen has no
     * Escape. On a phone a slide-over fills the window and takes the backdrop
     * with it, which leaves this corner as the only thing left to press. So the
     * coarse-pointer floor is the AAA target rather than the AA one: being the
     * only way out earns it.
     */
    ".perch-modal__close": {
      flex: "none",
      // The pointer target every other control here keeps.
      minWidth: "24px",
      minHeight: "24px",
      padding: "0",
      border: "0",
      background: "none",
      color: "content-secondary",
      fontSize: "lg",
      lineHeight: "1",
      cursor: "pointer",
      _pointerCoarse: { minWidth: "44px", minHeight: "44px" },
    },

    ".perch-modal__close:hover:not(:disabled)": { color: "content" },

    ".perch-modal__close:disabled": { cursor: "not-allowed", opacity: "0.5" },

    ".perch-modal__heading": {
      margin: "0",
      fontSize: "xl",
      fontWeight: "600",
      textWrap: "balance",
    },

    ".perch-modal__description": {
      margin: "0",
      fontSize: "control",
      color: "content-muted",
      textWrap: "pretty",
    },

    /* The confirming button last, where the eye ends up, and after the way out. */
    ".perch-modal__actions": {
      display: "flex",
      justifyContent: "flex-end",
      gap: "4",
      marginTop: "3",
    },

    ".perch-button": {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "3",
      /* The height of the controls beside it, so a Save under a column of
         fields is not the smallest thing on the page. */
      height: "control-height",
      padding: "0 var(--perch-space-7)",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "md",
      background: "surface",
      color: "content",
      fontFamily: "sans",
      fontSize: "control",
      fontWeight: "500",
      whiteSpace: "nowrap",
      cursor: "pointer",
      transition:
        "background-color 120ms ease, border-color 120ms ease, color 120ms ease",
      // The list page's create action is an anchor: it goes somewhere, so it
      // says so honestly, and then it has to stop underlining itself.
      textDecoration: "none",
    },

    ".perch-button:hover": { background: "surface-muted" },

    /**
     * One rule for the two ways a button says it cannot be used.
     *
     * `aria-disabled` keeps it in the tab order, so the focus a reader is
     * holding does not fall to the body, and `data-disabled` is what the
     * stylesheet reads — the pair the control uses.
     *
     * Both weigh the same as each other and more than a modifier: a class plus
     * a pseudo-class, or a class plus an attribute, against a modifier's single
     * class. So a disabled primary or danger button looks disabled wherever
     * this sits. That argument survives the move because every rule it compares
     * moved with it — between two rules in one layer, specificity still
     * decides.
     */
    '.perch-button:disabled, .perch-button[data-disabled="true"]': {
      color: "content-muted",
      background: "surface-muted",
      cursor: "not-allowed",
    },

    ".perch-button:focus-visible": {
      outline: "none",
      borderColor: "accent",
      boxShadow: "focus-ring",
    },

    ".perch-button--primary": {
      borderColor: "accent",
      background: "accent",
      color: "content-inverse",
      fontWeight: "500",
    },

    ".perch-button--primary:hover": {
      background: "accent-hover",
      borderColor: "accent-hover",
    },

    ".perch-button--icon": {
      // A width alone is only a preference to a flex item.
      flex: "none",
      width: "control-height-sm",
      height: "control-height-sm",
      padding: "0",
      borderColor: "border",
      color: "content-muted",
    },

    ".perch-button--icon:hover": { color: "content" },

    ".perch-button--danger": {
      borderColor: "danger-border",
      color: "danger",
    },

    ".perch-button--danger:hover": { background: "danger-surface" },

    ".perch-control": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      minWidth: "0",
      height: "control-height",
      padding: "0 var(--perch-space-5)",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "md",
      backgroundColor: "surface",
      color: "content",
      fontFamily: "sans",
      fontSize: "control",
      transition: "border-color 120ms ease, box-shadow 120ms ease",

      '&:hover:not([data-disabled="true"]):not([data-readonly="true"])': {
        borderColor: "border-hover",
        backgroundColor: "surface-raised",
      },

      // `:focus-within` rather than `:focus`, so the wrapper lights up for the
      // inner input, the combobox trigger and the segmented date control alike.
      "&:focus-within": {
        borderColor: "accent",
        boxShadow: "focus-ring",
        outline: "none",
      },

      "&:focus-within .perch-select__chevron": { color: "accent" },

      '&[data-state="draft"]': {
        borderColor: "accent",
        backgroundColor: "accent-surface",
      },
      '&[data-invalid="true"]': { borderColor: "danger" },
      '&[data-disabled="true"], &[data-readonly="true"]': {
        borderColor: "border",
        backgroundColor: "surface-muted",
        color: "content-muted",
      },
      '&[data-empty="true"]': {
        borderStyle: "dashed",
        backgroundColor: "surface-muted",
        color: "content-subtle",
      },
    },

    ".perch-control--mono .perch-control__input": {
      fontFamily: "mono",
      fontVariantNumeric: "tabular-nums",
    },

    ".perch-control--tracked": { position: "relative", overflow: "hidden" },

    /* The control owns the frame; the input is transparent inside it. Border
       and ring live in one place, so every field type lines up to the pixel. */
    /* The text a reader types into, inside a box that lights up round it.
       The box draws the ring, by `:focus-within`; the floor reached the text
       inside as well, and a square ring drawn within a rounded one left two
       straight strokes standing inside the box on every field. Named under
       the box, because the floor and a bare class tie on specificity and the
       floor is written later. */
    ".perch-control .perch-control__input, .perch-textarea .perch-textarea__input, .perch-markdown .perch-markdown__box, .perch-rich .perch-rich__page":
      {
        boxShadow: "none",
      },

    ".perch-control__input": {
      flex: "1 1 auto",
      minWidth: "0",
      height: "100%",
      border: "none",
      padding: "0",
      background: "none",
      color: "inherit",
      font: "inherit",
      outline: "none",

      "&::placeholder": { color: "content-subtle" },
      "&:disabled": { cursor: "not-allowed" },
      '&[data-mono="true"]': {
        fontFamily: "mono",
        fontVariantNumeric: "tabular-nums",
      },
    },

    /* Affixes: a fixed scheme, a unit, a verification mark. Part of the frame
       and not of the value — they are never typed into. */
    ".perch-control__affix": {
      display: "flex",
      alignItems: "center",
      // Only ever between the two, so an affix that is words alone — which is
      // most of them — is spaced exactly as it was.
      gap: "2",
      alignSelf: "stretch",
      flex: "none",
      padding: "0 var(--perch-space-4)",
      fontFamily: "mono",
      fontSize: "sm",
      color: "content-muted",
      background: "surface-muted",
    },

    ".perch-control__affix--prefix": {
      marginLeft: "calc(-1 * var(--perch-space-5))",
      borderRight: "1px solid var(--perch-border)",
      borderTopLeftRadius: "calc(var(--perch-radius) - 1px)",
      borderBottomLeftRadius: "calc(var(--perch-radius) - 1px)",
    },

    ".perch-control__affix--suffix": {
      marginRight: "calc(-1 * var(--perch-space-5))",
      marginLeft: "auto",
      borderLeft: "1px solid var(--perch-border)",
      borderTopRightRadius: "calc(var(--perch-radius) - 1px)",
      borderBottomRightRadius: "calc(var(--perch-radius) - 1px)",
    },

    ".perch-control__affix--ok": {
      background: "accent-surface",
      borderColor: "accent-border",
      color: "accent",
    },

    ".perch-control__affix--button": {
      background: "surface-muted",
      border: "none",
      borderLeft: "1px solid var(--perch-border)",
      color: "content-muted",
      cursor: "pointer",
      fontFamily: "mono",
      fontSize: "sm",

      "&:hover": { color: "content" },
    },

    /* Status marks: Unsaved, Saving…, and the error badge. */
    ".perch-control__mark": {
      flex: "none",
      marginLeft: "auto",
      fontSize: "sm",
      fontWeight: "600",
      color: "content-muted",
      whiteSpace: "nowrap",
    },

    ".perch-control__mark--draft": { color: "accent" },

    ".perch-control__mark--error": {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      width: "16px",
      height: "16px",
      borderRadius: "md",
      background: "danger",
      color: "content-inverse",
      fontSize: "sm",
      fontWeight: "700",
    },

    /* The round-trip hairline. Three pixels inside the control's own frame, so
       showing it costs no layout — the field does not grow when a patch is in
       flight. */
    ".perch-control__track": {
      position: "absolute",
      inset: "auto 0 0 0",
      height: "3px",
      background: "surface-skeleton-strong",
      overflow: "hidden",

      '&[data-state="draft"]': { background: "accent-border" },
    },

    ".perch-control__track-fill": {
      height: "100%",
      background: "border-strong",
      transition: "width 160ms ease",
    },

    ".perch-control__track-fill--draft": { background: "accent" },

    ':where(:root), :where([data-perch-theme="light"])': ramp(0),
    // `color-scheme` beside the ramp, so what the browser draws itself follows
    // it: a date box's calendar was black on black.
    ':where([data-perch-theme="dark"])': { ...ramp(1), colorScheme: "dark" },

    /**
     * The last twelve, and with them the last rule written by hand.
     *
     * A skeleton, a loading note, a placeholder, a popover, a keycap, the two
     * ways of hiding text from the eye and not the ear, an unknown column, the
     * pager and a page title — plus the view page's rule closing the reserved
     * line under a field, which travels because the field is already layered.
     */
    ".perch-skeleton": {
      display: "block",
      height: "9px",
      borderRadius: "sm",
      background: "surface-skeleton",
    },

    ".perch-loading-note": {
      marginLeft: "auto",
      flex: "none",
      fontSize: "sm",
      color: "content-muted",
    },

    /*
     * The help line is reserved on a form so an error appearing cannot make the
     * page jump. Nothing here can be in error — there is no state to validate — so
     * an empty one is empty space, and eight of them are a page of it.
     */
    ".perch-view .perch-field__help:empty": {
      minHeight: "0",
    },

    ".perch-placeholder": {
      display: "flex",
      alignItems: "center",
      minHeight: "control-height",
      margin: "0",
      color: "content-secondary",
      fontSize: "control",
    },

    ".perch-popover": {
      overflow: "hidden",
      border: "1px solid var(--perch-border)",
      borderRadius: "lg",
      background: "surface",
      boxShadow: "popover",
      zIndex: "40",
    },

    ".perch-kbd": {
      padding: "1px var(--perch-space-3)",
      border: "1px solid var(--perch-border)",
      borderRadius: "sm",
      background: "surface-muted",
      color: "content",
      fontFamily: "mono",
      fontSize: "sm",
    },

    /* Screen-reader-only text. Used for the label of a control whose visible label
       sits elsewhere, and for live status announcements. */
    ".perch-sr-only": {
      position: "absolute",
      width: "1px",
      height: "1px",
      padding: "0",
      margin: "-1px",
      overflow: "hidden",
      clipPath: "inset(50%)",
      whiteSpace: "nowrap",
      border: "0",
    },

    /* Sizes for the two drawings a component takes from the named set. Both are
       what those components already drew — 14 and 13 — and they say it here because
       `.perch-icon` sizes in `em` and these two want a fixed mark in a fixed box. */
    ".perch-date__calendar": {
      width: "14px",
      height: "14px",
    },

    /* Development only: a node whose type has no registered renderer. */
    ".perch-unknown": {
      padding: "5",
      border: "1px dashed var(--perch-danger-border)",
      borderRadius: "md",
      color: "danger-content",
      fontFamily: "mono",
      fontSize: "base",
    },

    /* Available to a screen reader, and to nothing else. Used by the table caption
       and by the word an icon cell says out loud. */
    ".perch-visually-hidden": {
      position: "absolute",
      width: "1px",
      height: "1px",
      margin: "-1px",
      padding: "0",
      overflow: "hidden",
      clipPath: "inset(50%)",
      whiteSpace: "nowrap",
      border: "0",
    },

    /* Turning a page is a button, not a link: it replaces the rows in place rather
       than going anywhere the browser knows about. */
    /* On a phone the pair cannot share the count's line and wraps under it;
       there it takes the whole line, halved, rather than huddling at its
       start. */
    ".perch-pagination": {
      display: "flex",
      gap: "2",
      _narrow: { flexBasis: "100%" },
    },

    ".perch-pagination > *": {
      _narrow: { flex: "1" },
    },

    ".perch-page__title": {
      margin: "var(--perch-space-4) 0 var(--perch-space-8)",
      fontSize: "2xl",
      fontWeight: "600",
      letterSpacing: "-0.01em",
      color: "content",
      textWrap: "balance",
    },

    /**
     * Ten small surfaces: the column chooser, the read-only pairs, a record's
     * own pages, the tabs, what a page says when it holds nothing, the date
     * segments, the attach list, the notices, a span and the topbar.
     *
     * Two overrides about other surfaces travel with them, both now safe
     * because both targets are already layered: the date field narrows the
     * control it holds, and the relation manager closes the seam under its tab
     * strip — the one rule held back from the last lot for exactly this.
     */
    /**
     * Atlas — component styles.
     *
     * Shipped precompiled and served as static assets by the PanelModule: the user
     * of the framework configures no bundler and no CSS pipeline.
     *
     * Not one raw colour appears below. Every value is a token, and the tokens
     * are declared in `panda.config.ts` and written out by the build — which is
     * what makes the panel re-themable by redefining the custom properties it
     * publishes.
     */
    /* Written by `panda cssgen` from `panda.config.ts`, which is where the design
       now lives: every colour, size, radius and shadow, once, with its dark value
       beside its light one. Imported first so the cascade layers it declares are
       established before any rule here, and because the rules here sit in no layer
       at all — unlayered beats every layer, so while both ways of writing this
       exist, a leftover rule below would quietly outrank a recipe. */
    /* The rows a record could be joined to, offered one per line. Buttons rather
       than a list with a control beside each: the whole line is the target, which
       is what people aim at. */
    ".perch-attach": {
      listStyle: "none",
      margin: "0",
      padding: "0",
      display: "flex",
      flexDirection: "column",
      gap: "1",
      maxHeight: "60vh",
      overflowY: "auto",
    },

    ".perch-attach__row": {
      width: "100%",
      textAlign: "left",
      padding: "2",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
      background: "surface",
      color: "content",
      cursor: "pointer",
    },

    ".perch-attach__row:hover": {
      borderColor: "accent-border",
      background: "surface-muted",
    },

    ".perch-attach__row:focus-visible": {
      outline: "2px solid var(--perch-accent)",
      outlineOffset: "2px",
    },

    /* Which columns a reader keeps: a button that opens a menu of the columns
       that may be taken off, each one checked while it is shown. */
    ".perch-columns__button": {
      display: "inline-flex",
      alignItems: "center",
      gap: "3",
      height: "control-height",
      padding: "0 var(--perch-space-4)",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
      background: "surface",
      color: "content",
      font: "inherit",
      fontSize: "sm",
      cursor: "pointer",
    },

    '.perch-columns__button:hover, .perch-columns__button[data-state="open"]': {
      borderColor: "accent-border",
    },

    ".perch-columns__chevron": {
      display: "inline-flex",
      color: "content-muted",
    },

    /* Over the table rather than pushing it down: a menu that moved the rows would
       move the one the reader was reading. Drawn as a row's menu is. */
    ".perch-columns__menu": {
      zIndex: "20",
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch",
      minWidth: "12rem",
      padding: "2",
      gap: "1",
      background: "surface",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
      boxShadow: "popover",
      outline: "none",
    },

    /* The ground is where the keyboard is, as in a row's menu, so the floor's
       ring is quieted rather than drawn round it as well. */
    ".perch-columns__menu .perch-columns__item": {
      boxShadow: "none",
      display: "flex",
      alignItems: "center",
      gap: "3",
      padding: "var(--perch-space-3) var(--perch-space-4)",
      borderRadius: "sm",
      color: "content",
      fontSize: "sm",
      outline: "none",
      cursor: "pointer",
      userSelect: "none",
    },

    ".perch-columns__menu .perch-columns__item[data-highlighted]": {
      background: "surface-muted",
    },

    /* A fixed width whether ticked or not, so the names stay in one column. */
    ".perch-columns__check": {
      width: "12px",
      flex: "none",
      color: "accent",
    },

    /* A reading, in the shape of a control: it sits in a column of fields and the
       eye reads that column as a column. Not a control, so nothing here suggests
       there is something to do to it. */
    /* ------------------------------------------------------------------- tabs */
    /* The relation manager's own rule about this, held back one lot while the
       tabs were still hand-written. Two classes against one, both layered. */
    ".perch-relations__head .perch-tabs__list": {
      borderBottom: "0",
    },

    ".perch-tabs__list": {
      display: "flex",
      gap: "1",
      marginBottom: "7",
      borderBottom: "1px solid var(--perch-border)",
    },

    ".perch-tabs__tab": {
      display: "inline-flex",
      alignItems: "center",
      gap: "2",
      /* WCAG's pointer target, the floor every other control here keeps. */
      minHeight: "24px",
      padding: "var(--perch-space-3) var(--perch-space-4)",
      border: "0",
      borderBottom: "2px solid transparent",
      background: "none",
      color: "content-secondary",
      fontSize: "control",
      cursor: "pointer",
    },

    ".perch-tabs__tab:hover": {
      color: "content",
    },

    /*
     * Underlined and darker, not colour alone: which panel you are on has to be
     * legible to somebody who cannot tell the two colours apart.
     */
    '.perch-tabs__tab[aria-selected="true"]': {
      color: "content",
      borderBottomColor: "accent",
      fontWeight: "600",
    },

    /* A request that failed, announced rather than swallowed, in the flow
       beside the form it failed for. What an action answered is a toast. */
    ".perch-notice": {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: "4",
      marginBottom: "5",
      padding: "var(--perch-space-4) var(--perch-space-5)",
      border: "1px solid var(--perch-danger-border)",
      borderRadius: "md",
      background: "danger-surface",
      color: "danger-content",
      fontSize: "base",
      textWrap: "pretty",
    },

    /* What an action answered, over the page in its top corner rather than in
       the flow above the table, so it moves no row while it is up. Over the
       page's own popovers; a modal dialog is in the top layer, above anything
       a z-index reaches, and a toast waits for it to close. */
    ".perch-toasts": {
      position: "fixed",
      zIndex: "60",
      top: "0",
      right: "0",
      display: "flex",
      flexDirection: "column",
      gap: "3",
      width: "min(24rem, 100vw)",
      maxWidth: "100vw",
      margin: "0",
      padding: "var(--perch-space-7)",
      listStyle: "none",
      outline: "none",
      // The corner is empty most of the time, and an empty box over the page
      // would still take the clicks meant for what is under it.
      pointerEvents: "none",
      // On a phone the top is the menu bar, and a toast there covered the
      // button that opens the menu. At the foot, the width of the screen,
      // where a phone's own apps say these things.
      _narrow: {
        top: "auto",
        bottom: "0",
        width: "100%",
      },
    },

    ".perch-toast": {
      display: "flex",
      alignItems: "flex-start",
      gap: "4",
      padding:
        "var(--perch-space-5) var(--perch-space-5) var(--perch-space-5) var(--perch-space-6)",
      border: "1px solid var(--perch-danger-border)",
      borderRadius: "md",
      background: "danger-surface",
      color: "danger-content",
      boxShadow: "popover",
      fontSize: "base",
      textWrap: "pretty",
      pointerEvents: "auto",
    },

    /* Each tone in the colours the strip it replaces used, so a theme that
       chose them chose these. */
    ".perch-toast--success": {
      borderColor: "accent-border",
      background: "success-surface",
      color: "success-content",
    },

    ".perch-toast--warning": {
      borderColor: "pending-border",
      background: "warning-surface",
      color: "warning-content",
    },

    ".perch-toast--info": {
      borderColor: "border",
      background: "surface",
      color: "content-secondary",
    },

    /* Followed under a finger, and put back if it is let go short of the edge. */
    '.perch-toast[data-swipe="move"]': {
      transform: "translateX(var(--radix-toast-swipe-move-x))",
    },

    '.perch-toast[data-swipe="cancel"]': {
      transform: "translateX(0)",
      transition: "transform 200ms ease-out",
    },

    ".perch-toast__text": {
      display: "flex",
      flex: "1",
      flexDirection: "column",
      gap: "1",
      minWidth: "0",
    },

    ".perch-toast__title": {
      fontWeight: "600",
    },

    ".perch-toast__close": {
      display: "inline-flex",
      flex: "none",
      alignItems: "center",
      justifyContent: "center",
      // WCAG's pointer target, the floor every control here keeps.
      minWidth: "24px",
      minHeight: "24px",
      padding: "0",
      border: "0",
      borderRadius: "sm",
      background: "none",
      color: "inherit",
      cursor: "pointer",
    },

    ".perch-toast__close:hover": {
      background: "surface-skeleton-strong",
    },

    ".perch-empty": {
      display: "flex",
      flex: "1",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "4",
      padding: "var(--perch-space-8) var(--perch-space-7)",
      textAlign: "center",
    },

    ".perch-empty__glyph": {
      width: "40px",
      height: "40px",
      border: "1px dashed var(--perch-border-strong)",
      borderRadius: "lg",
      background:
        "repeating-linear-gradient( 45deg, var(--perch-surface-muted), var(--perch-surface-muted) 5px, var(--perch-surface-sunken) 5px, var(--perch-surface-sunken) 10px )",
    },

    ".perch-empty__glyph--wide": {
      width: "100%",
      height: "56px",
    },

    ".perch-empty__title": {
      fontSize: "control",
      fontWeight: "600",
      color: "content",
    },

    ".perch-empty__body": {
      maxWidth: "280px",
      fontSize: "base",
      color: "content-muted",
      textWrap: "pretty",
    },

    /* ----------------------------------------------------------- date and time */
    /* The box is the width of what it holds. Stretched across a column it read as
       an empty field with some text loose at one end. */
    ".perch-datetime": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      flexWrap: "wrap",
    },

    ".perch-datetime > .perch-control": {
      flex: "0 0 auto",
      width: "auto",
    },

    ".perch-datetime__segment": {
      flex: "none",
      fontFamily: "mono",
      fontSize: "control",
      color: "content",
      whiteSpace: "nowrap",
    },

    /* A note beside the field, in the voice the help line uses: it says which
       clock you are reading, and it is not something to type into. */
    ".perch-datetime__zone": {
      flex: "none",
      fontSize: "sm",
      color: "content-subtle",
    },

    ".perch-datetime__divider": {
      flex: "none",
      width: "1px",
      height: "16px",
      background: "border",
    },

    /* A node that was told how much of the row to take.
       `1 / -1` for `full` rather than a count, because how many columns there are
       is the grid's answer and it changes on a narrow screen — a span of three on a
       layout that collapsed to one is a field claiming columns nobody drew. The
       wrapper is a grid item and the field inside fills it. */
    ".perch-span": {
      gridColumn: "span var(--perch-span, 1)",
      minWidth: "0",
    },

    '.perch-span[data-span="full"]': {
      gridColumn: "1 / -1",
    },

    /**
     * The pairs in a Json column, shown.
     *
     * A table because that is what two named columns of data are, and because the
     * headings have to be real ones: the form beside it hides its headings, each
     * of its cells being a box that carries its own name, and a read page has no
     * such thing to lean on.
     */
    ".perch-pairs": {
      borderCollapse: "collapse",
      /* Not the full width: a settings column of short pairs stretched across a
         page puts a hand's width of nothing between a key and its value. */
      width: "auto",
      maxWidth: "100%",
      textAlign: "left",
    },

    ".perch-pairs th, .perch-pairs td": {
      padding: "var(--perch-space-1) var(--perch-space-3) var(--perch-space-1) 0",
      verticalAlign: "top",
      fontWeight: "normal",
    },

    ".perch-pairs thead th": {
      color: "content-subtle",
      fontSize: "sm",
      letterSpacing: "0.04em",
      textTransform: "uppercase",
    },

    ".perch-pairs tbody th": {
      color: "content-subtle",
      /* Long keys wrap rather than pushing the values off the page. */
      wordBreak: "break-word",
    },

    ".perch-pairs tbody td": {
      color: "content",
      wordBreak: "break-word",
    },

    /**
     * The bar across the top, and who is signed in.
     *
     * Drawn only when something is in it — the component decides that, not this
     * file, because an empty bar that is merely invisible still takes its space.
     */
    ".perch-topbar": {
      display: "flex",
      alignItems: "center",
      gap: "3",
      padding: "var(--perch-space-2) var(--perch-space-5)",
      borderBottom: "1px solid var(--perch-border)",
      background: "surface",
      /* A height of its own, because the menu starts where it ends. */
      _wide: {
        position: "sticky",
        top: "0",
        zIndex: "15",
        height: "var(--perch-topbar-height, 56px)",
      },
    },

    ".perch-topbar + .perch-shell__body > .perch-nav": {
      _wide: {
        top: "var(--perch-topbar-height, 56px)",
        height: "calc(100dvh - var(--perch-topbar-height, 56px))",
      },
    },

    /* What the keyboard reaches is scrolled to under the bar, not behind it. */
    "html:has(.perch-topbar)": {
      _wide: {
        scrollPaddingTop:
          "calc(var(--perch-topbar-height, 56px) + var(--perch-space-7))",
      },
    },

    ".perch-topbar__end": {
      display: "flex",
      alignItems: "center",
      gap: "3",
      /* Pushed to the far end, which is where a reader looks for their own name. */
      marginLeft: "auto",
    },

    /**
     * The pages one record has.
     *
     * A row of links under the heading, above whatever the page is showing. Not
     * tabs: these are addresses, and a control that looks like it holds state and
     * does not is worse than a plain link.
     */
    ".perch-record-pages": {
      marginBottom: "5",
      borderBottom: "1px solid var(--perch-border)",
    },

    ".perch-record-pages__list": {
      display: "flex",
      gap: "1",
      margin: "0",
      padding: "0",
      /* Narrow windows scroll the strip rather than wrapping it: a second row of
         links under the first reads as a second kind of thing. */
      overflowX: "auto",
      listStyle: "none",
    },

    ".perch-record-pages__link": {
      display: "flex",
      alignItems: "center",
      gap: "2",
      padding: "var(--perch-space-2) var(--perch-space-3)",
      /* On the border the strip draws, so the current page joins the page below
         it rather than sitting on a line that crosses under it. */
      borderBottom: "2px solid transparent",
      marginBottom: "-1px",
      color: "content-subtle",
      whiteSpace: "nowrap",
      textDecoration: "none",
    },

    ".perch-record-pages__link:hover": {
      color: "content",
    },

    '.perch-record-pages__link[aria-current="page"]': {
      borderBottomColor: "accent",
      color: "content",
      fontWeight: "500",
    },

    ".perch-record-pages__icon": {
      flex: "none",
    },

    /**
     * The relation manager, the key-value field, the uploader and the tags.
     *
     * The relation manager writes two rules about other surfaces and only one
     * of them travels: the list's padding, because the list is already layered
     * and two classes beat one. The seam under its tab strip stays behind until
     * the tabs move, or a layered rule carrying two classes would lose to an
     * unlayered one carrying a single class.
     */
    /* The input is real and keeps the dialog the platform owns. The note under it
       is always rendered, so the field does not change height as it goes from
       empty to sending to holding a file. */
    ".perch-upload": {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: "4",
    },

    ".perch-upload__control": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      minHeight: "control-height",
    },

    ".perch-upload__input": {
      color: "content",
      fontSize: "control",
    },

    ".perch-upload__input::file-selector-button": {
      marginRight: "4",
      padding: "0 var(--perch-space-5)",
      height: "var(--perch-control-height-inner)",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "sm",
      background: "surface",
      color: "content",
      font: "inherit",
      cursor: "pointer",
    },

    ".perch-upload__input:disabled::file-selector-button": {
      borderColor: "border",
      background: "surface-muted",
      color: "content-muted",
      cursor: "not-allowed",
    },

    /* Small, square, and only ever shown for a file the field is actually
       holding — so it goes when the value goes. */
    ".perch-upload__preview": {
      width: "56px",
      height: "56px",
      flex: "none",
      border: "1px solid var(--perch-border)",
      borderRadius: "sm",
      objectFit: "cover",
      background: "surface-muted",
    },

    ".perch-upload__note": {
      margin: "0",
      /* Long filenames are the rule, not the exception. Left to itself the note
         pushed the Remove button off the end of the row. */
      minWidth: "0",
      overflowWrap: "anywhere",
      minHeight: "help-line",
      color: "content-subtle",
      fontSize: "sm",
    },

    /* -------------------------------------------------------------- relations */
    /*
     * The managers under a form. Separated from it by a rule rather than a gap:
     * what is above is the record, what is below is what hangs off it, and the two
     * are edited by different requests.
     */
    ".perch-relations": {
      marginTop: "6",
      paddingTop: "5",
      borderTop: "1px solid var(--perch-border)",
    },

    /* The strip and the add button on one line, the button pushed to the end. */
    ".perch-relations__head": {
      display: "flex",
      alignItems: "flex-end",
      justifyContent: "space-between",
      gap: "4",
      borderBottom: "1px solid var(--perch-border)",
    },

    ".perch-relations__body": {
      paddingTop: "4",
    },

    /* Already inside a page, so it brings no page padding of its own. */
    ".perch-relations .perch-list": {
      padding: "0",
    },

    ".perch-relations__waiting, .perch-relations__failed": {
      margin: "0",
      padding: "var(--perch-space-4) 0",
      color: "content-secondary",
      fontSize: "control",
    },

    ".perch-relations__failed": {
      color: "danger",
    },

    /* Real inputs sharing a name, so the browser gives the group its arrow keys
       and its single tab stop. Out of sight, not out of the layout: `display: none`
       would take them out of the tab order along with everything else. */
    /* ------------------------------------------------------------------- tags */
    /*
     * The tags already made, above the box that makes them. Stacked rather than
     * wrapped around the input: a box that moves as tags are added is one the
     * reader loses track of mid-sentence.
     */
    ".perch-tags": {
      display: "flex",
      flexDirection: "column",
      gap: "3",
      minWidth: "0",
    },

    ".perch-tags__list": {
      display: "flex",
      flexWrap: "wrap",
      gap: "2",
      margin: "0",
      padding: "0",
      listStyle: "none",
    },

    ".perch-tags__tag": {
      display: "inline-flex",
      alignItems: "center",
      gap: "2",
      maxWidth: "100%",
      padding:
        "var(--perch-space-1) var(--perch-space-2) var(--perch-space-1) var(--perch-space-3)",
      borderRadius: "md",
      background: "surface-skeleton-strong",
      color: "content-secondary",
      fontSize: "control",
    },

    /* A long tag is cut rather than allowed to push the row sideways. */
    ".perch-tags__text": {
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    },

    ".perch-tags__remove": {
      flex: "none",
      /* WCAG's pointer target, the floor every other control here keeps. */
      minWidth: "24px",
      minHeight: "24px",
      padding: "0",
      border: "0",
      background: "none",
      color: "content-muted",
      lineHeight: "1",
      cursor: "pointer",
    },

    ".perch-tags__remove:hover:not(:disabled)": {
      color: "content",
    },

    ".perch-tags__remove:disabled": {
      cursor: "not-allowed",
      opacity: "0.5",
    },

    /* -------------------------------------------------------------- key value */
    /*
     * Two columns of boxes and a control to take a row off. The heading row and
     * the rows below it are separate grids, so the last column is given a width
     * rather than measured — otherwise `auto` reads a button in one and an empty
     * span in the other, and the headings sit askew.
     */
    ".perch-kv": {
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-start",
      gap: "3",
      minWidth: "0",
      /* A fieldset, for the group and the name the legend gives it. Its own frame
         is dropped: the field shell already draws one. */
      margin: "0",
      padding: "0",
      border: "0",
    },

    ".perch-kv__rows": {
      display: "flex",
      flexDirection: "column",
      gap: "2",
      width: "100%",
    },

    ".perch-kv__head, .perch-kv__row": {
      display: "grid",
      gridTemplateColumns: "1fr 1fr var(--perch-space-9)",
      alignItems: "center",
      gap: "2",
    },

    ".perch-kv__head": {
      color: "content-subtle",
      fontSize: "sm",
      letterSpacing: "0.04em",
      textTransform: "uppercase",
    },

    ".perch-kv__remove": {
      /* WCAG's pointer target, the floor every other control here keeps, and the
         width the heading row reserves for this column. */
      width: "var(--perch-space-9)",
      minHeight: "24px",
      padding: "0",
      border: "0",
      background: "none",
      color: "content-muted",
      lineHeight: "1",
      cursor: "pointer",
    },

    ".perch-kv__remove:hover:not(:disabled)": {
      color: "content",
    },

    ".perch-kv__remove:disabled": {
      cursor: "not-allowed",
      opacity: "0.5",
    },

    /**
     * Static content between the controls, and a row's own menu.
     *
     * The menu's one override about somebody else travels with it this time:
     * `.perch-table__action` is already layered, so two classes beat one and
     * nothing rests on cascade origin — the opposite of the breadcrumb, where
     * the target had not moved and the override had to stay behind.
     */
    /* ------------------------------------------------------------------ prime */
    /*
     * Static content between the controls. No field chrome around any of them: a
     * paragraph with a label over it reads as a field nobody can fill in.
     */
    ".perch-prime--text": {
      margin: "0",
      color: "content-secondary",
      fontSize: "control",
    },

    '.perch-prime--text[data-tone="success"]': {
      color: "success-content",
    },

    '.perch-prime--text[data-tone="warning"]': {
      color: "warning-content",
    },

    '.perch-prime--text[data-tone="danger"]': {
      color: "danger-content",
    },

    /* Bounded by the column it sits in, never wider than it. */
    ".perch-prime--image": {
      display: "block",
      maxWidth: "100%",
      height: "auto",
      borderRadius: "md",
    },

    ".perch-prime--icon": {
      fontSize: "2xl",
      lineHeight: "1",
    },

    '.perch-prime--icon[data-tone="success"]': {
      color: "success-content",
    },

    '.perch-prime--icon[data-tone="warning"]': {
      color: "warning-content",
    },

    '.perch-prime--icon[data-tone="danger"]': {
      color: "danger-content",
    },

    /*
     * One control per row instead of a line of words, opening Radix's menu: on
     * a click, on Enter and on the arrow keys, closed by Escape and by a click
     * anywhere else, and placed by the menu inside the window.
     */
    ".perch-row-actions__open": {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      /* WCAG's pointer target, the same floor every other control here keeps. */
      minWidth: "24px",
      minHeight: "24px",
      padding: "0",
      border: "0",
      borderRadius: "sm",
      background: "none",
      color: "content-secondary",
      cursor: "pointer",
    },

    '.perch-row-actions__open:hover, .perch-row-actions__open[data-state="open"]': {
      background: "surface-skeleton-strong",
    },

    ".perch-row-actions__open:focus-visible": {
      outline: "2px solid var(--perch-accent)",
      outlineOffset: "2px",
    },

    ".perch-row-actions__menu": {
      zIndex: "20",
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch",
      minWidth: "10rem",
      padding: "2",
      gap: "1",
      background: "surface",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
      boxShadow: "popover",
      outline: "none",
    },

    /* An item of a menu, as every menu draws one: the reader's own colour, a
       ground under the one the pointer or the arrow keys are on. Drawn as a
       link beside the rows, they were a column of underlined blue words.
       The ground is where the keyboard is, so the focus ring the floor would
       add is quieted here: a ring and a ground on one item drew two marks
       for the one place the arrow keys had reached. */
    ".perch-row-actions__menu .perch-table__action": {
      boxShadow: "none",
      display: "flex",
      alignItems: "center",
      justifyContent: "flex-start",
      width: "100%",
      padding: "var(--perch-space-3) var(--perch-space-4)",
      borderRadius: "sm",
      color: "content",
      fontSize: "base",
      textAlign: "left",
      textDecoration: "none",
      outline: "none",
      cursor: "pointer",
      userSelect: "none",
    },

    ".perch-row-actions__menu .perch-table__action[data-highlighted]": {
      background: "surface-muted",
    },

    ".perch-row-actions__menu .perch-table__action--danger": {
      color: "danger",
    },

    ".perch-row-actions__menu .perch-table__action--danger[data-highlighted]": {
      background: "danger-surface",
    },

    ".perch-row-actions__menu .perch-table__action[data-disabled]": {
      color: "content-subtle",
      cursor: "not-allowed",
    },

    /**
     * The panel's own ground, and the trail above a page.
     *
     * The reset is scoped to `.perch-root` rather than the document, which is
     * the same decision `preflight: false` carries: this package resets what it
     * owns and nothing else.
     *
     * The breadcrumb's override arrives with it. While the trail was still
     * hand-written the override had to be too — a layered rule cannot beat an
     * unlayered one — and now that both are layered, two classes beat one.
     */
    ".perch-root": {
      /* The shell puts this class on `<body>`, and a body's eight pixels of
         margin are a browser default nothing reset: the navigation stopped
         short of the window's edge on every side, a frame round the panel in
         the page ground's colour. */
      margin: "0",
      fontFamily: "sans",
      /* Nothing set one, `preflight` being off, so text sat at the browser's
         `normal` — about 1.2, which is what made every row and label read as
         cramped. 1.5 is what every component library assumes beneath it. */
      lineHeight: "1.5",
      color: "content",
      background: "var(--perch-surface-page)",
      WebkitFontSmoothing: "antialiased",
    },

    ".perch-root *, .perch-root *::before, .perch-root *::after": {
      boxSizing: "border-box",
      /* The only two `!important` declarations in the panel. For an important
         declaration the layer order is reversed, so a layered one outranks an
         unlayered one — this can only have got safer by moving, and nothing
         else claims either property. */
      _motionReduce: {
        transitionDuration: "0.01ms !important",
        animationDuration: "0.01ms !important",
      },
    },

    ".perch-shell__main > .perch-breadcrumb": {
      /* The page supplies the margin there. Left alone the trail was indented
         past the cards it sits above. */
      padding: "0",
    },

    ".perch-breadcrumb": {
      padding: "var(--perch-space-5) var(--perch-space-7) 0",
    },

    ".perch-breadcrumb__list": {
      display: "flex",
      gap: "4",
      margin: "0",
      padding: "0",
      listStyle: "none",
      fontSize: "sm",
      color: "content-muted",
    },

    ".perch-breadcrumb__list li + li::before": {
      content: '"/"',
      marginRight: "4",
    },

    ".perch-breadcrumb__link": {
      color: "accent",
      textDecoration: "none",
    },

    ".perch-breadcrumb__link:hover": {
      textDecoration: "underline",
    },

    /**
     * The shell and the navigation in it.
     *
     * Two families, one surface here: the rules that stack the panel on a phone
     * undo all three of them in one block, and the guard reads the block.
     *
     * `.perch-shell__main > .perch-breadcrumb` stays hand-written. It zeroes a
     * padding the breadcrumb gives itself, the breadcrumb has not moved, and a
     * layered rule cannot beat an unlayered one however much it carries.
     */
    ".perch-shell": {
      display: "flex",
      /* A column now, the bar across the top spanning the navigation as well as
         the page. Laid out as a row, it became a third column beside them. */
      flexDirection: "column",
      minHeight: "100vh",
      /* Stacked below the width where a row stops being a row. The navigation
         holds a fixed fifteen rems, which on a phone is most of the page —
         measured at 390px, the form was left 134 and a field 22. It becomes a
         strip above the content instead: it is a short list of links, and a
         list reads across as readily as down.

         Every rule here undoes one of the three above at the same specificity,
         so order alone decides. It used to be answered by this block sitting
         later in a hand-maintained file; it is answered now by the engine
         gathering conditional rules after plain ones in the layer, which
         `emitted-order.test.ts` reads off the sheet. */
      _narrow: {
        display: "block",
      },
    },

    ".perch-shell__body": {
      display: "flex",
      /* Stretch, not flex-start: the nav is a column of the page, and left to its
         content height it stopped under the last link with the page ground showing
         through beneath it. */
      alignItems: "stretch",
      flex: "1",
      minWidth: "0",
      /* The row the navigation and the page share, and the one the stacking
         has to undo. Stacking `.perch-shell` alone did nothing once the
         topbar moved the two into this element: on a phone the navigation
         stayed a column beside the page, as wide as its longest link. */
      _narrow: {
        display: "block",
      },
    },

    ".perch-shell__main": {
      flex: "1",
      minWidth: "0",
      padding: "var(--perch-space-8) var(--perch-space-9) var(--perch-space-10)",
      // The 16px a phone's own apps keep from the edge, on every side but the
      // foot, which leaves room to scroll the last row clear of the thumb.
      _narrow: {
        padding: "var(--perch-space-7) var(--perch-space-7) var(--perch-space-10)",
      },
    },

    ".perch-nav": {
      flex: "0 0 auto",
      width: "15rem",
      padding: "var(--perch-space-8) var(--perch-space-6)",
      background: "surface",
      /* Against the page ground, `border-subtle` was the same value as the ground
         itself: an edge nobody could see. */
      borderRight: "1px solid var(--perch-border)",
      _narrow: {
        width: "auto",
        borderRight: "none",
        borderBottom: "1px solid var(--perch-border)",
        padding: "var(--perch-space-4) var(--perch-space-5)",
      },
      /* Stays in the window while the page scrolls, and scrolls on its own when
         it is the longer of the two. The window still does the scrolling, so
         coming back to a page finds it where it was left. */
      _wide: {
        position: "sticky",
        top: "0",
        alignSelf: "flex-start",
        height: "100dvh",
        overflowY: "auto",
      },
    },

    /**
     * The menu folded behind one button where there is no room for a column.
     *
     * Stacked open above the page, a panel of five resources put three hundred
     * pixels of links between a reader and the page they opened. Folded, it is
     * one line naming the page they are on. Wider than the fold the button is
     * not drawn and the list is always there.
     */
    ".perch-nav__toggle": {
      display: "none",
      _narrow: {
        display: "flex",
        alignItems: "center",
        gap: "4",
        width: "100%",
        height: "control-height",
        padding: "0 var(--perch-space-4)",
        border: "0",
        borderRadius: "md",
        background: "none",
        color: "content",
        font: "inherit",
        fontSize: "base",
        fontWeight: "500",
        textAlign: "start",
        cursor: "pointer",
      },
    },

    ".perch-nav__toggle:hover": {
      _narrow: {
        background: "surface-muted",
      },
    },

    ".perch-nav__toggle:focus-visible": {
      _narrow: {
        outline: "2px solid var(--perch-accent)",
        outlineOffset: "2px",
      },
    },

    ".perch-nav__toggle > svg": {
      flex: "none",
      color: "content-muted",
    },

    ".perch-nav__toggle > svg:last-child": {
      marginLeft: "auto",
      transition: "transform 120ms ease",
    },

    '.perch-nav[data-open="true"] .perch-nav__toggle > svg:last-child': {
      transform: "rotate(180deg)",
    },

    ".perch-nav__toggle-label": {
      minWidth: "0",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    },

    ".perch-nav__groups": {
      _narrow: {
        display: "none",
      },
    },

    '.perch-nav[data-open="true"] .perch-nav__groups': {
      _narrow: {
        display: "block",
        marginTop: "4",
      },
    },

    /* The page's own margins were sized for a desk. Kept, but a step in: a form
       with eight pixels of air either side reads as one that overflowed. */
    ".perch-nav__group + .perch-nav__group": {
      marginTop: "8",
    },

    ".perch-nav__heading": {
      // On the line its links' words start on.
      margin: "0 0 var(--perch-space-2)",
      padding: "0 var(--perch-space-4)",
      fontSize: "sm",
      fontWeight: "500",
      color: "content-muted",
    },

    ".perch-nav__list": {
      margin: "0",
      padding: "0",
      listStyle: "none",
    },

    ".perch-nav__link": {
      display: "flex",
      gap: "4",
      alignItems: "center",
      padding: "var(--perch-space-3) var(--perch-space-4)",
      borderRadius: "md",
      color: "content",
      fontSize: "base",
      textDecoration: "none",
    },

    /* The count beside a name. Pushed to the far end, because the name is what a
       reader scans down and a number in the middle of that column breaks the line
       they are reading. Tabular figures so 9 and 10 sit in the same width and the
       column does not shift as counts change. */
    ".perch-nav__badge": {
      marginLeft: "auto",
      padding: "0 var(--perch-space-3)",
      borderRadius: "var(--perch-radius-full, 999px)",
      background: "surface-muted",
      color: "content-secondary",
      fontSize: "sm",
      fontVariantNumeric: "tabular-nums",
    },

    ".perch-nav__link:hover": {
      background: "surface-muted",
    },

    '.perch-nav__link[aria-current="page"]': {
      background: "accent-surface",
      color: "accent",
      fontWeight: "500",
    },

    /**
     * The colour picker, and the list of checkboxes.
     *
     * The picker is a control: `.perch-control` and `.perch-color` share an
     * element and both declare `gap`, so which applies rests on this block
     * standing after the control's. Measured by moving it above — the row then
     * opens to the control's 8px instead of the picker's 6.
     *
     * The list takes its column count from `--perch-choices`, set on the element
     * rather than declared here, hence its fallback of one.
     */
    /* ------------------------------------------------------------ colour picker */
    /*
     * A swatch and a box, in one frame. The swatch is the browser's own control:
     * it opens the picker the reader already knows, and the only thing asked of
     * this file is to make it the size of the text beside it.
     */
    ".perch-color": {
      gap: "3",
    },

    ".perch-color__well": {
      position: "relative",
      display: "flex",
      flex: "none",
    },

    /* Struck through, which is what "no colour" looks like anywhere else. Over the
       control rather than instead of it: clicking still opens the picker. */
    '.perch-color[data-empty="true"] .perch-color__well::after': {
      content: '""',
      position: "absolute",
      inset: "0",
      border: "1px solid var(--perch-border)",
      borderRadius: "sm",
      background:
        "linear-gradient( to top right, transparent calc(50% - 1px), var(--perch-border-strong) calc(50% - 1px), var(--perch-border-strong) calc(50% + 1px), transparent calc(50% + 1px) ), var(--perch-surface)",
      pointerEvents: "none",
    },

    ".perch-color__swatch": {
      flex: "none",
      width: "22px",
      height: "22px",
      padding: "0",
      border: "0",
      borderRadius: "sm",
      background: "none",
      cursor: "pointer",
    },

    ".perch-color__swatch:disabled": {
      cursor: "not-allowed",
    },

    /* The wrapper the browser puts around the colour is padded by default, which
       leaves the swatch smaller than the square it was given. */
    ".perch-color__swatch::-webkit-color-swatch-wrapper": {
      padding: "0",
    },

    ".perch-color__swatch::-webkit-color-swatch": {
      border: "1px solid var(--perch-border)",
      borderRadius: "sm",
    },

    ".perch-color__swatch::-moz-color-swatch": {
      border: "1px solid var(--perch-border)",
      borderRadius: "sm",
    },

    /* A colour is a code, and a code reads as one in the face the code editor uses. */
    ".perch-color__text": {
      fontFamily: "mono",
    },

    /* ---------------------------------------------------------- checkbox list */
    /*
     * A group of choices, any number of them taken. A fieldset, so the browser
     * announces it as a group and each box keeps its own tab stop — no border of
     * its own, because the shell around the field already draws one.
     */
    ".perch-checkbox-list": {
      minWidth: "0",
      margin: "0",
      padding: "0",
      border: "0",
    },

    /*
     * One column unless the field asked for more. The count arrives as a custom
     * property so the number is the component's and the grid is this file's.
     */
    ".perch-checkbox-list__options": {
      display: "grid",
      gridTemplateColumns: "repeat(var(--perch-choices, 1), minmax(0, 1fr))",
      gap: "var(--perch-space-3) var(--perch-space-6)",
    },

    ".perch-checkbox-list__option, .perch-checkbox-list__all": {
      display: "flex",
      alignItems: "center",
      gap: "3",
      minWidth: "0",
    },

    /* Set apart from the choices it acts on: it is a control over them, not one. */
    ".perch-checkbox-list__all": {
      marginBottom: "3",
      paddingBottom: "3",
      borderBottom: "1px solid var(--perch-border)",
      color: "content-secondary",
      fontSize: "control",
    },

    ".perch-checkbox-list__label": {
      minWidth: "0",
      fontSize: "control",
      cursor: "pointer",
    },

    ".perch-checkbox-list__input:disabled + .perch-checkbox-list__label": {
      cursor: "not-allowed",
      opacity: "0.6",
    },

    ".perch-checkbox-list--empty": {
      display: "flex",
      alignItems: "center",
      minHeight: "control-height",
    },

    ".perch-checkbox-list__empty": {
      color: "content-muted",
      fontSize: "control",
    },

    /**
     * The code editor's frame, and the user menu in the topbar.
     *
     * Two surfaces with nothing to do with each other, moved together because
     * each is small and neither touches anything else: no media query, no rule
     * reaching in from outside, and nothing of theirs reaching out.
     */
    /* --------------------------------------------------------------- code editor */
    ".perch-code": {
      overflow: "hidden",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
      background: "surface",
    },

    '.perch-code[data-invalid="true"]': {
      borderColor: "danger",
    },

    '.perch-code[data-readonly="true"]': {
      background: "surface-muted",
    },

    ".perch-code__bar": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      height: "control-height-sm",
      padding: "0 var(--perch-space-5)",
      borderBottom: "1px solid var(--perch-border)",
      background: "surface-muted",
      fontFamily: "mono",
      fontSize: "sm",
      color: "content-muted",
    },

    ".perch-code__diagnostic": {
      marginLeft: "auto",
      fontFamily: "mono",
      fontSize: "sm",
      color: "danger-content",
    },

    ".perch-code__status": {
      marginLeft: "auto",
      fontSize: "sm",
      fontWeight: "600",
      letterSpacing: "0.06em",
      textTransform: "uppercase",
      color: "content-muted",
    },

    ".perch-code__line": {
      display: "grid",
      gridTemplateColumns: "34px 1fr",
    },

    '.perch-code__line[data-error="true"]': {
      background: "danger-surface",
    },

    ".perch-code__gutter": {
      paddingRight: "4",
      background: "surface-muted",
      color: "content-muted",
      fontFamily: "mono",
      fontSize: "base",
      lineHeight: "22px",
      textAlign: "right",
      userSelect: "none",
    },

    '.perch-code__line[data-error="true"] .perch-code__gutter': {
      background: "var(--perch-danger-surface-strong)",
      color: "danger-content",
    },

    ".perch-code__text": {
      /* The same reason the other two say it. */
      width: "100%",
      paddingLeft: "5",
      color: "content",
      fontFamily: "mono",
      fontSize: "base",
      lineHeight: "22px",
      whiteSpace: "pre",
    },

    '.perch-code__line[data-error="true"] .perch-code__text': {
      color: "danger-content",
    },

    ".perch-user": {
      position: "relative",
    },

    ".perch-user__button, .perch-user--plain": {
      display: "flex",
      alignItems: "center",
      gap: "2",
      padding: "var(--perch-space-1) var(--perch-space-2)",
      borderRadius: "sm",
      cursor: "pointer",
      /* The marker a `summary` draws by default: the chevron says the same thing
         at the weight the rest of the panel is drawn in. */
      listStyle: "none",
    },

    ".perch-user__button::-webkit-details-marker": {
      display: "none",
    },

    /* After the pair above and not before it: both carry one class, so which
       cursor applies is settled by which is written second. */
    ".perch-user--plain": {
      cursor: "default",
    },

    ".perch-user__button:hover": {
      background: "surface-muted",
    },

    ".perch-user__who": {
      display: "flex",
      flexDirection: "column",
      minWidth: "0",
    },

    ".perch-user__name": {
      color: "content",
      fontWeight: "500",
      /* A long name shortens rather than pushing the bar wider than the page. */
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    },

    ".perch-user__description": {
      color: "content-subtle",
      fontSize: "sm",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    },

    ".perch-user__mark": {
      display: "flex",
      flex: "none",
      color: "content-subtle",
    },

    ".perch-user__panel": {
      position: "absolute",
      right: "0",
      zIndex: "10",
      minWidth: "12rem",
      margin: "var(--perch-space-1) 0 0",
      padding: "1",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
      background: "surface",
      boxShadow: "popover",
      listStyle: "none",
    },

    ".perch-user__link": {
      display: "flex",
      alignItems: "center",
      gap: "2",
      padding: "var(--perch-space-2) var(--perch-space-3)",
      borderRadius: "sm",
      color: "content",
      textDecoration: "none",
    },

    ".perch-user__link:hover": {
      background: "surface-muted",
    },

    ".perch-user__icon": {
      flex: "none",
      color: "content-subtle",
    },

    /**
     * A select: the option rows, the chevron, and the button that adds a row.
     *
     * The rows are drawn by three components, which is why they waited for the
     * select rather than leaving with one of its callers.
     *
     * The chevron is why this could not wait longer. The control tints it on
     * focus from a rule that went into a layer while this one stayed out: one
     * class beat three and the chevron stopped turning.
     */
    /* ------------------------------------------------------- small shared pieces */
    /* A select that can make the row it is missing, and the button that does it.
       Beside the control rather than inside it, so all three flavours of select get
       it without any of them knowing it is there. */
    ".perch-select-create": {
      flex: "none",
      /* The control's own height, so the two are the same object seen twice rather
         than a button that happens to be nearby. */
      height: "control-height",
      width: "control-height",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
      background: "surface-muted",
      color: "content-muted",
      fontSize: "lg",
      lineHeight: "1",
      cursor: "pointer",
    },

    ".perch-select-create:hover": {
      color: "content",
      borderColor: "accent-border",
    },

    ".perch-select-create:focus-visible": {
      outline: "2px solid var(--perch-accent)",
      outlineOffset: "2px",
    },

    /* -------------------------------------------------------------------- select */
    ".perch-select__chevron": {
      flex: "none",
      marginLeft: "auto",
      /* Sized to the one the native selects are given rather than to the smallest
         step in the scale. Two chevrons of two weights on a screen is what makes a
         styled control and a browser control look like two products. */
      fontSize: "base",
      lineHeight: "1",
      color: "content-muted",
    },

    ".perch-option": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      height: "var(--perch-control-height-inner)",
      margin: "0 var(--perch-space-2)",
      padding: "0 var(--perch-space-4)",
      borderRadius: "sm",
      color: "content",
      fontSize: "control",
      cursor: "pointer",
      outline: "none",
      // The ground marks where the keyboard is, as in a menu.
      boxShadow: "none",
      userSelect: "none",
    },

    /* On the options rather than round them: three components hold them in three
       boxes, one of which has a search line that runs edge to edge. */
    ".perch-option:first-of-type": { marginTop: "2" },
    ".perch-option:last-of-type": { marginBottom: "2" },

    ".perch-option[data-highlighted], .perch-option:hover": {
      background: "surface-muted",
    },

    /* A combobox names its active option with `aria-activedescendant` rather than
       focusing it, so the highlight has to be drawn: without this the keyboard
       moves through a list that never looks like it moved. */
    '.perch-option[data-active="true"]': {
      background: "surface-muted",
    },

    '.perch-option[aria-selected="true"]': {
      fontWeight: "500",
    },

    '.perch-option[data-state="checked"]': {
      fontWeight: "500",
    },

    ".perch-option[data-disabled]": {
      color: "content-muted",
      background: "surface-muted",
      cursor: "not-allowed",
    },

    ".perch-option__meta": {
      marginLeft: "auto",
      fontFamily: "mono",
      fontSize: "sm",
      color: "content-muted",
    },

    /* At the end of the row, where a reader looks for it. Pushed by the meta
       when there is one, and by itself when there is not: without this an
       option with no meta drew its tick against the word, "Any ✓". */
    ".perch-option__check": {
      width: "12px",
      flex: "none",
      marginLeft: "auto",
      color: "accent",
      fontSize: "base",
    },

    ".perch-option__meta ~ .perch-option__check": {
      marginLeft: "0",
    },

    /**
     * The date grid's clothes. Ark draws the grid itself.
     *
     * A panel of a stated width, a day that is a seventh of it, and a height
     * worked out from six rows so the panel does not change size between a
     * month of five weeks and one of six.
     *
     * Classes only: Ark writes its state attributes without values, so a rule
     * keyed on `[data-selected="true"]` would never match.
     */
    ".perch-calendar": {
      width: "300px",
      padding: "6",
    },

    ".perch-calendar__head": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      marginBottom: "5",
      fontSize: "control",
      fontWeight: "600",
    },

    ".perch-calendar__nav": {
      display: "flex",
      gap: "2",
      marginLeft: "auto",
    },

    ".perch-calendar__nav-button": {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      width: "24px",
      height: "24px",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
      background: "none",
      color: "content-muted",
      fontSize: "sm",
      cursor: "pointer",
    },

    ".perch-calendar__nav-button:hover": {
      background: "surface-muted",
      color: "content",
    },

    /* A real table, because the grid is a real grid now: `role="grid"` obliges
       `row` and `gridcell` descendants, and the day view renders them. */
    ".perch-calendar__table": {
      width: "100%",
      tableLayout: "fixed",
      borderCollapse: "collapse",
    },

    ".perch-calendar__weekday": {
      fontFamily: "mono",
      fontSize: "xs",
      fontWeight: "400",
      color: "content-subtle",
      textAlign: "center",
    },

    ".perch-calendar__cell": {
      padding: "0",
    },

    /* The gap between days is this margin, where it used to be a grid gap: the
       table owns the columns now. Half a step each side, so seven columns still
       spend one step apiece — which is what the target-size check divides by. */
    ".perch-calendar__day": {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      height: "control-height-sm",
      margin: "calc(var(--perch-space-1) / 2)",
      borderRadius: "md",
      color: "content",
      fontFamily: "mono",
      fontSize: "base",
      cursor: "pointer",
    },

    /* Valueless, every state below. The grid writes `data-selected=""` for true
       and leaves the attribute off for false, so a `="true"` test never matches
       one — which is how these read before the grid changed hands. */
    ".perch-calendar__day:not([data-disabled]):hover": {
      background: "surface-skeleton-strong",
    },

    ".perch-calendar__day:focus-visible": {
      outline: "none",
      boxShadow: "focus-ring",
    },

    ".perch-calendar__day[data-outside-range], .perch-calendar__day[data-disabled]": {
      color: "content-muted",
      cursor: "not-allowed",
    },

    ".perch-calendar__day[data-today]": {
      boxShadow: "inset 0 0 0 1px var(--perch-accent)",
    },

    ".perch-calendar__day[data-selected]": {
      background: "accent",
      color: "content-inverse",
    },

    /* What the popover holds while the grid's chunk is in flight: the heading, the
       weekday row and the six weeks `fixedWeeks` guarantees, so the panel does not
       resize under the reader between the click and the grid. */
    ".perch-calendar__waiting": {
      height:
        "calc( 6 * (var(--perch-control-height-sm) + var(--perch-space-1)) + var(--perch-text-xs) + var(--perch-space-5) + 24px )",
    },

    ".perch-calendar__footer": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      marginTop: "5",
      paddingTop: "5",
      borderTop: "1px solid var(--perch-border-subtle)",
    },

    /**
     * The two comboboxes: a searchable select, and the one a relation uses.
     *
     * The option rows are not here: the plain select draws them too, and
     * nothing here reaches into them.
     *
     * Neither result row takes focus. The keyboard moves a highlight along
     * them while focus stays in the search box, which is why they quiet the
     * outline and draw their state from an attribute.
     */
    /* Square with the popover: the input is the top edge of the panel, so it drops
       its own border and radius rather than drawing a box inside a box. */
    ".perch-combobox__input": {
      width: "100%",
      border: "0",
      borderBottom: "1px solid var(--perch-border)",
      borderRadius: "0",
    },

    ".perch-combobox__list": {
      maxHeight: "15rem",
      margin: "0",
      padding: "0",
      overflowY: "auto",
      listStyle: "none",
    },

    ".perch-combobox__empty, .perch-combobox__status": {
      display: "block",
      padding: "var(--perch-space-4) var(--perch-space-5)",
      color: "content-subtle",
      fontSize: "control",
    },

    /* Empty while nothing is in flight, and an empty box with padding is a gap the
       list appears to float below. */
    ".perch-combobox__status:empty": {
      display: "none",
    },

    /* Relation combobox: a search header, results, and a footer that states the
       keyboard contract rather than hiding it. */
    ".perch-combobox": {
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "lg",
      background: "surface",
    },

    ".perch-combobox__search": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      height: "36px",
      padding: "0 var(--perch-space-5)",
      borderBottom: "1px solid var(--perch-border)",
      background: "surface-raised",
    },

    ".perch-combobox__search-input": {
      flex: "1 1 auto",
      minWidth: "0",
      border: "none",
      background: "none",
      color: "content",
      fontFamily: "sans",
      fontSize: "control",
      outline: "none",
    },

    ".perch-combobox__glass": {
      flex: "none",
      width: "11px",
      height: "11px",
      border: "1.5px solid var(--perch-content-muted)",
      borderRadius: "50%",
    },

    ".perch-combobox__count": {
      marginLeft: "auto",
      flex: "none",
      fontFamily: "mono",
      fontSize: "sm",
      fontVariantNumeric: "tabular-nums",
      color: "content-muted",
    },

    ".perch-combobox__result": {
      display: "flex",
      alignItems: "center",
      gap: "5",
      minHeight: "38px",
      padding: "var(--perch-space-3) var(--perch-space-5)",
      borderBottom: "1px solid var(--perch-border-subtle)",
      cursor: "pointer",
      outline: "none",
    },

    '.perch-combobox__result[data-highlighted="true"], .perch-combobox__result:hover': {
      background: "surface-muted",
    },

    '.perch-combobox__result[data-selected="true"]': {
      background: "accent-surface",
    },

    ".perch-combobox__avatar": {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flex: "none",
      width: "24px",
      height: "24px",
      borderRadius: "md",
      background: "surface-skeleton-strong",
      fontSize: "xs",
      fontWeight: "600",
      color: "content-muted",
    },

    ".perch-combobox__lines": {
      display: "flex",
      flexDirection: "column",
      minWidth: "0",
    },

    ".perch-combobox__name": {
      overflow: "hidden",
      fontSize: "control",
      color: "content",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    },

    ".perch-combobox__meta": {
      fontFamily: "mono",
      fontSize: "sm",
      color: "content-subtle",
    },

    ".perch-combobox__footer": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      height: "30px",
      padding: "0 var(--perch-space-5)",
      background: "surface-raised",
      fontFamily: "mono",
      fontSize: "sm",
      color: "content-subtle",
    },

    /**
     * The shell every field lives in.
     *
     * The line held under the control for whatever the server says is the
     * design: it is why a field is the same height at rest, in flight and in
     * error, so a patch never moves what is below it.
     *
     * The view page closes that line where it holds nothing. Rooted in
     * `.perch-view`, it carries more than anything here and stays where it is.
     */
    /* ---------------------------------------------------------------- field shell

       The heart of the design, stated in its own header: help text and error share
       one reserved line under the control, so a field is exactly as tall at rest, in
       flight and in error. A server patch therefore never shifts what is below it —
       which is the visual half of "the state is authoritative on the server". */
    ".perch-field": {
      display: "flex",
      flexDirection: "column",
      gap: "3",
      minWidth: "0",
    },

    ".perch-field__label": {
      display: "flex",
      alignItems: "baseline",
      gap: "3",
    },

    /* At the far end of the label row. `margin-left: auto` rather than
       `justify-content`, so the label and any tag stay where they were. */
    ".perch-field__hint": {
      marginLeft: "auto",
      display: "flex",
      /* Centred, not on the baseline: a drawn mark has no baseline worth aligning
         to, and a flex item without one is laid out by its bottom edge — which put
         the mark low against words it is supposed to sit beside. */
      alignItems: "center",
      gap: "1",
      fontSize: "sm",
      color: "content-muted",
      textAlign: "right",
    },

    ".perch-field__hint-icon": {
      fontSize: "base",
    },

    /* Sentence case at reading size. Small tracked capitals shouted every
       label on the page at the same volume, and turned a path borrowed as a
       heading into one unbroken word. */
    ".perch-field__label-text": {
      fontSize: "base",
      fontWeight: "500",
      color: "content",
    },

    ".perch-field__required": {
      color: "danger",
      fontWeight: "600",
    },

    ".perch-field__tag": {
      fontFamily: "mono",
      fontSize: "xs",
      letterSpacing: "0.06em",
      color: "content-subtle",
    },

    /* Never `display: none` and never conditional height: the line is always here. */
    ".perch-field__help": {
      fontSize: "base",
      color: "content-muted",
      minHeight: "help-line",
      textWrap: "pretty",
    },

    '.perch-field__help[data-error="true"]': {
      color: "danger-content",
    },

    /* The control's own line, where something may stand beside it.

       Not around the whole field: a field is a label row, a control and a reserved
       line for the error, so a button placed around all three could only align to
       the bottom of the last one — which put it 22px under the control it belongs
       to. Tops, because both start where the control starts. */
    ".perch-field__row": {
      display: "flex",
      alignItems: "flex-start",
      gap: "2",
    },

    ".perch-field__row > :first-child": {
      flex: "1 1 auto",
      minWidth: "0",
    },

    /* `.inlineLabel()` puts the label beside the control, which is how a checkbox
       reads: the label is the thing being agreed to, not a heading over it. The help
       line below stays where it is, so nothing under the field moves. */
    '.perch-field[data-inline="true"]': {
      display: "grid",
      gridTemplateColumns: "auto 1fr",
      alignItems: "center",
      columnGap: "4",
    },

    '.perch-field[data-inline="true"] .perch-field__label': {
      order: "2",
      margin: "0",
    },

    /* A label beside its control is the thing being agreed to — "On call this week"
       — so it is set as running text. Uppercase micro-caps are for a heading over a
       field, and beside a checkbox they read as shouting. */
    '.perch-field[data-inline="true"] .perch-field__label-text': {
      fontSize: "control",
      fontWeight: "400",
      letterSpacing: "normal",
      textTransform: "none",
      color: "content",
    },

    '.perch-field[data-inline="true"] .perch-field__help': {
      /* After the label, not before it. `order` defaults to 0, so a help line left
         at 0 while the label asked for 2 was placed first — and, spanning both
         columns, it opened a new row that pushed the label under the control. */
      order: "3",
      gridColumn: "1 / -1",
    },

    /**
     * The third surface somebody writes into.
     *
     * The frame carries the focus ring because the input inside it draws none,
     * which is what lets the footer sit inside the same border.
     *
     * Its ceiling is conditional: `field-sizing` grows the box during layout and
     * `max-height` stops that past the fold, so only the autosizing one is
     * capped — hence two rules rather than one.
     */
    /* ------------------------------------------------------------------ textarea */
    ".perch-textarea": {
      display: "flex",
      flexDirection: "column",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "md",
      background: "surface",
      transition: "border-color 120ms ease, box-shadow 120ms ease",
    },

    ".perch-textarea:focus-within": {
      borderColor: "accent",
      boxShadow: "focus-ring",
    },

    '.perch-textarea[data-state="draft"]': {
      borderColor: "accent",
      background: "accent-surface",
    },

    '.perch-textarea[data-invalid="true"]': {
      borderColor: "danger",
    },

    '.perch-textarea[data-readonly="true"]': {
      borderColor: "border",
      background: "surface-muted",
    },

    ".perch-textarea__input": {
      /* Stated rather than inherited from a flex parent that happens to stretch it:
         a textarea's own width is 20 columns, and that should not depend on the box
         it was put in. */
      width: "100%",
      minHeight: "96px",
      padding: "var(--perch-space-4) var(--perch-space-5)",
      border: "none",
      background: "none",
      color: "content",
      fontFamily: "sans",
      fontSize: "control",
      lineHeight: "1.5",
      resize: "vertical",
      outline: "none",
      textWrap: "pretty",
    },

    ".perch-textarea__input::placeholder": {
      color: "content-subtle",
    },

    '.perch-textarea[data-readonly="true"] .perch-textarea__input': {
      color: "content-secondary",
      resize: "none",
    },

    /* The browser sizes it during layout, so there is no measuring on keystroke
       and nothing to redo when a value arrives from the server. `rows` stays the
       floor, and where this is unsupported it is the whole answer. */
    '.perch-textarea__input[data-autosize="true"]': {
      fieldSizing: "content",
      maxHeight: "60vh",
    },

    ".perch-textarea__footer": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      padding: "var(--perch-space-3) var(--perch-space-5)",
      borderTop: "1px solid var(--perch-border)",
    },

    '.perch-textarea[data-state="draft"] .perch-textarea__footer': {
      borderTopColor: "accent-border",
    },

    '.perch-textarea[data-invalid="true"] .perch-textarea__footer': {
      borderTopColor: "danger-border",
      background: "danger-surface",
    },

    ".perch-textarea__status": {
      fontSize: "sm",
      fontWeight: "600",
      color: "accent",
    },

    ".perch-textarea__status--error": {
      color: "danger-content",
    },

    ".perch-textarea__status--muted": {
      fontWeight: "600",
      letterSpacing: "0.06em",
      textTransform: "uppercase",
      color: "content-muted",
    },

    ".perch-textarea__count": {
      marginLeft: "auto",
      fontFamily: "mono",
      fontSize: "sm",
      fontVariantNumeric: "tabular-nums",
      color: "content-muted",
    },

    ".perch-textarea__count--error": {
      color: "danger-content",
    },

    /**
     * The switch field, and the choice group that wears buttons.
     *
     * Two surfaces. `ChoiceGroup` draws the second from the same markup it draws
     * `.perch-radio` from, and no rule names both looks — which is what lets
     * them move without the dot look following.
     */
    /* -------------------------------------------------------------------- toggle

       Commits at 0 ms. The knob moves immediately and does not return unless the
       server refuses; the hairline under the row marks the round trip. */
    ".perch-toggle-row": {
      display: "flex",
      alignItems: "flex-start",
      gap: "6",
    },

    /* 24 px, not the design's 22: §2.5.8 target size. Centred because the knob used
       to fill the padding box exactly. */
    ".perch-toggle": {
      position: "relative",
      display: "flex",
      alignItems: "center",
      flex: "none",
      width: "36px",
      height: "24px",
      padding: "1",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "12px",
      background: "surface-skeleton-strong",
      cursor: "pointer",
      transition: "background 120ms ease, border-color 120ms ease",
    },

    ".perch-toggle:focus-visible": {
      outline: "none",
      boxShadow: "focus-ring",
      borderColor: "accent",
    },

    '.perch-toggle[data-state="checked"]': {
      background: "accent",
      borderColor: "accent",
    },

    '.perch-toggle[data-inflight="true"][data-state="checked"]': {
      background: "var(--perch-accent-track)",
      borderColor: "var(--perch-accent-track-border)",
    },

    ".perch-toggle[data-disabled], .perch-toggle:disabled": {
      cursor: "not-allowed",
      background: "surface-skeleton",
      borderColor: "border",
    },

    '.perch-toggle[data-disabled][data-state="checked"], .perch-toggle:disabled[data-state="checked"]':
      {
        background: "surface-skeleton",
        borderColor: "border",
      },

    ".perch-toggle__knob": {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      width: "16px",
      height: "16px",
      borderRadius: "50%",
      background: "surface",
      transition: "transform 140ms ease",
      willChange: "transform",
    },

    '.perch-toggle[data-state="checked"] .perch-toggle__knob': {
      transform: "translateX(14px)",
    },

    ".perch-toggle:disabled .perch-toggle__knob": {
      background: "surface-muted",
    },

    /* One of three signs, never the only one: the role says it and the knob's
       position shows it, both of which survive a reader who cannot see colour. */
    '.perch-toggle[data-on-color="success"][data-state="checked"]': {
      borderColor: "success-content",
      background: "success-content",
    },

    '.perch-toggle[data-on-color="danger"][data-state="checked"]': {
      borderColor: "danger",
      background: "danger",
    },

    /* The smallest mark the panel draws: ten pixels inside a sixteen-pixel knob.
       Nothing here places it — the knob is a centring box now, and a drawing that
       brought its own would be a box inside a box the same size. */
    ".perch-toggle__icon": {
      fontSize: "xs",
      color: "content-secondary",
    },

    ".perch-toggle-text": {
      display: "flex",
      flexDirection: "column",
      gap: "1",
      minWidth: "0",
    },

    ".perch-toggle-text__label": {
      display: "flex",
      alignItems: "baseline",
      gap: "4",
      fontSize: "control",
      fontWeight: "500",
      color: "content",
    },

    '.perch-toggle-row[data-disabled="true"] .perch-toggle-text__label': {
      color: "content-muted",
    },

    ".perch-toggle-text__help": {
      fontSize: "base",
      color: "content-muted",
      textWrap: "pretty",
    },

    '.perch-toggle-text__help[data-error="true"]': {
      color: "danger-content",
    },

    /* --------------------------------------------------------- toggle buttons */
    /*
     * A radio group wearing buttons: the same native inputs, taken out of sight
     * rather than out of the tab order, with the label beside each one drawn as the
     * thing the reader presses.
     */
    /*
     * Stacked, one column as wide as the longest choice, so the buttons share a
     * width without taking the whole field: three widths in a column read as an
     * accident rather than as a set, and three full-width bars are a lot of weight
     * for a word each.
     */
    ".perch-toggles": {
      display: "grid",
      gridTemplateColumns: "max-content",
      gap: "3",
      minWidth: "0",
    },

    /* Sharing an edge means standing in a row, whatever was said about inline. */
    '.perch-toggles[data-inline="true"], .perch-toggles[data-grouped="true"]': {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
    },

    '.perch-toggles[data-grouped="true"]': {
      gap: "0",
      /* One block or nothing. Wrapped, the joined edges pull the rows sideways and
         only the first and last are rounded — three overlapping strips where a
         segmented control was. Too narrow to fit, it scrolls as one. */
      flexWrap: "nowrap",
      maxWidth: "100%",
      overflowX: "auto",
    },

    ".perch-toggles__option": {
      display: "flex",
      minWidth: "0",
    },

    /* Out of sight, not out of the layout: `display: none` would take the input
       out of the tab order, and the arrow keys with it. */
    ".perch-toggles__input": {
      position: "absolute",
      width: "1px",
      height: "1px",
      margin: "-1px",
      padding: "0",
      overflow: "hidden",
      clipPath: "inset(50%)",
      whiteSpace: "nowrap",
    },

    ".perch-toggles__label": {
      /* Fills the option it stands in: the column's width when they are stacked,
         and its own words when they are in a row. */
      flex: "1 1 auto",
      display: "inline-flex",
      alignItems: "center",
      /* Centred, because stacked they are as wide as the field. */
      justifyContent: "center",
      height: "control-height",
      padding: "0 var(--perch-space-5)",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "md",
      background: "surface",
      color: "content-secondary",
      fontSize: "control",
      whiteSpace: "nowrap",
      cursor: "pointer",
      transition: "border-color 120ms ease, background 120ms ease, color 120ms ease",
    },

    ".perch-toggles__input:not(:disabled) + .perch-toggles__label:hover": {
      borderColor: "border-hover",
      background: "surface-raised",
      color: "content",
    },

    ".perch-toggles__input:checked + .perch-toggles__label": {
      borderColor: "accent",
      background: "accent-surface",
      color: "accent",
    },

    /* The ring is on the label, because the input it belongs to cannot be seen. */
    ".perch-toggles__input:focus-visible + .perch-toggles__label": {
      borderColor: "accent",
      boxShadow: "focus-ring",
    },

    ".perch-toggles__input:disabled + .perch-toggles__label": {
      borderColor: "border",
      background: "surface-muted",
      color: "content-subtle",
      cursor: "not-allowed",
    },

    /*
     * Joined into one block: the edges between two buttons are one line rather than
     * two, and only the ends of the row are rounded.
     */
    '.perch-toggles[data-grouped="true"] .perch-toggles__option': {
      flex: "none",
    },

    '.perch-toggles[data-grouped="true"] .perch-toggles__option + .perch-toggles__option':
      {
        marginLeft: "-1px",
      },

    '.perch-toggles[data-grouped="true"] .perch-toggles__label': {
      borderRadius: "0",
    },

    '.perch-toggles[data-grouped="true"] .perch-toggles__option:first-child .perch-toggles__label':
      {
        borderStartStartRadius: "md",
        borderEndStartRadius: "var(--perch-radius)",
      },

    '.perch-toggles[data-grouped="true"] .perch-toggles__option:last-child .perch-toggles__label':
      {
        borderStartEndRadius: "var(--perch-radius)",
        borderEndEndRadius: "md",
      },

    /* The chosen one draws both of its edges, so its border is not half covered by
       the neighbour it shares one with. */
    '.perch-toggles[data-grouped="true"] .perch-toggles__input:checked + .perch-toggles__label':
      {
        position: "relative",
        zIndex: "1",
      },

    ".perch-toggles__empty": {
      display: "inline-flex",
      alignItems: "center",
      height: "control-height",
      color: "content-subtle",
      fontSize: "control",
    },

    /**
     * The same choice group, wearing a dot.
     *
     * `ChoiceGroup` draws this and `.perch-toggles` from one markup with two
     * class tables, so the pair above and this are one component seen twice.
     * What differs is where the reader aims: there the label is the button, and
     * here it is a dot beside it with the real input laid over it at nil
     * opacity, which is why focus is drawn on the dot and not on the input.
     */
    ".perch-radio": {
      display: "flex",
      flexDirection: "column",
      gap: "3",
      minHeight: "control-height",
      justifyContent: "center",
    },

    '.perch-radio[data-inline="true"]': {
      flexDirection: "row",
      flexWrap: "wrap",
      columnGap: "6",
      alignItems: "center",
      /* The block above centres along the main axis to sit a lone column of options
         against a control-height row. Turned sideways that same rule centres the
         options across the page, which is where they were found. */
      justifyContent: "flex-start",
    },

    ".perch-radio__option": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      position: "relative",
    },

    ".perch-radio__input": {
      position: "absolute",
      width: "18px",
      height: "18px",
      margin: "0",
      opacity: "0",
      cursor: "pointer",
    },

    ".perch-radio__input:disabled": {
      cursor: "not-allowed",
    },

    ".perch-radio__dot": {
      display: "inline-flex",
      width: "18px",
      height: "18px",
      flex: "none",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "999px",
      background: "surface",
    },

    ".perch-radio__input:checked + .perch-radio__dot": {
      borderColor: "accent",
      borderWidth: "5px",
    },

    /* The ring follows the invisible input, so focus lands where the reader sees the
       dot rather than nowhere at all. */
    ".perch-radio__input:focus-visible + .perch-radio__dot": {
      outline: "2px solid var(--perch-accent)",
      outlineOffset: "2px",
    },

    ".perch-radio__input:disabled + .perch-radio__dot": {
      borderColor: "border",
      background: "surface-muted",
    },

    ".perch-radio__label": {
      color: "content",
      fontSize: "control",
      cursor: "pointer",
    },

    ".perch-radio__input:disabled ~ .perch-radio__label": {
      color: "content-muted",
      cursor: "not-allowed",
    },

    ".perch-radio__empty": {
      color: "content-subtle",
      fontSize: "control",
    },

    /**
     * The table, its cells and everything drawn inside one.
     *
     * The largest surface by some way, and it moves whole. Splitting one is the
     * mistake the modal taught: half a surface in each sheet means every rule
     * that reaches across the seam is decided by cascade origin rather than by
     * what it carries, and nothing says so.
     *
     * Last in this object, as it was last in the sheet it came from. Three of
     * its rules tie a control rule on specificity — a cell quieting the frame
     * the control draws — and a tie is settled by which is written later, so the
     * order of these two surfaces is load-bearing and not a matter of reading.
     */
    /* Every native control the panel draws, given the one look the rest has.
       The select left is a table cell's: a filter and the page size open the
       Radix list a form's field does, because the platform's menu is drawn
       where no stylesheet reaches. A cell stays native, because a Radix select
       is a component with state and context, and a cell is a render function. */
    /* A control that already carries its own frame is left alone. A select filter
       is one: it carries the class, so the control's own rules frame it, size it
       and grey it out, and this rule would undo all three. */
    '.perch-list__search select:not(.perch-control), .perch-list__search input:not([type="checkbox"]):not([type="radio"]):not(.perch-control):not(.perch-control__input), .perch-table__cell select':
      {
        height: "control-height",
        padding: "0 var(--perch-space-5)",
        border: "1px solid var(--perch-border-strong)",
        borderRadius: "md",
        backgroundColor: "surface",
        color: "content",
        fontFamily: "sans",
        fontSize: "control",
      },

    ".perch-list__search select:not(.perch-control):hover, .perch-table__cell select:hover":
      {
        borderColor: "border-hover",
      },

    /* The same ring every other control answers focus with. A browser's own outline
       is a different shape on every platform, which is the inconsistency this rule
       exists to remove. */
    ".perch-list__search select:not(.perch-control):focus-visible, .perch-list__search input:not(.perch-control):not(.perch-control__input):focus-visible, .perch-table__cell select:focus-visible":
      {
        outline: "none",
        borderColor: "accent",
        boxShadow: "focus-ring",
      },

    /* A select may hold nothing but options, so the mark that says it opens a
       list sits over a wrapper rather than inside the control. */
    ".perch-picker": {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      minWidth: "0",
    },

    ".perch-picker > select": {
      appearance: "none",
      width: "100%",
      paddingRight: "8",
    },

    ".perch-picker > svg": {
      position: "absolute",
      right: "4",
      /* The control underneath takes the click: the mark is decoration, and a
         reader aiming at it means to open the list. */
      pointerEvents: "none",
      /* Named, not inherited: a mark inherits from its wrapper rather than from the
         control beside it, which gave one shape three weights on one screen. */
      color: "content-muted",
    },

    /* A real input, kept in the accessibility tree and driven by the platform.
       Taken out of sight rather than out of the layout: `display: none` would
       remove it from the tab order along with everything else. */
    ".perch-checkbox": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      minHeight: "control-height",
      position: "relative",
    },

    ".perch-checkbox__input": {
      position: "absolute",
      width: "20px",
      height: "20px",
      margin: "0",
      opacity: "0",
      cursor: "pointer",
    },

    ".perch-checkbox__input:disabled": {
      cursor: "not-allowed",
    },

    ".perch-checkbox__box": {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: "20px",
      height: "20px",
      flex: "none",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "sm",
      background: "surface",
      color: "content-inverse",
      fontSize: "sm",
      lineHeight: "1",
    },

    ".perch-checkbox__input:checked + .perch-checkbox__box": {
      borderColor: "accent",
      background: "accent",
    },

    /* The ring follows the invisible input, so the focus lands where the reader
       sees the box rather than nowhere at all. */
    ".perch-checkbox__input:focus-visible + .perch-checkbox__box": {
      outline: "2px solid var(--perch-accent)",
      outlineOffset: "2px",
    },

    ".perch-checkbox__input:disabled + .perch-checkbox__box": {
      borderColor: "border",
      background: "surface-muted",
      color: "content-muted",
    },

    /* ------------------------------------------------------------------- view */
    /* The rows of a relation, read. Stacked rather than tabulated: a row here
       holds a handful of labelled values, not a line of columns. */
    ".perch-rows": {
      display: "flex",
      flexDirection: "column",
      gap: "3",
    },

    ".perch-rows__title": {
      margin: "0",
      fontSize: "sm",
      fontWeight: "600",
      letterSpacing: "0.07em",
      textTransform: "uppercase",
      color: "content-muted",
    },

    ".perch-rows__row": {
      padding: "4",
      border: "1px solid var(--perch-border)",
      borderRadius: "md",
    },

    /* Said, not left blank: an empty box reads as a page that failed to load. */
    ".perch-rows__empty": {
      margin: "0",
      color: "content-secondary",
      fontSize: "control",
    },

    /* ------------------------------------------------------------ table cells */
    ".perch-cell__images": {
      display: "inline-flex",
      alignItems: "center",
      gap: "2",
    },

    /* Overlapping, which is how a row shows a group in the width of one and a bit. */
    '.perch-cell__images[data-stacked="true"]': {
      gap: "0",
    },

    '.perch-cell__images[data-stacked="true"] > * + *': {
      marginLeft: "-10px",
    },

    ".perch-cell__image": {
      flex: "none",
      border: "1px solid var(--perch-border)",
      borderRadius: "sm",
      background: "surface-muted",
      objectFit: "cover",
    },

    '.perch-cell__image[data-circular="true"]': {
      borderRadius: "50%",
    },

    /* A face, a name and the line under it, drawn as one column — a reader scans
       them as one thing, and three headings is what nobody deciding looks like. */
    ".perch-cell__identity": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      minWidth: "0",
    },

    ".perch-cell__face": {
      flex: "none",
      border: "1px solid var(--perch-border)",
      background: "surface-muted",
      borderRadius: "sm",
      objectFit: "cover",
    },

    '.perch-cell__face[data-circular="true"]': {
      borderRadius: "50%",
    },

    /* Initials where there is no picture, so the column keeps one width down its
       whole length rather than going ragged wherever a face is missing. */
    ".perch-cell__face--empty": {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      color: "content-muted",
      fontSize: "sm",
      fontWeight: "500",
      letterSpacing: "0.02em",
    },

    ".perch-cell__named": {
      display: "flex",
      flexDirection: "column",
      minWidth: "0",
    },

    /* Both lines cut rather than wrap: a row that grows a line because one address
       is long is a row that moves everything under it. */
    ".perch-cell__name, .perch-cell__under": {
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    },

    ".perch-cell__under": {
      color: "content-muted",
      fontSize: "sm",
    },

    /* A number drawn as a length, with the number kept beside it.

       The bar answers "which of these is short" without being read; the digits
       answer "how short" for the reader who came for one row. */
    ".perch-cell__gauge": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      minWidth: "0",
    },

    ".perch-cell__gauge-track": {
      flex: "1 1 auto",
      minWidth: "3rem",
      maxWidth: "8rem",
      blockSize: "6px",
      borderRadius: "999px",
      backgroundColor: "surface-sunken",
      overflow: "hidden",
    },

    ".perch-cell__gauge-fill": {
      display: "block",
      blockSize: "100%",
      borderRadius: "inherit",
      backgroundColor: "accent",
    },

    /* Lined up on the digit rather than on the glyph, so a column of numbers reads
       down as a column rather than as a ragged edge. */
    ".perch-cell__gauge-value": {
      flex: "none",
      color: "content-secondary",
      fontSize: "sm",
      fontVariantNumeric: "tabular-nums",
    },

    /* The ones there was no room for, counted. A stack keeps its own edge visible
       against the image it overlaps. */
    ".perch-cell__more": {
      display: "inline-flex",
      flex: "none",
      alignItems: "center",
      justifyContent: "center",
      border: "1px solid var(--perch-border)",
      borderRadius: "50%",
      background: "surface-sunken",
      color: "content-secondary",
      fontSize: "sm",
      fontVariantNumeric: "tabular-nums",
    },

    '.perch-cell__images[data-stacked="true"] .perch-cell__image, .perch-cell__images[data-stacked="true"] .perch-cell__more':
      {
        boxShadow: "0 0 0 2px var(--perch-surface)",
      },

    /* A switch in a cell, smaller than the form's. The input is real, taken out
       of sight rather than out of the tab order. */
    ".perch-cell__toggle, .perch-cell__tick": {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      // A box with no words in it sits on its bottom edge otherwise, which put
      // every switch above the middle of its row.
      verticalAlign: "middle",
    },

    '.perch-cell__toggle[data-pending="true"], .perch-cell__tick[data-pending="true"]':
      {
        opacity: "0.6",
      },

    ".perch-cell__toggle-input": {
      /* WCAG's pointer target, which for a switch is the switch. */
      width: "34px",
      height: "24px",
      margin: "0",
      borderRadius: "999px",
      appearance: "none",
      background: "surface-sunken",
      border: "1px solid var(--perch-border-strong)",
      cursor: "pointer",
      transition: "background 120ms ease, border-color 120ms ease",
    },

    ".perch-cell__toggle-input::after": {
      content: '""',
      position: "absolute",
      top: "50%",
      left: "4px",
      width: "14px",
      height: "14px",
      borderRadius: "50%",
      background: "surface",
      boxShadow: "popover",
      transform: "translateY(-50%)",
      transition: "left 120ms ease",
    },

    ".perch-cell__toggle-input:checked": {
      borderColor: "accent",
      background: "accent",
    },

    ".perch-cell__toggle-input:checked::after": {
      left: "16px",
    },

    ".perch-cell__toggle-input:disabled": {
      cursor: "not-allowed",
      opacity: "0.7",
    },

    ".perch-cell__toggle-input:focus-visible, .perch-cell__tick-input:focus-visible": {
      outline: "none",
      boxShadow: "focus-ring",
    },
    ".perch-cell__tick-input": {
      width: "24px",
      height: "24px",
      margin: "0",
      border: "1px solid var(--perch-border-strong)",
      borderRadius: "sm",
      appearance: "none",
      background: "surface",
      cursor: "pointer",
    },

    ".perch-cell__tick-input:checked": {
      borderColor: "accent",
      background: "accent-surface",
    },

    ".perch-cell__tick-input:disabled": {
      cursor: "not-allowed",
      opacity: "0.7",
    },
    ".perch-cell__tick .perch-cell__mark": {
      position: "absolute",
      left: "0",
      width: "24px",
      color: "accent",
      fontSize: "control",
      lineHeight: "24px",
      textAlign: "center",
      pointerEvents: "none",
    },

    /* A line of text in a cell: the panel's own control, narrower, and never wider
       than the column it sits in. */
    ".perch-cell__line": {
      width: "100%",
      minWidth: "0",
      height: "control-height-sm",
      fontSize: "base",
    },

    '.perch-cell__line[data-pending="true"]': {
      opacity: "0.6",
    },
    ".perch-cell__choice": {
      width: "100%",
      minWidth: "0",
      height: "control-height-sm",
      fontSize: "base",
    },

    '.perch-cell__choice[data-pending="true"]': {
      opacity: "0.6",
    },

    /* A cell at rest is the value it holds: an editable column framing every row
       read as nine controls in a table of three people. The border keeps its 1px
       and loses only its colour, so nothing moves when it comes back.

       Only the resting state. `.perch-control:hover` carries two `:not()` clauses
       and outranks anything a cell can say, so repeating it here would never be
       reached; `:focus-within` ties on specificity, which is why focus is
       restated below rather than inherited and why this surface is declared
       after the control's. */
    ".perch-table__cell .perch-cell__line, .perch-table__cell .perch-cell__choice": {
      height: "auto",
      paddingBlock: "0",
      borderColor: "transparent",
      /* `background-color`, never the shorthand. The chevron is a drawn shape now
         rather than an image on this element, so the shorthand no longer erases it
         — but a control quieting its ground has no business clearing every layer
         under it, and the rule that once did erased the mark for a whole release. */
      backgroundColor: "transparent",
      lineHeight: "inherit",
      paddingInline: "4",
    },

    /* Pulled left by its own padding so the value lines up with the plain text
       beside it, and widened by as much so the frame reaches back out. On the
       wrapper for a choice, not the control: the mark is positioned against the
       wrapper, and pulling the select alone left the chevron a padding inside
       the edge it sits against. */
    ".perch-table__cell .perch-cell__line, .perch-table__cell .perch-picker": {
      marginInline: "calc(-1 * (var(--perch-space-4) + 1px))",
      width: "calc(100% + 2 * (var(--perch-space-4) + 1px))",
    },

    /* The chevron's room, given back: `padding-inline` above is one value for
       both sides, and on a select the right one is where the arrow stands. */
    ".perch-table__cell .perch-cell__choice, .perch-table__cell select": {
      paddingRight: "8",
    },

    /* Focus is not a hint that something can be reached, it is the mark of where
       the reader already is, so it keeps the full frame the rest of the panel uses.
       Restated because the quieting rule above outranks the shared one by order. */
    ".perch-table__cell .perch-cell__line:focus-within, .perch-table__cell .perch-cell__choice:focus-within":
      {
        borderColor: "accent",
        backgroundColor: "surface",
        boxShadow: "focus-ring",
        outline: "none",
      },

    /* A pending write still has to be visible as one, and opacity alone on an
       unframed value is easy to miss. */
    '.perch-table__cell .perch-cell__line[data-pending="true"], .perch-table__cell .perch-cell__choice[data-pending="true"]':
      {
        borderColor: "border",
      },

    /* The browser's own select, given the same quiet. The chevron stays, or a
       column of choices at rest reads as text; `background-color` rather than the
       shorthand, so it survives. */
    /* `min-width` because a select is a control a table may squeeze: at a
       percentage width its least width counts as nothing when the table sizes
       its columns, and a full table cut "Member" to "Mer" beside its chevron.
       Its own width is the longest choice it holds, and that is the floor. */
    ".perch-table__cell select": {
      minWidth: "max-content",
      height: "auto",
      paddingBlock: "0",
      borderColor: "transparent",
      backgroundColor: "transparent",
      lineHeight: "inherit",
    },

    ".perch-table__cell select:focus-visible": {
      backgroundColor: "surface",
    },

    ".perch-cell__colour": {
      display: "inline-flex",
      alignItems: "center",
      gap: "3",
    },

    ".perch-cell__swatch": {
      flex: "none",
      width: "14px",
      height: "14px",
      border: "1px solid var(--perch-border)",
      borderRadius: "sm",
    },

    ".perch-cell__code": {
      fontFamily: "mono",
      fontSize: "base",
    },

    ".perch-cell__copy": {
      /* Centred the way the other two marks are, rather than left in flow: an
         inline SVG sits on a baseline, which put the mark 3px high in a 24px
         button — measured, not guessed. */
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      /* WCAG's pointer target, the floor every other control here keeps. */
      minWidth: "24px",
      minHeight: "24px",
      padding: "0",
      border: "0",
      background: "none",
      color: "content-muted",
      lineHeight: "1",
      cursor: "pointer",
    },

    ".perch-cell__copy:hover": {
      color: "content",
    },

    /* Said on the button itself, because a cell renderer has no state to say it
       with — and taken off again by the timer that put it there. */
    '.perch-cell__copy[data-copied="true"]': {
      color: "accent",
    },

    ".perch-cell__copy-mark": {
      width: "13px",
      height: "13px",
    },

    ".perch-table": {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: "base",
      color: "content",
    },

    /* Quieter than the rows it names: a step smaller, on a tinted band, under
       the same rule that divides the container from the page. The strong edge
       a control owes its surface is a ruled line across a table. */
    ".perch-table__head": {
      padding: "var(--perch-space-5) var(--perch-space-6)",
      textAlign: "left",
      verticalAlign: "middle",
      fontSize: "sm",
      fontWeight: "500",
      color: "content-muted",
      background: "surface-muted",
      borderBottom: "1px solid var(--perch-border)",
      whiteSpace: "nowrap",
    },

    /* A row wider than the window, stacked: each cell carries the heading the
       hidden header row can no longer give it.

       Every rule here undoes one of the table's own at the same specificity, so
       order alone decides. The engine gathers conditional rules after plain ones
       and emits these in the order written — measured, and held by
       `emitted-order.test.ts`, because a release that changed it would take this
       layout apart with nothing failing. */
    ".perch-table, .perch-table tbody, .perch-table tr, .perch-table__cell": {
      _narrow: {
        display: "block",
      },
    },

    /* Off the page rather than `display: none`: the headings are what a screen
       reader announces each cell by, and removing them would take that away from
       the readers who depend on it most. */
    ".perch-table thead": {
      _narrow: {
        position: "absolute",
        width: "1px",
        height: "1px",
        overflow: "hidden",
        clipPath: "inset(50%)",
        whiteSpace: "nowrap",
      },
    },

    ".perch-table tr": {
      _narrow: {
        marginBottom: "5",
        border: "1px solid var(--perch-border)",
        borderRadius: "md",
        background: "surface",
      },
    },

    /* Dense on purpose: the operator who reads 200 rows a day comes ahead of the
       developer who reads one screenshot. */
    ".perch-table__cell": {
      padding: "var(--perch-space-5) var(--perch-space-6)",
      borderBottom: "1px solid var(--perch-border-subtle)",
      /* Middle, so a cell of one line lines up with the avatar, the badge or
         the menu beside it; a row of one tall cell no longer leaves the rest
         hanging from its top edge. */
      verticalAlign: "middle",
      /* Stacked, the cell is a row of its own, which is why the padding and the
         border above are restated rather than inherited. Centred for the same
         reason as middle above: on a baseline, an avatar's baseline is its
         bottom edge, and the label sat level with the foot of the picture
         rather than beside the name. */
      _narrow: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "4",
        padding: "var(--perch-space-3) var(--perch-space-4)",
        borderBottom: "1px solid var(--perch-border-subtle)",
        textAlign: "right",
      },
    },

    ".perch-table__cell:last-child": {
      _narrow: {
        borderBottom: "none",
      },
    },
    ".perch-table__cell::before": {
      _narrow: {
        content: "attr(data-label)",
        flex: "0 0 auto",
        marginRight: "auto",
        textAlign: "left",
        fontSize: "sm",
        fontWeight: "600",
        color: "content-muted",
      },
    },

    /* Except the two that are not a value: a tick and a row's own controls read
       as themselves, and a label beside them would name a column nobody asked
       about. */
    ".perch-table__actions::before, .perch-table__pick::before": {
      _narrow: {
        content: "none",
      },
    },

    /* A button rather than a click handler on the header, so the keyboard reaches
       it. It carries no chrome of its own. */
    ".perch-table__sort": {
      display: "inline-flex",
      gap: "3",
      alignItems: "center",
      padding: "0",
      background: "none",
      border: "0",
      font: "inherit",
      color: "inherit",
      cursor: "pointer",
    },

    ".perch-table__sort:hover": {
      color: "content",
    },

    /* Quieter than the heading at rest, so twelve sortable headers do not
       shout at once, and still 3:1 on the header band: the mark is the only
       thing on the screen saying the header can be clicked. Dimmed by opacity
       it came out near 2:1. The sorted one takes the accent. */
    ".perch-table__sort-mark": {
      display: "inline-flex",
      color: "content-subtle",
    },

    ".perch-table__sort:hover .perch-table__sort-mark, .perch-table__sort:focus-visible .perch-table__sort-mark":
      {
        color: "content-secondary",
      },

    '.perch-table__sort-mark[data-active="true"]': {
      color: "accent",
    },

    ".perch-table__empty": {
      padding: "7",
      textAlign: "center",
      color: "content-muted",
    },

    ".perch-table__empty p": {
      margin: "0",
    },

    /* Over the words rather than beside them, and centred by its own margins: the
       box above centres what it holds with `text-align`, which places inline
       content and does nothing at all to a block. The character it used to hold was
       inline; the drawing is not. */
    ".perch-table__empty-icon": {
      margin: "0 auto var(--perch-space-3)",
      fontSize: "2xl",
    },

    /* Named twice to outweigh the rule above rather than shouted over with
       `!important`, which the next rule here would have to fight again. */
    ".perch-table__empty .perch-table__empty-heading": {
      marginBottom: "2",
      color: "content",
      fontWeight: "600",
    },

    '.perch-cell__icon[data-on="true"]': {
      color: "accent",
    },

    '.perch-cell__icon[data-on="false"]': {
      color: "content-muted",
    },

    /* Development only: a column type with no registered renderer. */
    ".perch-table__unknown": {
      color: "danger-content",
      fontFamily: "mono",
    },

    /* The pairing is `flex` with a control-height minimum, which is right in a
       form row and too tall in a table row. */
    ".perch-table__pick .perch-checkbox": {
      display: "inline-flex",
      minHeight: "0",
    },

    /* As narrow as the control it holds, so the row of data is not pushed across
       the page by a column that carries one checkbox. */
    ".perch-table__pick": {
      width: "1%",
      whiteSpace: "nowrap",
    },

    '.perch-table tr[data-picked="true"]': {
      background: "accent-surface",
    },

    /* Where the eye is along a row of twelve columns. Wide only: stacked, a
       row is a card, and a card has no neighbour to be told apart from. */
    '.perch-table tbody tr:not([data-picked="true"]):not(.perch-table__group):hover': {
      _wide: {
        background: "surface-muted",
      },
    },

    /* The container draws the edge under the last row, so the row's own rule
       would be a second line one pixel above it. */
    ".perch-table tbody tr:last-child > .perch-table__cell": {
      _wide: {
        borderBottom: "none",
      },
    },

    /* Two actions in a cell run together into one word, because nothing between an
       anchor and a button is whitespace. Spaced with a margin rather than by making
       the cell a flex container: `display: flex` takes a `<td>` out of the table's
       box model, and its borders stop lining up with the row it is in. */
    ".perch-table__actions": {
      textAlign: "right",
      whiteSpace: "nowrap",
    },

    ".perch-table__actions > * + *": {
      marginLeft: "6",
    },

    /* A group inside the row menu: a heading, then its items, then a hairline
       under it so the eye can see where one ends. Not a nested menu — a dropdown
       opening out of a dropdown is a shape a pointer loses and a keyboard cannot
       follow. */
    ".perch-table__action-group": {
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch",
      gap: "1",
      paddingBottom: "2",
      borderBottom: "1px solid var(--perch-border-subtle)",
    },

    ".perch-table__action-group:last-child": {
      paddingBottom: "0",
      borderBottom: "0",
    },

    ".perch-table__action-group-label": {
      display: "flex",
      alignItems: "center",
      gap: "2",
      margin: "0",
      padding: "var(--perch-space-2) var(--perch-space-3) 0",
      color: "content-muted",
      fontSize: "sm",
      fontWeight: "600",
    },

    ".perch-table__action": {
      color: "accent",
      textDecoration: "none",
    },

    ".perch-table__action:hover": {
      textDecoration: "underline",
    },

    /* A run action is a button; it has to look like the links beside it rather
       than like a form control dropped into a row. */
    "button.perch-table__action": {
      padding: "0",
      border: "0",
      background: "none",
      font: "inherit",
      cursor: "pointer",
    },

    ".perch-table__action--danger": {
      color: "danger",
    },

    "button.perch-table__action:disabled": {
      color: "content-subtle",
      cursor: "not-allowed",
    },

    /* Which edge a column's values sit against.
       Logical properties, not left and right: a panel read right to left puts the
       start of a line on the other side, and a column of numbers pinned to the
       left there is pinned to the wrong end of the row. */
    /* A group's header. Set apart above its rows, and the whole row is one cell
       so the name is not pushed into a column's width. */
    ".perch-table__group-head": {
      padding: "0",
      textAlign: "start",
      fontWeight: "500",
      backgroundColor: "surface-sunken",
      borderBottom: "1px solid var(--perch-border)",
    },

    /* The control is the cell: a header a reader can only reach by clicking a
       triangle is a header a keyboard cannot reach at all. */
    ".perch-table__group-toggle": {
      display: "flex",
      alignItems: "center",
      gap: "4",
      width: "100%",
      padding: "var(--perch-space-3) var(--perch-space-5)",
      border: "0",
      background: "none",
      color: "content",
      font: "inherit",
      textAlign: "start",
      cursor: "pointer",
    },

    ".perch-table__group-toggle:hover": {
      backgroundColor: "surface-muted",
    },

    ".perch-table__group-mark": {
      color: "content-muted",
      fontSize: "xs",
    },

    ".perch-table__group-size": {
      color: "content-muted",
      fontSize: "xs",
      fontVariantNumeric: "tabular-nums",
    },

    /* The footer, which is about every row a filter left rather than about the
       twenty-five on screen. Set apart by a rule above it and a quieter ground,
       because a reader scanning down the rows should be able to tell where the
       rows stop. */
    ".perch-table__foot .perch-table__cell": {
      borderTop: "1px solid var(--perch-border-strong)",
      borderBottom: "none",
      backgroundColor: "surface-sunken",
      whiteSpace: "nowrap",
      /* Stacked, a footer row is a card like the rows above it, holding only
         the columns that have something to say: every cell of a column with no
         total had become an empty strip of its own, ruled top and bottom. */
      _narrow: {
        borderTop: "none",
        borderBottom: "none",
        backgroundColor: "transparent",
      },
    },

    ".perch-table__foot": {
      _narrow: {
        display: "block",
      },
    },

    ".perch-table__foot tr": {
      _narrow: {
        background: "surface-sunken",
      },
    },

    ".perch-table__foot .perch-table__cell:empty": {
      _narrow: {
        display: "none",
      },
    },

    /* The name sits above the number rather than beside it: a footer beside a
       narrow column of amounts has no room for both on one line, and wrapping
       mid-label is worse than stacking. */
    ".perch-table__summary-name": {
      display: "block",
      fontSize: "xs",
      color: "content-muted",
    },

    ".perch-table__summary-value": {
      display: "block",
      fontVariantNumeric: "tabular-nums",
      color: "content",
    },

    ".perch-table__head--start, .perch-table__cell--start": {
      textAlign: "start",
    },

    ".perch-table__head--center, .perch-table__cell--center": {
      textAlign: "center",
    },

    ".perch-table__head--end, .perch-table__cell--end": {
      textAlign: "end",
    },

    ".perch-table__head--wide-only, .perch-table__cell--wide-only": {
      _narrow: {
        display: "none",
      },
    },

    /* Words a column shows where the row holds nothing.
       Dimmed, and readable: it is a fact about the row rather than decoration, so
       unlike the dash it is not hidden from a screen reader. */
    ".perch-cell__placeholder": {
      color: "content-muted",
    },
  },

  theme: {
    extend: {
      /**
       * The one animation the panel declares, for a panel sliding in from the
       * side. It lived in the hand-written sheet and was deleted with it: a
       * `@keyframes` carries no selector, so every tool in the migration read
       * past it, and `modal-styles.test.ts` is what noticed — an animation
       * naming keyframes that do not exist does nothing, and looks exactly
       * like one that works.
       */
      keyframes: {
        "perch-slide-in": {
          from: { transform: "translateX(100%)" },
          to: { transform: "translateX(0)" },
        },
      },

      /**
       * Every token points at the property above it.
       *
       * So a recipe asking for `colors.accent` emits
       * `var(--perch-colors-accent)`, which reads `var(--perch-accent)`, which
       * is what a theme redefines. One indirection, and the published contract
       * untouched.
       */
      /**
       * Every token points at the public property above it, so a recipe asking
       * for `colors.surface` reaches `var(--perch-surface)` — what a theme
       * redefines. One indirection, the published contract untouched.
       *
       * Only what a recipe reads is declared: Panda emits an alias for each,
       * and this package refuses a custom property nothing reads.
       */
      tokens: {
        colors: {
          accent: { value: "var(--perch-accent)" },
          "accent-hover": { value: "var(--perch-accent-hover)" },
          "accent-border": { value: "var(--perch-accent-border)" },
          "accent-surface": { value: "var(--perch-accent-surface)" },
          border: { value: "var(--perch-border)" },
          "border-hover": { value: "var(--perch-border-hover)" },
          "border-strong": { value: "var(--perch-border-strong)" },
          content: { value: "var(--perch-content)" },
          "content-inverse": { value: "var(--perch-content-inverse)" },
          "content-subtle": { value: "var(--perch-content-subtle)" },
          danger: { value: "var(--perch-danger)" },
          "overlay-scrim": { value: "var(--perch-overlay-scrim)" },
          "pending-border": { value: "var(--perch-pending-border)" },
          "pending-surface": { value: "var(--perch-pending-surface)" },
          "danger-border": { value: "var(--perch-danger-border)" },
          "surface-muted": { value: "var(--perch-surface-muted)" },
          "surface-raised": { value: "var(--perch-surface-raised)" },
          "surface-skeleton-strong": { value: "var(--perch-surface-skeleton-strong)" },
          "content-muted": { value: "var(--perch-content-muted)" },
          "content-secondary": { value: "var(--perch-content-secondary)" },
          "danger-content": { value: "var(--perch-danger-content)" },
          "danger-surface": { value: "var(--perch-danger-surface)" },
          surface: { value: "var(--perch-surface)" },
          "surface-skeleton": { value: "var(--perch-surface-skeleton)" },
          "surface-sunken": { value: "var(--perch-surface-sunken)" },
          "success-content": { value: "var(--perch-success-content)" },
          "success-surface": { value: "var(--perch-success-surface)" },
          "warning-content": { value: "var(--perch-warning-content)" },
          "warning-surface": { value: "var(--perch-warning-surface)" },
        },
        fonts: {
          sans: { value: "var(--perch-font-sans)" },
          mono: { value: "var(--perch-font-mono)" },
        },
        sizes: {
          "control-height": { value: "var(--perch-control-height)" },
          "help-line": { value: "var(--perch-help-line-height)" },
          "control-height-sm": { value: "var(--perch-control-height-sm)" },
        },
        fontSizes: {
          xs: { value: "var(--perch-text-xs)" },
          base: { value: "var(--perch-text-base)" },
          control: { value: "var(--perch-text-control)" },
          lg: { value: "var(--perch-text-lg)" },
          xl: { value: "var(--perch-text-xl)" },
          sm: { value: "var(--perch-text-sm)" },
          "2xl": { value: "var(--perch-text-2xl)" },
        },
        radii: {
          sm: { value: "var(--perch-radius-sm)" },
          md: { value: "var(--perch-radius)" },
          lg: { value: "var(--perch-radius-lg)" },
        },
        shadows: {
          "focus-ring": { value: "var(--perch-focus-ring)" },
          dragging: { value: "var(--perch-shadow-dragging)" },
          overlay: { value: "var(--perch-shadow-overlay)" },
          panel: { value: "var(--perch-shadow-panel)" },
          popover: { value: "var(--perch-shadow-popover)" },
          raised: { value: "var(--perch-shadow-raised)" },
        },
        spacing: {
          1: { value: "var(--perch-space-1)" },
          2: { value: "var(--perch-space-2)" },
          6: { value: "var(--perch-space-6)" },
          8: { value: "var(--perch-space-8)" },
          9: { value: "var(--perch-space-9)" },
          3: { value: "var(--perch-space-3)" },
          4: { value: "var(--perch-space-4)" },
          5: { value: "var(--perch-space-5)" },
          7: { value: "var(--perch-space-7)" },
        },
      },
      slotRecipes: {
        /**
         * The grid a dashboard lays its widgets on.
         *
         * Four columns, because a widget's `columnSpan` is a count against a
         * grid and a count means nothing without one. A card asks for as many
         * as it wants and gets what there is.
         */
        widgets: {
          className: "perch-widgets",
          slots: ["root", "item"],
          base: {
            root: {
              display: "grid",
              gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
              gap: "6",
              marginBottom: "8",
              // One per row when there is no room for four.
              _narrow: { gridTemplateColumns: "minmax(0, 1fr)" },
            },
            item: {
              display: "grid",
              // As wide as it asked, and as many columns across inside itself:
              // a widget answering three cards in two columns is three cards
              // laid out two and one, rather than three stacked in a column
              // two wide.
              gridTemplateColumns:
                "repeat(var(--perch-widget-span, 1), minmax(0, 1fr))",
              gridColumn: "span var(--perch-widget-span, 1)",
              gap: "6",
              // The span stops being read here. A span of two in a grid one
              // column wide would make itself a second column nothing else is
              // in, and the page would scroll sideways.
              _narrow: { gridColumn: "auto", gridTemplateColumns: "minmax(0, 1fr)" },
            },
          },
        },

        /**
         * One card with a number on it.
         *
         * Named so the classes it emits are the ones the panel already
         * promises. The root is the one that moves: a slot recipe gives every
         * part a suffix, so `.perch-stat` becomes `.perch-stat__root`.
         */
        stat: {
          className: "perch-stat",
          slots: ["root", "head", "label", "icon", "value", "description", "trend"],
          base: {
            root: {
              display: "flex",
              flexDirection: "column",
              gap: "3",
              padding: "7",
              background: "surface",
              border: "1px solid var(--perch-border)",
              borderRadius: "lg",
              boxShadow: "raised",
            },
            head: { display: "flex", alignItems: "center", gap: "4" },
            label: { fontSize: "sm", color: "content-secondary" },
            icon: { marginLeft: "auto", color: "content-muted" },
            value: {
              fontSize: "2xl",
              fontWeight: "600",
              // So a number that changes under a reader does not shift the
              // ones beside it.
              fontVariantNumeric: "tabular-nums",
              color: "content",
            },
            description: {
              display: "flex",
              alignItems: "center",
              gap: "2",
              fontSize: "sm",
              color: "content-secondary",
            },
            trend: { flexShrink: "0" },
          },
          variants: {
            /**
             * The tone colours the quiet line and the arrow on it, never the
             * number: a figure printed in red says the figure is wrong rather
             * than down.
             */
            tone: {
              neutral: { description: { color: "content-secondary" } },
              success: { description: { color: "success-content" } },
              warning: { description: { color: "warning-content" } },
              danger: { description: { color: "danger-content" } },
            },
            /** What the card looks like before its number arrives. */
            state: {
              waiting: {
                root: {
                  minHeight: "80px",
                  background: "surface-skeleton",
                  boxShadow: "none",
                },
              },
              failed: {
                root: {
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "5",
                  color: "danger-content",
                  background: "danger-surface",
                  boxShadow: "none",
                },
              },
            },
          },
        },
      },
    },
  },
});
