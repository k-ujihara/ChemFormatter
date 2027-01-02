import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
// @ts-ignore: plain JavaScript
import { exportFiles } from "../../ChemFormatter.GoogleAddOn/scripts/export.mjs";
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
  assert.ok((await read("index.html")).includes(`${version} (latest)`));
  // The two pages link to each other.
  assert.ok((await read("index.html")).includes('href="google.html"'));
  assert.ok((await read("google.html")).includes('href="index.html"'));

  await writeFile(join(site, version, "taskpane.js"), "published");
  await writeFile(join(site, "index.html"), "old");
  await rm(join(site, version, "install.cmd")); // 4.0.0 was published without it.
  assert.equal(await publish(site), false);
  assert.equal(await read(`${version}/taskpane.js`), "published");
  assert.notEqual(await read("index.html"), "old");
  assert.ok((await read(`${version}/install.cmd`)).includes(`"https://k-ujihara.github.io/ChemFormatter/${version}/manifest.xml"`));

  // Unless this is requested.
  assert.equal(await publish(site, version, true), true);
  assert.notEqual(await read(`${version}/taskpane.js`), "published");
  await read(`${version}/install.cmd`);
  await writeFile(join(site, version, "taskpane.js"), "published");

  // Another version is added beside it.
  assert.equal(await publish(site, "99.0.0"), true);
  assert.equal(await read(`${version}/taskpane.js`), "published");
  assert.ok((await read("manifest.xml")).includes("/ChemFormatter/99.0.0/taskpane.html"));
  assert.ok((await read("99.0.0/taskpane.js")).includes("99.0.0"));

  // The page lists all versions, newest first.
  await publish(site, "100.0.0");
  const page = await read("index.html");
  assert.deepEqual([...page.matchAll(/href="([\d.]+)\/install\.cmd"/g)].map(m => m[1]), ["100.0.0", "99.0.0", version]);
  assert.deepEqual(page.match(/[\d.]+ \(latest\)/g), ["100.0.0 (latest)"]);
  await publish(site, "99.0.0", true);
  assert.ok((await read("manifest.xml")).includes("/ChemFormatter/100.0.0/taskpane.html"));
  assert.ok(page.includes(` https://k-ujihara.github.io/ChemFormatter/${version}/manifest.xml\ndone`));
  for (const [, url] of page.matchAll(/href="([\d.]+\/[^"]+)"/g))
    await readFile(join(site, url!));
});

test("the page about the Google add-on links to every built file", async t => {
  const site = await mkdtemp(join(tmpdir(), "chemformatter-site-"));
  const source = await mkdtemp(join(tmpdir(), "chemformatter-google-"));
  t.after(() => Promise.all([site, source].map(folder => rm(folder, { recursive: true, force: true }))));
  const expected: string[] = [];
  for (const app of ["docs", "sheets", "slides"]) {
    await mkdir(join(source, `dist-${app}`));
    for (const name of ["Code.js", "appsscript.json", "sidebar.html"]) {
      await writeFile(join(source, `dist-${app}`, name), `${app} ${name}`);
      expected.push(`google/${app}/${name}.txt`);
    }
  }
  await exportFiles(join(site, "google"), source);

  const page = await readFile(new URL("../site/google.html", import.meta.url), "utf8");
  const links = [...page.matchAll(/href="(google\/[^"]+)"/g)].map(m => m[1]!);
  assert.deepEqual(links.sort(), expected.sort());
  for (const link of links)
    assert.equal(await readFile(join(site, link), "utf8"), link.replace(/^google\/(\w+)\/(.+)\.txt$/, "$1 $2"));
});
