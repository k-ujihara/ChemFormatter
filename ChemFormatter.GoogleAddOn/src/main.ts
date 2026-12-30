// The functions that Google Docs calls. scripts/build.mjs makes each export a global function.
import { FEATURES } from "../../ChemFormatter.WebAddIn/src/core/features.ts";
import type { Command } from "../../ChemFormatter.WebAddIn/src/core/commands.ts";
import { format } from "./docs.ts";
import { textsFor } from "./strings.ts";

const NAMES = ["chemFormula", "ionFormula", "chemName"] as const;
type Name = typeof NAMES[number];

const texts = () => textsFor(Session.getActiveUserLocale());

export function onOpen(): void {
  const t = texts();
  const menu = DocumentApp.getUi().createAddonMenu();
  for (const name of NAMES)
    menu.addItem(t[name], name);
  menu.addSeparator().addItem(t.sidebar, "showSidebar").addToUi();
}

export function onInstall(): void {
  onOpen();
}

export const chemFormula = () => runFromMenu("chemFormula");
export const ionFormula = () => runFromMenu("ionFormula");
export const chemName = () => runFromMenu("chemName");

export function showSidebar(): void {
  const t = texts();
  const template = HtmlService.createTemplateFromFile("sidebar");
  Object.assign(template, {
    instruction: t.instruction,
    working: t.working,
    buttons: NAMES.map(name => [name, t[name]]),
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
  const result = format(FEATURES[name]);
  console.log(`${name}: ${result}, ${Date.now() - start} ms`);
  return result;
}

const CHECKS: [Name, string, string][] = [
  ["chemFormula", "HC#CCH2OH", "subscript 6+1, replace 2+1"],
  ["ionFormula", "SO42-", "subscript 2+2, superscript 3+2"],
  ["chemName", "(2E,4Z)-hexa-2,4-diene", "italic 2+1, italic 5+1"],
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
