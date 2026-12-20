import { mkdir, copyFile } from "node:fs/promises";
// Explicit allowlist: owner notes, tests, source specification and logs stay private.
await mkdir(new URL("./dist/", import.meta.url), { recursive: true });
for (const file of [
  "index.html",
  "styles.css",
  "app.js",
  "core.js",
  "suggestions.js",
  "icon.png",
  "app-icon.png",
  "apple-touch-icon.png",
  "favicon.png",
])
  await copyFile(
    new URL(file, import.meta.url),
    new URL("./dist/" + file, import.meta.url),
  );
console.log("Static prototype built in dist/ (9 public assets).");
