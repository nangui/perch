/**
 * What a reader chose about the frame, read off their own cookies.
 *
 * A cookie is the caller's to write, and one of these lands in an attribute.
 * So what is held is that only the words this package wrote are read back.
 */
import { describe, expect, it } from "vitest";
import { readPreferences } from "./preferences.js";

const sent = (cookie?: string): ReturnType<typeof readPreferences> =>
  readPreferences({ headers: cookie === undefined ? {} : { cookie } });

describe("a reader's choices", () => {
  it("are none until they made one", () => {
    expect(sent()).toEqual({});
    expect(sent("session=abc")).toEqual({});
    expect(readPreferences({})).toEqual({});
  });

  it("are read from among whatever else the host set", () => {
    expect(sent("session=a=b; perch_theme=dark; perch_menu=folded")).toEqual({
      theme: "dark",
      menuFolded: true,
    });
    expect(sent("perch_theme=light")).toEqual({ theme: "light" });
  });

  it.each([
    'perch_theme=dark" onload="alert(1)',
    "perch_theme=blue",
    "perch_theme=",
    "xperch_theme=dark",
    "perch_menu=open",
  ])("ignore a value nothing here wrote: %s", (cookie) => {
    expect(sent(cookie)).toEqual({});
  });
});
