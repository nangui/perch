/**
 * The null character, taken out of what a request carries before a route reads it.
 *
 * PostgreSQL keeps none in a text and raises on one wherever it arrives: in a
 * column, a search, a filter. Nobody types it, and a paste out of a PDF or a
 * terminal brings it unseen, so it is left out rather than refused: a message
 * about a character that cannot be seen is one nobody can act on.
 *
 * Here and not in each route, because every route that reads text needs it and
 * the one that forgets is a 500 found by whoever scans the panel next.
 */
import type { CallHandler, ExecutionContext, NestInterceptor } from "@nestjs/common";
import { Injectable } from "@nestjs/common";

const NUL = "\u0000";

/**
 * The same value, in place where it is an object, without a null character.
 *
 * A list of what is left to look at rather than a call inside a call: how deep
 * a body nests is for whoever sends it to say.
 */
export function withoutNulls<T>(value: T): T {
  const root = { value: value as unknown };
  const left: object[] = [root];

  for (let at = left.pop(); at !== undefined; at = left.pop()) {
    const holder = at as Record<string, unknown>;
    for (const key of Object.keys(holder)) {
      const held = holder[key];
      const text = typeof held === "string" ? held.replaceAll(NUL, "") : held;
      if (typeof text === "object" && text !== null) left.push(text);

      // A name is text too: a list of pairs is stored with the ones it was given.
      const name = key.replaceAll(NUL, "");
      if (name === key) {
        if (text !== held) holder[key] = text;
        continue;
      }
      Reflect.deleteProperty(holder, key);
      if (Object.hasOwn(holder, name)) continue;
      // Defined and not assigned: what is left of the name may be `__proto__`.
      Object.defineProperty(holder, name, {
        value: text,
        configurable: true,
        enumerable: true,
        writable: true,
      });
    }
  }
  return root.value as T;
}

@Injectable()
export class NullCharacterInterceptor implements NestInterceptor {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): ReturnType<CallHandler["handle"]> {
    const request = context.switchToHttp().getRequest<{
      body?: unknown;
      query?: unknown;
      url?: string;
    }>();

    request.body = withoutNulls(request.body);
    // Read again from the address each time it is asked for, so a cleaned one
    // has to take its place. Only where there is something to clean.
    if (request.url?.includes("%00") === true) {
      Object.defineProperty(request, "query", {
        value: withoutNulls(request.query),
        configurable: true,
        enumerable: true,
        writable: true,
      });
    }
    return next.handle();
  }
}
