// Serves dist at https://localhost:3000 for development.
// The first run creates a certificate and asks to trust it, because Office only loads add-ins from trusted HTTPS.
import { readFile } from "node:fs/promises";
import { createServer } from "node:https";
import { extname } from "node:path";
import devCerts from "office-addin-dev-certs";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".xml": "text/xml", ".map": "application/json" };
const dist = new URL("../dist/", import.meta.url);

createServer(await devCerts.getHttpsServerOptions(), async (request, response) => {
  // URL resolves "..", so the path cannot leave dist.
  const { pathname } = new URL(request.url, "https://localhost");
  try {
    const body = await readFile(new URL(`.${pathname}`, dist));
    response.writeHead(200, { "Content-Type": `${TYPES[extname(pathname)] ?? "application/octet-stream"}; charset=utf-8`, "Cache-Control": "no-store" });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(3000, "localhost", () => console.log("https://localhost:3000"));
