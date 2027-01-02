// Creates dist-docs for Google Docs, dist-sheets for Google Sheets, and dist-slides for Google Slides. Each contains the files of an Apps Script project.
import { build } from "esbuild";
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const path = name => fileURLToPath(new URL(name, root));

// Apps Script finds functions only when they are declared at the top level.
const SHARED = {
  onOpen: "", onInstall: "",
  subDigits: "", chemFormula: "", ionFormula: "", chemName: "", citation: "", opticalRotation: "",
  showSidebar: "", runFromSidebar: "name", setIgnoreIsotopes: "value", setUseMathCharacters: "value", setUseSansSerif: "value", checkRuntime: "",
};
const WITH_FORMATTING = { ...SHARED, styleAsChar: "", setUseCharacters: "value", setUseSurrogatePairs: "value" };
const PROJECTS = [
  {
    outdir: "dist-docs", entry: "src/main-docs.ts", scope: "documents.currentonly",
    functions: {
      ...WITH_FORMATTING, nmr: "",
      nmrFormatIPJC: "", nmrFormatPJIC: "", nmrFormatPlainIPJC: "", nmrFormatPlainPJIC: "", setNmrFormat: "label",
    },
  },
  { outdir: "dist-sheets", entry: "src/main-sheets.ts", scope: "spreadsheets.currentonly", functions: SHARED },
  { outdir: "dist-slides", entry: "src/main-slides.ts", scope: "presentations.currentonly", functions: WITH_FORMATTING },
];

const manifest = JSON.parse(await readFile(path("static/appsscript.json"), "utf8"));

await Promise.all(PROJECTS.map(async ({ outdir, entry, scope, functions }) => {
  await rm(path(outdir), { recursive: true, force: true });
  await cp(path("static"), path(outdir), { recursive: true });
  // Each script asks only for access to its own kind of file.
  const oauthScopes = [`https://www.googleapis.com/auth/${scope}`, ...manifest.oauthScopes];
  await writeFile(path(`${outdir}/appsscript.json`), JSON.stringify({ ...manifest, oauthScopes }, null, 2) + "\n");
  await build({
    absWorkingDir: path("."),
    entryPoints: [entry],
    outfile: `${outdir}/Code.js`,
    bundle: true,
    format: "iife",
    globalName: "ChemFormatter",
    // Avoids newer syntax that the parser of Apps Script may reject. Regular expressions still need the d flag at run time.
    target: "es2019",
    charset: "utf8",
    logOverride: { "unsupported-regexp": "silent" },
    footer: { js: Object.entries(functions).map(([name, args]) => `function ${name}(${args}) { return ChemFormatter.${name}(${args}); }`).join("\n") },
  });
}));
console.log("Built dist-docs, dist-sheets, and dist-slides");
