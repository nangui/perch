/**
 * The payload is record data going into an HTML attribute. Every case below is
 * a way out of that attribute.
 */
import { describe, expect, it } from "vitest";
import type { ResolvedBrand } from "./brand.js";
import { renderShell } from "./panel-shell.js";

function shell(payload: unknown, title = "New Person"): string {
  return renderShell({
    root: "/admin",
    api: "/admin/api/people",
    operation: "create",
    title,
    payload,
    scriptFile: "panel-a1b2c3d4.js",
    styleFile: "panel-e5f6a7b8.css",
  });
}

function rawPayload(html: string): string {
  return /data-payload="([^"]*)"/.exec(html)?.[1] ?? "";
}

/**
 * Decoded by hand, which alone would be checking the escaping against its own
 * inverse — both wrong in the same way still passes. The assertion that carries
 * the security property is the one below on the raw value: a value holding no
 * `"`, `<` or `>` cannot be anything but one attribute, whatever parses it.
 */
function payloadOf(html: string): unknown {
  return JSON.parse(
    rawPayload(html)
      .replaceAll("&quot;", '"')
      .replaceAll("&#39;", "'")
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&amp;", "&"),
  );
}

describe("the payload survives the attribute", () => {
  it("comes back exactly as it went in", () => {
    const payload = {
      schema: { id: "0", type: "Schema" },
      state: { title: 'He said "hello" & <b>left</b>' },
      errors: {},
    };

    expect(payloadOf(shell(payload))).toEqual(payload);
  });

  it.each([
    ["a quote that would close the attribute", '" onmouseover="alert(1)'],
    ["a tag", "<script>alert(1)</script>"],
    ["an entity that must not be decoded twice", "&quot;&amp;&lt;"],
    ["a single quote", "it's fine"],
    ["a closing script tag", "</script><script>alert(1)</script>"],
  ])("holds on to %s", (_, value) => {
    const html = shell({ state: { title: value } });

    expect(rawPayload(html)).not.toMatch(/["<>]/);
    expect(payloadOf(html)).toEqual({ state: { title: value } });
    // And no tag the shell did not write itself.
    expect(html.match(/<script/g)).toHaveLength(1);
  });
});

describe("what the form will do when submitted", () => {
  it("says create, and names no row", () => {
    const html = shell({});

    expect(html).toContain('data-operation="create"');
    expect(html).not.toContain("data-id=");
  });

  it("says edit, and names the row", () => {
    const html = renderShell({
      root: "/admin",
      api: "/admin/api/people",
      operation: "edit",
      id: "42",
      title: "Edit",
      payload: {},
      scriptFile: "panel-a1b2c3d4.js",
      styleFile: "panel-e5f6a7b8.css",
    });

    expect(html).toContain('data-operation="edit"');
    expect(html).toContain('data-id="42"');
  });

  it("escapes the row, which arrives from a URL", () => {
    const html = renderShell({
      root: "/admin",
      api: "/admin/api/people",
      operation: "edit",
      id: '" onmouseover="alert(1)',
      title: "Edit",
      payload: {},
      scriptFile: "panel-a1b2c3d4.js",
      styleFile: "panel-e5f6a7b8.css",
    });

    expect(/data-id="([^"]*)"/.exec(html)?.[1]).not.toMatch(/["<>]/);
  });
});

describe("the rest of the page", () => {
  it("escapes the title", () => {
    expect(shell({}, "Order <b>#1</b> & co")).toContain(
      "<title>Order &lt;b&gt;#1&lt;/b&gt; &amp; co</title>",
    );
  });

  it("points at the hashed files under the panel root", () => {
    const html = shell({});

    expect(html).toContain('href="/admin/assets/panel-e5f6a7b8.css"');
    expect(html).toContain('src="/admin/assets/panel-a1b2c3d4.js"');
    expect(html).toContain('data-api="/admin/api/people"');
  });

  it("declares a language and a viewport", () => {
    // Without `lang` a screen reader guesses the pronunciation of every label.
    const html = shell({});

    expect(html).toContain('<html lang="en">');
    expect(html).toContain('name="viewport"');
  });

  it("loads the bundle as a module", () => {
    // It is ESM; a classic script tag fails on the first `import`.
    expect(shell({})).toContain('<script type="module"');
  });
});

describe("scripts an application asked for", () => {
  const shell = (scripts?: readonly string[]) =>
    renderShell({
      root: "/admin",
      api: "/admin/api/people",
      title: "People",
      operation: "list",
      payload: {},
      scriptFile: "panel-a1b2c3d4.js",
      styleFile: "panel-e5f6a7b8.css",
      ...(scripts === undefined ? {} : { scripts }),
    });

  it("are loaded after the panel's own, so it has published what they use", () => {
    // A renderer registering before the bundle exists has nothing to register
    // against; one registering after the page is drawn is a renderer for the
    // next page. Modules run in order, and the mount waits for all of them.
    const html = shell(["/plugin/stars.js"]);

    expect(html.indexOf("panel-a1b2c3d4.js")).toBeLessThan(
      html.indexOf("/plugin/stars.js"),
    );
    expect(html).toContain('<script type="module" src="/plugin/stars.js">');
  });

  it("are escaped like every other address that came from outside", () => {
    expect(shell(['/x.js"></script><script>alert(1)</script>'])).not.toContain(
      "<script>alert(1)",
    );
  });

  it("add nothing where an application asked for none", () => {
    expect(shell().match(/<script/g)).toHaveLength(1);
  });
});

describe("a stylesheet the host asked for", () => {
  const withStyles = (styles: readonly string[]): string =>
    renderShell({
      root: "/admin",
      api: "/admin/api/people",
      operation: "create",
      title: "New Person",
      payload: {},
      scriptFile: "panel-a1b2c3d4.js",
      styleFile: "panel-e5f6a7b8.css",
      styles,
    });

  it("comes after the panel's own, which is what lets it win", () => {
    // The one way a panel's colours change: the bundle ships compiled and there
    // is no build to configure, so a theme is a file redefining the custom
    // properties — and a file linked first would lose to the one it overrides.
    const html = withStyles(["/theme.css"]);

    expect(html.indexOf("/theme.css")).toBeGreaterThan(
      html.indexOf("panel-e5f6a7b8.css"),
    );
  });

  it("links every one it was given, in the order they were given", () => {
    const html = withStyles(["/one.css", "/two.css"]);

    expect(html.indexOf("/one.css")).toBeLessThan(html.indexOf("/two.css"));
  });

  it("cannot break out of the attribute it is put in", () => {
    // Same reasoning as the payload above: a href is somebody else's string.
    const html = withStyles(['/x.css" onload="alert(1)']);

    expect(html).not.toContain('onload="alert(1)"');
    expect(html).toContain("&quot;");
  });

  it("adds no link at all when none was asked for", () => {
    expect(shell({}).match(/<link/g)).toHaveLength(1);
  });
});

describe("where the search is asked", () => {
  it("is the panel's own address, under whatever prefix the page came from", () => {
    expect(shell({})).toContain('data-search="/admin/api/search"');
  });
});

describe("the icon of the tab", () => {
  const shell = (brand?: ResolvedBrand): string =>
    renderShell({
      root: "/admin",
      api: "/admin/api/people",
      title: "People",
      operation: "list",
      payload: {},
      scriptFile: "panel-a1b2c3d4.js",
      styleFile: "panel-e5f6a7b8.css",
      ...(brand === undefined ? {} : { brand }),
    });

  it("is the panel's own logo", () => {
    const html = shell({ name: "Acme", href: "/admin", logo: '/logo.svg?a="b' });

    expect(html).toContain('<link rel="icon" href="/logo.svg?a=&quot;b">');
  });

  it("is left to the browser where there is none, which asks the site for its own", () => {
    expect(shell()).not.toContain('rel="icon"');
    expect(shell({ name: "Acme", href: "/admin" })).not.toContain('rel="icon"');
  });
});
