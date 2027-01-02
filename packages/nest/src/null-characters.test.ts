/** What is taken out of a request, and what a body cannot make it do. */
import { describe, expect, it } from "vitest";
import { withoutNulls } from "./null-characters.js";

describe("a null character", () => {
  it("is taken out at every depth, and nothing else is touched", () => {
    expect(
      withoutNulls({
        name: "A\u0000da",
        rows: [{ body: "\u0000x" }, "y\u0000"],
        count: 3,
        none: null,
        line: "a\nb",
      }),
    ).toEqual({
      name: "Ada",
      rows: [{ body: "x" }, "y"],
      count: 3,
      none: null,
      line: "a\nb",
    });
  });

  it("is taken out of a name, which a list of pairs stores as well", () => {
    expect(withoutNulls({ pairs: { "ke\u0000y": "v\u0000" } })).toEqual({
      pairs: { key: "v" },
    });
  });

  it("does not let a cleaned name replace one that was there", () => {
    expect(withoutNulls({ key: "kept", "key\u0000": "late" })).toEqual({ key: "kept" });
  });

  it("does not turn a name into a prototype", () => {
    const body = JSON.parse('{"__pro\\u0000to__":{"admin":true}}') as object;

    expect((withoutNulls(body) as { admin?: unknown }).admin).toBeUndefined();
    expect(Object.getPrototypeOf(body)).toBe(Object.prototype);
  });

  it("goes as deep as a body can, without a stack to run out of", () => {
    let deep: unknown = ["a\u0000"];
    for (let at = 0; at < 100_000; at += 1) deep = [deep];

    // Walked down by hand: whatever prints or compares a value this deep runs
    // out of the stack this is about, and how soon depends on the machine.
    let left = withoutNulls(deep);
    while (Array.isArray(left)) left = left[0] as unknown;
    expect(left).toBe("a");
  });

  it("is cleaned off a value that is only a text, and leaves an absent one", () => {
    expect(withoutNulls("a\u0000")).toBe("a");
    expect(withoutNulls({ body: undefined })).toEqual({ body: undefined });
  });
});
