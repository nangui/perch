<script setup lang="ts">
/**
 * The front page: what somebody writes, beside what it draws.
 *
 * The code comes in through slots, from the page's own markdown. That is where
 * every example in this guide is compiled against what the packages publish, and
 * one typed in here would be the only one nobody checks.
 */
import { ref } from "vue";
import { withBase } from "vitepress";
import table from "../../images/table.webp";
import tableDark from "../../images/table-dark.webp";
import form from "../../images/form.webp";
import formDark from "../../images/form-dark.webp";
import dashboard from "../../images/dashboard.webp";
import dashboardDark from "../../images/dashboard-dark.webp";

const views = [
  {
    id: "table",
    name: "A table",
    light: table,
    dark: tableDark,
    alt: "A table of bird species: a picture, the names, the family and a coloured status, under a search box and a filter button",
  },
  {
    id: "form",
    name: "A form",
    light: form,
    dark: formDark,
    alt: "The form that edits a sighting: its species, observer and site, and a calendar open over the date it was seen",
  },
  {
    id: "dashboard",
    name: "A dashboard",
    light: dashboard,
    dark: dashboardDark,
    alt: "A dashboard: four figures, a curve of sightings by month and a ring of how certain they were",
  },
] as const;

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

const contents = [
  ["/forms", "Forms", "Sections, tabs, repeaters, uploads, and fields that appear when another is answered."],
  ["/tables", "Tables", "Search, filters, sorting, editing in place, groups, totals, and actions on many rows."],
  ["/widgets", "Dashboards", "Figures and charts, from your own queries."],
  ["/users", "Permissions", "Your own guards and policies, asked again each time something is done."],
  ["/plugins", "Plugins", "Add a field, or extend a form you do not own."],
  ["/styling", "Styling", "Stable class names and design tokens, light and dark."],
] as const;
</script>

<template>
  <div class="landing">
    <header class="landing__hero">
      <h1>Declare it in TypeScript. <span>Watch it appear.</span></h1>
      <p>
        Perch is an admin panel for NestJS. Describe a Prisma model and get its tables,
        forms, search and dashboard. There is no front end to write.
      </p>
      <div class="landing__actions">
        <a class="landing__button landing__button--main" :href="withBase('/installation')">
          Install Perch
        </a>
        <a class="landing__button" :href="withBase('/introduction')">Read the guide</a>
      </div>
    </header>

    <section class="landing__show" aria-label="What you write, and what you get">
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
        <div class="landing__code vp-doc" tabindex="0" :aria-label="`The code of ${view.name.toLowerCase()}`">
          <slot :name="view.id" />
        </div>
        <div class="landing__screen">
          <img class="landing__light" :src="view.light" :alt="view.alt" width="1600" height="943" :loading="index === 0 ? 'eager' : 'lazy'" />
          <img class="landing__dark" :src="view.dark" :alt="view.alt" width="1600" height="943" loading="lazy" />
        </div>
      </div>
    </section>

    <section class="landing__split">
      <div>
        <h2>In the application you already have</h2>
        <p>
          Perch mounts under a path of your NestJS application and reads the Prisma schema
          you already wrote. It runs the guards you already have. What it adds is ordinary
          TypeScript under <code>src/admin</code>, and it is yours.
        </p>
        <p>
          <a :href="withBase('/installation')">Installation</a> goes through it from an
          empty project.
        </p>
      </div>
      <div class="vp-doc"><slot name="install" /></div>
    </section>

    <section class="landing__split">
      <div>
        <h2>The server decides</h2>
      </div>
      <div>
        <p>
          When one field decides whether another is shown, or what it offers, that is worked
          out on the server, where you wrote the rule. The browser draws the answer. A field
          somebody may not see cannot be saved by hand, and there is no second copy of your
          rules to keep in step.
        </p>
        <p>
          It costs a round trip. The build fails when the slowest one in twenty takes more
          than 150&nbsp;ms in our tests. <a :href="withBase('/how-it-fits')">How the pieces fit</a>
        </p>
      </div>
    </section>

    <section class="landing__contents">
      <h2>What is in it</h2>
      <ul>
        <li v-for="[link, name, text] in contents" :key="link">
          <a :href="withBase(link)">{{ name }}</a>
          <p>{{ text }}</p>
        </li>
      </ul>
    </section>

    <section class="landing__split landing__split--last">
      <div>
        <h2>Before you start</h2>
      </div>
      <div>
        <p>
          You need Node 22.12, NestJS 11 or 12 on Express, Prisma 7 and PostgreSQL. Those are
          the only ones supported today.
        </p>
        <p>
          Perch is usable, and has not reached 1.0: a minor release may break something, and
          the <a :href="withBase('/upgrade')">upgrade guide</a> says what to change each time.
          It is free, under the MIT license.
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.landing {
  max-width: 1248px;
  margin: 0 auto;
  padding: 72px 24px 40px;
  color: var(--vp-c-text-1);
}

.landing__hero h1 {
  max-width: 17ch;
  font-size: clamp(38px, 6vw, 64px);
  font-weight: 680;
  line-height: 1.04;
  letter-spacing: -0.038em;
  text-wrap: balance;
}

.landing__hero h1 span {
  color: var(--vp-c-text-3);
}

.landing__hero p {
  max-width: 56ch;
  margin-top: 22px;
  font-size: 18px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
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
  margin-top: 56px;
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
  font-size: 26px;
  font-weight: 650;
  line-height: 1.2;
  letter-spacing: -0.025em;
  text-wrap: balance;
}

.landing section:not(.landing__show) {
  margin-top: 88px;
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

.landing__contents ul {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 40px;
  margin-top: 28px;
}

.landing__contents li {
  padding: 18px 0 26px;
  border-top: 1px solid var(--vp-c-divider);
}

.landing__contents li a {
  font-weight: 600;
}

.landing__contents li a:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.landing__contents li p {
  margin-top: 4px;
  font-size: 15px;
}

@media (max-width: 900px) {
  .landing__contents ul {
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

  .landing__contents ul {
    grid-template-columns: minmax(0, 1fr);
  }

  .landing section:not(.landing__show) {
    margin-top: 64px;
  }
}
</style>
