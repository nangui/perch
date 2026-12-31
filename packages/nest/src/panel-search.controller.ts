/**
 * `GET {path}/api/search?search=…`.
 *
 * What a reader is looking for, wherever it is: the menu's entries by name, and
 * the records of every resource whose list they could have searched.
 *
 * One request for all of it, where a dashboard makes one for each card. Cards
 * are looked at as they arrive. These are aimed at, and a group landing above
 * the line somebody is about to press Enter on moves it.
 */
import { Controller, Get, Header, Inject, Query, Req } from "@nestjs/common";
import type { DataAdapter } from "@perchjs/core";
import { CustomPageRegistry } from "./custom-page-registry.js";
import { PANEL_DATA_ADAPTER } from "./data-adapter.token.js";
import { buildNavigation, PANEL_NAVIGATION_GROUPS } from "./navigation.js";
import type { IncomingUrl } from "./panel-root.js";
import { rootOf } from "./panel-root.js";
import type { SearchAnswer } from "./panel-search.js";
import { searchPanel } from "./panel-search.js";
import { PanelPrincipals } from "./principal.js";
import type { RawQuery } from "./records-query.js";
import { MAX_TERM, text } from "./records-query.js";
import { ResourceRegistry } from "./resource-registry.js";

@Controller("api/search")
export class PanelSearchController {
  readonly #registry: ResourceRegistry;
  readonly #pages: CustomPageRegistry;
  readonly #principals: PanelPrincipals;
  readonly #groups: readonly string[];
  readonly #data: DataAdapter | null;

  constructor(
    registry: ResourceRegistry,
    pages: CustomPageRegistry,
    @Inject(PanelPrincipals) principals: PanelPrincipals,
    @Inject(PANEL_NAVIGATION_GROUPS) groups: readonly string[],
    @Inject(PANEL_DATA_ADAPTER) data: DataAdapter | null,
  ) {
    this.#registry = registry;
    this.#pages = pages;
    this.#principals = principals;
    this.#groups = groups;
    this.#data = data;
  }

  @Get()
  @Header("cache-control", "no-store")
  async search(
    @Query() query: RawQuery,
    @Req() request: IncomingUrl,
  ): Promise<SearchAnswer> {
    // Trimmed, which a list does not do: a space typed on the way to the next
    // word would empty the results under a reader who has not finished.
    const term = (text(query.search) ?? "").trim().slice(0, MAX_TERM);
    if (term === "") return { term, pages: [], groups: [] };

    const root = rootOf(request, "api/search");
    const user = this.#principals.of(request);
    const resources = this.#registry.all();
    const menu = await buildNavigation(
      resources,
      user,
      root,
      this.#groups,
      undefined,
      this.#pages.all(),
      false,
    );

    return await searchPanel({
      term,
      root,
      user,
      resources,
      menu: menu.flatMap((group) => group.items),
      data: this.#data,
    });
  }
}
