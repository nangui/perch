/**
 * @vitest-environment jsdom
 *
 * A form nobody has filled in is not wrong yet. The server reports an empty
 * required field from the first render; showing that before the user has said
 * anything scolds them for what they have not done.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { SchemaNode, SchemaPayload } from "@perchjs/core";
import { PanelForm } from "./PanelForm.js";
import { registerBuiltInComponents } from "./renderers.js";
import { resetRegistry } from "./registry.js";
import type { SaveResponse, StateResponse } from "./transport.js";

beforeEach(() => {
  resetRegistry();
  registerBuiltInComponents();
});
afterEach(cleanup);

/** What the create page ships: required fields, empty, already reported. */
function payload(): SchemaPayload {
  return {
    schema: {
      id: "0",
      type: "Schema",
      children: [
        {
          id: "first",
          type: "TextInput",
          path: "first",
          label: "First name",
          required: true,
        },
        {
          id: "last",
          type: "TextInput",
          path: "last",
          label: "Last name",
          required: true,
        },
      ],
    },
    state: { first: "", last: "" },
    errors: { first: "This field is required.", last: "This field is required." },
  };
}

const never = (): Promise<StateResponse> => new Promise(() => undefined);
const refused = (): Promise<SaveResponse> =>
  Promise.resolve({ errors: payload().errors, payload: payload() });

describe("on a form nobody has touched", () => {
  it("shows none of them", () => {
    render(<PanelForm initial={payload()} send={never} />);

    expect(screen.queryAllByText("This field is required.")).toHaveLength(0);
  });
});

describe("once the value changes", () => {
  it("stops showing an error about the value it replaced", () => {
    // What the browser showed: "This field is required" under a filled field.
    // The error was true when the page was built and the server has had no
    // chance to say otherwise, because this field triggers no round trip.
    const withOneShown: SchemaPayload = {
      ...payload(),
      errors: { first: "Too short." },
    };
    render(<PanelForm initial={withOneShown} send={never} />);

    fireEvent.change(screen.getByLabelText(/First name/), {
      target: { value: "Adonai" },
    });

    expect(screen.queryByText("Too short.")).toBeNull();
  });
});

/** What a create page really ships: nothing was answered, so nothing is held. */
function unanswered(children: readonly SchemaNode[]): SchemaPayload {
  return { schema: { id: "0", type: "Schema", children }, state: {}, errors: {} };
}

const text = (path: string, label: string): SchemaNode => ({
  id: path,
  type: "TextInput",
  path,
  label,
  required: true,
});

const REQUIRED = "This field is required.";

/** Refuses these paths, in the answer a save gives. */
const refusing =
  (from: SchemaPayload, ...paths: readonly string[]) =>
  (): Promise<SaveResponse> => {
    const errors = Object.fromEntries(paths.map((path) => [path, REQUIRED]));
    return Promise.resolve({ errors, payload: { ...from, errors } });
  };

const press = (): void => {
  fireEvent.click(screen.getByRole("button", { name: /save/i }));
};

describe("once a submission is refused", () => {
  it("shows all of them, touched or not", async () => {
    render(<PanelForm initial={payload()} send={never} save={refused} />);

    press();

    await waitFor(() => {
      expect(screen.queryAllByText(REQUIRED)).toHaveLength(2);
    });
  });

  it("shows one on a field that holds nothing at all", async () => {
    // The state of a create page has no entry for a field nobody answered.
    const form = unanswered([text("first", "First name"), text("last", "Last name")]);
    render(
      <PanelForm initial={form} send={never} save={refusing(form, "first", "last")} />,
    );

    press();

    await waitFor(() => {
      expect(screen.queryAllByText(REQUIRED)).toHaveLength(2);
    });
  });

  it("still drops one about a value typed over while it was being judged", async () => {
    const form = unanswered([text("first", "First name")]);
    let answer: (said: SaveResponse) => void = () => undefined;
    const save = (): Promise<SaveResponse> =>
      new Promise((resolve) => {
        answer = resolve;
      });
    render(<PanelForm initial={form} send={never} save={save} />);

    press();
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "A" } });
    answer(await refusing(form, "first")());

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /save/i })).toHaveProperty(
        "disabled",
        false,
      );
    });
    expect(screen.queryByText(REQUIRED)).toBeNull();
  });
});

describe("where the reader is taken", () => {
  it("is the first field that was refused", async () => {
    const form = unanswered([
      text("first", "First name"),
      text("middle", "Middle name"),
      text("last", "Last name"),
    ]);
    render(
      <PanelForm initial={form} send={never} save={refusing(form, "last", "middle")} />,
    );

    press();

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText(/Middle name/));
    });
  });

  it("is there again when the same form is refused twice", async () => {
    const form = unanswered([text("first", "First name")]);
    render(<PanelForm initial={form} send={never} save={refusing(form, "first")} />);

    for (let time = 0; time < 2; time += 1) {
      press();
      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByLabelText(/First name/));
      });
      (document.activeElement as HTMLElement).blur();
    }
  });

  it("is nowhere new on a round trip, which nobody asked to be judged", async () => {
    const form = unanswered([
      { ...text("first", "First name"), live: { debounce: 0, onBlur: false } },
      text("last", "Last name"),
    ]);
    const errors = { first: "Too short.", last: REQUIRED };
    const send = (): Promise<StateResponse> =>
      Promise.resolve({ payload: { ...form, state: { first: "A" }, errors } });
    render(<PanelForm initial={form} send={send} save={refused} />);

    const last = screen.getByLabelText(/Last name/);
    last.focus();
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "A" } });

    expect(await screen.findByText("Too short.")).toBeTruthy();
    expect(document.activeElement).toBe(last);
  });

  it.each([
    [
      "a tab nobody opened",
      {
        id: "tabs",
        type: "Tabs",
        children: [
          { id: "one", type: "Tab", label: "One", children: [text("a", "Alpha")] },
          { id: "two", type: "Tab", label: "Two", children: [text("b", "Beta")] },
        ],
      },
    ],
    [
      "a folded section",
      {
        id: "more",
        type: "Section",
        label: "More",
        props: { collapsible: true, collapsed: true },
        children: [text("b", "Beta")],
      },
    ],
    [
      "a folded section inside a tab nobody opened",
      {
        id: "tabs",
        type: "Tabs",
        children: [
          { id: "one", type: "Tab", label: "One", children: [text("a", "Alpha")] },
          {
            id: "two",
            type: "Tab",
            label: "Two",
            children: [
              {
                id: "more",
                type: "Section",
                label: "More",
                props: { collapsible: true, collapsed: true },
                children: [text("b", "Beta")],
              },
            ],
          },
        ],
      },
    ],
  ] as const)("is into %s, which opens", async (_where, node) => {
    const form = unanswered([node]);
    render(<PanelForm initial={form} send={never} save={refusing(form, "b")} />);
    const beta = screen.getByLabelText(/Beta/);
    expect(beta.closest("[hidden]")).not.toBeNull();

    press();

    await waitFor(() => {
      expect(document.activeElement).toBe(beta);
    });
    expect(beta.closest("[hidden]")).toBeNull();
  });

  it("is into a row somebody folded, which opens", async () => {
    const form: SchemaPayload = {
      ...unanswered([
        {
          id: "lines",
          type: "Repeater",
          path: "lines",
          label: "Lines",
          props: { collapsible: true },
          children: [text("lines.5.label", "Label")],
        },
      ]),
      state: { lines: ["5"] },
    };
    render(
      <PanelForm initial={form} send={never} save={refusing(form, "lines.5.label")} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Hide item 1" }));
    const label = screen.getByLabelText(/^Label/);
    expect(label.closest("[hidden]")).not.toBeNull();

    press();

    await waitFor(() => {
      expect(document.activeElement).toBe(label);
    });
    expect(label.closest("[hidden]")).toBeNull();
  });
});
