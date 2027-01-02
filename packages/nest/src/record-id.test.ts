/**
 * A URL segment is a string and a JSON body is not, so the panel decides the
 * type here rather than leaving each adapter to guess. `null` is what it says
 * when no row can carry that key.
 */
import type { DataAdapter, ScalarType } from "@perchjs/core";
import { describe, expect, it } from "vitest";
import { recordId } from "./record-id.js";
import { key, model } from "./__fixtures__/ir.js";

function adapterWithKey(type: ScalarType): DataAdapter {
  // The key's type is the whole subject here; everything else is ordinary.
  const meta = model({ primaryKey: key({ type }), labelField: "id" });
  return { meta: () => meta } as unknown as DataAdapter;
}

const forType = (type: ScalarType, raw: string | number) =>
  recordId(adapterWithKey(type), "Post", raw);

describe("an integer key", () => {
  it("takes the same value from either entry point", () => {
    expect(forType("Int", "7")).toBe(7);
    expect(forType("Int", 7)).toBe(7);
  });

  it.each([
    ["a word", "abc"],
    ["something empty", ""],
    ["whitespace, which Number reads as zero", "  "],
    ["a fraction", "1.5"],
    ["an overflow", "1e400"],
    ["one past what the column keeps", "2147483648"],
    ["one below it", "-2147483649"],
  ])("refuses %s", (_, raw) => {
    expect(forType("Int", raw)).toBeNull();
  });

  it("takes the last one the column keeps", () => {
    expect(forType("Int", "2147483647")).toBe(2147483647);
  });
});

describe("a big integer key", () => {
  it("is a number while a number holds it", () => {
    expect(forType("BigInt", "7")).toBe(7);
    expect(forType("BigInt", "3000000000")).toBe(3000000000);
  });

  it("stays text past that, where a number would name another row", () => {
    expect(forType("BigInt", "9007199254740993")).toBe("9007199254740993");
  });

  it.each(["9223372036854775808", "99999999999999999999", "abc", "1.5", ""])(
    "refuses %j",
    (raw) => {
      expect(forType("BigInt", raw)).toBeNull();
    },
  );

  it("refuses a number already rounded on its way here", () => {
    expect(forType("BigInt", 9007199254740993)).toBeNull();
  });
});

describe("a string key", () => {
  it("is left alone, digits and all", () => {
    expect(forType("String", "abc")).toBe("abc");
    expect(forType("String", "007")).toBe("007");
    expect(forType("String", 7)).toBe("7");
  });

  it("refuses an empty one", () => {
    expect(forType("String", "")).toBeNull();
  });
});

describe("a fractional key", () => {
  it("keeps the fraction an integer key would refuse", () => {
    expect(forType("Float", "1.5")).toBe(1.5);
    expect(forType("Decimal", "1.5")).toBe(1.5);
  });
});

describe("a key that is text", () => {
  it("is refused with a null character in it, which no column holds", () => {
    expect(forType("String", "ab")).toBe("ab");
    expect(forType("String", "a\u0000b")).toBeNull();
  });
});
