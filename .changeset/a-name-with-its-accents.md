---
"@perchjs/nest": patch
---

An uploaded file keeps the accents in its name. "été.pdf" was shown, and handed to the storage adapter, as "Ã©tÃ©.pdf".
