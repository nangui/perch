/**
 * Who is asking, found once per request and waited for in one place.
 *
 * A resolver may answer later than it is asked, and everything downstream takes
 * its user as `unknown`, so a promise handed over by mistake type-checks. It is
 * also worse than no user: a policy asking whether there is one gets a yes. So
 * no route waits for itself. The interceptor does, before the route runs, and
 * what a route reads is a value already there.
 */
import type { CallHandler, ExecutionContext, NestInterceptor } from "@nestjs/common";
import { Inject, Injectable } from "@nestjs/common";
import type { UserResolver } from "./user-resolver.js";
import { PANEL_USER_RESOLVER } from "./user-resolver.js";

@Injectable()
export class PanelPrincipals {
  readonly #users: UserResolver;
  /** Held by the request itself, so an answer goes when its request does. */
  readonly #found = new WeakMap<object, { readonly user: unknown }>();

  constructor(@Inject(PANEL_USER_RESOLVER) users: UserResolver) {
    this.#users = users;
  }

  async find(request: object): Promise<void> {
    this.#found.set(request, { user: await this.#users.resolve(request) });
  }

  /** Throws where nobody asked: `undefined` would read as nobody signed in. */
  of(request: unknown): unknown {
    const found =
      typeof request === "object" && request !== null
        ? this.#found.get(request)
        : undefined;
    if (found === undefined) {
      throw new Error("The panel read its user on a route that never asked for one.");
    }
    return found.user;
  }
}

/**
 * An interceptor rather than a guard. An application may leave its user on the
 * request from an interceptor of its own, and those run after every guard and
 * before this one.
 */
@Injectable()
export class PrincipalInterceptor implements NestInterceptor {
  readonly #principals: PanelPrincipals;

  constructor(@Inject(PanelPrincipals) principals: PanelPrincipals) {
    this.#principals = principals;
  }

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<ReturnType<CallHandler["handle"]>> {
    await this.#principals.find(context.switchToHttp().getRequest<object>());
    return next.handle();
  }
}
