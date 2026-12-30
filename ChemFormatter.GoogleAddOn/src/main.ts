// The functions that Google Docs calls. scripts/build.mjs makes each export a global function.
import { FEATURES } from "../../ChemFormatter.WebAddIn/src/core/features.ts";
import type { Command } from "../../ChemFormatter.WebAddIn/src/core/commands.ts";
import { NMR_FORMATS, nmrFormatFromLabel } from "../../ChemFormatter.WebAddIn/src/core/nmr.ts";
import type { NmrFormat } from "../../ChemFormatter.WebAddIn/src/core/nmr.ts";
import { format } from "./docs.ts";
import { formatNmr } from "./nmr.ts";
import { textsFor } from "./strings.ts";

const NAMES = ["subDigits", "chemFormula", "ionFormula", "chemName", "citation", "opticalRotation", "styleAsChar", "nmr"] as const;
type Name = typeof NAMES[number];

/** The same name and values as in the Word add-ins. */
const NMR_FORMAT_PROPERTY = "NMR Format";

const texts = () => textsFor(Session.getActiveUserLocale());

export function onOpen(): void {
  const t = texts();
  const ui = DocumentApp.getUi();
  const menu = ui.createAddonMenu();
  for (const name of NAMES)
    menu.addItem(t[name], name);
  // The current format is not shown here, because properties cannot be read before the user has allowed access.
  const formats = ui.createMenu(t.nmrFormat);
  for (const [name, { label }] of Object.entries(NMR_FORMATS))
    formats.addItem(label, `nmrFormat${name}`);
  menu.addSubMenu(formats).addSeparator().addItem(t.sidebar, "showSidebar").addToUi();
}

export function onInstall(): void {
  onOpen();
}

export const subDigits = () => runFromMenu("subDigits");
export const chemFormula = () => runFromMenu("chemFormula");
export const ionFormula = () => runFromMenu("ionFormula");
export const chemName = () => runFromMenu("chemName");
export const citation = () => runFromMenu("citation");
export const opticalRotation = () => runFromMenu("opticalRotation");
export const styleAsChar = () => runFromMenu("styleAsChar");
export const nmr = () => runFromMenu("nmr");

export const nmrFormatIPJC = () => setNmrFormat(NMR_FORMATS.IPJC.label);
export const nmrFormatPJIC = () => setNmrFormat(NMR_FORMATS.PJIC.label);
export const nmrFormatPlainIPJC = () => setNmrFormat(NMR_FORMATS.PlainIPJC.label);
export const nmrFormatPlainPJIC = () => setNmrFormat(NMR_FORMATS.PlainPJIC.label);

/** Saves the format in the document. */
export function setNmrFormat(label: string): void {
  PropertiesService.getDocumentProperties().setProperty(NMR_FORMAT_PROPERTY, nmrFormatFromLabel(label).label);
}

const getNmrFormat = (): NmrFormat =>
  nmrFormatFromLabel(PropertiesService.getDocumentProperties().getProperty(NMR_FORMAT_PROPERTY) ?? undefined);

export function showSidebar(): void {
  const t = texts();
  const template = HtmlService.createTemplateFromFile("sidebar");
  Object.assign(template, {
    instruction: t.instruction,
    working: t.working,
    buttons: NAMES.map(name => [name, t[name]]),
    nmrFormat: t.nmrFormat,
    nmrFormats: Object.values(NMR_FORMATS).map(({ label }) => label),
    currentNmrFormat: getNmrFormat().label,
  });
  DocumentApp.getUi().showSidebar(template.evaluate().setTitle("ChemFormatter"));
}

/** Returns what to tell the user. */
export function runFromSidebar(name: string): string {
  const known = NAMES.find(n => n === name);
  if (!known)
    throw new Error(`Unknown feature: ${name}`);
  return texts()[run(known)];
}

function runFromMenu(name: Name): void {
  const result = run(name);
  if (result !== "done")
    DocumentApp.getUi().alert(texts()[result]);
}

function run(name: Name) {
  const start = Date.now();
  const result = name === "nmr" ? formatNmr(getNmrFormat()) : format(FEATURES[name]);
  console.log(`${name}: ${result}, ${Date.now() - start} ms`);
  return result;
}

const CHECKS: [Exclude<Name, "nmr">, string, string][] = [
  ["chemFormula", "HC#CCH2OH", "subscript 6+1, replace 2+1"],
  ["ionFormula", "SO42-", "subscript 2+2, superscript 3+2"],
  ["chemName", "(2E,4Z)-hexa-2,4-diene", "italic 2+1, italic 5+1"],
  ["citation", "J. Am. Chem. Soc. 2017, 123, 1-10.", "italic 0+17, bold 18+4, italic 24+3"],
  ["opticalRotation", "[a]D20 +25.5 (c 1.5)", "replace 1+1, subscript 3+1, superscript 4+2, italic 14+1"],
  // Letters of any language are word characters, so nothing is found.
  ["chemName", "化合物t-ブチル", ""],
];

/** Run this in the Apps Script editor. It checks that the regular expressions work there, without a document. */
export function checkRuntime(): void {
  const show = (c: Command) => `${c.kind} ${c.start}+${c.length}`;
  for (const [name, text, expected] of CHECKS) {
    const actual = FEATURES[name](text).map(show).join(", ");
    if (actual !== expected)
      throw new Error(`${name} "${text}": expected "${expected}", but got "${actual}"`);
  }
  const start = Date.now();
  FEATURES.chemName("(2E,4Z)-hexa-2,4-diene, ".repeat(1000));
  console.log(`OK. Analysis of 24,000 characters: ${Date.now() - start} ms`);
}
