// Serves dist at https://localhost:3000 for development.
// The first run creates a certificate and asks to trust it, because Office only loads add-ins from trusted HTTPS.
import { readFile } from "node:fs/promises";
import { createServer } from "node:https";
import { extname } from "node:path";
import devCerts from "office-addin-dev-certs";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".xml": "text/xml; charset=utf-8", ".map": "application/json", ".png": "image/png",
};
const dist = new URL("../dist/", import.meta.url);

createServer(await devCerts.getHttpsServerOptions(), async (request, response) => {
  // URL resolves "..", so the path cannot leave dist.
  const { pathname } = new URL(request.url, "https://localhost");
  try {
    const body = await readFile(new URL(`.${pathname}`, dist));
    const extension = extname(pathname);
    response.setHeader("Content-Type", TYPES[extension] ?? "application/octet-stream");
    // Office does not show ribbon icons that are sent with Cache-Control.
    if (extension !== ".png")
      response.setHeader("Cache-Control", "no-store");
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(3000, "localhost", () => console.log("https://localhost:3000"));
