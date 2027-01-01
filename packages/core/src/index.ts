/**
 * `@perchjs/core` — the domain layer.
 *
 * This package imports nothing. Not NestJS, not Prisma, not React, not Express,
 * and not the Node runtime. The boundary is enforced by
 * `.dependency-cruiser.cjs` and blocks CI.
 */

// The intermediate representation: what the domain knows about a data model.
export type {
  FieldKind,
  FieldMeta,
  ModelMeta,
  RelationCardinality,
  RelationMeta,
  ReferentialAction,
  ScalarType,
  Ir,
} from "./ir.js";
export { findField, findModel, findRelation } from "./ir.js";

// The outbound port an adapter fills.
export type {
  AggregateFunction,
  AggregateQuery,
  AggregateResult,
  AggregateValue,
  Aggregation,
  Clause,
  ClauseOperator,
  DataAdapter,
  DeletedRows,
  GroupCount,
  GroupKey,
  GroupQuery,
  Id,
  IncludePlan,
  Page,
  JoinNarrowing,
  Narrowing,
  Query,
  ReadOptions,
  RelationWrite,
  Row,
  Search,
  Sort,
  SortDirection,
  WriteTree,
} from "./data-adapter.js";
export { AlreadyTakenError, narrowingOf, StillUsedError } from "./data-adapter.js";

// Relation paths: validation, include plans, safe reads.
export type { PathErrorReason, ResolvedPath } from "./path.js";
export {
  buildIncludePlan,
  MAX_PATH_DEPTH,
  PathError,
  readPath,
  resolvePath,
} from "./path.js";

// The naming rules a panel derives from a model name.
export { defaultSlug, kebab, plural } from "./naming.js";

// Infolists. An entry reads the record by a path and never holds state.
export type { EntryState } from "./entry.js";
export { Entry } from "./entry.js";
export type { EntryRelation } from "./entry-paths.js";
export { entryPaths, entryRelations } from "./entry-paths.js";
export { RepeatableEntry } from "./entries/repeatable-entry.js";
export type {
  EntryFormat,
  EntryTone,
  TextEntryState,
  ToneChoice,
  UrlChoice,
} from "./entries/text-entry.js";
export { safeHref, safePath, TextEntry } from "./entries/text-entry.js";
export type {
  IconChoice,
  IconEntryState,
  IconToneChoice,
} from "./entries/icon-entry.js";
export { IconEntry, markFor } from "./entries/icon-entry.js";
export type { ImageEntryState } from "./entries/image-entry.js";
export { ImageEntry } from "./entries/image-entry.js";
export type { ColorEntryState } from "./entries/color-entry.js";
export { ColorEntry } from "./entries/color-entry.js";
export type { KeyValueEntryState } from "./entries/key-value-entry.js";
export { KeyValueEntry } from "./entries/key-value-entry.js";
export { pairsOf } from "./pairs.js";
export type { FileUrl } from "./file-address.js";
export { fileAddress } from "./file-address.js";

// Actions. One class per trigger context, so a callback takes one record and
// a bulk run composes it.
export type {
  ActionGuard,
  ActionRun,
  ActionState,
  Confirmation,
  RecordPage,
  ActionGroupState,
  ActsOn,
  BeforeReplicaSaved,
  ExportActionState,
  ModalWidth,
  ReplicateActionState,
} from "./action.js";
export {
  Action,
  ActionGroup,
  actsOn,
  CreateAction,
  everyAction,
  DeleteAction,
  EditAction,
  EXPORT_ROWS,
  ExportAction,
  ForceDeleteAction,
  MODAL_WIDTHS,
  DetachAction,
  ReplicateAction,
  RestoreAction,
  ViewAction,
} from "./action.js";
export type { NotificationState, NotificationTone } from "./notification.js";
export type { ActionOutcome, ActionRequest } from "./run-action.js";
export { admittedRecords, runAction } from "./run-action.js";
export { Notification } from "./notification.js";

// Tables, and the column layer.
export type { IconName } from "./icon.js";
export { ICON_NAMES, isIconName } from "./icon.js";
export type { BadgedValue, ColumnState, PresentContext, SummaryOf } from "./column.js";
export {
  AvatarColumn,
  BadgeColumn,
  CheckboxColumn,
  Column,
  ColorColumn,
  GaugeColumn,
  IconColumn,
  ImageColumn,
  SelectColumn,
  TextColumn,
  TextInputColumn,
  ToggleColumn,
  WritableColumn,
} from "./column.js";
export type {
  ActionNode,
  ColumnNode,
  ColumnTree,
  EmptyState,
  FilterNode,
  TableState,
} from "./table.js";
export type {
  DateRangeFilterState,
  FilterQuery,
  FilterState,
  FilterValues,
  SchemaFilterState,
  SelectFilterRelation,
} from "./filter.js";
export {
  DateRangeFilter,
  Filter,
  NumberRangeFilter,
  SchemaFilter,
  SelectFilter,
  TernaryFilter,
  TextFilter,
  TrashedFilter,
} from "./filter.js";
export {
  columnPaths,
  loadedPaths,
  declaredActions,
  declaredFilters,
  searchablePaths,
  computedRows,
  presentRows,
  serialiseTable,
  shownColumns,
  sortablePaths,
  Table,
} from "./table.js";

export type { CsvRequest } from "./export-file.js";
export { writeCsv } from "./export-file.js";

// Field inference: what a field already knows without being told.
export type {
  ComponentKind,
  InferenceOptions,
  InferredField,
  TextFlavour,
} from "./inference.js";
export {
  inferField,
  inferLabelField,
  inferModel,
  inferRelation,
  SOFT_DELETE_FIELD,
  tokenize,
} from "./inference.js";

// The declarative component tree: what a resource declares.
export type {
  ColumnSpan,
  ComponentState,
  Operation,
  Resolvable,
  Resolver,
  ResolverContext,
} from "./component.js";
export { Component, configured, isResolver } from "./component.js";

// Layout components, shared by forms and infolists.
export type { Columns } from "./layout.js";
export {
  Callout,
  Fieldset,
  Grid,
  Layout,
  Schema,
  Section,
  Tab,
  Tabs,
} from "./layout.js";
export type { IconState, PrimeState } from "./prime.js";
export { Icon, Image, Prime, Text } from "./prime.js";

export { titled } from "./titled.js";

// Fields: components that hold state and are validated.
export type {
  FieldState,
  LiveConfig,
  StateHook,
  StateHookContext,
  StateTransform,
  RuleKind,
  StandardOutcome,
  StandardSchema,
  ValidationRule,
  ValueRefusal,
} from "./field.js";
export {
  acceptsClientState,
  baseFieldState,
  Field,
  isDehydrated,
  isUnset,
} from "./field.js";

export type { CheckboxState } from "./fields/checkbox.js";
export { Checkbox } from "./fields/checkbox.js";

export type { ToggleState } from "./fields/toggle.js";
export { Toggle } from "./fields/toggle.js";

export type { WallClock } from "./zoned.js";
export { isWallClock, toInstant, toWallClock } from "./zoned.js";

export type { IncomingFile, StagedFile, StorageAdapter } from "./storage.js";

export type { FileUploadState } from "./fields/file-upload.js";
export { FileUpload } from "./fields/file-upload.js";

export type { DateTimePickerState } from "./fields/date-time-picker.js";
export { DateTimePicker } from "./fields/date-time-picker.js";

export type { HiddenState } from "./fields/hidden.js";
export { Hidden } from "./fields/hidden.js";

export type { PlaceholderState } from "./fields/placeholder.js";
export { Placeholder } from "./fields/placeholder.js";

export type { CheckboxListState } from "./fields/checkbox-list.js";
export { CheckboxList } from "./fields/checkbox-list.js";
export type { ColorFormat, ColorPickerState } from "./fields/color-picker.js";
export type { MarkdownEditorState, MarkdownTool } from "./fields/markdown-editor.js";
export { MARKDOWN_TOOLS, MarkdownEditor } from "./fields/markdown-editor.js";
export type { RichEditorState, RichEditorTool } from "./fields/rich-editor.js";
export { RICH_EDITOR_TOOLS, RichEditor } from "./fields/rich-editor.js";
export type { ToggleButtonsState } from "./fields/toggle-buttons.js";
export { ToggleButtons } from "./fields/toggle-buttons.js";
export { ColorPicker } from "./fields/color-picker.js";
export type { KeyValueState, Pair } from "./fields/key-value.js";
export { KeyValue } from "./fields/key-value.js";
export type { TagsInputState } from "./fields/tags-input.js";
export { TagsInput } from "./fields/tags-input.js";
export type { RadioState } from "./fields/radio.js";
export { Radio } from "./fields/radio.js";
export type { RepeaterState } from "./fields/repeater.js";
export { MAX_ROW_KEY_LENGTH, Repeater } from "./fields/repeater.js";

export type { TextareaState } from "./fields/textarea.js";
export { Textarea } from "./fields/textarea.js";

export type { TextInputState } from "./fields/text-input.js";
export { TextInput } from "./fields/text-input.js";

export type { Option, OptionsInput } from "./option.js";
export { normaliseOptions } from "./option.js";
export type { SelectState } from "./fields/select.js";
export { Select } from "./fields/select.js";

// The resolution cycle.
export type {
  DependencyTrace,
  FieldErrors,
  FormState,
  OptionsRequest,
  ResolvedNode,
  OpenedOn,
  ResolveOptions,
  ResolveResult,
  BlankField,
  ColumnValue,
  UniqueRequest,
  UniqueValue,
} from "./resolve.js";
export type { DehydratedWrite } from "./resolve.js";
export {
  DEFAULT_ROW_KEY,
  dehydrate,
  openedSince,
  ResolutionCycleError,
  resolveSchema,
} from "./resolve.js";

// What somebody else wrote while a form was open.
export type { Moved } from "./moved.js";
export { movedSince, openedAgain } from "./moved.js";

// What a form promises and cannot keep. Read once, at boot.
export type { Complaint } from "./audit.js";
export {
  auditInfolist,
  auditSchema,
  auditTable,
  describeComplaints,
  refuseIcon,
} from "./audit.js";

// What an aggregation may ask of a column. Read once, at boot.
export { auditAggregations } from "./aggregate.js";

// One number on a card, and what a card cannot be drawn with.
export type { StatNode, StatState } from "./stat.js";
export { serialiseStats, Stat } from "./stat.js";
export { auditStats } from "./stat-audit.js";

// Series over one list of labels, and what no chart can be drawn with.
export type { ChartKind, ChartNode, ChartSeries, ChartState } from "./chart.js";
export { Chart, CHART_KINDS, serialiseChart } from "./chart.js";
export { auditChart } from "./chart-audit.js";

// What a column can gather rows by. Read once, at boot.
export { auditGrouping, auditGroupKey, groupReads } from "./grouping.js";

// What a table says about a column under all of it.
export type { Summary } from "./summary.js";
export { auditSummaries, summariesFrom, summaryAggregations } from "./summary.js";

// Stage 5, the trust boundary.
export type { RejectedPath, RejectionReason, SanitizeResult } from "./sanitize.js";
export { sanitize } from "./sanitize.js";

// The wire format.
export type { SchemaNode, SchemaPayload } from "./serialise.js";
export { serialise } from "./serialise.js";
