import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { FEATURES } from "../src/core/features.ts";
import { NMR_FORMATS } from "../src/core/nmr.ts";
// @ts-ignore: plain JavaScript
import { ID, createManifest } from "../scripts/manifest.mjs";
// @ts-ignore: plain JavaScript
import { createInstallScript, createUninstallScript } from "../scripts/installer.mjs";

const en = new Proxy({}, { get: (_, key) => `<${String(key)}>` });
const manifest: string = createManifest({ baseUrl: "https://example.com/sub/", version: "1.2.3", strings: { en, ja: { TextChemName: "化合物名" } } });
const all = (regex: RegExp) => [...manifest.matchAll(regex)].map(m => m[1]!);

test("every resource is defined once and used", () => {
  const defined = all(/<bt:(?:Image|Url|String) id="([^"]+)"/g);
  assert.equal(new Set(defined).size, defined.length);
  assert.deepEqual([...new Set(all(/resid="([^"]+)"/g))].sort(), defined.sort());
  // The limit in the manifest schema.
  assert.ok(defined.every(id => id.length <= 32));
});

test("every button has a function", () => {
  const functions = [...Object.keys(FEATURES), "nmr", ...Object.keys(NMR_FORMATS).map(n => `nmrFormat${n}`)];
  assert.deepEqual([...new Set(all(/<FunctionName>([^<]+)/g))].sort(), functions.sort());
});

test("every file exists", () => {
  const urls = new Set(all(/"(https:\/\/example\.com[^"]*)"/g));
  assert.ok(urls.size > 0);
  for (const url of urls) {
    assert.ok(url.startsWith("https://example.com/sub/"), url);
    assert.ok(existsSync(new URL(`../static/${url.slice("https://example.com/sub/".length)}`, import.meta.url)), url);
  }
});

test("texts are escaped", () => {
  assert.ok(manifest.includes('DefaultValue="&#60;TextChemName&#62;"><bt:Override Locale="ja-JP" Value="化合物名"/>'));
});

test("every translation the add-in uses is in the resources", () => {
  const resx = readFileSync(new URL("../../ChemFormatter.Lib/Properties/Resources.resx", import.meta.url), "utf8");
  const sources = ["../static/taskpane.html", "../scripts/manifest.mjs"].map(f => readFileSync(new URL(f, import.meta.url), "utf8")).join();
  for (const [key] of sources.matchAll(/\bText[A-Z]\w+/g))
    assert.ok(resx.includes(`name="${key}"`), key);
});

test("the scripts for Windows", () => {
  const install: string = createInstallScript("https://example.com/sub/");
  const uninstall: string = createUninstallScript();
  assert.ok(install.includes('"https://example.com/sub/manifest.xml"'));
  for (const script of [install, uninstall]) {
    assert.ok(script.includes(ID));
    assert.ok(manifest.includes(`<Id>${ID}</Id>`));
    assert.match(script, /^(?:[\x20-\x7e]*\r\n)+$/);
  }
});
