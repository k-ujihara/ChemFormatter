// Creates dist, which contains everything to host, and dist/manifest.xml, which is given to Office.
// ADDIN_URL is the HTTPS URL where dist will be hosted. The default is for "npm start".
import { build } from "esbuild";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createManifest } from "./manifest.mjs";

const root = new URL("../", import.meta.url);

/** The version in Version.cs. */
export const version = /const string Version = "(\d+\.\d+\.\d+)"/.exec(await readFile(new URL("../Version.cs", root), "utf8"))[1];

const unescape = text => text.replace(/&(lt|gt|quot|apos|amp);/g, (_, name) => ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[name]);
async function readStrings(file) {
  const resx = await readFile(new URL(`../ChemFormatter.Lib/Properties/${file}`, root), "utf8");
  return Object.fromEntries([...resx.matchAll(/<data name="(Text\w+)"[^>]*>\s*<value>([^<]*)<\/value>/g)].map(m => [m[1], unescape(m[2])]));
}

/** @param url where the folder will be hosted @param folder absolute path; its contents are replaced */
export async function buildAddin(url, folder, addinVersion = version) {
  const baseUrl = url.replace(/\/*$/, "/");
  if (!baseUrl.startsWith("https://"))
    throw new Error("The URL must start with https://");
  const strings = {
    en: await readStrings("Resources.resx"),
    ja: await readStrings("Resources.ja.resx"),
    it: await readStrings("Resources.it.resx"),
  };

  // The folder itself is kept, because Windows cannot remove it while it is open in a window.
  await mkdir(folder, { recursive: true });
  for (const name of await readdir(folder))
    await rm(join(folder, name), { recursive: true, force: true });
  await cp(new URL("static/", root), folder, { recursive: true });
  await build({
    absWorkingDir: fileURLToPath(root),
    entryPoints: ["commands", "message", "taskpane"].map(name => `src/${name}.ts`),
    outdir: folder,
    bundle: true,
    minify: true,
    sourcemap: true,
    target: "es2022",
    charset: "utf8",
    define: { SHARED_STRINGS: JSON.stringify(strings), VERSION: JSON.stringify(addinVersion) },
  });
  await writeFile(join(folder, "manifest.xml"), createManifest({ baseUrl, version: addinVersion, strings }));
  console.log(`Built ${addinVersion} for ${baseUrl}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  await buildAddin(process.env.ADDIN_URL ?? "https://localhost:3000", fileURLToPath(new URL("dist/", root)));
