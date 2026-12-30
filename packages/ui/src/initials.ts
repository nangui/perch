/**
 * The letters that stand in for a picture nobody gave.
 */
import { graphemesOf } from "./graphemes.js";

/**
 * At most two letters, from the first two words.
 *
 * By grapheme rather than by code unit: `name[0]` on a name starting outside
 * the basic plane is half a character, which renders as a replacement box —
 * and by grapheme rather than by code point, so a letter carrying a combining
 * accent keeps it instead of arriving bare.
 */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word !== "")
    .slice(0, 2)
    .map((word) => graphemesOf(word)[0] ?? "")
    .join("")
    .toUpperCase();
}
