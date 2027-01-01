/**
 * The address somebody is given is the bare one, and the panel lives under a
 * path of it. Without an answer there, the first thing a visitor to the demo
 * reads is a 404.
 */
import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { afterAll, beforeAll, expect, it } from "vitest";
import { AppModule } from "./app.module.js";
import { HomeController } from "./home.controller.js";

let app: INestApplication;
let origin: string;

beforeAll(async () => {
  app = await NestFactory.create(
    { module: HomeController, controllers: [HomeController] },
    { logger: false },
  );
  await app.listen(0, "127.0.0.1");
  origin = await app.getUrl();
});
afterAll(() => app.close());

it("sends the bare address to the panel", async () => {
  const answer = await fetch(`${origin}/`, { redirect: "manual" });

  expect(answer.status).toBe(302);
  expect(answer.headers.get("location")).toBe("/admin");
});

it("answers for that address and no other", async () => {
  const answer = await fetch(`${origin}/nowhere`, { redirect: "manual" });

  expect(answer.status).toBe(404);
});

it("is part of the demo", () => {
  expect(Reflect.getMetadata("controllers", AppModule)).toContain(HomeController);
});
