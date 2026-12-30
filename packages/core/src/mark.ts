/**
 * A short digest of a value, to tell later whether it is still the same one.
 *
 * Written here because a digest from `node:crypto` would tie the domain to one
 * runtime. It is no secret and no signature: the reader holds the value it is
 * made from, and one who forges it only hides a warning from themselves.
 */
import { isUnset } from "./field.js";

export function mark(value: unknown): string {
  // A blank is a blank, whichever of the three a column or a control says.
  const text = isUnset(value) ? "" : JSON.stringify(value, plain);

  // Two halves of 32 bits mixed into one of 53, which is all a number holds.
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let at = 0; at < text.length; at += 1) {
    const code = text.charCodeAt(at);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** What JSON has no word for, and the order of keys, which means nothing. */
function plain(_key: string, value: unknown): unknown {
  if (typeof value === "bigint") return value.toString();
  if (typeof value !== "object" || value === null || Array.isArray(value)) return value;
  return Object.fromEntries(
    Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}
