/**
 * What a form says when it was answered by nothing it can use.
 *
 * Without it the form silently stops, which is the opposite of what is asked.
 * `role="alert"` because it appears while the focus is in the field somebody is
 * still typing in.
 *
 * The words follow what happened. "Could not reach the server" over a server
 * that did answer sends a reader to look at their network, and whoever they
 * call to look at the wrong machine.
 */
import type { ReactNode } from "react";
import type { TransportFailure } from "./transport.js";

export function FormFailure({
  failure,
  retry,
}: {
  readonly failure: TransportFailure;
  readonly retry: () => void;
}): ReactNode {
  return (
    <div className="perch-notice" role="alert">
      <span>{wordsFor(failure)}</span>
      <button type="button" className="perch-button" onClick={retry}>
        Try again
      </button>
    </div>
  );
}

function wordsFor(failure: TransportFailure): string {
  if (failure.kind === "timeout") {
    return "The server took too long to answer. Your changes are still here.";
  }
  if (failure.kind === "network") {
    return "Could not reach the server. Your changes are still here.";
  }
  if (failure.status === 401) {
    return "You are signed out. Your changes are still here: sign in again in another tab, then try again.";
  }
  return failure.status >= 400 && failure.status < 500
    ? "The server refused this. Your changes are still here."
    : "Something went wrong on the server. Your changes are still here.";
}
