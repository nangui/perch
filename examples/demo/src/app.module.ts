/**
 * The demo, wired the way any application wires Perch.
 *
 * Nothing here is demo-specific except the seed: a module, the panel mounted
 * under a path, the four resources, and an adapter the container builds.
 */
import { Module } from "@nestjs/common";
import { PanelModule } from "@perchjs/nest";
import { DemoDataAdapter } from "./adapter.js";
import { CalendarWidget } from "./calendar.widget.js";
import { CertaintyWidget } from "./certainty.widget.js";
import { DashboardPage } from "./dashboard.page.js";
import { HomeController } from "./home.controller.js";
import { ImagesController } from "./images.controller.js";
import { PrismaModule } from "./prisma.module.js";
import { ObserversResource } from "./observers.resource.js";
import { ReferenceWidget } from "./reference.widget.js";
import { Seed } from "./seed.js";
import { SightingsResource } from "./sightings.resource.js";
import { SightingsWidget } from "./sightings.widget.js";
import { SitesResource } from "./sites.resource.js";
import { SpeciesResource } from "./species.resource.js";
import { RoleController } from "./role.controller.js";
import { QueryUserResolver, WHO } from "./who.js";

@Module({
  imports: [
    PrismaModule,
    PanelModule.forRoot({
      path: "/admin",
      brand: { name: "Bird sightings" },
      resources: [SightingsResource, SpeciesResource, ObserversResource, SitesResource],
      // The front door, and the cards it holds. The page names them and the
      // boot checks that the names are ones these widgets answer to.
      pages: [DashboardPage],
      widgets: [SightingsWidget, ReferenceWidget, CalendarWidget, CertaintyWidget],
      dataAdapter: DemoDataAdapter,
      userResolver: QueryUserResolver,
      userMenu: WHO,
      // What the panel's own container may inject: the adapter needs the client.
      imports: [PrismaModule],
      // Records first: the reference tables are what it points at.
      navigationGroups: ["Records", "Reference"],
    }),
  ],
  controllers: [HomeController, ImagesController, RoleController],
  providers: [Seed],
})
export class AppModule {}
