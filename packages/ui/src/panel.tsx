/**
 * The panel's entry point in the browser.
 *
 * This file is never imported. It is the entry of the second, self-contained
 * bundle `PanelModule` serves: React, ReactDOM, Radix and the renderer are
 * inlined here, because a browser cannot resolve a bare specifier and the
 * product promise is that nobody configures a bundler.
 *
 * Everything it needs comes off the mount element, so the bundle hardcodes no
 * path and the same file works under any `setGlobalPrefix`.
 */
import { RenderHooks } from "./hooks.js";
import { PanelShell } from "./PanelShell.js";
import { RecordPages } from "./RecordPages.js";
import type { RecordPage } from "./RecordPages.js";
import type { SearchAnswer } from "./PanelSearch.js";
import type { PanelUserMenu } from "./PanelUser.js";
import type { ReactNode } from "react";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import type { ChartNode, FormState, SchemaPayload, StatNode } from "@perchjs/core";
import { Breadcrumb } from "./Breadcrumb.js";
import type { CreatedOption, SearchedOption, UploadedFile } from "./node-props.js";
import { PanelForm } from "./PanelForm.js";
import { PanelView } from "./PanelView.js";
import { keepFlash, takeFlash } from "./flash.js";
import type { Brand } from "./PanelBrand.js";
import type { NavigationGroup } from "./PanelNav.js";
import type { ActionAnswer, PageRequest, RecordsPage } from "./PanelList.js";
import { PanelList } from "./PanelList.js";
import type { ListSelectOption } from "./ListSelect.js";
import type { ManagedRelation } from "./PanelRelations.js";
import { PanelRelations } from "./PanelRelations.js";
import type { WidgetCard, WidgetFigures } from "./PanelWidgets.js";
import { PanelWidgets } from "./PanelWidgets.js";
import { registerBuiltInColumns } from "./columns.js";
import { registerBuiltInComponents } from "./renderers.js";
import { registerComponent } from "./registry.js";
import type {
  SaveRequest,
  SaveResponse,
  StateRequest,
  StateResponse,
} from "./transport.js";
import { ServerError } from "./transport.js";
import type { Said } from "./notice.js";
import { SpeakingPage } from "./notice.js";
import "./styles.css";

/** The contract with the HTML shell. Changing it is a manifest version bump. */
const MOUNT_ID = "perch-panel";

export function mount(element: HTMLElement): void {
  const api = element.dataset["api"];
  const payload = element.dataset["payload"];
  const operation = element.dataset["operation"];
  if (api === undefined || payload === undefined || operation === undefined) {
    throw new Error(
      `#${MOUNT_ID} needs data-api, data-operation and data-payload. ` +
        `The shell rendered by PanelModule sets all three.`,
    );
  }
  const id = element.dataset["id"];
  const title = element.dataset["title"] ?? "";
  const listPath = element.dataset["listPath"];
  const listLabel = element.dataset["listLabel"];
  const navigation = element.dataset["navigation"];
  const search = element.dataset["search"];

  registerBuiltInComponents();
  registerBuiltInColumns();

  const brand = brandOf(element.dataset["brand"]);
  const who = userMenuOf(element.dataset["userMenu"]);
  // The menu and the bar, the same round every page.
  const frame = {
    groups: groupsOf(navigation),
    ...(brand === undefined ? {} : { brand }),
    ...(who === undefined ? {} : { user: who }),
    folded: element.dataset["menu"] === "folded",
    themeSwitch: element.dataset["themeSwitch"] !== "false",
    ...(search === undefined
      ? {}
      : { search: (term: string) => searchPanel(search, term) }),
  };
  const recordPages = recordPagesOf(element.dataset["recordPages"]);
  const cards = widgetsOf(element.dataset["widgets"]);
  // Only the shell can know. Absent means savable, which is every form route;
  // a page with nothing to submit is the one case that says so.
  const saves = element.dataset["saves"] !== "false";

  // Read once, on the way in. Whatever was said on the page that sent the
  // reader here, said here instead.
  const flash = takeFlash();

  if (operation === "list") {
    createRoot(element).render(
      <PanelShell {...frame}>
        <RenderHooks at="page.start" />
        <PanelList
          initial={JSON.parse(payload) as RecordsPage}
          title={title}
          {...(flash === undefined ? {} : { flash })}
          fetchPage={(request) => records(api, request)}
          filterOptions={(name, term) => filterOptions(api, name, term)}
          runAction={(name, ids, data, key) => runAction(api, name, ids, data, key)}
          exportList={(name, request) => exportList(api, name, request)}
          writeCell={(id, path, value) => writeCell(api, id, path, value)}
          actionForm={(name, ids) => actionForm(api, name, ids)}
          actionContent={(name, ids) => actionContent(api, name, ids)}
          actionState={(name) => (request) =>
            send(api, "create", undefined, request, name)
          }
          onPage={remember}
        />
        <RenderHooks at="page.end" />
      </PanelShell>,
    );
    return;
  }

  // The trail, the heading and the shell are the same on both: what differs is
  // whether the page can be changed.
  const framed = (body: (say: (said: Said) => void) => ReactNode): ReactNode => (
    <PanelShell {...frame}>
      <Breadcrumb
        {...(listPath === undefined ? {} : { listPath })}
        {...(listLabel === undefined ? {} : { listLabel })}
        current={title}
      />
      {/* The list page names itself. A form page had only the trail that led
            to it, which says where you came from but not what you are on. */}
      <h1 className="perch-page__title">{title}</h1>
      <RecordPages pages={recordPages} />
      <RenderHooks at="page.start" />
      {/* Above the page's own tree, because a dashboard is cards with
              whatever the page declared under them — and a page that declared
              no card draws nothing here at all. */}
      <PanelWidgets widgets={cards} load={(card) => figures(card.href)} />
      <SpeakingPage {...(flash === undefined ? {} : { first: flash })}>
        {body}
      </SpeakingPage>
      <RenderHooks at="page.end" />
    </PanelShell>
  );

  // Read once and drawn once. No store to create, because there is no state to
  // keep and nothing to send back.
  if (operation === "view") {
    createRoot(element).render(
      framed(() => <PanelView payload={JSON.parse(payload) as SchemaPayload} />),
    );
    return;
  }

  // The relation managers, if this record has any. Under the form rather than
  // beside it: they are about the record the form edits, and there is nothing
  // to scope them by until it has been written.
  const managed = relationsOf(element.dataset["relations"]);
  const under = (relation: string): string =>
    `${api}/${encodeURIComponent(id ?? "")}/relations/${encodeURIComponent(relation)}`;

  createRoot(element).render(
    framed((say) => (
      <>
        <PanelForm
          initial={JSON.parse(payload) as SchemaPayload}
          send={(request) => send(api, operation, id, request)}
          {...(saves
            ? { save: (request: SaveRequest) => save(api, operation, id, request) }
            : {})}
          onSaved={(response) => {
            followed(response, say);
          }}
          searchOptions={(path, term, state) =>
            askOptions(api, operation, id, path, term, state)
          }
          uploadFile={(path, file, state) => sendFile(api, id, path, file, state)}
          optionForm={(path, data, state) =>
            askOptionForm(api, operation, id, path, data, state)
          }
          createOption={(path, data, state) =>
            makeOption(api, operation, id, path, data, state)
          }
        />
        {managed.length === 0 || id === undefined ? null : (
          <PanelRelations
            relations={managed}
            // The same four transports the list page uses, pointed at the
            // manager's own routes. That the base changes and nothing else is
            // what the addresses were shaped for.
            fetchPage={(relation, request) => records(under(relation), request)}
            filterOptions={(relation, name, term) =>
              filterOptions(under(relation), name, term)
            }
            runAction={(relation, name, ids, data, key) =>
              runAction(under(relation), name, ids, data, key)
            }
            actionForm={(relation, name, ids) => actionForm(under(relation), name, ids)}
            actionState={(relation, name) => (request) =>
              send(under(relation), "create", undefined, request, name)
            }
            // The manager's own form: opened, taken round trips, and written.
            // No action name, which is what tells the routes which schema.
            childForm={(relation, childId) => askChildForm(under(relation), childId)}
            childState={(relation, childId) => (request) =>
              send(
                under(relation),
                childId === undefined ? "create" : "edit",
                childId,
                request,
              )
            }
            uploadChildFile={(relation, childId, path, file, state) =>
              sendFile(under(relation), childId, path, file, state)
            }
            saveChild={(relation, childId, state, opened) =>
              save(
                under(relation),
                childId === undefined ? "create" : "edit",
                childId,
                { state, ...(opened === undefined ? {} : { opened }) },
              )
            }
            detachChild={(relation, ids) => detach(under(relation), ids)}
            candidates={(relation) => records(under(relation), {}, "candidates")}
            attachChild={(relation, ids) => attach(under(relation), ids)}
          />
        )}
      </>
    )),
  );
}

/**
 * The form a manager opens, resolved against this reader.
 *
 * Asked for rather than shipped with the tab, for the same reason an action's
 * modal is: a schema means nothing until it has been resolved, and the row it
 * is filled from is checked against the parent on the way.
 */
async function askChildForm(base: string, childId?: string): Promise<SchemaPayload> {
  const response = await fetch(`${base}/form`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(childId === undefined ? {} : { childId }),
    credentials: "same-origin",
  });
  if (!response.ok) throw new Error(`/form answered ${String(response.status)}`);
  return (await response.json()) as SchemaPayload;
}

/** The managers the shell named, or none. A malformed attribute is none. */
function relationsOf(raw: string | undefined): readonly ManagedRelation[] {
  if (raw === undefined) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as readonly ManagedRelation[]) : [];
  } catch {
    return [];
  }
}

/**
 * A create leaves the page it was made on, and the server says where to. The
 * transport does not know about the browser, so the navigation happens here.
 *
 * The message goes with the reader: kept for the next page where there is one,
 * and said here where they stay. Kept all the same, it would come up on
 * whatever page they opened next, about something they had moved on from.
 */
function followed(response: SaveResponse, say: (said: Said) => void): void {
  const said = worded(response.notification);
  if (response.redirect === undefined) {
    if (said !== undefined) say(said);
    return;
  }
  // Before the navigation, not after: `assign` does not come back.
  if (said !== undefined) keepFlash(said);
  globalThis.location.assign(response.redirect);
}

/** A page of the application's own may answer with nothing but the sentence. */
function worded(said: SaveResponse["notification"] | string): Said | undefined {
  return typeof said === "string" ? { title: said, tone: "success" } : said;
}

/**
 * What the server answered a form with.
 *
 * A page where an answer should be is an answer too: a session that ended often
 * sends the sign-in page, with a 200 on it.
 */
async function answerOf(response: Response): Promise<unknown> {
  if (!response.ok) throw new ServerError(response.status);
  try {
    return await response.json();
  } catch (cause) {
    throw new ServerError(response.status, { cause });
  }
}

/**
 * A create posts to the collection; an edit patches the row it names. The shell
 * says which, because only the server knows what the page was opened for.
 */
async function save(
  api: string,
  operation: string,
  id: string | undefined,
  request: SaveRequest,
): Promise<SaveResponse> {
  const editing = operation === "edit" && id !== undefined;
  const response = await fetch(editing ? `${api}/${encodeURIComponent(id)}` : api, {
    method: editing ? "PATCH" : "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
    credentials: "same-origin",
  });

  return (await answerOf(response)) as SaveResponse;
}

/**
 * The round trip carries what the page was opened for. The transport knows
 * about ordering, not about the protocol, so the operation is merged in here
 * rather than threaded through it.
 */
async function send(
  api: string,
  operation: string,
  id: string | undefined,
  request: StateRequest,
  action?: string,
): Promise<StateResponse> {
  const response = await fetch(`${api}/state`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ...request,
      operation,
      ...(id === undefined ? {} : { id }),
      // Names a modal's schema. Absent, the route resolves the resource's own
      // form, which is what every other caller of this wants.
      ...(action === undefined ? {} : { action }),
    }),
    credentials: "same-origin",
  });
  // The route answers with the tree itself; the client's envelope
  // has room for more than that, so the wrapping happens here rather than on
  // the wire.
  return { payload: (await answerOf(response)) as SchemaPayload };
}

/**
 * What a renderer written outside this bundle reaches for.
 *
 * A component nobody here wrote arrives as a type string like any other, and
 * the registry has always been keyed by that string. What it had no way to do
 * was register: this file is a bundle an application does not import, so the
 * call has to be reachable without one — which is what a global is for, and the
 * only thing this bundle puts on `window`.
 *
 * `createElement` rides with it because a renderer with no bundler has no JSX,
 * and one that brought its own React would have two copies and no hooks.
 */
declare global {
  interface Window {
    perch?: PerchGlobal;
  }
}

/**
 * Versioned like the manifest and for the same reason.
 *
 * A plugin compiles against this object and nothing else, so renaming a key on
 * it breaks every plugin at once — silently, at run time, in somebody else's
 * deployment. The number is what a plugin checks before it trusts the rest, and
 * bumping it is what says the check should fail.
 */
export interface PerchGlobal {
  readonly version: number;
  readonly registerComponent: typeof registerComponent;
  readonly createElement: typeof createElement;
}

/** Bumped whenever a key here is renamed, removed, or changes meaning. */
export const PANEL_GLOBAL_VERSION = 1;

export const PERCH_GLOBAL: PerchGlobal = {
  version: PANEL_GLOBAL_VERSION,
  registerComponent,
  createElement,
};

window.perch = PERCH_GLOBAL;

/**
 * Mounted once every deferred script has run, not at the end of this one.
 *
 * A module script registering a renderer is deferred like this one and executes
 * after it, so mounting here drew the page before anything else could say what
 * it draws. `DOMContentLoaded` is the first moment they have all finished —
 * and it has already fired if this bundle was loaded some other way.
 */
function start(): void {
  const element = document.getElementById(MOUNT_ID);
  if (element !== null) mount(element);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}

/**
 * Sends a file the reader chose, and answers with what was staged.
 *
 * Multipart, which is why this is not the state protocol: the form's state
 * rides along as one JSON field so the server can resolve the tree the reader
 * is actually looking at, and the bytes ride beside it rather than through it.
 *
 * A refusal carries the server's own words. It knows the limit and the types,
 * and "that file is 2000 bytes, and the limit is 1000" is worth more to
 * somebody choosing another file than anything this side could invent.
 */
async function sendFile(
  api: string,
  id: string | undefined,
  path: string,
  file: File,
  state: FormState,
): Promise<UploadedFile> {
  const form = new FormData();
  form.set("path", path);
  form.set("state", JSON.stringify(state));
  if (id !== undefined) form.set("id", id);
  form.set("file", file);

  const response = await fetch(`${api}/upload`, {
    method: "POST",
    // The one request here that is not JSON, and a multipart body is one of the
    // three a form on another page can send. A header is not: setting one from
    // another origin asks the panel's permission first, and nothing grants it.
    // The name is written again in the adapter, which is where it is read; a
    // test holds the two together, this package importing no value from either.
    headers: { "x-perch-panel": "1" },
    body: form,
    credentials: "same-origin",
  });

  if (!response.ok) {
    const said: unknown = await response.json().catch(() => undefined);
    const message =
      typeof said === "object" && said !== null && "message" in said
        ? String(said.message)
        : `The upload answered ${String(response.status)}`;
    throw new Error(message);
  }

  return ((await response.json()) as { file: UploadedFile }).file;
}

/**
 * Asks what a searchable field may be set to.
 *
 * The state travels with the term because the server resolves the form before
 * it answers: whether the field is there, and whether the reader may use it,
 * are decisions it makes from the state rather than trusts the client about.
 *
 * A failure raises rather than resolving to nothing. An empty list is a real
 * answer — "nothing matched" — and returning one for a request that never
 * arrived would tell the reader their search worked.
 */
/**
 * Asks for the dialog a select opens to make an option, and sends it back.
 *
 * Two moments, one route. The schema is resolved against whatever the dialog
 * holds, so asking with nothing in it opens the dialog and asking with its
 * values in it is the round trip a dependent field inside it needs — the same
 * resolution both times, which is the point of not having two.
 *
 * The host form's state travels too, because which field this is, and whether
 * this reader may touch it, are decisions the server makes from that state
 * rather than trusts the client about.
 */
/**
 * Takes rows off a record, leaving them where they are.
 *
 * The parent is in the address and the rows are in the body, which is the
 * division every manager route makes: the record being edited is not the
 * request's to choose, and what is being taken off it is exactly the choice.
 */
async function attach(base: string, ids: readonly (string | number)[]): Promise<void> {
  await join(base + "/attach", ids);
}

async function detach(base: string, ids: readonly (string | number)[]): Promise<void> {
  await join(base + "/detach", ids);
}

/** Both verbs, which differ only in where they are sent. */
async function join(at: string, ids: readonly (string | number)[]): Promise<void> {
  const response = await fetch(at, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids }),
    credentials: "same-origin",
  });
  // Raised rather than swallowed: a row still on screen after a join that
  // failed is a page telling the reader the opposite of what happened.
  if (!response.ok) throw new Error(at + " answered " + String(response.status));
}

async function askOptionForm(
  api: string,
  operation: string,
  id: string | undefined,
  path: string,
  data: Record<string, unknown>,
  state: FormState,
): Promise<SchemaPayload> {
  const response = await fetch(`${api}/options/form`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      state,
      operation,
      path,
      data,
      ...(id === undefined ? {} : { id }),
    }),
    credentials: "same-origin",
  });
  if (!response.ok) {
    throw new Error(`/options/form answered ${String(response.status)}`);
  }
  return (await response.json()) as SchemaPayload;
}

/** The write, which answers with the option or with what stopped it. */
async function makeOption(
  api: string,
  operation: string,
  id: string | undefined,
  path: string,
  data: Record<string, unknown>,
  state: FormState,
): Promise<CreatedOption> {
  const response = await fetch(`${api}/options/create`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      state,
      operation,
      path,
      data,
      ...(id === undefined ? {} : { id }),
    }),
    credentials: "same-origin",
  });
  return (await answerOf(response)) as CreatedOption;
}

async function askOptions(
  api: string,
  operation: string,
  id: string | undefined,
  path: string,
  term: string,
  state: FormState,
): Promise<readonly SearchedOption[]> {
  const response = await fetch(`${api}/options`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      state,
      operation,
      path,
      term,
      ...(id === undefined ? {} : { id }),
    }),
    credentials: "same-origin",
  });
  if (!response.ok) throw new Error(`/options answered ${String(response.status)}`);

  return ((await response.json()) as { options: readonly SearchedOption[] }).options;
}

/** What a term finds across the panel. The address is the shell's to know. */
async function searchPanel(address: string, term: string): Promise<SearchAnswer> {
  const query = new URLSearchParams({ search: term });
  const response = await fetch(`${address}?${query.toString()}`, {
    headers: { accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`The search answered ${String(response.status)}`);
  }
  return (await response.json()) as SearchAnswer;
}

/** What a request for rows looks like in an address. */
function asked(request: PageRequest): URLSearchParams {
  const query = new URLSearchParams();
  if (request.sort !== undefined) {
    query.set("sort", `${request.sort.path}:${request.sort.direction}`);
  }
  if (request.page !== undefined) query.set("page", String(request.page));
  if (request.perPage !== undefined) query.set("perPage", String(request.perPage));
  if (request.search !== undefined) query.set("search", request.search);
  for (const [name, value] of Object.entries(request.filters ?? {})) {
    query.set(`filter.${name}`, value);
  }
  return query;
}

/**
 * Asks for a page, in an order and at a number.
 *
 * Both travel as query parameters — the sort as `path:direction`, which is the
 * shape `records-query.ts` reads. Both are checked there against what the
 * columns declared and against the paging depth, so a client that invents
 * either is refused rather than obeyed, and the answer says what it got.
 */
async function records(
  api: string,
  request: PageRequest,
  // Which list of that resource: the rows it holds, or — for a relation joined
  // through a table neither model owns — the rows it could hold.
  what: "records" | "candidates" = "records",
): Promise<RecordsPage> {
  const query = asked(request);
  const response = await fetch(`${api}/${what}?${query.toString()}`, {
    headers: { accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`/${what} answered ${String(response.status)}`);
  }

  return (await response.json()) as RecordsPage;
}

/** The rows a filter by a relation may be set to, or those a term finds. */
async function filterOptions(
  api: string,
  name: string,
  term?: string,
): Promise<readonly ListSelectOption[]> {
  const query = term === undefined ? "" : `?${String(new URLSearchParams({ term }))}`;
  const response = await fetch(
    `${api}/filters/${encodeURIComponent(name)}/options${query}`,
    { headers: { accept: "application/json" } },
  );
  if (!response.ok) {
    throw new Error(`/filters answered ${String(response.status)}`);
  }
  return ((await response.json()) as { options: readonly ListSelectOption[] }).options;
}

/**
 * The list as a file, handed to the browser to save.
 *
 * Fetched rather than followed, so a refusal is a sentence on the page and not
 * a page of its own. The name is the server's, which knows the resource and the
 * day.
 */
async function exportList(
  api: string,
  name: string,
  request: PageRequest,
): Promise<void> {
  const response = await fetch(
    `${api}/actions/${encodeURIComponent(name)}/export?${asked(request).toString()}`,
  );
  if (!response.ok) {
    throw new Error(
      (await saidByTheRoute(response)) ?? "The list could not be exported.",
    );
  }

  const named = /filename="([^"]+)"/.exec(
    response.headers.get("content-disposition") ?? "",
  );
  const address = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = address;
  link.download = named?.[1] ?? "export.csv";
  link.click();
  // Not at once: a browser may read the address after the click has returned.
  setTimeout(() => {
    URL.revokeObjectURL(address);
  }, 60_000);
}

/**
 * The sentence a route wrote for a reader, where it wrote one.
 *
 * Only the one status these routes phrase on purpose: a selection or a list
 * past its ceiling says something a reader can act on. Every other status
 * carries a reason phrase written for a protocol, and a refusal reads "Not
 * Found", which tells somebody looking at a row that it is not there.
 */
async function saidByTheRoute(response: Response): Promise<string | undefined> {
  if (response.status !== 422) return undefined;
  const said = (await response.json().catch(() => null)) as {
    message?: unknown;
  } | null;
  return typeof said?.message === "string" ? said.message : undefined;
}

/**
 * Flipping a switch in a table.
 *
 * One path and one value. Which columns may be written, by whom, and what the
 * value has to be are all the server's, which is why this sends so little and
 * reads the answer rather than assuming it.
 */
async function writeCell(
  api: string,
  id: string | number,
  path: string,
  value: unknown,
): Promise<{ value: unknown; notification?: ActionAnswer["notification"] }> {
  const response = await fetch(`${api}/${encodeURIComponent(String(id))}/cell`, {
    method: "PATCH",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ path, value }),
  });
  if (!response.ok) throw new Error("That did not work. Nothing was changed.");
  return (await response.json()) as {
    value: unknown;
    notification?: ActionAnswer["notification"];
  };
}

/**
 * Pressing a button.
 *
 * The name and the selection, and nothing else. What the action does, who may
 * do it and to which rows are all settled on the server, which is why this
 * sends so little.
 */
async function runAction(
  api: string,
  name: string,
  ids: readonly (string | number)[],
  data?: FormState,
  idempotencyKey?: string,
): Promise<ActionAnswer> {
  const response = await fetch(`${api}/actions/${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      ids,
      ...(data === undefined ? {} : { data }),
      // Names the intent rather than the request, so a retry of the same
      // intent is recognised and a second press is not.
      ...(idempotencyKey === undefined ? {} : { idempotencyKey }),
    }),
  });
  if (!response.ok) {
    throw new Error(
      (await saidByTheRoute(response)) ?? "That did not work. Nothing was changed.",
    );
  }
  return (await response.json()) as ActionAnswer;
}

/**
 * What a modal shows, resolved against this reader.
 *
 * Asked for on opening rather than shipped with the table: a schema means
 * nothing until it has been resolved, and the same refusals the run goes
 * through are asked here — learning you may not act before filling a form in
 * is the only kindness left.
 */
/**
 * What a view opened in place shows.
 *
 * Its own route rather than the form's with an argument: the two are different
 * questions of the server, and only one of them is about something that will
 * be carried out.
 */
async function actionContent(
  api: string,
  name: string,
  ids: readonly (string | number)[],
): Promise<SchemaPayload> {
  const response = await fetch(`${api}/actions/${encodeURIComponent(name)}/content`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ ids }),
  });
  if (!response.ok) throw new Error("That could not be shown.");
  return (await response.json()) as SchemaPayload;
}

async function actionForm(
  api: string,
  name: string,
  ids: readonly (string | number)[],
): Promise<SchemaPayload> {
  const response = await fetch(`${api}/actions/${encodeURIComponent(name)}/form`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ ids }),
  });
  if (!response.ok) throw new Error("That did not work. Nothing was changed.");
  return (await response.json()) as SchemaPayload;
}

/**
 * The address says what is on screen, so reloading it comes back to the same
 * place and sending it to somebody shows them the same thing.
 *
 * Written from the answer rather than from the request, for the reason the
 * controls are: the server caps the paging depth and drops a sort it never
 * declared, so an address built from what was asked can name a page that was
 * never served.
 *
 * Called by `PanelList` for the answer it accepted, never from the fetch: two
 * requests can be in flight, and the one that lands last is not always the one
 * the reader is on. Written from the fetch, an overtaken answer left the table
 * showing one page and the address naming another.
 *
 * `replaceState`, not `pushState`: turning a page would otherwise stack history
 * entries that Back walks through without redrawing anything, since nothing
 * here listens for `popstate`. An address that lies about the page under it is
 * worse than a Back button that leaves the list.
 *
 * Anything else already in the query is left alone — a search or a filter, once
 * either exists, is nobody's business here.
 */
function remember(page: RecordsPage): void {
  const query = new URLSearchParams(globalThis.location.search);

  if (page.search === undefined || page.search === "") query.delete("search");
  else query.set("search", page.search);

  // Every filter the address carries is replaced by what the answer applied:
  // one the server declined has to leave, or reloading would ask for it again.
  for (const key of [...query.keys()]) {
    if (key.startsWith("filter.")) query.delete(key);
  }
  for (const [name, value] of Object.entries(page.filters ?? {})) {
    query.set(`filter.${name}`, value);
  }

  if (page.sort === undefined) query.delete("sort");
  else query.set("sort", `${page.sort.path}:${page.sort.direction}`);

  // The first page is what an address with no page means, so it says nothing.
  if (page.page <= 1) query.delete("page");
  else query.set("page", String(page.page));

  const search = query.toString();
  globalThis.history.replaceState(
    null,
    "",
    `${globalThis.location.pathname}${search === "" ? "" : `?${search}`}`,
  );
}

/**
 * One widget's numbers.
 *
 * The address came from the server with the roster, so nothing is assembled
 * here: a panel under a global prefix is a panel whose addresses the browser
 * could not have worked out.
 */
async function figures(href: string): Promise<WidgetFigures> {
  const response = await fetch(href, {
    headers: { accept: "application/json" },
    credentials: "same-origin",
  });
  // Raised rather than resolved as nothing: a card showing no stats and a card
  // whose request never arrived look identical, and only one of them is worth
  // offering a reader another go at.
  if (!response.ok) throw new Error(`${href} answered ${String(response.status)}`);
  const answered = (await response.json()) as
    { readonly stats: readonly StatNode[] } | { readonly chart: ChartNode };
  return "chart" in answered ? answered.chart : answered.stats;
}

/**
 * The cards the shell named, or none.
 *
 * None is the ordinary case: every page but a dashboard is served without the
 * attribute at all.
 */
function widgetsOf(raw: string | undefined): readonly WidgetCard[] {
  if (raw === undefined) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as readonly WidgetCard[]) : [];
  } catch {
    return [];
  }
}

/** A menu the shell did not send is no menu, not a broken one. */
function groupsOf(raw: string | undefined): readonly NavigationGroup[] {
  if (raw === undefined) return [];
  return JSON.parse(raw) as readonly NavigationGroup[];
}

/** What the panel is called, or nothing where it was given no name. */
function brandOf(raw: string | undefined): Brand | undefined {
  if (raw === undefined) return undefined;
  return JSON.parse(raw) as Brand;
}

/**
 * Who is signed in, as the server decided it.
 *
 * Absent where the panel was told nothing, which is the ordinary case: an
 * application that never declared a user menu gets no bar across the top
 * rather than one saying nothing.
 */
function userMenuOf(raw: string | undefined): PanelUserMenu | undefined {
  if (raw === undefined) return undefined;
  return JSON.parse(raw) as PanelUserMenu;
}

/**
 * The pages this record has, as the server filtered them.
 *
 * Absent on a create, where there is no record yet, and on a resource that
 * declared no page of its own — a record with one page has nothing to choose
 * between.
 */
function recordPagesOf(raw: string | undefined): readonly RecordPage[] {
  if (raw === undefined) return [];
  return JSON.parse(raw) as readonly RecordPage[];
}
