/**
 * The bare address of the demo, sent on to the panel.
 *
 * The demo's own route rather than the panel's: what an application answers at
 * its root is its business, and here there is nothing but the panel to show.
 * Temporary, so that no browser remembers it past the day there is.
 */
import { Controller, Get, Redirect } from "@nestjs/common";

@Controller()
export class HomeController {
  @Get()
  @Redirect("/admin")
  home(): void {}
}
