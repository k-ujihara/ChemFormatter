// What the scripts for Google Docs, Google Sheets, and Google Slides share: the menu, the sidebar, and a check of the runtime.
import { describe, featuresWithWarnings } from "../../ChemFormatter.WebAddIn/src/core/ambiguity.ts";
import type { AmbiguousIon } from "../../ChemFormatter.WebAddIn/src/core/ambiguity.ts";
import { FEATURES, FEATURES_WITHOUT_ISOTOPES, featuresWithSurrogatePairs } from "../../ChemFormatter.WebAddIn/src/core/features.ts";
import type { FeatureName } from "../../ChemFormatter.WebAddIn/src/core/features.ts";
import { featuresWithCharacters, featuresWithMathCharacters } from "../../ChemFormatter.WebAddIn/src/core/unicode.ts";
import type { Command } from "../../ChemFormatter.WebAddIn/src/core/commands.ts";
import { textsFor } from "./strings.ts";
import type { TextKey } from "./strings.ts";

export interface Host<Name extends TextKey> {
  names: readonly Name[];
  getUi(): GoogleAppsScript.Base.Ui;
  /** Formats with the given features. Returns the key of what to tell the user. */
  run(name: Name, features: typeof FEATURES): TextKey;
  /** Shows a message about a command that was chosen in the menu. */
  notify(text: string): void;
  instruction: TextKey;
  /** Whether subscripts and superscripts can be formatted, so that the user can choose between formatting and characters. */
  canFormatScripts: boolean;
  /** Adds more items after the commands. */
  extendMenu?(menu: GoogleAppsScript.Base.Menu): void;
  /** The choices in the sidebar. Without this, the sidebar has only buttons. */
  nmrFormats?(): { labels: string[]; current: string };
}

const USE_CHARACTERS_PROPERTY = "Use Characters";
const USE_MATH_CHARACTERS_PROPERTY = "Use Math Characters";
const USE_SURROGATE_PAIRS_PROPERTY = "Use Surrogate Pairs";
const USE_SANS_SERIF_PROPERTY = "Use Sans Serif";
const IGNORE_ISOTOPES_PROPERTY = "Ignore Isotopes";

/** The settings of the user. The default is false. */
function getSettings() {
  const properties = PropertiesService.getUserProperties().getProperties();
  const isOn = (name: string) => properties[name] === "true";
  return { useCharacters: isOn(USE_CHARACTERS_PROPERTY), useMathCharacters: isOn(USE_MATH_CHARACTERS_PROPERTY), useSurrogatePairs: isOn(USE_SURROGATE_PAIRS_PROPERTY), useSansSerif: isOn(USE_SANS_SERIF_PROPERTY), ignoreIsotopes: isOn(IGNORE_ISOTOPES_PROPERTY) };
}

/** Adds the ions that the user should check to ambiguous. */
function featuresWithSettings(canFormatScripts: boolean, ambiguous?: AmbiguousIon[]): typeof FEATURES {
  const { useCharacters, useMathCharacters, useSurrogatePairs, useSansSerif, ignoreIsotopes } = getSettings();
  let features = ignoreIsotopes ? FEATURES_WITHOUT_ISOTOPES : FEATURES;
  if (ambiguous)
    features = featuresWithWarnings(ambiguous, features);
  if (!canFormatScripts)
    features = featuresWithCharacters(features);
  else if (useCharacters)
    features = featuresWithCharacters(features, useSurrogatePairs);
  if (useMathCharacters)
    features = featuresWithMathCharacters(features, useSansSerif);
  return useSurrogatePairs ? featuresWithSurrogatePairs(features, useSansSerif) : features;
}

/** Saves for the user whether to use Unicode characters instead of formatting for subscripts, superscripts, and small capitals. */
export function setUseCharacters(value: boolean): void {
  PropertiesService.getUserProperties().setProperty(USE_CHARACTERS_PROPERTY, String(value));
}

/** Saves for the user whether to use Unicode characters such as 𝑡 instead of formatting for bold and italic. */
export function setUseMathCharacters(value: boolean): void {
  PropertiesService.getUserProperties().setProperty(USE_MATH_CHARACTERS_PROPERTY, String(value));
}

/** Saves for the user whether to use characters with two UTF-16 code units: bold and italic ones with Style as char, and superscripts such as q. */
export function setUseSurrogatePairs(value: boolean): void {
  PropertiesService.getUserProperties().setProperty(USE_SURROGATE_PAIRS_PROPERTY, String(value));
}

/** Saves for the user whether bold and italic characters are sans-serif. */
export function setUseSansSerif(value: boolean): void {
  PropertiesService.getUserProperties().setProperty(USE_SANS_SERIF_PROPERTY, String(value));
}

/** Saves for the user whether formulas are read without mass numbers, so that 13CO2 is 13 molecules of CO2. */
export function setIgnoreIsotopes(value: boolean): void {
  PropertiesService.getUserProperties().setProperty(IGNORE_ISOTOPES_PROPERTY, String(value));
}

export const texts = () => textsFor(Session.getActiveUserLocale());

/** The function that saves the setting, its label, and the current value. */
function sidebarSettings(canFormatScripts: boolean): [string, string, boolean][] {
  const t = texts();
  const { useCharacters, useMathCharacters, useSurrogatePairs, useSansSerif, ignoreIsotopes } = getSettings();
  const mathCharacters: [string, string, boolean] = ["setUseMathCharacters", t.useMathCharacters, useMathCharacters];
  const sansSerif: [string, string, boolean] = ["setUseSansSerif", t.useSansSerif, useSansSerif];
  const isotopes: [string, string, boolean] = ["setIgnoreIsotopes", t.ignoreIsotopes, ignoreIsotopes];
  return !canFormatScripts ? [mathCharacters, sansSerif, isotopes] : [
    ["setUseCharacters", t.useCharacters, useCharacters],
    mathCharacters,
    ["setUseSurrogatePairs", t.useSurrogatePairs, useSurrogatePairs],
    sansSerif,
    isotopes,
  ];
}

export function createAddOn<Name extends TextKey>(host: Host<Name>) {
  function run(name: Name, ambiguous?: AmbiguousIon[]): TextKey {
    const start = Date.now();
    const result = host.run(name, featuresWithSettings(host.canFormatScripts, ambiguous));
    console.log(`${name}: ${result}, ${Date.now() - start} ms`);
    return result;
  }

  return {
    onOpen(): void {
      const t = texts();
      const menu = host.getUi().createAddonMenu();
      for (const name of host.names)
        menu.addItem(t[name], name);
      host.extendMenu?.(menu);
      menu.addSeparator().addItem(t.sidebar, "showSidebar").addToUi();
    },

    runFromMenu(name: Name): void {
      const result = run(name);
      if (result !== "done")
        host.notify(texts()[result]);
    },

    /** Returns what to tell the user. */
    runFromSidebar(name: string): string {
      const known = host.names.find(n => n === name);
      if (!known)
        throw new Error(`Unknown feature: ${name}`);
      const ambiguous: AmbiguousIon[] = [];
      const result = run(known, ambiguous);
      return [texts()[result], ...describe(ambiguous, Session.getActiveUserLocale())].join("\n");
    },

    showSidebar(): void {
      const t = texts();
      const formats = host.nmrFormats?.();
      const template = HtmlService.createTemplateFromFile("sidebar");
      Object.assign(template, {
        instruction: t[host.instruction],
        working: t.working,
        buttons: host.names.map(name => [name, t[name]]),
        nmrFormat: t.nmrFormat,
        nmrFormats: formats?.labels ?? [],
        currentNmrFormat: formats?.current ?? "",
        settings: sidebarSettings(host.canFormatScripts),
      });
      host.getUi().showSidebar(template.evaluate().setTitle("ChemFormatter"));
    },
  };
}

const CHECKS: [FeatureName, string, string][] = [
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
