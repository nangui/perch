/**
 * Who a visitor to the public demo is allowed to claim to be.
 *
 * Anybody can be a warden here by asking, which is the point rather than an
 * oversight: nobody is signed in, and the extra column a warden sees is there
 * to show that the panel does what a resolver says. The test is here so that
 * stays a decision. A demo that quietly started trusting `?as=` for something
 * that matters would read exactly like this one.
 */
import { describe, expect, it } from "vitest";
import { buildUserMenu } from "@perchjs/nest";
import { RoleController } from "./role.controller.js";
import { isWarden, QueryUserResolver, WHO } from "./who.js";

const asking = (url: string): unknown => new QueryUserResolver().resolve({ url });

describe("who the demo thinks is asking", () => {
  it("is a visitor when nothing is asked", () => {
    expect(asking("/admin/sightings")).toEqual({ role: "visitor" });
    expect(isWarden(asking("/admin/sightings"))).toBe(false);
  });

  it("is whoever the address asks for, on purpose", () => {
    expect(asking("/admin/sightings?as=warden")).toEqual({ role: "warden" });
    expect(isWarden(asking("/admin/sightings?as=warden"))).toBe(true);
  });

  it("reads it after another parameter too", () => {
    expect(isWarden(asking("/admin/sightings?page=2&as=warden"))).toBe(true);
  });

  it("takes only lowercase letters, so nothing else becomes a role", () => {
    for (const url of [
      "/admin?as=WARDEN",
      "/admin?as=warden2",
      "/admin?notas=warden",
      "/admin?as=",
      "/admin#as=warden",
    ]) {
      expect(isWarden(asking(url)), `from ${url}`).toBe(false);
    }
  });

  it("is whoever was chosen last, until the address says otherwise", () => {
    // The list asks for its own pages, and those addresses carry no `?as=`.
    const asked = (url: string, cookie: string): unknown =>
      new QueryUserResolver().resolve({ url, headers: { cookie } });
    const list = "/admin/api/observers/records";

    expect(isWarden(asked(list, "a=b; demo_role=warden"))).toBe(true);
    expect(isWarden(asked(`${list}?as=visitor`, "demo_role=warden"))).toBe(false);
    for (const wrong of ["demo_role=WARDEN", "not_demo_role=warden", "demo_role="]) {
      expect(isWarden(asked(list, wrong)), wrong).toBe(false);
    }
  });

  it("is chosen from the menu, which offers the other one", async () => {
    const offered = async (role: string) =>
      (await buildUserMenu(WHO, { role }))?.items.map((one) => one.href);
    expect(await offered("visitor")).toEqual(["/as/warden"]);
    expect(await offered("warden")).toEqual(["/as/visitor"]);

    const kept: unknown[] = [];
    const answer = new RoleController().become("warden", {
      cookie: (...args: unknown[]) => kept.push(args),
    });
    expect(kept).toEqual([
      ["demo_role", "warden", { httpOnly: true, sameSite: "lax" }],
    ]);
    // Where what a warden sees is.
    expect(answer).toEqual({ url: "/admin/observers" });
  });

  it("keeps no role the demo does not have", () => {
    const kept: unknown[] = [];
    new RoleController().become("admin;", { cookie: (_, role) => kept.push(role) });
    expect(kept).toEqual(["visitor"]);
  });

  it("answers for a request with no address at all", () => {
    expect(new QueryUserResolver().resolve({})).toEqual({ role: "visitor" });
  });
});
