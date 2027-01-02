import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runInThisContext } from "node:vm";
import { FakeText, body, install, whole } from "./fake-docs.ts";
import { install as installSheets, rich } from "./fake-sheets.ts";
import { install as installSlides, shape, text as slideText } from "./fake-slides.ts";

const path = (name: string) => fileURLToPath(new URL(`../${name}`, import.meta.url));
execFileSync(process.execPath, [path("scripts/build.mjs")]);

const store = (map: Map<string, string>) => ({ getProperties: () => Object.fromEntries(map), getProperty: (k: string) => map.get(k) ?? null, setProperty: (k: string, v: string) => { map.set(k, v); } });
const properties = new Map<string, string>();
const userProperties = new Map<string, string>();
Object.assign(globalThis, { PropertiesService: { getDocumentProperties: () => store(properties), getUserProperties: () => store(userProperties) } });

const scopes = (dir: string) => JSON.parse(readFileSync(path(`${dir}/appsscript.json`), "utf8")).oauthScopes
  .map((scope: string) => scope.split("/").at(-1));

/** Runs a built file without making its functions global, so that those of another script are not found by mistake. */
function load(dir: string): Record<string, (arg?: string | boolean) => unknown> {
  const code = readFileSync(path(`${dir}/Code.js`), "utf8");
  assert.ok(!code.includes("DocumentApp"));
  const names = [...code.matchAll(/^function (\w+)\(/gm)].map(m => m[1]!);
  return runInThisContext(`(() => { ${code}\nreturn { ${names.join(", ")} }; })()`);
}

// Runs the built file as Apps Script does: as a plain script whose functions are global.
test("the built script for Google Docs works", () => {
  assert.deepEqual(scopes("dist-docs"), ["documents.currentonly", "script.container.ui"]);
  runInThisContext(readFileSync(path("dist-docs/Code.js"), "utf8"));
  const script = globalThis as unknown as Record<string, (arg?: string | boolean) => unknown>;

  script.checkRuntime!();

  const text = new FakeText("CH3OH");
  const alerts = install([whole(text)]);
  script.chemFormula!();
  assert.equal(String(text), "CH<sub>3</sub>OH");
  assert.deepEqual(alerts, []);
  assert.equal(script.runFromSidebar!("chemName"), "There was nothing to format in the selection.");
  assert.throws(() => script.runFromSidebar!("constructor"));

  const ion = new FakeText("N3-");
  const none = install([whole(ion)]);
  script.ionFormula!();
  assert.deepEqual(none, []);
  assert.equal(script.runFromSidebar!("ionFormula"), "Done.\nN3- was read as N₃⁻. It could also be N³⁻.");
  assert.equal(String(ion), "N<sub>3</sub><sup>-</sup>");
  install([whole(new FakeText("Cl\u2013"))]);
  assert.match(script.runFromSidebar!("ionFormula") as string, /^There was nothing to format in the selection\.\nThe "\u2013" in Cl\u2013 is a dash/);

  const formula = new FakeText("CH3");
  install([whole(formula)]);
  script.setUseCharacters!(true);
  script.chemFormula!();
  assert.equal(String(formula), "CH₃");
  assert.equal(script.runFromSidebar!("styleAsChar"), "Done.");
  assert.equal(String(formula), "CH<sub>3</sub>");
  script.setUseCharacters!(false);
  script.setUseMathCharacters!(true);
  const alcohol = new FakeText("t-BuOH");
  install([whole(alcohol)]);
  script.chemFormula!();
  assert.equal(String(alcohol), "𝑡-BuOH");
  script.setUseMathCharacters!(false);
  const italic = new FakeText("t-Bu");
  italic.chars[0]!.italic = true;
  install([whole(italic)]);
  script.styleAsChar!();
  assert.equal(String(italic), "<i>t</i>-Bu");
  script.setIgnoreIsotopes!(true);
  const molecules = new FakeText("13CO2");
  install([whole(molecules)]);
  script.chemFormula!();
  assert.equal(String(molecules), "13CO<sub>2</sub>");
  script.setIgnoreIsotopes!(false);
  install([whole(italic)]);
  script.setUseSurrogatePairs!(true);
  script.styleAsChar!();
  assert.equal(String(italic), "𝑡-Bu");
  script.styleAsChar!();
  script.setUseSansSerif!(true);
  install([whole(italic)]);
  script.styleAsChar!();
  assert.equal(String(italic), "𝘵-Bu");
  script.setUseSansSerif!(false);
  script.setUseSurrogatePairs!(false);
  install([whole(formula)]);
  script.chemFormula!();
  assert.equal(String(formula), "CH<sub>3</sub>");

  const spectrum = body("1.4\t1H\td\t7\nend");
  install([whole(spectrum.children[0])]);
  script.nmrFormatPlainPJIC!();
  assert.equal(script.runFromSidebar!("nmr"), "Done.");
  assert.equal(String(spectrum), "1.4 (d, J = 7 Hz, 1H)\nend");
  assert.equal(properties.get("NMR Format"), "d, J = 7.3 Hz, 1H");

  const items: string[] = [];
  const menu = {
    addItem: (_: string, name: string) => { items.push(name); return menu; },
    addSubMenu: () => menu,
    addSeparator: () => menu,
    addToUi: () => {},
  };
  (globalThis as unknown as { DocumentApp: object }).DocumentApp = { getUi: () => ({ createAddonMenu: () => menu, createMenu: () => menu }) };
  script.onOpen!();
  assert.deepEqual(items, [
    "subDigits", "chemFormula", "ionFormula", "chemName", "citation", "opticalRotation", "styleAsChar", "nmr",
    "nmrFormatIPJC", "nmrFormatPJIC", "nmrFormatPlainIPJC", "nmrFormatPlainPJIC", "showSidebar",
  ]);
  for (const name of items)
    assert.equal(typeof script[name], "function");
});

test("the built script for Google Sheets works", () => {
  assert.deepEqual(scopes("dist-sheets"), ["spreadsheets.currentonly", "script.container.ui"]);
  const script = load("dist-sheets");

  script.checkRuntime!();
  const grid = [[rich("CH3OH")]];
  const { messages } = installSheets(grid, [[1, 1, 1, 1]]);
  script.chemFormula!();
  assert.equal(String(grid[0]![0]), "CH₃OH");
  assert.deepEqual(messages, []);
  script.chemName!();
  assert.deepEqual(messages, ["There was nothing to format in the selection."]);
  assert.throws(() => script.runFromSidebar!("nmr"));
  installSheets([[rich("O2-"), rich("Fe3+")]], [[1, 1, 1, 2]]);
  assert.equal(script.runFromSidebar!("ionFormula"), "Done.\nO2- was read as O²⁻. It could also be O₂⁻.");

  const items: string[] = [];
  const menu = { addItem: (_: string, name: string) => { items.push(name); return menu; }, addSeparator: () => menu, addToUi: () => {} };
  const template: Record<string, unknown> = { evaluate: () => ({ setTitle: () => "page" }) };
  const shown: unknown[] = [];
  Object.assign(globalThis, {
    HtmlService: { createTemplateFromFile: () => template },
    SpreadsheetApp: { getUi: () => ({ createAddonMenu: () => menu, showSidebar: (page: unknown) => shown.push(page) }) },
  });
  script.onOpen!();
  assert.deepEqual(items, ["subDigits", "chemFormula", "ionFormula", "chemName", "citation", "opticalRotation", "showSidebar"]);
  for (const name of items)
    assert.equal(typeof script[name], "function");
  script.showSidebar!();
  assert.deepEqual(shown, ["page"]);
  assert.deepEqual(template.nmrFormats, []);
  // Cells always use characters for subscripts and superscripts, so there is no setting for them.
  assert.deepEqual((template.settings as unknown[][]).map(([setter, , isOn]) => [setter, isOn]), [["setUseMathCharacters", false], ["setUseSansSerif", false], ["setIgnoreIsotopes", false]]);
  script.setUseMathCharacters!(true);
  const italic = [[rich("t-BuOH + CH3OH")]];
  installSheets(italic, [[1, 1, 1, 1]]);
  script.chemFormula!();
  assert.equal(String(italic[0]![0]), "𝑡-BuOH + CH₃OH");
  script.setUseMathCharacters!(false);
  script.setIgnoreIsotopes!(true);
  const molecules = [[rich("13CO2"), rich("23Na+")]];
  installSheets(molecules, [[1, 1, 1, 2]]);
  script.chemFormula!();
  assert.equal(String(molecules[0]![0]), "13CO₂");
  assert.equal(script.runFromSidebar!("ionFormula"), "Done.");
  assert.equal(String(molecules[0]![1]), "23Na⁺");
  script.setIgnoreIsotopes!(false);
  assert.equal(template.instruction, "Select cells and click a button.");
});

test("the built script for Google Slides works", () => {
  assert.deepEqual(scopes("dist-slides"), ["presentations.currentonly", "script.container.ui"]);
  const script = load("dist-slides");
  script.checkRuntime!();
  const range = slideText("CH3OH");
  const alerts = installSlides({ type: "PAGE_ELEMENT", elements: [shape(range)] });
  script.chemFormula!();
  assert.equal(String(range), "CH<sub>3</sub>OH");
  assert.deepEqual(alerts, []);
  script.chemName!();
  assert.deepEqual(alerts, ["There was nothing to format in the selection."]);
  installSlides({ type: "PAGE_ELEMENT", elements: [shape(slideText("CrCl2+"))] });
  assert.equal(script.runFromSidebar!("ionFormula"), "Done.\nCrCl2+ was read as CrCl₂⁺. It could also be CrCl²⁺.");

  const items: string[] = [];
  const menu = { addItem: (_: string, name: string) => { items.push(name); return menu; }, addSeparator: () => menu, addToUi: () => {} };
  Object.assign(globalThis, { SlidesApp: { getUi: () => ({ createAddonMenu: () => menu }) } });
  script.onOpen!();
  assert.deepEqual(items, ["subDigits", "chemFormula", "ionFormula", "chemName", "citation", "opticalRotation", "styleAsChar", "showSidebar"]);
  for (const name of items)
    assert.equal(typeof script[name], "function");
});
