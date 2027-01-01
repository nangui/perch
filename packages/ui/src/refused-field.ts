/**
 * Takes the reader to the first field a save was refused for.
 *
 * The button is under the form and the field may be a screen above it, in a tab
 * nobody opened or a section somebody folded. An error drawn where nobody is
 * looking reads as a button that does nothing.
 *
 * Found in the document rather than in the payload, because only the document
 * knows what comes first and what is hidden. It goes by what the markup already
 * promises assistive technology: an error is a line its control is described by,
 * and whatever hides a part of the page is controlled by a button that says so.
 */

const FOCUSABLE =
  'input:not([type="hidden"]), select, textarea, button, [contenteditable="true"], [tabindex]';

export function goToRefused(form: HTMLElement): void {
  const line = form.querySelector<HTMLElement>('[role="status"][data-error="true"]');
  if (line === null) return;

  if (!reveal(form, line)) {
    controlOf(form, line)?.focus();
    return;
  }
  // What was just opened is drawn on the next turn, and nothing hidden takes
  // the focus.
  setTimeout(() => controlOf(form, line)?.focus(), 0);
}

/** Presses whatever opens the parts this sits in. Whether it had to. */
function reveal(form: HTMLElement, from: HTMLElement): boolean {
  let opened = false;
  for (
    let at: HTMLElement | null = from;
    at !== null && at !== form;
    at = at.parentElement
  ) {
    if (!at.hidden || at.id === "") continue;
    const opener = form.querySelector<HTMLElement>(
      `[aria-controls="${CSS.escape(at.id)}"]`,
    );
    opener?.click();
    opened ||= opener !== null;
  }
  return opened;
}

function controlOf(form: HTMLElement, line: HTMLElement): HTMLElement | undefined {
  const described =
    line.id === ""
      ? null
      : form.querySelector<HTMLElement>(`[aria-describedby~="${CSS.escape(line.id)}"]`);
  const field = described ?? line.parentElement;
  if (field === null) return undefined;
  return [field, ...field.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
    (one) => one.matches(FOCUSABLE) && !one.matches(":disabled"),
  );
}
