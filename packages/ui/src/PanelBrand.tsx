/**
 * What the panel is called, at the head of its menu.
 *
 * A link to the panel's own address, which is where a name at the top of a
 * menu leads everywhere else. The server worked that address out: a prefix is
 * the host's, and nothing here knows of it.
 */
import type { ReactNode } from "react";
import { initials } from "./initials.js";

export interface Brand {
  readonly name: string;
  readonly href: string;
  readonly logo?: string;
}

export interface PanelBrandProps {
  readonly brand: Brand;
}

export function PanelBrand({ brand }: PanelBrandProps): ReactNode {
  return (
    <a className="perch-brand" href={brand.href}>
      {/* Empty `alt` and hidden initials: the name is written beside both, and
          a reader told it twice has been told nothing more. */}
      {brand.logo === undefined ? (
        <span className="perch-brand__mark" aria-hidden="true">
          {initials(brand.name)}
        </span>
      ) : (
        <img className="perch-brand__logo" src={brand.logo} alt="" />
      )}
      <span className="perch-brand__name">{brand.name}</span>
    </a>
  );
}
