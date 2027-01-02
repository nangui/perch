/**
 * The panel's entry point. Serves the assets today; the protocol routes and the
 * HTML shell arrive with the resources that fill them.
 *
 * The prefix goes through `RouterModule` because `@Controller` fixes its path at
 * declaration while `path` is configuration — and it leaves `setGlobalPrefix`
 * and versioning to Nest.
 */
import type { CanActivate, DynamicModule, Type } from "@nestjs/common";
import type { DataAdapter } from "@perchjs/core";
import { Module, UseGuards, UseInterceptors } from "@nestjs/common";
import { RouterModule } from "@nestjs/core";
import { CrossSiteGuard } from "./cross-site.js";
import { PANEL_DATA_ADAPTER } from "./data-adapter.token.js";
import type { PanelDisks } from "./storage.token.js";
import { PANEL_STORAGE } from "./storage.token.js";
import { NullCharacterInterceptor } from "./null-characters.js";
import type { SchemaHook } from "./schema-hook.js";
import { PANEL_SCHEMA_HOOKS } from "./schema-hook.js";
import { PanelUploadSweep } from "./upload-sweep.js";
import type { RedirectAfterCreate } from "./redirect.js";
import { PANEL_REDIRECT_AFTER_CREATE } from "./redirect.js";
import { PanelActionController } from "./panel-action.controller.js";
import { PanelAssetsController } from "./panel-assets.controller.js";
import { PanelExportController } from "./panel-export.controller.js";
import { PanelOptionsController } from "./panel-options.controller.js";
import { PanelUploadController } from "./panel-upload.controller.js";
import { PanelPageController } from "./panel-page.controller.js";
import { PanelRecordsController } from "./panel-records.controller.js";
import { PanelSaveController } from "./panel-save.controller.js";
import { PanelStateController } from "./panel-state.controller.js";
import type { PanelAssets } from "./panel-assets.js";
import {
  loadPanelAssets,
  PANEL_ASSETS,
  PANEL_SCRIPTS,
  PANEL_STYLES,
} from "./panel-assets.js";
import { PANEL_NAVIGATION_GROUPS } from "./navigation.js";
import type { PanelBrand } from "./brand.js";
import { checkBrand, PANEL_BRAND } from "./brand.js";
import { PANEL_THEME_SWITCH } from "./preferences.js";
import { PANEL_USER_MENU } from "./user-menu.js";
import { resourceMetadata } from "./resource.js";
import { PANEL_PATH } from "./panel-path.js";
import { CustomPageController } from "./custom-page.controller.js";
import { ResourcePageController } from "./resource-page.controller.js";
import { CustomPageRegistry, PANEL_PAGE_TYPES } from "./custom-page-registry.js";
import { PANEL_WIDGET_TYPES, WidgetRegistry } from "./widget-registry.js";
import { PanelSearchController } from "./panel-search.controller.js";
import { PanelWidgetController } from "./panel-widget.controller.js";
import type { WidgetClass } from "./widget-registry.js";
import type { PageClass } from "./custom-page-registry.js";
import type { UserMenu } from "./user-menu.js";
import type { ResourceClass } from "./resource-registry.js";
import { PANEL_RESOURCE_TYPES, ResourceRegistry } from "./resource-registry.js";
import { PanelPrincipals, PrincipalInterceptor } from "./principal.js";
import type { UserResolver } from "./user-resolver.js";
import { PANEL_USER_RESOLVER, RequestUserResolver } from "./user-resolver.js";

export interface PanelModuleOptions {
  /** Where the panel lives, e.g. `/admin`. */
  readonly path: string;
  /**
   * What the panel is called, at the head of its menu, and the logo beside it.
   *
   * Absent, the menu starts at its links: a panel headed by a name nobody
   * chose would be headed by this framework's.
   */
  readonly brand?: PanelBrand;
  /**
   * Whether a reader may turn the panel dark. They may, unless this is `false`.
   *
   * For a panel whose own stylesheet answers in light only. Its colours outrank
   * the panel's dark ones, so half of the page would turn and half would not.
   */
  readonly themeSwitch?: boolean;
  /**
   * The order navigation groups appear in. A group a resource names and this
   * does not still appears, after these and alphabetically — an order nobody
   * stated should at least be stable.
   */
  readonly navigationGroups?: readonly string[];
  /**
   * Who is signed in, and what they can do about it.
   *
   * Declared rather than discovered: Perch authenticates nobody, so it knows
   * neither what a principal looks like nor where signing out happens. Absent,
   * the panel draws no such menu at all rather than a blank one.
   */
  readonly userMenu?: UserMenu;
  /** Registered explicitly; discovery by folder scan comes later. */
  readonly resources?: readonly ResourceClass[];
  /**
   * Pages with a schema and no model behind them: settings, an import screen,
   * a dashboard. Listed here for the reason the resources are — explicit,
   * predictable, and tree-shakable.
   */
  readonly pages?: readonly PageClass[];
  /**
   * Cards a dashboard draws, listed for the reason the resources and the pages
   * are: explicit, predictable, and tree-shakable.
   *
   * Their numbers do not travel with the page. Each is asked for on its own
   * request once the chrome has drawn, so a slow one is slow alone and a
   * failed one fails alone.
   */
  readonly widgets?: readonly WidgetClass[];
  /**
   * The disks a `FileUpload` may name, by the names it names them by.
   *
   * A record rather than one adapter, because a panel may keep avatars on one
   * store and invoices on another. Absent is fine until a form asks for one,
   * and then the audit says so at boot.
   */
  readonly disks?: PanelDisks;
  /**
   * Modules that extend forms they do not own (milestone A4).
   *
   * Applied in the order given, to every resource, on every route that reads a
   * form — which is the whole point: a field one route knows about and another
   * does not is a field that shows and will not save.
   */
  readonly extend?: readonly SchemaHook[];
  /**
   * Modules whose providers the resources inject. Resources are instantiated
   * here, so their dependencies have to be visible here.
   */
  readonly imports?: NonNullable<DynamicModule["imports"]>;
  /**
   * Applied to every panel route — the page, the assets and the API. Perch
   * provides no authentication of its own; these are the host's own Nest
   * guards, and they are what stands between the panel and the internet.
   */
  readonly guards?: readonly Type<CanActivate>[];
  /**
   * Turns the request the guards let through into the `user` a resolver reads.
   * Defaults to `request.user`, which is where Passport and most Nest guards
   * leave it. Built by the container, so it may inject, and waited for, so it
   * may read a database.
   */
  readonly userResolver?: Type<UserResolver>;
  /**
   * Where records come from. Without one the panel serves create forms and
   * nothing else: an edit has no record to authorise against, and a save has
   * nowhere to go.
   */
  readonly dataAdapter?: Type<DataAdapter>;
  /**
   * Where a create lands. `index` and `view` are named by the design and have
   * no route yet, so `edit` is what there is; `none` stays put.
   */
  readonly redirectAfterCreate?: RedirectAfterCreate;
  /**
   * Scripts to load beside the panel's own, by address.
   *
   * How a renderer written outside the panel gets into the page: the bundle is
   * one an application does not import, so a component nobody here wrote is
   * drawn by a script the panel loads and a registration it makes through the
   * global that bundle publishes.
   *
   * Served by the application, not by this: an address here is put in a
   * `<script>` tag verbatim, and a panel that also served the file would be a
   * second static file server with a second set of rules about what may be
   * read from disk.
   */
  readonly scripts?: readonly string[];
  /**
   * Stylesheets served after the panel's own, which is how its colours change.
   *
   * The panel's stylesheet declares every colour, size and radius as a custom
   * property, and the bundle ships compiled: there is no build to configure,
   * so a theme is a file that redefines the properties it wants and is linked
   * after. A URL this application already serves — nothing here fetches it.
   */
  readonly styles?: readonly string[];
  /** Resolved from `@perchjs/ui` when absent; passing it is for tests. */
  readonly assets?: PanelAssets;
}

@Module({})
export class PanelModule {
  /** Assets resolve once, so a bad manifest stops the boot rather than a request. */
  static forRoot(options: PanelModuleOptions): DynamicModule {
    const assets = options.assets ?? loadPanelAssets();
    const guards = options.guards ?? [];

    return {
      module: PanelModule,
      imports: [
        ...(options.imports ?? []),
        RouterModule.register([{ path: normalise(options.path), module: PanelModule }]),
      ],
      // The page route is last: its `:resource/create` would otherwise swallow
      // `assets/:file` and `api/:resource/state`.
      controllers: [
        guarded(PanelAssetsController, guards),
        personal(PanelActionController, guards),
        personal(PanelStateController, guards),
        personal(PanelOptionsController, guards),
        personal(PanelUploadController, guards),
        personal(PanelRecordsController, guards),
        personal(PanelExportController, guards),
        personal(PanelSaveController, guards),
        // Before the HTML controller, whose `:resource` is where a page is
        // reached; the API routes under `api/page/` cannot be confused with a
        // resource's, which are one segment shorter.
        personal(ResourcePageController, guards),
        personal(CustomPageController, guards),
        personal(PanelWidgetController, guards),
        // Before the HTML controller too: `:resource/:id` reads `api/search` as
        // a record called `search`.
        personal(PanelSearchController, guards),
        personal(PanelPageController, guards),
      ],
      providers: [
        { provide: PANEL_ASSETS, useValue: assets },
        { provide: PANEL_SCRIPTS, useValue: options.scripts ?? [] },
        { provide: PANEL_STYLES, useValue: options.styles ?? [] },
        { provide: PANEL_NAVIGATION_GROUPS, useValue: options.navigationGroups ?? [] },
        { provide: PANEL_USER_MENU, useValue: options.userMenu },
        { provide: PANEL_THEME_SWITCH, useValue: options.themeSwitch ?? true },
        { provide: PANEL_BRAND, useValue: checkBrand(options.brand) },
        // Where the panel is mounted, readable rather than only handed to the
        // router. A harness driving a panel has to address it, and a path
        // written a second time in a test file is one that drifts from this
        // one the first time somebody moves the panel.
        //
        // With its leading slash, unlike what the router is given: this is a
        // thing addresses are built from, and a token that sometimes carries
        // one and sometimes does not is a token every reader gets wrong once.
        // Empty for a panel mounted at the root, which is what it is.
        {
          provide: PANEL_PATH,
          useValue: normalise(options.path) === "" ? "" : `/${normalise(options.path)}`,
        },
        { provide: PANEL_PAGE_TYPES, useValue: options.pages ?? [] },
        { provide: PANEL_WIDGET_TYPES, useValue: options.widgets ?? [] },
        // A record's own pages, read off the resources rather than listed
        // again: the container has to be told about them before it builds
        // anything, and a list kept in two places is one that stops matching.
        ...(options.resources ?? []).flatMap(
          (type) => resourceMetadata(type)?.pages ?? [],
        ),
        CustomPageRegistry,
        WidgetRegistry,
        ...(options.pages ?? []),
        // The classes as well as the list of them. The registry asks the
        // container for an instance, which it can only answer about a provider
        // it was told to build.
        ...(options.widgets ?? []),
        { provide: PANEL_RESOURCE_TYPES, useValue: options.resources ?? [] },
        {
          provide: PANEL_USER_RESOLVER,
          useClass: options.userResolver ?? RequestUserResolver,
        },
        PanelPrincipals,
        options.dataAdapter === undefined
          ? { provide: PANEL_DATA_ADAPTER, useValue: null }
          : { provide: PANEL_DATA_ADAPTER, useClass: options.dataAdapter },
        {
          // Empty is legitimate: a panel with no `FileUpload` needs no disk,
          // and the audit is what stops a form naming one that is not there.
          provide: PANEL_STORAGE,
          useValue: options.disks ?? {},
        },
        {
          provide: PANEL_REDIRECT_AFTER_CREATE,
          useValue: options.redirectAfterCreate ?? "edit",
        },
        {
          // Empty is the ordinary case: most panels extend nothing.
          provide: PANEL_SCHEMA_HOOKS,
          useValue: options.extend ?? [],
        },
        ...(options.resources ?? []),
        ...guards,
        ResourceRegistry,
        PanelUploadSweep,
      ],
      // The sweep is exported because the host is the one that schedules it:
      // a panel does not get to start a timer in a process it does not own.
      exports: [ResourceRegistry, PanelUploadSweep],
    };
  }
}

/**
 * Guards go on a subclass rather than on the controller itself. The controller
 * classes are module-level singletons: decorating them would leave the guards
 * behind for the next `forRoot`, so a second panel — or the next test — would
 * inherit whatever the first one asked for.
 */
function guarded<T extends Type<object>>(
  controller: T,
  guards: readonly Type<CanActivate>[],
): T {
  // Always subclassed now, where a panel declaring no guards of its own used to
  // be left alone: one of these is the panel's rather than the host's, and a
  // panel with nothing in front of it is the one that can least afford to skip
  // it.
  //
  // Last rather than first, so the host still decides who a caller is before
  // anything decides what they sent. A caller with no credentials hears 403
  // from the guard that says so, which is what a panel route has always
  // answered; and a forged request is one the reader is signed in for, by
  // definition, so it reaches this one anyway.
  const scoped = class extends controller {};
  Object.defineProperty(scoped, "name", { value: controller.name });
  UseGuards(...guards, CrossSiteGuard)(scoped);
  return scoped;
}

/**
 * A guarded controller whose routes read who is asking.
 *
 * Every one but the assets. Those are the same for everybody, and finding the
 * user may cost a query that a stylesheet has no use for.
 */
function personal<T extends Type<object>>(
  controller: T,
  guards: readonly Type<CanActivate>[],
): T {
  const scoped = guarded(controller, guards);
  UseInterceptors(NullCharacterInterceptor, PrincipalInterceptor)(scoped);
  return scoped;
}

/** `/admin`, `admin` and `/admin/` all mean the same place. */
function normalise(path: string): string {
  return path.replace(/^\/+|\/+$/g, "");
}
