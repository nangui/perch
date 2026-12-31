/**
 * `@perchjs/nest` — inbound adapter: PanelModule, routing, guards, navigation.
 *
 * May import `@perchjs/core`. May never import `@perchjs/prisma`: data access
 * goes through the `DataAdapter` port.
 *
 * Holds stages 1, 2 and 9 of the nine-stage pipeline.
 */

export type { PanelAssets } from "./panel-assets.js";
export {
  loadPanelAssets,
  PANEL_ASSETS,
  SUPPORTED_MANIFEST_VERSION,
} from "./panel-assets.js";
export { PanelAssetsController } from "./panel-assets.controller.js";
export type { StateRequest } from "./panel-state.controller.js";
export { PanelStateController } from "./panel-state.controller.js";
export { PanelPageController } from "./panel-page.controller.js";
export type { OptionsAnswer, OptionsBody } from "./panel-options.controller.js";
export { PanelOptionsController } from "./panel-options.controller.js";
export type { UploadAnswer } from "./panel-upload.controller.js";
export { PanelUploadController } from "./panel-upload.controller.js";
export type { SchemaHook } from "./schema-hook.js";
export { PANEL_SCHEMA_HOOKS } from "./schema-hook.js";
export type { PanelDisks } from "./storage.token.js";
export { PANEL_STORAGE } from "./storage.token.js";
export { DEFAULT_STAGED_AGE_MS, PanelUploadSweep } from "./upload-sweep.js";
export type { SaveResponse } from "./save-response.js";
export { PanelSaveController } from "./panel-save.controller.js";
export type { Admission, Admitted } from "./admission.js";
export { admit, AdmissionCycleError } from "./admission.js";
export type { ShellOptions } from "./panel-shell.js";
export { PANEL_DATA_ADAPTER } from "./data-adapter.token.js";
export { PANEL_PATH } from "./panel-path.js";
export { renderShell } from "./panel-shell.js";
export type { Authorization, Verdict } from "./authorization.js";
export { authorize, mayReach } from "./authorization.js";
export { PANEL_REQUEST_HEADER } from "./cross-site.js";
export { recordId } from "./record-id.js";
export type { IncomingUrl } from "./panel-root.js";
export { rootOf, sameOrigin } from "./panel-root.js";
export type { RedirectAfterCreate } from "./redirect.js";
export { PANEL_REDIRECT_AFTER_CREATE } from "./redirect.js";
export type {
  ResolvedUserMenu,
  ResolvedUserMenuItem,
  UserMenu,
  UserMenuItem,
} from "./user-menu.js";
export { buildUserMenu, PANEL_USER_MENU } from "./user-menu.js";
export type { PanelBrand } from "./brand.js";
export type {
  PanelResourcePageOptions,
  ResourcePageMetadata,
} from "./resource-page.js";
export {
  PANEL_RESOURCE_PAGE,
  PanelResourcePage,
  resourcePageMetadata,
} from "./resource-page.js";
export type { ResourcePageAnswer } from "./resource-page.controller.js";
export type { PageMetadata, PanelPageOptions } from "./custom-page.js";
export { PANEL_PAGE, PanelPage, pageMetadata } from "./custom-page.js";
export type {
  ChartWidget,
  PanelWidgetOptions,
  StatsWidget,
  Widget,
  WidgetMetadata,
} from "./widget.js";
export { PANEL_WIDGET, PanelWidget, widgetMetadata } from "./widget.js";
export type { WidgetCard } from "./widget-roster.js";
export { buildRoster } from "./widget-roster.js";
export type { RegisteredWidget, WidgetClass } from "./widget-registry.js";
export { PANEL_WIDGET_TYPES, WidgetRegistry } from "./widget-registry.js";
export type { WidgetAnswer } from "./panel-widget.controller.js";
export { PanelWidgetController } from "./panel-widget.controller.js";
export type { PageClass, RegisteredPage } from "./custom-page-registry.js";
export { CustomPageRegistry, PANEL_PAGE_TYPES } from "./custom-page-registry.js";
export type { PageSaveAnswer } from "./custom-page.controller.js";
export type { UserResolver } from "./user-resolver.js";
export { PANEL_USER_RESOLVER, RequestUserResolver } from "./user-resolver.js";
export type { PanelModuleOptions } from "./panel.module.js";
export { PanelRecordsController } from "./panel-records.controller.js";
export type { RecordsResponse } from "./records.js";
export { listRecords, mayList, resourcePath } from "./records.js";
export type { RawQuery } from "./records-query.js";
export {
  DEFAULT_PER_PAGE,
  MAX_PER_PAGE,
  MAX_SKIP,
  readQuery,
} from "./records-query.js";
export { project, projectOne, visibleKeys } from "./row-projection.js";
export { PanelModule } from "./panel.module.js";
export type {
  SearchAnswer,
  SearchDetail,
  SearchGroup,
  SearchPage,
  SearchResult,
} from "./panel-search.js";
export type {
  GlobalSearch,
  PanelResourceOptions,
  ResourceMetadata,
  ResourcePageClass,
} from "./resource.js";
export type { DiscoverOptions } from "./discover-resources.js";
export { discoverResources } from "./discover-resources.js";
export { PANEL_RESOURCE, PanelResource, resourceMetadata } from "./resource.js";
export type { RegisteredResource, ResourceClass } from "./resource-registry.js";
export { PANEL_RESOURCE_TYPES, ResourceRegistry } from "./resource-registry.js";
export type { RelationManagerState } from "./relation-manager.js";
export { RelationManager } from "./relation-manager.js";
export type { RelationScope } from "./relation-scope.js";
export { relationScope, ScopeError } from "./relation-scope.js";
export type { ManagedRelation } from "./relation-records.js";
export type { CellWrite, CellWriteResponse } from "./cell-write.js";
export { writeCell } from "./cell-write.js";
export { listChildren, managedRelations } from "./relation-records.js";
export type { ChildWrite } from "./relation-save.js";
export { saveChild } from "./relation-save.js";
