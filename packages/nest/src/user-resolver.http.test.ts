/**
 * A resolver has to be able to ask who is looking. Perch authenticates nobody —
 * the guards decide whether a request gets through, and this decides what the
 * principal they left behind looks like by the time a resolver reads it.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type {
  CallHandler,
  CanActivate,
  ExecutionContext,
  INestApplication,
  NestInterceptor,
  Type,
} from "@nestjs/common";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { SchemaNode, SchemaPayload } from "@perchjs/core";
import { Schema, TextInput } from "@perchjs/core";
import { afterEach, describe, expect, it } from "vitest";
import type { PanelAssets } from "./panel-assets.js";
import type { PanelModuleOptions } from "./panel.module.js";
import { PanelModule } from "./panel.module.js";
import { PanelResource } from "./resource.js";
import type { UserResolver } from "./user-resolver.js";

interface Principal {
  readonly name: string;
  readonly admin: boolean;
}

/** Reads the header a guard would normally have validated. */
@Injectable()
class HeaderGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: Principal;
    }>();
    const name = request.headers["x-user"];
    if (name === undefined) return true;
    request.user = { name, admin: name === "root" };
    return true;
  }
}

/** A panel that keeps its principal somewhere other than `request.user`. */
@Injectable()
class SessionUserResolver implements UserResolver {
  resolve(request: unknown): unknown {
    const headers = (request as { headers?: Record<string, string | undefined> })
      .headers;
    return { name: headers?.["x-session"] ?? "anonymous", admin: false };
  }
}

/** Finds the row behind the header, the way a resolver asking a database does. */
@Injectable()
class LoadingUserResolver implements UserResolver {
  static asked = 0;

  async resolve(request: unknown): Promise<unknown> {
    LoadingUserResolver.asked += 1;
    await new Promise((done) => setTimeout(done, 1));
    const name = headerOf(request, "x-user");
    if (name === "expired") throw new UnauthorizedException();
    if (name === "broken") throw new Error("the database went away");
    return name === undefined ? undefined : { name, admin: name === "root" };
  }
}

/** Leaves the principal from an interceptor, which runs after every guard. */
@Injectable()
class LateUserInterceptor implements NestInterceptor {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): ReturnType<NestInterceptor["intercept"]> {
    const request = context.switchToHttp().getRequest<{ user?: Principal }>();
    request.user = { name: "late", admin: false };
    return next.handle();
  }
}

const headerOf = (request: unknown, name: string): string | undefined =>
  (request as { headers?: Record<string, string | undefined> }).headers?.[name];

/** Open to anybody signed in, asked the way a policy usually asks it. */
@PanelResource({ model: "Badge", slug: "badges" })
class BadgeResource {
  can = {
    viewAny: (user: unknown): boolean => user !== undefined,
    create: (user: unknown): boolean => user !== undefined,
  };

  form(): Schema {
    return Schema.make([TextInput.make("code")]);
  }
}

@PanelResource({ model: "Person", slug: "people" })
class PersonResource {
  form(): Schema {
    return Schema.make([
      TextInput.make("name").label(({ user }) => `Name — ${label(user)}`),
      // Only an administrator may see this field, so only an administrator may
      // send a value for it.
      TextInput.make("salary").visible(({ user }) => isAdmin(user)),
    ]);
  }
}

const isAdmin = (user: unknown): boolean =>
  (user as Principal | undefined)?.admin === true;
const label = (user: unknown): string =>
  (user as Principal | undefined)?.name ?? "nobody";

function assets(): PanelAssets {
  const directory = mkdtempSync(join(tmpdir(), "perch-user-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  return {
    directory,
    entries: { "panel.js": "panel-a1b2c3d4.js", "panel.css": "panel-e5f6a7b8.css" },
    chunks: [],
  };
}

let app: INestApplication | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function serve(
  userResolver?: Type<UserResolver>,
  interceptor?: NestInterceptor,
): Promise<string> {
  const base = {
    path: "/admin",
    resources: [PersonResource, BadgeResource],
    guards: [HeaderGuard],
    assets: assets(),
  } satisfies PanelModuleOptions;

  const moduleRef = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot(
        userResolver === undefined ? base : { ...base, userResolver },
      ),
    ],
  }).compile();

  app = moduleRef.createNestApplication();
  if (interceptor !== undefined) app.useGlobalInterceptors(interceptor);
  app.useLogger(false);
  await app.listen(0);
  return await app.getUrl();
}

async function post(
  url: string,
  headers: Record<string, string>,
  state: Record<string, unknown> = {},
): Promise<SchemaPayload> {
  const response = await fetch(`${url}/admin/api/people/state`, {
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({ state, dirtyPath: "name", operation: "create" }),
  });
  return (await response.json()) as SchemaPayload;
}

const field = (payload: SchemaPayload, path: string): SchemaNode | undefined =>
  payload.schema.children?.find((node) => node.path === path);

describe("the principal reaches the resolvers", () => {
  it("is read off request.user by default", async () => {
    const url = await serve();

    expect(field(await post(url, { "x-user": "ada" }), "name")?.label).toBe(
      "Name — ada",
    );
  });

  it("is whatever a configured resolver says instead", async () => {
    const url = await serve(SessionUserResolver);

    expect(field(await post(url, { "x-session": "grace" }), "name")?.label).toBe(
      "Name — grace",
    );
  });

  it("is absent when no guard left one", async () => {
    const url = await serve();

    expect(field(await post(url, {}), "name")?.label).toBe("Name — nobody");
  });

  it("reaches the page as well as the API", async () => {
    const url = await serve();
    const html = await (
      await fetch(`${url}/admin/people/create`, { headers: { "x-user": "ada" } })
    ).text();

    expect(html).toContain("Name — ada");
  });
});

describe("a field the principal may not see", () => {
  it("is absent for everyone else", async () => {
    const url = await serve();

    expect(field(await post(url, { "x-user": "ada" }), "salary")).toBeUndefined();
    expect(field(await post(url, { "x-user": "root" }), "salary")).toBeDefined();
  });

  it("refuses a value they send for it anyway", async () => {
    const url = await serve();
    const payload = await post(url, { "x-user": "ada" }, { name: "Ada", salary: 999 });

    expect(payload.state["salary"]).toBeUndefined();
  });

  it("keeps the value an administrator sends", async () => {
    // This is what says the admission passes carry the principal. Resolving
    // them for nobody hides the field from everybody, so the boundary holds and
    // the administrator's own value is thrown away instead.
    const url = await serve();
    const payload = await post(
      url,
      { "x-user": "root" },
      { name: "Root", salary: 999 },
    );

    expect(payload.state["salary"]).toBe(999);
  });
});

describe("a resolver that has to wait for its answer", () => {
  const status = async (
    url: string,
    path: string,
    init: RequestInit = {},
  ): Promise<number> => (await fetch(`${url}/admin/${path}`, init)).status;

  const creating = (headers: Record<string, string> = {}): RequestInit => ({
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({ state: {}, dirtyPath: "code", operation: "create" }),
  });

  it("hands over the user, not the promise of one", async () => {
    const url = await serve(LoadingUserResolver);
    const payload = await post(url, { "x-user": "root" }, { salary: 999 });

    expect(field(payload, "name")?.label).toBe("Name — root");
    expect(payload.state["salary"]).toBe(999);
  });

  it("does not let nobody through a policy that asks whether there is a user", async () => {
    // The promise of nobody is still something, so this policy said yes to it.
    const url = await serve(LoadingUserResolver);

    expect(await status(url, "badges/create")).toBe(404);
    expect(await status(url, "api/badges/state", creating())).toBe(404);
    expect(await (await fetch(`${url}/admin/people/create`)).text()).not.toContain(
      "/admin/badges",
    );

    const signedIn = { "x-user": "ada" };
    expect(await status(url, "badges/create", { headers: signedIn })).toBe(200);
    expect(await status(url, "api/badges/state", creating(signedIn))).toBe(200);
  });

  it("is asked once for a page, however many parts of it read the user", async () => {
    const url = await serve(LoadingUserResolver);
    LoadingUserResolver.asked = 0;

    await status(url, "people/create", { headers: { "x-user": "ada" } });
    expect(LoadingUserResolver.asked).toBe(1);

    // And again for the next request: an answer kept is one reader's shown to
    // another.
    await status(url, "people/create", { headers: { "x-user": "root" } });
    expect(LoadingUserResolver.asked).toBe(2);
  });

  it("is not asked for a stylesheet", async () => {
    const url = await serve(LoadingUserResolver);
    LoadingUserResolver.asked = 0;

    expect(await status(url, "assets/panel-e5f6a7b8.css")).toBe(200);
    expect(LoadingUserResolver.asked).toBe(0);
  });

  it("serves nothing when it fails", async () => {
    const url = await serve(LoadingUserResolver);
    const as = (name: string): RequestInit => ({ headers: { "x-user": name } });

    expect(await status(url, "people/create", as("broken"))).toBe(500);
    expect(await status(url, "people/create", as("expired"))).toBe(401);
  });

  it("keeps two readers asking at once apart", async () => {
    const url = await serve(LoadingUserResolver);
    const names = Array.from({ length: 40 }, (_, index) => `reader-${String(index)}`);
    const labels = await Promise.all(
      names.map(
        async (name) => field(await post(url, { "x-user": name }), "name")?.label,
      ),
    );

    expect(labels).toEqual(names.map((name) => `Name — ${name}`));
  });
});

describe("a principal left by an interceptor of the application", () => {
  it("is read, although it arrives after every guard", async () => {
    const url = await serve(undefined, new LateUserInterceptor());

    expect(field(await post(url, {}), "name")?.label).toBe("Name — late");
  });
});
