---
"@perchjs/cli": patch
---

Generate long text, booleans and dates as fields. `perch resource` wrote them as comments saying the component was not built yet, long after `Textarea`, `Toggle` and `DateTimePicker` were, so a model with a required column of one of those types got a form that could not create a row. A date whose name is a day's, `birthDate` or `publishedOn`, is written with `.date()`. A toggle opens on the column's own default, and on off where a column that takes no null declares none; it is never `.required()`, which on a toggle means it has to be on. A column holding a list is a comment now, where a text one used to get a field its write could not use.

A generated date is read in UTC. Add `.timezone("Europe/Paris")`, or whichever zone the business keeps its hours in.
