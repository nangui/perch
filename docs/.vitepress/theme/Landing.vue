<script setup lang="ts">
/**
 * The front page: what Perch is for, what it draws, and what somebody writes.
 *
 * The code comes in through slots, from the page's own markdown. That is where
 * every example in this guide is compiled against what the packages publish, and
 * one typed in here would be the only one nobody checks.
 *
 * Every picture is a real screen of `examples/demo`. None is a drawing of one.
 */
import { ref } from "vue";
import { withBase } from "vitepress";
import poster from "./pictures/video.webp";

const pictures = import.meta.glob<string>(["../../images/*.webp", "./pictures/*.webp"], {
  eager: true,
  import: "default",
});

/**
 * A screen in both ramps, because a light one on a dark page is a hole in it.
 *
 * The whole screens are the README's, and the pieces of them are kept here.
 */
function both(name: string, folder = "../../images"): { light: string; dark: string } {
  const at = (file: string): string => pictures[`${folder}/${file}.webp`] ?? "";
  return { light: at(name), dark: at(`${name}-dark`) };
}

const front = both("dashboard");

const uses = [
  "Orders",
  "Stock",
  "Customers",
  "Bookings",
  "Suppliers",
  "Staff",
  "Content",
  "Support",
];

const pieces = [
  ["tables", "/tables", "Tables", "Sort, group, total, and change a value without leaving the list."],
  ["forms", "/forms", "Forms", "Sections, tabs, repeaters, uploads, and fields that answer each other."],
  ["dashboards", "/widgets", "Dashboards", "Figures and charts, from your own queries."],
  ["filters", "/tables#filters", "Filters", "By a value, a date, or a record of another table."],
  ["search", "/resources", "Search", "Every resource at once, from any page, on ⌘K."],
  ["actions", "/actions", "Actions", "On one record or on many, and asking first when it matters."],
].map(([file = "", link = "", name = "", text = ""]) => ({
  link,
  name,
  text,
  ...both(file, "./pictures"),
}));

const views = [
  {
    id: "table",
    name: "A table",
    ...both("table"),
    alt: "A table of bird species: a picture, the names, the family and a coloured status, under a search box and a filter button",
  },
  {
    id: "form",
    name: "A form",
    ...both("form"),
    alt: "The form that edits a sighting: its species, observer and site, and a calendar open over the date it was seen",
  },
  {
    id: "dashboard",
    name: "A dashboard",
    ...both("dashboard"),
    alt: "A dashboard: four figures, a curve of sightings by month and a ring of how certain they were",
  },
];

const shown = ref(0);
const tabs = ref<HTMLButtonElement[]>([]);

function move(event: KeyboardEvent): void {
  const last = views.length - 1;
  const to = {
    ArrowRight: shown.value === last ? 0 : shown.value + 1,
    ArrowLeft: shown.value === 0 ? last : shown.value - 1,
    Home: 0,
    End: last,
  }[event.key];
  if (to === undefined) return;
  event.preventDefault();
  shown.value = to;
  tabs.value[to]?.focus();
}

const grounds = [
  ["Checked where it counts", "An action is authorised when it runs, and not only when its button is drawn. A field somebody may not see cannot be saved by hand."],
  ["One query, not one a row", "A column that follows a relation is fetched with the rows. A test counts the queries."],
  ["Readable, light and dark", "The contrast of every colour and the size of what you click are held by tests."],
  ["Yours to change", "What the commands write is ordinary TypeScript in your repository. Nothing regenerates it behind you."],
] as const;

const footer = [
  ["Learn", [["Introduction", "/introduction"], ["Installation", "/installation"], ["How the pieces fit", "/how-it-fits"]]],
  ["Build", [["Resources", "/resources"], ["Forms", "/forms"], ["Tables", "/tables"], ["Plugins", "/plugins"]]],
  ["Run", [["Users", "/users"], ["Deployment", "/deployment"], ["Upgrade", "/upgrade"]]],
] as const;
</script>

<template>
  <div class="landing">
    <header class="landing__hero">
      <h1>Declare it in TypeScript. <span>Watch it appear.</span></h1>
      <p>
        Perch is an open source admin panel for NestJS. Describe a Prisma model and get its
        tables, forms, search and dashboard. There is no front end to write.
      </p>
      <div class="landing__actions">
        <a class="landing__button landing__button--main" :href="withBase('/installation')">
          Install Perch
        </a>
        <a class="landing__button" href="#video">Watch the video</a>
      </div>

      <div class="landing__front">
        <img class="landing__bird" :src="withBase('/mark.svg')" alt="" width="132" height="132" />
        <div class="landing__frame">
          <img class="landing__light" :src="front.light" :alt="views[2]?.alt" width="1600" height="943" />
          <img class="landing__dark" :src="front.dark" :alt="views[2]?.alt" width="1600" height="943" />
        </div>
      </div>
    </header>

    <div class="landing__uses">
      <p>For the screens behind your product</p>
      <ul>
        <li v-for="use in uses" :key="use">{{ use }}</li>
      </ul>
    </div>

    <section>
      <div class="landing__lead">
        <h2>The screens every application asks for</h2>
        <p>Each of these is a few lines in a class. The pictures are the demo's own screens.</p>
      </div>
      <ul class="landing__pieces">
        <li v-for="piece in pieces" :key="piece.name">
          <a :href="withBase(piece.link)">
            <img class="landing__light" :src="piece.light" alt="" width="960" height="600" loading="lazy" />
            <img class="landing__dark" :src="piece.dark" alt="" width="960" height="600" loading="lazy" />
            <h3>{{ piece.name }}</h3>
            <p>{{ piece.text }}</p>
          </a>
        </li>
      </ul>
    </section>

    <section>
      <div class="landing__lead">
        <h2>What you write, and what you get</h2>
        <p>The code, and the screen it draws.</p>
      </div>
      <div class="landing__show">
        <div class="landing__tabs" role="tablist" aria-label="Example" @keydown="move">
          <button
            v-for="(view, index) in views"
            :id="`tab-${view.id}`"
            :key="view.id"
            ref="tabs"
            type="button"
            role="tab"
            :aria-selected="shown === index"
            :aria-controls="`view-${view.id}`"
            :tabindex="shown === index ? 0 : -1"
            @click="shown = index"
          >
            {{ view.name }}
          </button>
        </div>

        <div
          v-for="(view, index) in views"
          v-show="shown === index"
          :id="`view-${view.id}`"
          :key="view.id"
          class="landing__view"
          role="tabpanel"
          :aria-labelledby="`tab-${view.id}`"
        >
          <div class="landing__code vp-doc" tabindex="0" role="group" :aria-label="`The code of ${view.name.toLowerCase()}`">
            <slot :name="view.id" />
          </div>
          <div class="landing__screen">
            <img class="landing__light" :src="view.light" :alt="view.alt" width="1600" height="943" loading="lazy" />
            <img class="landing__dark" :src="view.dark" :alt="view.alt" width="1600" height="943" loading="lazy" />
          </div>
        </div>
      </div>
    </section>

    <section id="video" class="landing__film">
      <div class="landing__lead">
        <h2>From an existing project to a panel, in a minute</h2>
        <p>Install it, put it behind your guards, change a column, add a dashboard.</p>
      </div>
      <!-- Nothing is fetched until somebody asks for it: the page does not owe a
           phone three megabytes. The words spoken are written in the picture. -->
      <video controls playsinline preload="none" width="1280" height="720" :poster="poster" aria-label="Perch in a minute, with sound. What is said is also written on screen.">
        <source :src="withBase('/perch.mp4')" type="video/mp4" />
      </video>
    </section>

    <section class="landing__split">
      <div>
        <h2>On ground you already know</h2>
        <p>
          NestJS 11 or 12, Prisma 7 and PostgreSQL. React draws the screens, and you never
          touch it.
        </p>
        <p>
          When one field decides what another offers, the server works it out, where you wrote
          the rule. <a :href="withBase('/how-it-fits')">How the pieces fit</a>
        </p>
      </div>
      <dl class="landing__grounds">
        <div v-for="[name, text] in grounds" :key="name">
          <dt>{{ name }}</dt>
          <dd>{{ text }}</dd>
        </div>
      </dl>
    </section>

    <section class="landing__split">
      <div>
        <h2>In the application you already have</h2>
        <p>
          Perch mounts under a path of your application, reads the Prisma schema you already
          wrote, and runs the guards you already have.
        </p>
      </div>
      <div class="vp-doc"><slot name="install" /></div>
    </section>

    <section class="landing__split">
      <div>
        <h2>Your coding agent can read it too</h2>
      </div>
      <div>
        <p>
          The guide is published as <a :href="withBase('/llms.txt')" target="_blank">llms.txt</a>,
          with every page in plain markdown. Point your agent at it and it writes Perch from the
          documentation rather than from memory.
          <a :href="withBase('/ai-assisted')">What to tell it, and what to check</a>
        </p>
      </div>
    </section>

    <section class="landing__end">
      <h2>Put a panel in your project</h2>
      <p>
        Free, under the MIT license. It has not reached 1.0: a minor release may break
        something, and the <a :href="withBase('/upgrade')">upgrade guide</a> says what to change.
      </p>
      <div class="landing__actions">
        <a class="landing__button landing__button--main" :href="withBase('/installation')">
          Install Perch
        </a>
        <a class="landing__button" href="https://github.com/nangui/perch">See it on GitHub</a>
      </div>
    </section>

    <nav class="landing__footer" aria-label="The guide">
      <div v-for="[title, links] in footer" :key="title">
        <h2>{{ title }}</h2>
        <ul>
          <li v-for="[name, link] in links" :key="link">
            <a :href="withBase(link)">{{ name }}</a>
          </li>
        </ul>
      </div>
      <div>
        <h2>Project</h2>
        <ul>
          <li><a href="https://github.com/nangui/perch">GitHub</a></li>
          <li><a href="https://www.npmjs.com/package/@perchjs/nest">npm</a></li>
          <li><a href="https://github.com/nangui/perch/blob/main/CHANGELOG.md">Changelog</a></li>
          <li><a href="https://github.com/nangui/perch/issues">Report a problem</a></li>
        </ul>
      </div>
    </nav>
  </div>
</template>

<style scoped>
.landing {
  max-width: 1248px;
  margin: 0 auto;
  padding: 72px 24px 40px;
  color: var(--vp-c-text-1);
}

.landing__hero {
  text-align: center;
}

.landing__hero h1 {
  max-width: 17ch;
  margin: 0 auto;
  font-size: clamp(40px, 6.4vw, 72px);
  font-weight: 680;
  line-height: 1.03;
  letter-spacing: -0.038em;
  text-wrap: balance;
}

.landing__hero h1 span {
  color: var(--site-red);
}

.landing__hero p {
  max-width: 54ch;
  margin: 24px auto 0;
  font-size: 18px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
  text-wrap: balance;
}

.landing__hero .landing__actions,
.landing__end .landing__actions {
  justify-content: center;
}

/* The bird sits on the frame: its chest on the edge, its tail hanging over it. */
.landing__front {
  position: relative;
  margin-top: 104px;
}

.landing__bird {
  position: absolute;
  z-index: 1;
  /* Over the one stretch of the screen's top bar that holds nothing. */
  left: 65%;
  top: 0;
  transform: translateY(-67%);
}

.landing__frame {
  overflow: hidden;
  border: 1px solid var(--vp-c-border);
  border-radius: 14px;
  box-shadow: var(--site-frame-shadow);
}

.landing__frame img,
.landing__pieces img {
  display: block;
  width: 100%;
  height: auto;
}

.landing__uses {
  margin-top: 56px;
  text-align: center;
}

.landing__uses p {
  font-size: 14px;
  color: var(--vp-c-text-3);
}

.landing__uses ul {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px 32px;
  margin-top: 12px;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.landing__lead {
  margin-bottom: 32px;
}

.landing__lead p {
  margin-top: 10px;
}

.landing__pieces {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 40px 28px;
}

.landing__pieces a {
  display: block;
}

.landing__pieces img {
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  transition: border-color 120ms ease;
}

.landing__pieces a:hover img {
  border-color: var(--vp-c-text-3);
}

.landing__pieces h3 {
  margin-top: 16px;
  font-size: 17px;
  font-weight: 650;
  letter-spacing: -0.01em;
}

.landing__pieces a:hover h3 {
  color: var(--vp-c-brand-1);
}

.landing section .landing__pieces p {
  margin-top: 2px;
  font-size: 15px;
  line-height: 1.55;
}

/* Night in both ramps, because the film is. */
.landing__film {
  margin-inline: calc(50% - 50vw);
  padding: 80px 24px 88px;
  background: #020618;
  color: #f8fafc;
  scroll-margin-top: var(--vp-nav-height);
}

.dark .landing__film {
  border-block: 1px solid var(--vp-c-divider);
}

.landing__film .landing__lead {
  text-align: center;
}

.landing section.landing__film .landing__lead p {
  margin-inline: auto;
  color: #a3b2c7;
}

.landing__film video {
  display: block;
  width: 100%;
  max-width: 1040px;
  height: auto;
  aspect-ratio: 16 / 9;
  margin: 0 auto;
  border: 1px solid #1d293d;
  border-radius: 12px;
}

.landing__grounds {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 32px 40px;
}

.landing__grounds dt {
  font-weight: 650;
}

.landing__grounds dd {
  margin: 4px 0 0;
  font-size: 15px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
}

.landing__end {
  padding: 72px 24px;
  border-block: 1px solid var(--vp-c-divider);
  text-align: center;
}

.landing section.landing__end p {
  margin: 12px auto 0;
}

.landing__footer {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 32px;
  margin-top: 56px;
  font-size: 14px;
}

.landing .landing__footer h2 {
  font-size: 14px;
  letter-spacing: 0;
}

.landing__footer li {
  margin-top: 8px;
}

.landing__footer a {
  color: var(--vp-c-text-2);
}

.landing__footer a:hover {
  color: var(--vp-c-text-1);
}

.landing__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 28px;
}

.landing__button {
  display: inline-flex;
  align-items: center;
  height: 42px;
  padding: 0 18px;
  border: 1px solid var(--vp-c-border);
  border-radius: 8px;
  font-size: 15px;
  font-weight: 550;
  transition: background-color 120ms ease;
}

.landing__button:hover {
  background: var(--vp-c-default-soft);
}

.landing__button--main {
  border-color: var(--vp-c-brand-3);
  background: var(--vp-c-brand-3);
  color: var(--vp-button-brand-text);
}

.landing__button--main:hover {
  background: var(--vp-c-brand-2);
}

/* One frame for both, so the code and its screen read as one thing. */
.landing__show {
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background: var(--vp-c-bg-soft);
  box-shadow: var(--site-frame-shadow);
}

.landing__tabs {
  display: flex;
  gap: 4px;
  padding: 8px;
  border-bottom: 1px solid var(--vp-c-divider);
}

.landing__tabs button {
  height: 34px;
  padding: 0 14px;
  border-radius: 7px;
  font-size: 14px;
  font-weight: 500;
  color: var(--vp-c-text-2);
}

.landing__tabs button:hover {
  color: var(--vp-c-text-1);
}

.landing__tabs button[aria-selected="true"] {
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  box-shadow: 0 0 0 1px var(--vp-c-divider);
}

.landing__view {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
}

/* As tall as the screen beside it and no taller: the code scrolls within. */
.landing__code {
  position: relative;
  overflow: auto;
  contain: size;
  border-right: 1px solid var(--vp-c-divider);
}

.landing__code :deep(div[class*="language-"]) {
  margin: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.landing__code :deep(pre) {
  padding: 16px 0;
  overflow: visible;
}

.landing__code :deep(code) {
  padding: 0 20px;
  font-size: 12.5px;
  line-height: 1.65;
}

.landing__code :deep(.lang),
.landing__code :deep(button.copy) {
  display: none;
}

.landing__screen img {
  display: block;
  width: 100%;
  height: auto;
}

.landing__dark,
.dark .landing__light {
  display: none !important;
}

.dark .landing__dark {
  display: block !important;
}

.landing h2 {
  font-size: 30px;
  font-weight: 650;
  line-height: 1.2;
  letter-spacing: -0.025em;
  text-wrap: balance;
}

.landing section {
  margin-top: 112px;
}

.landing__split {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 20px 56px;
  align-items: start;
}

.landing section p {
  max-width: 64ch;
  line-height: 1.65;
  color: var(--vp-c-text-2);
}

.landing__split p + p,
.landing__split h2 + p {
  margin-top: 14px;
}

.landing__split :deep(div[class*="language-"]) {
  margin: 0;
}

.landing section p a {
  font-weight: 500;
  color: var(--vp-c-text-1);
  text-decoration: underline;
  text-decoration-color: var(--vp-c-border);
  text-underline-offset: 3px;
}

.landing section p a:hover {
  text-decoration-color: currentColor;
}

@media (max-width: 900px) {
  .landing__pieces {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .landing__split {
    grid-template-columns: minmax(0, 1fr);
  }

  .landing__view {
    grid-template-columns: minmax(0, 1fr);
  }

  .landing__screen {
    order: -1;
    border-bottom: 1px solid var(--vp-c-divider);
  }

  .landing__code {
    contain: none;
    max-height: 340px;
    border-right: 0;
  }
}

@media (max-width: 600px) {
  .landing {
    padding-top: 44px;
  }

  .landing__pieces,
  .landing__grounds {
    grid-template-columns: minmax(0, 1fr);
  }

  .landing__footer {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .landing__front {
    margin-top: 72px;
  }

  .landing__bird {
    width: 84px;
    height: 84px;
  }

  .landing section {
    margin-top: 76px;
  }
}
</style>
