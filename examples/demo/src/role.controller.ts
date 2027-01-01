/**
 * Becoming the other reader.
 *
 * The demo's own route, because who somebody is never belongs to the panel. It
 * keeps a word in a cookie and trusts it, which is safe here only because there
 * is nothing behind it: do not sign anybody in this way.
 */
import { Controller, Get, Param, Redirect, Res } from "@nestjs/common";

/** What Express answers with, as far as this needs it. */
interface Answer {
  cookie(name: string, value: string, options: object): unknown;
}

@Controller("as")
export class RoleController {
  @Get(":role")
  @Redirect()
  become(
    @Param("role") role: string,
    @Res({ passthrough: true }) answer: Answer,
  ): { url: string } {
    answer.cookie("demo_role", role === "warden" ? "warden" : "visitor", {
      httpOnly: true,
      sameSite: "lax",
    });
    return { url: "/admin/observers" };
  }
}
