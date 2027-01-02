---
"@perchjs/nest": patch
---

Deleting a record removes the files its `FileUpload` fields held. They stayed in the store for good, with no row left to name them. A file is kept while any row of the model still holds its key, a record only marked as deleted included, and a store that does not answer is logged rather than reported as a failed delete. Files of rows the database deletes through a cascade are not followed.
