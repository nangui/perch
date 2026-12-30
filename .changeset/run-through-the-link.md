---
"@perchjs/cli": patch
---

Run the command when it is started through the link npm installs. `npx perch panel`, `npx perch doctor` and every other command printed nothing, did nothing and exited 0: the binary checked that it was the program by comparing its own address with the path it was started by, and npm starts it by a link in `node_modules/.bin`. Both are now followed to the file before they are compared.
