---
"@perchjs/ui": minor
---

Redraw the panel in a neutral palette, after shadcn/ui: near-black on white and light greys instead of green, one hairline and a faint shadow round each card, larger text and controls, menus with rounded items. Filters sit on the page rather than in a card, a form that declares no section is drawn on one, and the Save button stands under it without a card of its own.

No class and no `--perch-*` property is renamed or removed, so a theme keeps working. What changes is the value of those it leaves alone. A theme that set only a few colours should be looked at once, and this brings the old green back:

```css
.perch-root {
  --perch-accent: #21594a;
  --perch-accent-hover: #163f34;
}

[data-perch-theme="dark"] {
  --perch-accent: #6cbfa5;
  --perch-accent-hover: #8ed4bd;
}
```

Also put right: the space between a form's sections was never applied; switches sat above the middle of their row in a table; in the dark theme the browser drew its calendar icon in black on black.
