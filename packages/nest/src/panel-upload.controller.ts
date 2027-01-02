/**
 * `POST {path}/api/:resource/upload`.
 *
 * The one route in the panel whose body is not JSON. A file goes up when it is
 * chosen, lands in the staging prefix, and answers with a key the
 * form carries like any other string — so the resolution cycle never holds a
 * byte, and the trust boundary judges a handle rather than an attachment.
 *
 * Every rule the field declared is enforced here and nowhere else that counts.
 * A file input's `accept` filters a dialog and a size check in the page is a
 * courtesy; both are gone the moment somebody posts here directly, which they
 * will.
 *
 * The refusals say what is wrong with the file, because the reader chose it and
 * has to be able to choose another. They say nothing about the form: a path
 * that is not a `FileUpload`, a field they may not write, and a resource they
 * may not reach all answer the same 404 the rest of the panel answers.
 */
import {
  Controller,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
  Req,
  UnprocessableEntityException,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type {
  DataAdapter,
  FormState,
  ResolveResult,
  Row,
  Schema,
  StagedFile,
} from "@perchjs/core";
import { FileUpload } from "@perchjs/core";
import { admit } from "./admission.js";
import { authorize } from "./authorization.js";
import { PANEL_DATA_ADAPTER } from "./data-adapter.token.js";
import { withoutNulls } from "./null-characters.js";
import { recordId } from "./record-id.js";
import { childOf, reachManager } from "./relation-reach.js";
import { ResourceRegistry } from "./resource-registry.js";
import type { PanelDisks } from "./storage.token.js";
import { PANEL_STORAGE } from "./storage.token.js";
import { PanelPrincipals } from "./principal.js";

/**
 * What the multipart parser hands over.
 *
 * Declared structurally rather than imported: the shape is multer's, and taking
 * `@types/multer` for four properties would be a dependency for a type.
 */
interface UploadedPart {
  readonly originalname: string;
  readonly mimetype: string;
  readonly size: number;
  readonly buffer: Uint8Array;
}

/**
 * What the parser will take before it stops reading, whatever any field says.
 *
 * Not the policy — `.maxSize()` is, and it is checked below — but a backstop,
 * because without one the bytes are buffered whole and only then refused, which
 * makes a route anybody authorised can reach into a way to exhaust the process.
 *
 * A constant rather than an option because the interceptor is built when this
 * class is defined, before any module has been configured. Making it settable
 * means building the interceptor per module, which is a change to how the route
 * is mounted rather than to this number.
 */
export const UPLOAD_CEILING_BYTES = 32 * 1024 * 1024;

/**
 * What else the parser is told, beside the ceiling.
 *
 * This route reads four names — `path`, `state`, `id` and `file` — and every
 * one of them is flat, so a name carrying brackets is not one it has a use
 * for. Saying so is not tidiness. The parser reads a bracket group of digits
 * as an array index and the index is unbounded, so one name can claim a
 * length; a second name on the same base then walks that length to turn the
 * array into an object, synchronously, before any of this file runs. Measured
 * on multer 2.4.0 at the ceiling above and nothing else: `items[4294967294]`
 * holds the event loop for 100 seconds, and the route answers 200 afterwards
 * as though nothing had happened. The guard exists and is off unless asked
 * for.
 *
 * Depth rather than the newer index limit, for two reasons. The refusal has to
 * arrive as a refusal: `LIMIT_FIELD_NESTING` is a code the Express adapter
 * maps to 400, while `LIMIT_FIELD_ARRAY_INDEX` is one it does not know, and an
 * error it does not know is returned unwrapped and leaves as a 500 with a
 * stack trace in the log. And depth has been read since multer 2.2.0, where
 * the index limit needs 2.4.0 — an option an older parser does not know is
 * not refused, it is ignored, so the narrower one protects fewer of the
 * installations this package says it supports.
 *
 * Both routes are told from here, so the two cannot drift. Declared as a
 * binding rather than inline because the adapter's own type lists what busboy
 * took and stops there; multer reads this from the same object.
 */
const UPLOAD_LIMITS = {
  fileSize: UPLOAD_CEILING_BYTES,
  fieldNestingDepth: 0,
};

/**
 * A browser writes the file's name in UTF-8 and says so nowhere. The parser
 * assumes Latin-1 where nothing is said, so "été" came back as "Ã©tÃ©".
 *
 * A binding for the reason above: the adapter's type does not list it.
 */
const NAMES_IN_UTF8 = { defParamCharset: "utf8" };

export interface UploadAnswer {
  readonly file: StagedFile;
}

@Controller("api/:resource")
export class PanelUploadController {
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

  @Post("upload")
  @HttpCode(200)
  // Memory, because the port takes bytes, and bounded twice: the parser stops
  // at the ceiling so nothing larger is ever held, and the field's own limit is
  // checked below.
  @UseInterceptors(FileInterceptor("file", { limits: UPLOAD_LIMITS, ...NAMES_IN_UTF8 }))
  async upload(
    @Param("resource") slug: string,
    @UploadedFile() part: UploadedPart | undefined,
    @Req() request: unknown,
  ): Promise<UploadAnswer> {
    const body = readBody(request);
    const resource = this.#registry.get(slug);
    if (resource === undefined) throw new NotFoundException();

    const user = this.#principals.of(request);
    const record = await this.#record(resource.metadata.model, body);
    const verdict = await authorize(
      resource.instance.can,
      record === null ? "create" : "edit",
      user,
      record ?? undefined,
    );
    if (verdict !== "allowed") throw new NotFoundException();

    // Resolved with the state the reader has on screen, and through admission
    // rather than from it: a field whose visibility depends on another is
    // invisible to an empty tree, and the reader looking straight at the
    // control would be told the field does not exist.
    const { tree } = await admit({
      schema: this.#registry.formFor(resource),
      state: body.state,
      operation: record === null ? "create" : "edit",
      user,
      record,
      ...(record === null ? {} : { shown: () => Promise.resolve(record) }),
    });

    return await this.#stage(tree, body.path, part);
  }

  /**
   * `POST {path}/api/:resource/:id/relations/:relation/upload`.
   *
   * A file for a manager's own form. The field is declared there rather than on
   * the resource, so the resource's route would not find the path at all — and
   * a control that stages nothing is a control the reader fills for nothing.
   */
  @Post(":id/relations/:relation/upload")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("file", { limits: UPLOAD_LIMITS, ...NAMES_IN_UTF8 }))
  async uploadToChild(
    @Param("resource") slug: string,
    @Param("id") id: string,
    @Param("relation") relation: string,
    @UploadedFile() part: UploadedPart | undefined,
    @Req() request: unknown,
  ): Promise<UploadAnswer> {
    const body = readBody(request);
    const user = this.#principals.of(request);

    let schema: Schema | undefined;
    const { data, scope, owner } = await reachManager({
      data: this.#data,
      resource: this.#registry.get(slug),
      parentId: id,
      relation,
      user,
      needs: (manager) => {
        schema = manager.state.form;
        // Filling a field on a form is doing what that form is for, so the
        // permission asked is the one the write will ask.
        return schema === undefined
          ? undefined
          : body.id === undefined
            ? "create"
            : "edit";
      },
    });
    if (schema === undefined) throw new NotFoundException();

    // The row being edited, checked against the parent first — the same door
    // reading the form and writing it go through.
    const record =
      body.id === undefined ? null : (await childOf(data, scope, owner, body.id)).row;

    const { tree } = await admit({
      schema,
      state: body.state,
      operation: record === null ? "create" : "edit",
      user,
      record,
      ...(record === null ? {} : { shown: () => Promise.resolve(record) }),
    });

    return await this.#stage(tree, body.path, part);
  }

  /**
   * The field the path names, and the file it accepts.
   *
   * Shared, because which schema declared the field is the only thing the two
   * routes differ by. Everything from here — may they fill it, which disk, how
   * large, what type — is the field's own answer.
   */
  async #stage(
    tree: ResolveResult,
    path: string,
    part: UploadedPart | undefined,
  ): Promise<UploadAnswer> {
    const found = tree.nodes.find(
      (node): node is typeof node & { component: FileUpload } =>
        node.component instanceof FileUpload && node.path === path,
    );
    if (found === undefined) throw new NotFoundException();
    // A field they may not write is a field they may not fill.
    if (!found.visible || found.disabled || found.readOnly)
      throw new NotFoundException();

    const field = found.component;
    const disk = this.#disks[field.state.disk];
    if (disk === undefined) throw new NotFoundException();

    if (part === undefined) throw new UnprocessableEntityException("No file was sent.");
    const { maxSize } = field.state;
    if (maxSize !== undefined && part.size > maxSize) {
      throw new UnprocessableEntityException(
        `That file is ${String(part.size)} bytes, and the limit is ${String(maxSize)}.`,
      );
    }
    if (!field.accepts(part.mimetype)) {
      throw new UnprocessableEntityException(
        `Files of type ${part.mimetype} are not accepted.`,
      );
    }

    const file = await disk.stage({
      name: part.originalname,
      type: part.mimetype,
      bytes: part.buffer,
    });
    return { file };
  }

  async #record(model: string, body: UploadBody): Promise<Row | null> {
    if (body.id === undefined || this.#data === null) return null;

    const key = recordId(this.#data, model, body.id);
    if (key === null) throw new NotFoundException();

    const row = await this.#data.findOne(model, key);
    if (row === null) throw new NotFoundException();
    return row;
  }
}

interface UploadBody {
  readonly path: string;
  readonly state: FormState;
  readonly id?: string;
}

/**
 * The fields beside the file, which multipart carries as text.
 *
 * A malformed envelope is refused, and that is the only message here about the
 * request rather than about the file.
 */
function readBody(request: unknown): UploadBody {
  // Read after the panel's interceptor, which ran before this was parsed.
  const body = withoutNulls((request as { body?: unknown }).body);
  if (typeof body !== "object" || body === null) throw new NotFoundException();

  const { path, id, state } = body as Record<string, unknown>;
  if (typeof path !== "string" || path.length === 0) throw new NotFoundException();

  return {
    path,
    // Multipart carries text, so the form's state arrives as one field of JSON.
    // Unreadable is empty rather than an error: it goes through admission like
    // anything else a client sends, which is where it stops being trusted.
    state: readState(state),
    ...(typeof id === "string" && id.length > 0 ? { id } : {}),
  };
}

function readState(raw: unknown): FormState {
  if (typeof raw !== "string" || raw === "") return {};
  try {
    const parsed: unknown = withoutNulls(JSON.parse(raw));
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as FormState)
      : {};
  } catch {
    return {};
  }
}
