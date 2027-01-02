// Copies the built files for pasting into Apps Script: node scripts/export.mjs <folder>
// They are used in the archive of a release (build.ps1) and on the web page (publish.mjs of the web add-in).
import { cp, mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

/** The files are .txt files, so that text editors and browsers show their contents instead of running them. */
export async function exportFiles(folder, source = root) {
  for (const app of ["docs", "sheets", "slides"]) {
    await mkdir(join(folder, app), { recursive: true });
    for (const name of ["Code.js", "appsscript.json", "sidebar.html"])
      await cp(join(source, `dist-${app}`, name), join(folder, app, `${name}.txt`));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2])
    throw new Error("Usage: node scripts/export.mjs <folder>");
  await exportFiles(resolve(process.argv[2]));
}
