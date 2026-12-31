/**
 * `GET {path}/api/:resource/actions/:action/export?sort&search&filter.…`
 *
 * A read, so it takes the query string the list does and no replay guard: the
 * same request twice is two files and nothing changed.
 */
import {
  Controller,
  Get,
  Header,
  Inject,
  Param,
  Query,
  Req,
  StreamableFile,
} from "@nestjs/common";
import type { DataAdapter } from "@perchjs/core";
import { PANEL_DATA_ADAPTER } from "./data-adapter.token.js";
import { exportRecords } from "./export-records.js";
import { PanelPrincipals } from "./principal.js";
import type { RawQuery } from "./records-query.js";
import { ResourceRegistry } from "./resource-registry.js";
import type { PanelDisks } from "./storage.token.js";
import { PANEL_STORAGE } from "./storage.token.js";

@Controller("api/:resource")
export class PanelExportController {
  readonly #registry: ResourceRegistry;
  readonly #principals: PanelPrincipals;
  readonly #data: DataAdapter | null;
  readonly #disks: PanelDisks;

  constructor(
    registry: ResourceRegistry,
    @Inject(PanelPrincipals) principals: PanelPrincipals,
    @Inject(PANEL_DATA_ADAPTER) data: DataAdapter | null,
    @Inject(PANEL_STORAGE) disks: PanelDisks,
  ) {
    this.#registry = registry;
    this.#principals = principals;
    this.#data = data;
    this.#disks = disks;
  }

  @Get("actions/:action/export")
  @Header("cache-control", "no-store")
  // The file holds what strangers typed, and nothing should guess it is a page.
  @Header("x-content-type-options", "nosniff")
  async take(
    @Param("resource") slug: string,
    @Param("action") action: string,
    @Query() raw: RawQuery,
    @Req() request: unknown,
  ): Promise<StreamableFile> {
    const file = await exportRecords({
      data: this.#data,
      resource: this.#registry.get(slug),
      action,
      raw,
      user: this.#principals.of(request),
      disks: this.#disks,
    });
    const bytes = Buffer.from(file.text, "utf8");
    return new StreamableFile(bytes, {
      type: "text/csv; charset=utf-8",
      disposition: `attachment; filename="${file.name}"`,
      length: bytes.length,
    });
  }
}
