import type { ResolvedBrand } from "./brand.js";

/**
 * The one page the panel is served as.
 *
 * Everything the bundle needs travels on the mount element, so the same file
 * works under any prefix. The payload is record data going into an attribute:
 * without escaping, a title of `" onmouseover="…` closes the attribute and the
 * panel executes whatever follows.
 */
export interface ShellOptions {
  /** Absolute path the panel is mounted at, no trailing slash. */
  readonly root: string;
  /** Where `/state` and its siblings live, e.g. `/admin/api/people`. */
  readonly api: string;
  /** The document title, and — on a list — the table's caption. */
  readonly title: string;
  /**
   * What the bundle should mount. `create` and `edit` are what the form will do
   * when submitted; `list` is a table, and carries a page of records rather
   * than a resolved tree.
   */
  readonly operation: "create" | "edit" | "list" | "view";
  /** The row being edited. Absent on a create and on a list. */
  readonly id?: string;
  /**
   * The resource's list page and its name, for the trail back. Absent when the
   * root it was built from is not one this origin owns — a breadcrumb off the
   * site is the same hole as a row action off the site.
   */
  readonly listPath?: string;
  readonly listLabel?: string;
  /** The panel's own menu, already filtered by what this user may reach. */
  readonly navigation?: unknown;
  /** What the panel is called, and the address its name leads to. */
  readonly brand?: ResolvedBrand;
  /** The theme this reader chose. Absent, whatever the host has on the page. */
  readonly theme?: "light" | "dark";
  /** `false` where the host has one theme, and draws no button to change it. */
  readonly themeSwitch?: boolean;
  /** Whether this reader put the menu away. */
  readonly menuFolded?: true;
  /**
   * Who is signed in, already named and already filtered.
   *
   * Absent where the panel was told nothing about the reader, or where what it
   * was told produced no name: a menu headed by a blank says somebody is
   * signed in without saying who.
   */
  readonly userMenu?: unknown;
  /**
   * The pages this record has, as a strip of links.
   *
   * Already filtered by what this reader may reach, so a link is never drawn
   * to a page that would answer 404. Absent where the resource declared none:
   * a record with one page has nothing to choose between.
   */
  readonly recordPages?: unknown;
  /**
   * The relation managers this record has, as tabs to draw under the form.
   *
   * Names and labels, never rows: what a tab holds is fetched when it is
   * opened, so a record with six managers costs one page rather than seven.
   */
  readonly relations?: unknown;
  /**
   * The cards this page draws, already narrowed to what this reader may have.
   *
   * Places and addresses, never numbers: each card asks for its own on its own
   * request once the chrome is up, so a dashboard of eight heavy aggregates
   * draws at once and the slow one is slow alone. It is the first thing this
   * panel sends a browser that has to be drawn before its values exist.
   */
  readonly widgets?: unknown;
  /**
   * Whether this page has anywhere to write.
   *
   * Absent means it has, which is every resource route: a form is a form. A
   * page with no `submit` says `false` here, and the save route refuses one
   * anyway — so without this the panel drew a button whose only outcome was a
   * 404, on the one screen it is most often the first thing a reader sees.
   */
  readonly saves?: boolean;
  readonly payload: unknown;
  readonly scriptFile: string;
  /**
   * Scripts an application asked the panel to load, by address.
   *
   * After the panel's own and as modules, so they run once it has published
   * what they register against and before it draws anything — a renderer that
   * arrived after the page was drawn would be a renderer for the next page.
   */
  readonly scripts?: readonly string[];
  /**
   * Stylesheets the host asked for, after the panel's own.
   *
   * The one way a panel's colours can be changed. The bundle ships compiled and
   * nobody configures a build to alter it, so a theme is a file that redefines
   * the custom properties the panel's own stylesheet declares — and last one
   * wins, which is why these come after.
   */
  readonly styles?: readonly string[];
  readonly styleFile: string;
}

export function renderShell(options: ShellOptions): string {
  const payload = attribute(JSON.stringify(options.payload));

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${text(options.title)}</title>${
    // Only the logo it was given. Without one the browser asks the site for its
    // own icon, which a line here would put out of reach.
    options.brand?.logo === undefined
      ? ""
      : `\n<link rel="icon" href="${attribute(options.brand.logo)}">`
  }
<link rel="stylesheet" href="${attribute(`${options.root}/assets/${options.styleFile}`)}">
${(options.styles ?? [])
  .map((href) => `<link rel="stylesheet" href="${attribute(href)}">`)
  .join("\n")}
</head>
<body class="perch-root"${
    options.theme === undefined ? "" : ` data-perch-theme="${options.theme}"`
  }>
<div id="perch-panel" data-api="${attribute(options.api)}" data-search="${attribute(`${options.root}/api/search`)}" data-operation="${attribute(options.operation)}"${
    options.id === undefined ? "" : ` data-id="${attribute(options.id)}"`
  }${options.listPath === undefined ? "" : ` data-list-path="${attribute(options.listPath)}"`}${
    options.listLabel === undefined
      ? ""
      : ` data-list-label="${attribute(options.listLabel)}"`
  }${
    options.navigation === undefined
      ? ""
      : ` data-navigation="${attribute(JSON.stringify(options.navigation))}"`
  }${
    options.brand === undefined
      ? ""
      : ` data-brand="${attribute(JSON.stringify(options.brand))}"`
  }${
    options.userMenu === undefined
      ? ""
      : ` data-user-menu="${attribute(JSON.stringify(options.userMenu))}"`
  }${
    options.recordPages === undefined
      ? ""
      : ` data-record-pages="${attribute(JSON.stringify(options.recordPages))}"`
  }${
    options.relations === undefined
      ? ""
      : ` data-relations="${attribute(JSON.stringify(options.relations))}"`
  }${
    options.widgets === undefined
      ? ""
      : ` data-widgets="${attribute(JSON.stringify(options.widgets))}"`
  }${options.saves === false ? ` data-saves="false"` : ""}${
    options.themeSwitch === false ? ` data-theme-switch="false"` : ""
  }${options.menuFolded === true ? ` data-menu="folded"` : ""} data-title="${attribute(options.title)}" data-payload="${payload}"></div>
<script type="module" src="${attribute(`${options.root}/assets/${options.scriptFile}`)}"></script>
${(options.scripts ?? [])
  .map((src) => `<script type="module" src="${attribute(src)}"></script>`)
  .join("\n")}
</body>
</html>
`;
}

/**
 * `&` first, or the entities this produces get escaped a second time. `'` is
 * escaped too: the attributes above are double-quoted, but a template that
 * changes its mind later should not become a hole.
 */
function attribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function text(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
