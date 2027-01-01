/**
 * The panel's own menu.
 *
 * It renders what it was given and decides nothing. The server has already
 * removed every resource this user may not reach, so an entry missing here is
 * an entry that does not exist for them — not one hidden from them. Filtering
 * on the client would be the second kind, and hiding a control is not a
 * protection.
 */
import { RenderHooks } from "./hooks.js";
import type { ReactNode } from "react";
import { useId, useState } from "react";
import { IconMark } from "./icons.js";
import { ChevronDown, MenuMark } from "./marks.js";
import type { Brand } from "./PanelBrand.js";
import { PanelBrand } from "./PanelBrand.js";
import type { PanelUserMenu } from "./PanelUser.js";
import { PanelUser } from "./PanelUser.js";
import { groupsAway, putAway } from "./remembered.js";

export interface NavigationItem {
  readonly label: string;
  readonly href: string;
  readonly icon?: string;
  /** A count beside the name. Decoration is the icon; this one is read aloud. */
  readonly badge?: string;
  readonly current?: true;
}

export interface NavigationGroup {
  readonly label?: string;
  readonly items: readonly NavigationItem[];
}

export interface PanelNavProps {
  readonly groups: readonly NavigationGroup[];
  /** What the panel is called. Absent, the menu starts at its links. */
  readonly brand?: Brand;
  /** Who is signed in. Absent, the menu ends at its links. */
  readonly user?: PanelUserMenu;
  /** Put away by the reader. Only where it is a column: see the stylesheet. */
  readonly folded?: boolean;
}

export function PanelNav({ groups, brand, user, folded }: PanelNavProps): ReactNode {
  // Whether the menu is open where it is folded. A reader's own business, held
  // here and nowhere else; wider than the fold the button is not drawn and the
  // list always is, so this changes nothing there.
  const [open, setOpen] = useState(false);
  const list = useId();
  // A reader who may reach nothing still has to be able to sign out.
  if (groups.length === 0 && user === undefined) return null;

  // Named after the page the reader is on, so a folded menu still says where
  // they are rather than only that a menu exists.
  const here = groups.flatMap((group) => group.items).find((item) => item.current);

  return (
    <nav
      className="perch-nav"
      aria-label="Panel"
      data-open={open ? "true" : undefined}
      data-folded={folded === true ? "true" : undefined}
    >
      <RenderHooks at="sidebar.start" />
      {brand === undefined ? null : <PanelBrand brand={brand} />}
      <button
        type="button"
        className="perch-nav__toggle"
        aria-expanded={open}
        aria-controls={list}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <MenuMark />
        {/* "Menu" said first, so the button is announced as what it opens and
            not as a page; the page's name is what it shows. */}
        <span className="perch-nav__toggle-label">
          {here === undefined ? (
            "Menu"
          ) : (
            <>
              <span className="perch-visually-hidden">Menu, </span>
              {here.label}
            </>
          )}
        </span>
        <ChevronDown />
      </button>
      <div id={list} className="perch-nav__groups">
        {groups.map((group, index) => (
          <NavGroup group={group} key={group.label ?? `#${String(index)}`}>
            {group.items.map((item) => (
              <li key={item.href}>
                <a
                  className="perch-nav__link"
                  href={item.href}
                  // The page you are on, said to a screen reader rather than
                  // only drawn.
                  {...(item.current === true
                    ? { "aria-current": "page" as const }
                    : {})}
                >
                  <IconMark name={item.icon} className="perch-nav__icon" />
                  {item.label}
                  {/* Not `aria-hidden`: a number beside a name is the one thing
                      in this menu that is not decoration, and a reader who
                      cannot see it is the reader who most needs telling. */}
                  {item.badge === undefined ? null : (
                    <span className="perch-nav__badge">{item.badge}</span>
                  )}
                </a>
              </li>
            ))}
          </NavGroup>
        ))}
        <RenderHooks at="sidebar.end" />
      </div>
      {user === undefined ? null : (
        <div className="perch-nav__foot">
          <PanelUser menu={user} />
        </div>
      )}
    </nav>
  );
}

/**
 * A group and its links, under a heading that puts them away.
 *
 * A group with no name has nothing to press and is always there: it is what
 * somebody opens every day, which is why it was put in none.
 */
function NavGroup({
  group,
  children,
}: {
  readonly group: NavigationGroup;
  readonly children: ReactNode;
}): ReactNode {
  const { label, items } = group;
  const id = useId();
  // Open on the page it holds, whatever was kept: a menu that hides where the
  // reader is has lost the one thing it says. What was kept is left alone, so
  // the group is away again on the next page.
  const [away, setAway] = useState(
    () =>
      label !== undefined &&
      !items.some((item) => item.current === true) &&
      groupsAway().has(label),
  );

  return (
    <div className="perch-nav__group">
      {label === undefined ? null : (
        <h2 className="perch-nav__heading">
          <button
            type="button"
            className="perch-nav__fold"
            aria-expanded={!away}
            aria-controls={id}
            onClick={() => {
              putAway(label, !away);
              setAway(!away);
            }}
          >
            {label}
            <ChevronDown />
          </button>
        </h2>
      )}
      <ul id={id} className="perch-nav__list" hidden={away}>
        {children}
      </ul>
    </div>
  );
}
