/**
 * What the panel is called, at the head of its menu.
 *
 * Declared rather than guessed: the package's name is a developer's word and
 * the resource being shown is not the panel. A panel that was told no name
 * draws no heading, rather than one with this framework's name on it.
 */
import { safePath } from "@perchjs/core";

/** What the panel was told it is called, if anything. */
export const PANEL_BRAND = Symbol("PERCH_PANEL_BRAND");

export interface PanelBrand {
  readonly name: string;
  /**
   * An image this application already serves: a path on this origin, or a whole
   * `http` or `https` address. Without one the name's initials stand in.
   */
  readonly logo?: string;
}

/** What the browser is given: the name, and the panel's own front door. */
export interface ResolvedBrand extends PanelBrand {
  readonly href: string;
}

/**
 * The brand as declared, or a boot that stops.
 *
 * Read once, when the module is configured. A blank name and an image no page
 * could load are both written in the panel's own configuration, so the person
 * who can put them right is the one starting it.
 */
export function checkBrand(brand: PanelBrand | undefined): PanelBrand | undefined {
  if (brand === undefined) return undefined;

  const name = brand.name.trim();
  if (name === "") {
    throw new Error(
      "`brand.name` is blank. Give the panel a name, or leave `brand` out.",
    );
  }
  if (brand.logo === undefined) return { name };

  const logo = imageAddress(brand.logo);
  if (logo === undefined) {
    throw new Error(
      `\`brand.logo\` is ${JSON.stringify(brand.logo)}, which no page can load. ` +
        "Give a path starting with `/`, or a whole http(s) address.",
    );
  }
  return { name, logo };
}

function imageAddress(value: string): string | undefined {
  const raw = value.trim();
  if (raw.startsWith("/")) return safePath(raw);
  try {
    return ["http:", "https:"].includes(new URL(raw).protocol) ? raw : undefined;
  } catch {
    return undefined;
  }
}
