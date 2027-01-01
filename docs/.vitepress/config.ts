import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { defineConfig } from "vitepress";
import core from "../../packages/core/package.json" with { type: "json" };
import { llmsTxt, servedMarkdown } from "./llms.js";
import { BASE, SIDEBAR, SITE } from "./sidebar.js";

/**
 * The documentation site.
 *
 * `srcDir` is the guide and only the guide. Everything else under `docs/` — the
 * PRDs, the ADRs, the architecture notes — is written for whoever is building
 * the framework, and a reader looking for how to declare a form does not need
 * to walk past a decision record about icon vocabularies to find it. The two
 * audiences are different, so the site serves one of them.
 *
 * Every TypeScript block on every page below is extracted and compiled against
 * what the packages publish, so an example that stopped being true fails the
 * build rather than the reader.
 */
export default defineConfig({
  title: "Perch",
  description:
    "An admin panel for NestJS. Declare a resource in TypeScript; never write a front end.",
  srcDir: "guide",
  base: BASE,
  sitemap: { hostname: `${SITE}/` },
  cleanUrls: true,
  lastUpdated: true,

  head: [
    ["link", { rel: "icon", href: `${BASE}mark.svg`, type: "image/svg+xml" }],
    ["link", { rel: "apple-touch-icon", href: `${BASE}icon.png` }],
    ["meta", { name: "theme-color", content: "#e0234e" }],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:site_name", content: "Perch" }],
    // Whole, because whoever draws a shared link reads this from elsewhere.
    ["meta", { property: "og:image", content: `${SITE}/social.png` }],
    ["meta", { property: "og:image:width", content: "1200" }],
    ["meta", { property: "og:image:height", content: "630" }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
  ],

  /** What a shared link says, and the one address a search engine keeps. */
  transformHead({ pageData, title, description }) {
    const page = pageData.relativePath.replace(/(^|\/)index\.md$|\.md$/, "$1");
    if (pageData.isNotFound === true) return [];
    return [
      ["link", { rel: "canonical", href: `${SITE}/${page}` }],
      ["meta", { property: "og:url", content: `${SITE}/${page}` }],
      ["meta", { property: "og:title", content: title }],
      ["meta", { property: "og:description", content: description }],
    ];
  },

  /**
   * What the built site carries beyond its pages.
   *
   * `llms.txt` at the root, which is where the convention puts it, and a
   * markdown copy of every page beside its HTML. The second half is the one
   * people skip: the proposal asks a site to serve a clean markdown version of
   * each page at the same address with `.md` appended, and here that costs
   * nothing, because markdown is what the pages already are.
   *
   * Written at build rather than committed. A generated file in the tree is a
   * file somebody edits by hand once, and from then on the generator and the
   * page disagree.
   */
  buildEnd(site) {
    writeFileSync(
      join(site.outDir, "llms.txt"),
      llmsTxt({
        guide: site.srcDir,
        title: "Perch",
        summary:
          "An admin panel for NestJS. Declare a resource in TypeScript and " +
          "you never write a front end.",
      }),
      "utf8",
    );
    for (const page of globSync("**/*.md", { cwd: site.srcDir })) {
      const copy = join(site.outDir, page);
      mkdirSync(dirname(copy), { recursive: true });
      writeFileSync(
        copy,
        servedMarkdown(readFileSync(join(site.srcDir, page), "utf8")),
        "utf8",
      );
    }
  },

  themeConfig: {
    logo: { src: "/mark.svg", alt: "" },

    nav: [
      { text: "Guide", link: "/introduction", activeMatch: "^/(?!upgrade).+" },
      {
        // Read from the package, so the site cannot name a version by hand.
        text: `v${core.version}`,
        items: [
          { text: "Upgrade guide", link: "/upgrade" },
          {
            text: "Changelog",
            link: "https://github.com/nangui/perch/blob/main/CHANGELOG.md",
          },
          { text: "npm", link: "https://www.npmjs.com/package/@perchjs/nest" },
        ],
      },
    ],

    // Built into the site. Nothing a reader types leaves their browser.
    search: { provider: "local" },

    outline: { level: [2, 3] },

    // A copy, because VitePress takes a mutable sidebar and this one is shared
    // with the thing that builds llms.txt. Handing over the constant itself
    // would be handing over something a theme is free to write to.
    sidebar: SIDEBAR.map((section) => ({ ...section, items: [...section.items] })),

    socialLinks: [{ icon: "github", link: "https://github.com/nangui/perch" }],

    editLink: {
      pattern: "https://github.com/nangui/perch/edit/main/docs/guide/:path",
      text: "Edit this page on GitHub",
    },

    footer: {
      message: "Released under the MIT License.",
      copyright: "Copyright © 2026 Perch contributors",
    },
  },
});
