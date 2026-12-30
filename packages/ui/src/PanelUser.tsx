/**
 * Who is signed in, at the foot of the menu.
 *
 * Everything here was decided on the server: the name was read off a principal
 * this half knows nothing about, the items were filtered against what this
 * reader may reach, and every address was checked. What is left is drawing.
 *
 * The same Radix menu the columns and a row's actions open. It was a `details`,
 * which neither Escape nor a click elsewhere closes, and it opens upwards now:
 * there is no room under the foot of a column as tall as the window.
 *
 * With nothing to open, it is not a control. A name alone is a fact, and a
 * button that opens an empty panel is a promise the panel did not make.
 */
import type { ReactNode } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { IconMark } from "./icons.js";
import { initials } from "./initials.js";
import { SortMark } from "./marks.js";

export interface PanelUserItem {
  readonly label: string;
  readonly href: string;
  readonly icon?: string;
}

export interface PanelUserMenu {
  readonly name: string;
  readonly description?: string;
  readonly items?: readonly PanelUserItem[];
}

export interface PanelUserProps {
  readonly menu: PanelUserMenu;
}

export function PanelUser({ menu }: PanelUserProps): ReactNode {
  const items = menu.items ?? [];
  const who = (
    <>
      <span className="perch-user__initials" aria-hidden="true">
        {initials(menu.name)}
      </span>
      <span className="perch-user__who">
        <span className="perch-user__name">{menu.name}</span>
        {menu.description === undefined ? null : (
          <span className="perch-user__description">{menu.description}</span>
        )}
      </span>
    </>
  );

  if (items.length === 0) {
    return <div className="perch-user--plain">{who}</div>;
  }

  return (
    // Not modal, as the other menus are not: the page beside it stays readable.
    <Menu.Root modal={false}>
      {/* Named for what opening it gives, not for the reader: "Ada Lovelace"
          on a button says who, and a reader who cannot see it is owed what
          pressing it does. */}
      <Menu.Trigger className="perch-user__button" aria-label={`Account: ${menu.name}`}>
        {who}
        <span className="perch-user__mark">
          <SortMark direction={undefined} />
        </span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          className="perch-user__panel"
          side="top"
          align="start"
          sideOffset={4}
          collisionPadding={8}
        >
          {items.map((item) => (
            <Menu.Item key={item.href} asChild>
              <a className="perch-user__link" href={item.href}>
                <IconMark name={item.icon} className="perch-user__icon" />
                {item.label}
              </a>
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
