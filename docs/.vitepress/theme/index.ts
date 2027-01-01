/**
 * The site's look: the default theme, in the panel's colours, and a front page.
 *
 * Without the theme's own fonts. The panel is set in the reader's system face,
 * and a page describing it that is set in another one describes something else,
 * after a download.
 */
import type { Theme } from "vitepress";
import DefaultTheme from "vitepress/theme-without-fonts";
import Landing from "./Landing.vue";
import "./style.css";

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("Landing", Landing);
  },
} satisfies Theme;
