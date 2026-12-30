import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runInThisContext } from "node:vm";
import { FakeText, body, install, whole } from "./fake-docs.ts";

// Runs the built file as Apps Script does: as a plain script whose functions are global.
test("the built script works", () => {
  const path = (name: string) => fileURLToPath(new URL(`../${name}`, import.meta.url));
  execFileSync(process.execPath, [path("scripts/build.mjs")]);
  runInThisContext(readFileSync(path("dist/Code.js"), "utf8"));
  const script = globalThis as unknown as Record<string, (arg?: string) => unknown>;

  script.checkRuntime!();

  const text = new FakeText("CH3OH");
  const alerts = install([whole(text)]);
  script.chemFormula!();
  assert.equal(String(text), "CH<sub>3</sub>OH");
  assert.deepEqual(alerts, []);
  assert.equal(script.runFromSidebar!("chemName"), "There was nothing to format in the selection.");
  assert.throws(() => script.runFromSidebar!("constructor"));

  const properties = new Map<string, string>();
  (globalThis as Record<string, unknown>).PropertiesService = {
    getDocumentProperties: () => ({ getProperty: (k: string) => properties.get(k) ?? null, setProperty: (k: string, v: string) => properties.set(k, v) }),
  };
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
