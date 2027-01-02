// Updates the folder of the public site: node scripts/publish.mjs <folder> [--replace]
//
//   index.html, style.css                     the download page, always updated
//   google.html                               the page about the Google add-on, always updated
//   google/docs/, google/sheets/, ...         the built files of the Google add-on to paste, always updated
//   manifest.xml, install.cmd, uninstall.cmd  for the latest version
//   4.0.0/, 4.1.0/, ...                       the files of each version, never changed, and its install.cmd
//
// The manifest that a user has points to the folder of one version, so the add-in does not change
// until the user installs a newer one. To publish changes, raise the version in Version.cs.
// --replace publishes the current version again.
// Build ChemFormatter.GoogleAddOn first.
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { exportFiles } from "../../ChemFormatter.GoogleAddOn/scripts/export.mjs";
import { buildAddin, version as currentVersion } from "./build.mjs";
import { createInstallScript, createUninstallScript } from "./installer.mjs";

const SITE_URL = "https://k-ujihara.github.io/ChemFormatter/";
const root = new URL("../", import.meta.url);

/** Returns whether the files of the version were written. */
export async function publish(site, version = currentVersion, replace = false) {
  await mkdir(site, { recursive: true });
  const target = join(site, version);
  const isNew = !existsSync(target);
  const isWritten = isNew || replace;

  if (isWritten) {
    await buildAddin(`${SITE_URL}${version}/`, target, version);
    // Replacing an older version does not make it the latest one.
    if (isNew || await getLatest(site) === version)
      await cp(join(target, "manifest.xml"), join(site, "manifest.xml"));
    await writeFile(join(site, "install.cmd"), createInstallScript(SITE_URL));
    await writeFile(join(site, "uninstall.cmd"), createUninstallScript());
  } else {
    await warnIfChanged(target, version);
  }

  const versions = await getVersions(site);
  for (const name of versions) {
    const script = join(site, name, "install.cmd");
    if (!existsSync(script))
      await writeFile(script, createInstallScript(`${SITE_URL}${name}/`));
  }

  const latest = await getLatest(site);
  const page = await readFile(new URL("site/index.html", root), "utf8");
  await writeFile(join(site, "index.html"), page
    .replaceAll("{{VERSION}}", latest)
    .replace("{{VERSIONS}}", () => versions.map(name => createVersionItem(name, name === latest)).join("\n")));
  await cp(new URL("site/google.html", root), join(site, "google.html"));
  await cp(new URL("static/style.css", root), join(site, "style.css"));
  return isWritten;
}

const getLatest = async site => /<Version>(\d+\.\d+\.\d+)\.0</.exec(await readFile(join(site, "manifest.xml"), "utf8"))[1];

/** The published versions, newest first. */
async function getVersions(site) {
  const entries = await readdir(site, { withFileTypes: true });
  return entries.filter(e => e.isDirectory() && /^\d+\.\d+\.\d+$/.test(e.name)).map(e => e.name)
    .sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
}

const createVersionItem = (version, isLatest) => `    <li>
      ${version}${isLatest ? " (latest)" : ""}: <a href="${version}/install.cmd" download="install-${version}.cmd">install.cmd</a>, <a href="${version}/manifest.xml" download="manifest-${version}.xml">manifest.xml</a>
      <details>
        <summary>Mac command</summary>
        <pre>for app in Word Excel Powerpoint; do
  dir="$HOME/Library/Containers/com.microsoft.$app/Data/Documents/wef"
  mkdir -p "$dir" &amp;&amp; curl -fsSL -o "$dir/chemformatter.xml" ${SITE_URL}${version}/manifest.xml
done</pre>
      </details>
    </li>`;

async function warnIfChanged(published, version) {
  const folder = await mkdtemp(join(tmpdir(), "chemformatter-"));
  try {
    await buildAddin(`${SITE_URL}${version}/`, folder, version);
    const names = ["manifest.xml", "commands.js", "message.js", "taskpane.js", "commands.html", "message.html", "taskpane.html", "style.css"];
    const changed = [];
    for (const name of names)
      if (await readFile(join(folder, name), "utf8") !== await readFile(join(published, name), "utf8"))
        changed.push(name);
    // GitHub Actions shows this on the page of the run.
    if (changed.length > 0)
      console.log(`::warning::${version} is already published, so the changes to ${changed.join(", ")} were not. Raise the version in Version.cs to publish them.`);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2])
    throw new Error("Usage: node scripts/publish.mjs <folder> [--replace]");
  const site = resolve(process.argv[2]);
  const written = await publish(site, currentVersion, process.argv[3] === "--replace");
  await exportFiles(join(site, "google"));
  console.log(written ? `Published ${currentVersion}.` : `${currentVersion} was already published. Only the pages and the Google add-on were updated.`);
}
