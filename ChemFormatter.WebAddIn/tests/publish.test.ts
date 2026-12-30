import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
// @ts-ignore: plain JavaScript
import { version } from "../scripts/build.mjs";
// @ts-ignore: plain JavaScript
import { publish } from "../scripts/publish.mjs";

test("a published version never changes, and the site gives the latest one", async t => {
  const site = await mkdtemp(join(tmpdir(), "chemformatter-site-"));
  t.after(() => rm(site, { recursive: true, force: true }));
  const read = (name: string) => readFile(join(site, name), "utf8");

  assert.equal(await publish(site), true);
  const manifest = await read("manifest.xml");
  assert.equal(manifest, await read(`${version}/manifest.xml`));
  // Every file that Office loads is in the folder of the version.
  const urls = [...manifest.matchAll(/"https:\/\/k-ujihara\.github\.io\/ChemFormatter\/([^"]*)"/g)].map(m => m[1]!);
  assert.ok(urls.length > 0 && urls.every(url => url.startsWith(`${version}/`)));
  for (const url of new Set(urls))
    await readFile(join(site, url));
  assert.ok((await read("install.cmd")).includes('"https://k-ujihara.github.io/ChemFormatter/manifest.xml"'));
  assert.ok((await read("index.html")).includes(version));
  assert.ok(!(await read("index.html")).includes("{{"));

  await writeFile(join(site, version, "taskpane.js"), "published");
  await writeFile(join(site, "index.html"), "old");
  assert.equal(await publish(site), false);
  assert.equal(await read(`${version}/taskpane.js`), "published");
  assert.notEqual(await read("index.html"), "old");

  // Another version is added beside it.
  assert.equal(await publish(site, "99.0.0"), true);
  assert.equal(await read(`${version}/taskpane.js`), "published");
  assert.ok((await read("manifest.xml")).includes("/ChemFormatter/99.0.0/taskpane.html"));
  assert.ok((await read("99.0.0/taskpane.js")).includes("99.0.0"));
});
