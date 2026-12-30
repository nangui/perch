---
"@perchjs/cli": patch
---

Generate a password field that is saved. `perch resource` wrote `.password().dehydrated(false)`, which is never saved: the form asked for a password and threw it away, and a model that requires one could not be created. The call is gone, and the file carries `mutateFormDataBeforeCreate` and `mutateFormDataBeforeSave`, each refusing a password until you write the hash your sign-in checks. Nothing typed is stored in clear in the meantime.

In a resource already generated, write the two hooks first and take `.dehydrated(false)` out second. The other way round stores passwords in clear.
