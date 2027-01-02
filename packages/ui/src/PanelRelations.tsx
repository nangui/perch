/**
 * A record's children, under the form that edits it.
 *
 * One tab per manager, and a tab's rows are fetched when it is opened rather
 * than shipped with the page: a record with six managers costs one page, not
 * seven. What comes back is a page of records like any other, so the table
 * inside a tab is the same one the list page draws — sorting, filtering,
 * paging and actions included.
 */
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import type { ActionNode, FormState, Row, SchemaPayload } from "@perchjs/core";
import type { UploadedFile } from "./node-props.js";
import { ConfirmDialog } from "./ConfirmDialog.js";
import { PanelForm } from "./PanelForm.js";
import type { ActionAnswer, PageRequest, RecordsPage } from "./PanelList.js";
import type { FilterOptions } from "./RelationFilter.js";
import { PanelList } from "./PanelList.js";
import type {
  SaveRequest,
  SaveResponse,
  StateRequest,
  StateResponse,
} from "./transport.js";
import { TabStrip } from "./Tabs.js";

export interface ManagedRelation {
  readonly relation: string;
  readonly label: string;
  /** Whether it declares a form. Without one the tab lists and acts only. */
  readonly writable?: true;
  /**
   * Whether its rows are joined to this record rather than owned by it.
   *
   * They are attached and detached, never created and deleted: the row exists
   * on its own, and what changes is whether it is joined here. So the tab
   * offers detaching and no edit at all — there is nothing on such a row that
   * belongs to this parent to change.
   */
  readonly joined?: true;
  /** Which of the tab's own buttons this reader is refused, where any is. */
  readonly refuses?: readonly ("create" | "edit" | "attach" | "detach")[];
}

/**
 * What to call a row in the picker.
 *
 * The first column the table draws that has something in it. Not the first
 * value in the row: a projected row carries a key and an image address as
 * readily as a name, and a button announced as a file path is worse than one
 * announced by its number.
 */
function nameOf(row: Row, page: RecordsPage): string {
  for (const column of page.columns.columns) {
    const held = row[column.path];
    if (typeof held === "string" && held !== "") return held;
    if (typeof held === "number") return String(held);
  }
  // The key, where no column held words. Named rather than stringified
  // blindly: a row carries whatever the projection put in it, and `[object
  // Object]` on a button is worse than a blank one.
  const key = row[page.recordKey];
  return typeof key === "string" || typeof key === "number" ? String(key) : "";
}

/** Which child a form is about: a new one, or the row a key names. */
type Editing = { readonly relation: string; readonly childId?: string };

/** What a tab holds: nothing yet, a page, or why there is none. */
type Held = { readonly page: RecordsPage } | { readonly failed: string } | undefined;

/** What the dialog holds: nothing yet, the form, or why there is none. */
type Asked =
  { readonly schema: SchemaPayload } | { readonly failed: string } | undefined;

export interface PanelRelationsProps {
  readonly relations: readonly ManagedRelation[];
  readonly fetchPage: (relation: string, request: PageRequest) => Promise<RecordsPage>;
  /** The rows a filter by a relation may be set to, on that manager's list. */
  readonly filterOptions?: (
    relation: string,
    ...asked: Parameters<FilterOptions>
  ) => ReturnType<FilterOptions>;
  readonly runAction: (
    relation: string,
    name: string,
    ids: readonly (string | number)[],
    data?: FormState,
    idempotencyKey?: string,
  ) => Promise<ActionAnswer>;
  readonly actionForm: (
    relation: string,
    name: string,
    ids: readonly (string | number)[],
  ) => Promise<SchemaPayload>;
  readonly actionState: (
    relation: string,
    name: string,
  ) => (request: StateRequest) => Promise<StateResponse>;
  /** The manager's own form, resolved. Absent means no tab can be written to. */
  readonly childForm?: (relation: string, childId?: string) => Promise<SchemaPayload>;
  /** Its round trips, which a dependent field inside it needs. */
  readonly childState?: (
    relation: string,
    childId?: string,
  ) => (request: StateRequest) => Promise<StateResponse>;
  readonly saveChild?: (
    relation: string,
    childId: string | undefined,
    state: FormState,
    /** To be sent beside the state, for the save to be judged against. */
    opened?: SaveRequest["opened"],
  ) => Promise<SaveResponse>;
  /** Stages a file for a field the manager's own form declares. */
  /**
   * Takes a row off this record, leaving it where it is.
   *
   * Absent where the host cannot ask, which is every tab whose rows this record
   * owns — the tab then offers an edit instead, and neither is drawn without
   * the capability behind it.
   */
  readonly detachChild?: (
    relation: string,
    ids: readonly (string | number)[],
  ) => Promise<void>;
  /**
   * The rows this record could be joined to, and the joining itself.
   *
   * Two capabilities because they are two moments, and both absent on a tab
   * whose rows this record owns: there, a row is put under it by writing one.
   */
  readonly candidates?: (relation: string) => Promise<RecordsPage>;
  readonly attachChild?: (
    relation: string,
    ids: readonly (string | number)[],
  ) => Promise<void>;
  readonly uploadChildFile?: (
    relation: string,
    childId: string | undefined,
    path: string,
    file: File,
    state: FormState,
  ) => Promise<UploadedFile>;
}

/** The action the tab adds to every row. Its own, carried out by this file. */
const EDIT: ActionNode = {
  type: "EditAction",
  name: "perch-edit-child",
  trigger: "run",
};

/**
 * The other one, for a row this record does not own.
 *
 * Worded as taking off rather than deleting, because that is what it does: the
 * row goes on existing, and stops being one of this record's. A button saying
 * "Delete" over that would be asking somebody to agree to something else.
 *
 * It carries no confirmation, and not because none was wanted: an action the
 * tab carries out itself never reaches the dialog the declared ones go through,
 * so one written here would be a promise nothing keeps. What makes a single
 * press tolerable meanwhile is that nothing is destroyed — the row is where it
 * was, and attaching it again puts it back.
 */
const DETACH: ActionNode = {
  type: "DetachAction",
  name: "perch-detach-child",
  label: "Detach",
  trigger: "run",
};

export function PanelRelations({
  relations,
  fetchPage,
  filterOptions,
  runAction,
  actionForm,
  actionState,
  childForm,
  childState,
  saveChild,
  detachChild,
  candidates,
  attachChild,
  uploadChildFile,
}: PanelRelationsProps): ReactNode {
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState<Readonly<Record<string, Held>>>({});
  const [editing, setEditing] = useState<Editing | undefined>(undefined);
  /** The tab whose picker is open, and what it has to offer. */
  const [picking, setPicking] = useState<string | undefined>(undefined);
  const [offer, setOffer] = useState<RecordsPage | undefined>(undefined);
  /** Bumped to remount a tab's list, which is how it is made to read again. */
  const [again, setAgain] = useState<Readonly<Record<string, number>>>({});
  const [asked, setAsked] = useState<Asked>(undefined);
  // Held while a write is in flight, so nothing dismisses the dialog out from
  // under a refusal that has not arrived yet.
  const [saving, setSaving] = useState(false);
  // What each tab was last showing — its order, its filters, the page it was
  // on. A write invalidates the rows, not what the reader was looking at.
  const [shown, setShown] = useState<Readonly<Record<string, PageRequest>>>({});
  // What the last write said, shown where an action's answer is shown. A
  // create can sort onto a page the reader is not on, so the row appearing is
  // not something they can be left to notice.
  const [said, setSaid] = useState<ActionAnswer["notification"] | undefined>(undefined);
  const open = relations[at];

  /** Opens the form over the tab, once the server has resolved it. */
  /**
   * Takes a row off this record, and reads the tab again.
   *
   * Again rather than removed from what is held: the page it was on may have
   * had twenty-five rows and now has twenty-four, and the server is the one
   * that knows what fills the gap. Guessing would show a page that is right
   * until somebody turns it.
   */
  async function letGo(relation: string, id: string | number): Promise<void> {
    if (detachChild === undefined) return;
    await detachChild(relation, [id]);
    const page = await fetchPage(relation, {});
    setHeld((was) => ({ ...was, [relation]: { page } }));
    // Remounted, not merely re-rendered. A list reads the page it was given
    // once and keeps its own from then on — the same rule its form half
    // follows — so handing it a newer one changes nothing a reader can see.
    setAgain((was) => ({ ...was, [relation]: (was[relation] ?? 0) + 1 }));
  }

  /** Opens the picker on what this record could be joined to. */
  function pick(relation: string): void {
    if (candidates === undefined) return;
    setOffer(undefined);
    setPicking(relation);
    void candidates(relation).then(
      (page) => {
        setOffer(page);
      },
      () => {
        // Left empty rather than left waiting: a dialog that never fills reads
        // as a slow network, and this reader would wait for it.
        setPicking(undefined);
      },
    );
  }

  /** Joins one, then reads the tab again — the row is now on the other side. */
  async function take(relation: string, id: string | number): Promise<void> {
    if (attachChild === undefined) return;
    setPicking(undefined);
    await attachChild(relation, [id]);
    const page = await fetchPage(relation, {});
    setHeld((was) => ({ ...was, [relation]: { page } }));
    setAgain((was) => ({ ...was, [relation]: (was[relation] ?? 0) + 1 }));
  }

  function edit(relation: string, childId?: string): void {
    if (childForm === undefined) return;
    setAsked(undefined);
    setEditing({ relation, ...(childId === undefined ? {} : { childId }) });
    void childForm(relation, childId).then(
      (schema) => {
        setAsked({ schema });
      },
      (error: unknown) => {
        // Said rather than swallowed. Closing the dialog silently leaves a
        // reader who pressed a button with no idea whether anything happened.
        setAsked({
          failed: error instanceof Error ? error.message : "Could not open that.",
        });
      },
    );
  }

  function shut(): void {
    setEditing(undefined);
    setAsked(undefined);
  }

  /** After a write: the page is stale, so it is dropped and asked for again. */
  function written(relation: string, notification: SaveResponse["notification"]): void {
    shut();
    setSaid(notification);
    // What the reader was looking at, kept — read off the answer that is being
    // dropped rather than off any request, because the server caps the paging
    // depth and drops a sort it never declared.
    const at = held[relation];
    if (at !== undefined && "page" in at) {
      setShown((was) => ({ ...was, [relation]: asking(at.page) }));
    }
    // Dropped rather than patched: what a write did to the page — which rows,
    // in what order, on which page of how many — is the server's to say.
    setHeld((was) =>
      Object.fromEntries(Object.entries(was).filter(([name]) => name !== relation)),
    );
  }

  useEffect(() => {
    if (open === undefined || held[open.relation] !== undefined) return;

    let live = true;
    void fetchPage(open.relation, shown[open.relation] ?? {}).then(
      (page) => {
        // The tab may have been left before this landed. Kept anyway — it is
        // the answer for that tab, and dropping it means fetching it again.
        if (live) setHeld((was) => ({ ...was, [open.relation]: { page } }));
      },
      (error: unknown) => {
        if (!live) return;
        setHeld((was) => ({
          ...was,
          [open.relation]: {
            failed: error instanceof Error ? error.message : "Could not load these.",
          },
        }));
      },
    );
    return () => {
      live = false;
    };
  }, [open, held, shown, fetchPage]);

  if (relations.length === 0 || open === undefined) return null;

  return (
    <div className="perch-relations">
      <div className="perch-relations__head">
        <TabStrip
          tabs={relations.map((one) => ({ id: panelId(one), label: one.label }))}
          at={at}
          choose={setAt}
        />
        {open.writable === true &&
        childForm !== undefined &&
        open.refuses?.includes("create") !== true ? (
          <button
            type="button"
            className="perch-button perch-button--primary"
            // "Add" on screen and the tab beside it for context. The label is
            // the manager's, which is a plural — "Add Tasks" adds one task.
            aria-label={`Add to ${open.label}`}
            onClick={() => {
              edit(open.relation);
            }}
          >
            Add
          </button>
        ) : null}
        {open.joined === true &&
        candidates !== undefined &&
        attachChild !== undefined &&
        open.refuses?.includes("attach") !== true ? (
          <button
            type="button"
            className="perch-button perch-button--primary"
            // Attach rather than add: nothing is made here. A row that already
            // exists starts being one of this record's.
            aria-label={`Attach to ${open.label}`}
            onClick={() => {
              pick(open.relation);
            }}
          >
            Attach
          </button>
        ) : null}
      </div>
      {relations.map((one, index) => (
        <div
          key={one.relation}
          id={panelId(one)}
          role="tabpanel"
          aria-labelledby={`${panelId(one)}-tab`}
          className="perch-relations__body"
          hidden={index !== at}
        >
          {/* Only the open one is built. A hidden tab that rendered its table
              would fetch nothing — it has no page — but it would still put a
              table's worth of controls in the tab order. */}
          {index === at ? body(one, held[one.relation]) : null}
        </div>
      ))}

      {picking === undefined ? null : (
        <ConfirmDialog
          open
          confirmation={{ heading: "Attach" }}
          onCancel={() => {
            setPicking(undefined);
          }}
        >
          {offer === undefined ? (
            <p className="perch-modal__description" role="status">
              Loading…
            </p>
          ) : offer.rows.length === 0 ? (
            <p className="perch-modal__description" role="status">
              There is nothing left to attach.
            </p>
          ) : (
            <ul className="perch-attach">
              {offer.rows.map((row) => {
                const key = row[offer.recordKey];
                if (typeof key !== "string" && typeof key !== "number") return null;
                return (
                  <li key={String(key)}>
                    <button
                      type="button"
                      className="perch-attach__row"
                      onClick={() => {
                        void take(picking, key);
                      }}
                    >
                      {nameOf(row, offer)}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ConfirmDialog>
      )}
      {/* Rendered only while something is being written, so the element is not
          in the page — nor in the accessibility tree — the rest of the time. */}
      {editing === undefined || saveChild === undefined ? null : (
        <ConfirmDialog
          open
          confirmation={{ heading: editing.childId === undefined ? "Add" : "Edit" }}
          // Escape and the backdrop are held off while a write is in flight:
          // a refusal that arrives after the dialog has gone has nowhere to be
          // shown, and the reader is told nothing.
          busy={saving}
          onCancel={shut}
        >
          {asked === undefined || childState === undefined ? (
            <p className="perch-modal__description" role="status">
              Loading…
            </p>
          ) : "failed" in asked ? (
            <p className="perch-modal__description" role="alert">
              {asked.failed}
            </p>
          ) : (
            // The page form, in a dialog. A dependent field, a validation
            // message and a file all work here because it is the same
            // component talking to the same cycle.
            <PanelForm
              key={`${editing.relation}/${editing.childId ?? "new"}`}
              initial={asked.schema}
              send={childState(editing.relation, editing.childId)}
              submitLabel="Save"
              {...(uploadChildFile === undefined
                ? {}
                : {
                    uploadFile: (path: string, file: File, state: FormState) =>
                      uploadChildFile(
                        editing.relation,
                        editing.childId,
                        path,
                        file,
                        state,
                      ),
                  })}
              save={async ({ state, opened }) => {
                setSaving(true);
                try {
                  const answer = await saveChild(
                    editing.relation,
                    editing.childId,
                    state,
                    opened,
                  );
                  if (answer.errors === undefined) {
                    written(editing.relation, answer.notification);
                    return {};
                  }
                  return {
                    errors: answer.errors,
                    ...(answer.payload === undefined
                      ? {}
                      : { payload: answer.payload }),
                    ...(answer.moved === undefined ? {} : { moved: answer.moved }),
                  };
                } finally {
                  setSaving(false);
                }
              }}
            />
          )}
        </ConfirmDialog>
      )}
    </div>
  );

  function body(one: ManagedRelation, what: Held): ReactNode {
    if (what === undefined) {
      return (
        <p className="perch-relations__waiting" role="status">
          Loading…
        </p>
      );
    }
    if ("failed" in what) {
      return (
        <p className="perch-relations__failed" role="alert">
          {what.failed}
        </p>
      );
    }
    const writable =
      one.writable === true &&
      childForm !== undefined &&
      one.refuses?.includes("edit") !== true;
    // A joined tab offers detaching instead, and never an edit: the two are
    // exclusive because a row is either this record's to change or somebody
    // else's to let go of.
    // Only where the manager declared no detach of its own. A declared one is
    // drawn by the table like any other action, goes through the confirmation
    // dialog, and is carried out by the route — all things this synthetic one
    // cannot do. It stays for a tab that declared nothing, so a join is never
    // left with no way to let a row go.
    const declaresDetach = what.page.columns.actions.some(
      (action) => action.type === "DetachAction",
    );
    const detachable =
      one.joined === true &&
      detachChild !== undefined &&
      !declaresDetach &&
      one.refuses?.includes("detach") !== true;

    return (
      <PanelList
        key={`${one.relation}:${String(again[one.relation] ?? 0)}`}
        within
        initial={what.page}
        title={one.label}
        {...(said === undefined ? {} : { flash: said })}
        {...(detachable
          ? {
              rowActions: [DETACH],
              onRowAction: (_name: string, row: Row) => {
                const key = row[what.page.recordKey];
                if (typeof key !== "string" && typeof key !== "number") return;
                void letGo(one.relation, key);
              },
            }
          : writable
            ? {
                rowActions: [EDIT],
                onRowAction: (_name: string, row: Row) => {
                  const key = row[what.page.recordKey];
                  if (typeof key !== "string" && typeof key !== "number") return;
                  edit(one.relation, String(key));
                },
              }
            : {})}
        fetchPage={(request) => fetchPage(one.relation, request)}
        {...(filterOptions === undefined
          ? {}
          : {
              filterOptions: (...asked: Parameters<FilterOptions>) =>
                filterOptions(one.relation, ...asked),
            })}
        runAction={(name, ids, data, idempotencyKey) =>
          runAction(one.relation, name, ids, data, idempotencyKey)
        }
        actionForm={(name, ids) => actionForm(one.relation, name, ids)}
        actionState={(name) => actionState(one.relation, name)}
        // The page it turns to is this tab's, not the address's: a form page
        // is about the record, and its query string says nothing about which
        // page of which tab is showing.
        onPage={(page) => {
          setHeld((was) => ({ ...was, [one.relation]: { page } }));
        }}
      />
    );
  }
}

/**
 * The page that is on screen, as the request that would ask for it again.
 *
 * A write invalidates the rows and nothing else. Asked for from scratch, a
 * reader who edited a row on the third page of a filtered tab came back to the
 * first page of an unfiltered one.
 */
function asking(page: RecordsPage): PageRequest {
  return {
    ...(page.sort === undefined ? {} : { sort: page.sort }),
    page: page.page,
    perPage: page.perPage,
    ...(page.search === undefined ? {} : { search: page.search }),
    ...(page.filters === undefined ? {} : { filters: page.filters }),
  };
}

/** Namespaced, because a relation could be called the same as a form's tab. */
function panelId(one: ManagedRelation): string {
  return `perch-relation-${one.relation}`;
}
