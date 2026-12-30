// Creates dist, which contains everything to host, and dist/manifest.xml, which is given to Office.
// ADDIN_URL is the HTTPS URL where dist will be hosted. The default is for "npm start".
import { build } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createManifest } from "./manifest.mjs";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/", root);
const baseUrl = (process.env.ADDIN_URL ?? "https://localhost:3000").replace(/\/*$/, "/");
if (!baseUrl.startsWith("https://"))
  throw new Error("ADDIN_URL must start with https://");

const version = /const string Version = "(\d+\.\d+\.\d+)"/.exec(await readFile(new URL("../Version.cs", root), "utf8"))[1];

const unescape = text => text.replace(/&(lt|gt|quot|apos|amp);/g, (_, name) => ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[name]);
async function readStrings(file) {
  const resx = await readFile(new URL(`../ChemFormatter.Lib/Properties/${file}`, root), "utf8");
  return Object.fromEntries([...resx.matchAll(/<data name="(Text\w+)"[^>]*>\s*<value>([^<]*)<\/value>/g)].map(m => [m[1], unescape(m[2])]));
}
const strings = {
  en: await readStrings("Resources.resx"),
  ja: await readStrings("Resources.ja.resx"),
  it: await readStrings("Resources.it.resx"),
};

await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await cp(new URL("static/", root), dist, { recursive: true });
await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: ["commands", "message", "taskpane"].map(name => `src/${name}.ts`),
  outdir: "dist",
  bundle: true,
  minify: true,
  sourcemap: true,
  target: "es2022",
  charset: "utf8",
  define: { SHARED_STRINGS: JSON.stringify(strings), VERSION: JSON.stringify(version) },
});
await writeFile(new URL("manifest.xml", dist), createManifest({ baseUrl, version, strings }));
console.log(`Created dist for ${baseUrl}`);
