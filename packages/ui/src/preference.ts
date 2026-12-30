/**
 * A choice about the frame, kept where the server reads it.
 *
 * A cookie and not the browser's storage: the server draws the next page, and
 * storage is something it never sees. The names and the values are the ones
 * `@perchjs/nest` compares against, and it drops any other.
 */
const A_YEAR = 60 * 60 * 24 * 365;

export type Preference = "perch_theme" | "perch_menu";

/** Kept for a year, or forgotten where there is no value to keep. */
export function remember(name: Preference, value: string | undefined): void {
  document.cookie =
    `${name}=${value ?? ""}; path=/; samesite=lax; ` +
    `max-age=${String(value === undefined ? 0 : A_YEAR)}`;
}
