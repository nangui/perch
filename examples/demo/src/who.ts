/**
 * Who the demo thinks is asking.
 *
 * Nobody is signed in here and nobody should be: the panel authenticates
 * nobody, and a demo with a login is a demo with a password to share. So this
 * reads `?as=` off the address, or the role last chosen in the menu, which is
 * exactly what it looks like, and is here to show that the panel does what the
 * resolver says rather than to show how an application should decide who
 * somebody is.
 *
 * A real one reads what its guards left on the request. Auth recipes in the
 * guide say how, for the four systems people actually have.
 */
import { Injectable } from "@nestjs/common";
import type { UserMenu, UserResolver } from "@perchjs/nest";

export interface Visitor {
  readonly role: string;
}

@Injectable()
export class QueryUserResolver implements UserResolver {
  resolve(request: unknown): unknown {
    const { url = "", headers } = request as {
      url?: string;
      headers?: { cookie?: string };
    };
    // Anchored to the end of the value, which it was not: `?as=warden2` read as
    // `warden`, because letters were taken and the rest left where it stood. It
    // grants nothing here that asking plainly would not, and an example that
    // reads a parameter loosely is one somebody copies.
    const asked = /[?&]as=([a-z]+)(?=&|$)/.exec(url)?.[1];
    const chosen = /(?:^|; )demo_role=([a-z]+)(?=;|$)/.exec(headers?.cookie ?? "")?.[1];
    return { role: asked ?? chosen ?? "visitor" } satisfies Visitor;
  }
}

/** The one the demo gives the extra column to. */
export function isWarden(user: unknown): boolean {
  return (user as Visitor | undefined)?.role === "warden";
}

/** The foot of the menu: who the demo takes a reader for, and the other one. */
export const WHO: UserMenu = {
  name: (user) => (isWarden(user) ? "Warden" : "Visitor"),
  description: (user) =>
    isWarden(user) ? "Sees every address" : "Nobody is signed in",
  items: [
    {
      label: "Look as a warden",
      href: "/as/warden",
      icon: "eye",
      visible: (user) => !isWarden(user),
    },
    {
      label: "Back to a visitor",
      href: "/as/visitor",
      icon: "user",
      visible: isWarden,
    },
  ],
};
