// Creates dist, which contains the files of the Apps Script project.
import { build } from "esbuild";
import { cp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const path = name => fileURLToPath(new URL(name, root));

// Apps Script finds functions only when they are declared at the top level.
const FUNCTIONS = {
  onOpen: "", onInstall: "",
  subDigits: "", chemFormula: "", ionFormula: "", chemName: "", citation: "", opticalRotation: "", styleAsChar: "", nmr: "",
  nmrFormatIPJC: "", nmrFormatPJIC: "", nmrFormatPlainIPJC: "", nmrFormatPlainPJIC: "",
  showSidebar: "", runFromSidebar: "name", setNmrFormat: "label", checkRuntime: "",
};

await rm(path("dist"), { recursive: true, force: true });
await cp(path("static"), path("dist"), { recursive: true });
await build({
  absWorkingDir: path("."),
  entryPoints: ["src/main.ts"],
  outfile: "dist/Code.js",
  bundle: true,
  format: "iife",
  globalName: "ChemFormatter",
  // Avoids newer syntax that the parser of Apps Script may reject. Regular expressions still need the d flag at run time.
  target: "es2019",
  charset: "utf8",
  logOverride: { "unsupported-regexp": "silent" },
  footer: { js: Object.entries(FUNCTIONS).map(([name, args]) => `function ${name}(${args}) { return ChemFormatter.${name}(${args}); }`).join("\n") },
});
console.log("Built dist");
