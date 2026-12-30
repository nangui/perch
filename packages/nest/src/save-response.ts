/** What a save answers with, whichever of the two routes wrote it. */
import type {
  FieldErrors,
  NotificationState,
  OpenedOn,
  Row,
  SchemaPayload,
} from "@perchjs/core";

export interface SaveResponse {
  /** Absent when the write happened. */
  readonly errors?: FieldErrors;
  readonly record?: Row;
  /** Returned with the errors, so the form can show them where they belong. */
  readonly payload?: SchemaPayload;
  /**
   * The paths, among those in error, whose value somebody else changed while
   * the form was open. The payload holds what each of them shows now.
   */
  readonly moved?: readonly string[];
  /** What the form is open on once written, for its next save to give back. */
  readonly opened?: OpenedOn;
  /**
   * Where to go now. The server names it because the server owns the routes —
   * a client guessing them would have to know the panel's own layout.
   */
  readonly redirect?: string;
  /**
   * What to tell the reader. Present only when the write happened.
   *
   * It has to survive the redirect above, which is the client's to carry: the
   * message is already made here, and carrying it across a navigation the
   * client performs is not a decision it takes.
   */
  readonly notification?: NotificationState;
}
