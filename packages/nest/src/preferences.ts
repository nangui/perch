/**
 * What a reader chose about the frame, as their browser sends it back.
 *
 * Two cookies the panel's own buttons write: the theme, and whether the menu
 * is folded. Read here so that the page arrives as they left it. Kept in the
 * browser alone, a page would draw light and turn dark, or draw its menu and
 * take it away, on every link somebody follows.
 *
 * Nothing rests on them. They choose between two things this package already
 * draws, so a forged one gets its author the other of the two.
 */

/** Whether a reader may choose the theme, as the host declared it. */
export const PANEL_THEME_SWITCH = Symbol("PERCH_PANEL_THEME_SWITCH");

/** As much of a request as this reads, on either platform Nest supports. */
export interface WithCookies {
  readonly headers?: Readonly<Record<string, string | readonly string[] | undefined>>;
}

export interface Preferences {
  readonly theme?: "light" | "dark";
  readonly menuFolded?: true;
}

export function readPreferences(request: WithCookies): Preferences {
  const sent = request.headers?.["cookie"];
  if (typeof sent !== "string") return {};

  // Compared whole against the words the buttons write. One of these ends up
  // in an attribute, and a value nothing here wrote has no business there.
  const pairs = new Set(sent.split(";").map((pair) => pair.trim()));
  return {
    ...(pairs.has("perch_theme=dark")
      ? { theme: "dark" as const }
      : pairs.has("perch_theme=light")
        ? { theme: "light" as const }
        : {}),
    ...(pairs.has("perch_menu=folded") ? { menuFolded: true as const } : {}),
  };
}
