---
"@perchjs/core": patch
"@perchjs/ui": patch
---

A `FileUpload` holding something other than a picture no longer draws a broken image. A field whose `.acceptedFileTypes()` name no image is sent no preview address, and an address that turns out not to be a picture is hidden.
