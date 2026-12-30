/**
 * What the panel is called, as the host declared it.
 */
import { describe, expect, it } from "vitest";
import { checkBrand } from "./brand.js";

describe("a panel's name", () => {
  it("is kept as written, its edges trimmed", () => {
    expect(checkBrand({ name: " Acme " })).toEqual({ name: "Acme" });
  });

  it("goes with the logo the host serves", () => {
    expect(checkBrand({ name: "Acme", logo: "/logo.svg" })).toEqual({
      name: "Acme",
      logo: "/logo.svg",
    });
  });

  it("is absent from a panel that declared none", () => {
    expect(checkBrand(undefined)).toBeUndefined();
  });

  it("stops the boot when it is blank", () => {
    // A heading that says nothing is a mistake somebody should meet at boot
    // rather than find at the top of every page.
    expect(() => checkBrand({ name: "  " })).toThrow(/brand\.name/);
  });

  it.each(["javascript:alert(1)", "//elsewhere.example/logo.svg", "logo.svg", ""])(
    "stops the boot on a logo no page could load: %j",
    (logo) => {
      expect(() => checkBrand({ name: "Acme", logo })).toThrow(/brand\.logo/);
    },
  );
});
