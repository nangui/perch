/**
 * The list a choice opens, under a form's `Select` and the list's own.
 *
 * In one place because its ceiling has to hold for both. Left to itself the
 * list is as tall as what it holds, and fifty rows run off the top of the
 * window, where nothing can be scrolled to or clicked.
 *
 * The two arrows are there because the browser's own scrollbar is not: Radix
 * hides it, and a list cut off at a whole row then looks finished. Each is
 * drawn only while there is more that way.
 */
import type { ReactNode } from "react";
import * as RadixSelect from "@radix-ui/react-select";
import { ChevronDown } from "./marks.js";

export function SelectList({ children }: { readonly children: ReactNode }): ReactNode {
  return (
    <RadixSelect.Portal>
      <RadixSelect.Content
        className="perch-popover perch-select__list"
        position="popper"
        sideOffset={4}
        style={{ minWidth: "var(--radix-select-trigger-width)" }}
      >
        <RadixSelect.ScrollUpButton className="perch-select__more perch-select__more--up">
          <ChevronDown />
        </RadixSelect.ScrollUpButton>
        <RadixSelect.Viewport>{children}</RadixSelect.Viewport>
        <RadixSelect.ScrollDownButton className="perch-select__more">
          <ChevronDown />
        </RadixSelect.ScrollDownButton>
      </RadixSelect.Content>
    </RadixSelect.Portal>
  );
}
