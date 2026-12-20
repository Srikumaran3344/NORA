import http from "node:http";
import { readFile } from "node:fs/promises";
const files = {
  "/": "index.html",
  "/index.html": "index.html",
  "/app.js": "app.js",
  "/core.js": "core.js",
  "/suggestions.js": "suggestions.js",
  "/styles.css": "styles.css",
};
for (const file of [
  "icon.png",
  "app-icon.png",
  "apple-touch-icon.png",
  "favicon.png",
])
  files["/" + file] = file;
http
  .createServer(async (req, res) => {
    const file = files[new URL(req.url, "http://localhost").pathname];
    if (!file) {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      res.setHeader(
        "Content-Type",
        file.endsWith(".png")
          ? "image/png"
          : file.endsWith(".css")
            ? "text/css"
            : file.endsWith(".js")
              ? "text/javascript"
              : "text/html",
      );
      res.setHeader("Cache-Control", "no-store");
      res.end(await readFile(new URL(file, import.meta.url)));
    } catch {
      res.writeHead(500);
      res.end("Unable to load file");
    }
  })
  .listen(5173, "127.0.0.1", () =>
    console.log("NORA ready at http://localhost:5173"),
  );
