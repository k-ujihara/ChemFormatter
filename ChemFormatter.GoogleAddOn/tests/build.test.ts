import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runInThisContext } from "node:vm";
import { FakeText, install, whole } from "./fake-docs.ts";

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

  const items: string[] = [];
  const menu = {
    addItem: (_: string, name: string) => { items.push(name); return menu; },
    addSeparator: () => menu,
    addToUi: () => {},
  };
  (globalThis as unknown as { DocumentApp: object }).DocumentApp = { getUi: () => ({ createAddonMenu: () => menu }) };
  script.onOpen!();
  assert.deepEqual(items, ["chemFormula", "ionFormula", "chemName", "showSidebar"]);
  for (const name of items)
    assert.equal(typeof script[name], "function");
});
