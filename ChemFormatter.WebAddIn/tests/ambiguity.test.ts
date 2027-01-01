import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { describe, featuresWithWarnings, findAmbiguousIons } from "../src/core/ambiguity.ts";
import type { AmbiguousIon } from "../src/core/ambiguity.ts";
import { FEATURES } from "../src/core/features.ts";
import { formatWithUnicode } from "../src/core/unicode.ts";

const show = (text: string) => findAmbiguousIons(text).map(i => `${i.read} or ${i.other}`).join(", ");

test("finds ions with two likely readings", () => {
  const cases = {
    "N3-": "N₃⁻ or N³⁻",
    "O2-": "O²⁻ or O₂⁻",
    "C20H22+": "C₂₀H₂₂⁺ or C₂₀H₂²⁺",
    "C10H22\u2212": "C₁₀H₂₂⁻ or C₁₀H₂²⁻",
    "Fe(OH)2+": "Fe(OH)₂⁺ or Fe(OH)²⁺",
    "Al(OC(CH3)3)2+": "Al(OC(CH₃)₃)²⁺ or Al(OC(CH₃)₃)₂⁺",
    "CrCl2+": "CrCl₂⁺ or CrCl²⁺",
    "CrCl3+": "CrCl₃⁺ or CrCl³⁺",
    "VO2+": "VO²⁺ or VO₂⁺",
    "NaN3, N3- and O2-.": "N₃⁻ or N³⁻, O²⁻ or O₂⁻",
  };
  for (const [text, expected] of Object.entries(cases))
    assert.equal(show(text), expected, text);
});

test("does not warn about ions with one likely reading, or about other text", () => {
  for (const text of [
    "CH2\u2013CH3", "C\u2013H", "t\u2010Bu", "4567\u20134569", "2.1\u20132.3 (m, 2H)", "Smith\u2013", "\u2013", "Fe3+", "Ca2+", "S2-", "SO42-", "PO43-", "C4H4O62-", "C6H62+", "C12H82+", "NO3-", "NH4+", "I3-", "PF6-", "XeF5+", "NTf2-", "[Cu(NH3)4]2+", "Cu(NH3)42+", "Fe(CN)63-", "CH3CO2-", "Cl-", "H3O+",
    "C17H17N2O3+", "C10H12+", "C12H8N2+", "[Fe(CN)6]3-", "[M+2H]2+", "CH3-CH2-CH3", "C2-C3", "H2-D2", "N3-methyl", "sp3-hybridized", "",
  ])
    assert.equal(show(text), "", text);
});

test("finds dashes and hyphens where a charge would be", () => {
  const cases = {
    "BF4\u2013": "BF₄\u2013 or BF₄⁻",
    "OTf\u2013, Cl\u2010": "OTf\u2013 or OTf⁻, Cl\u2010 or Cl⁻",
    "SO42\u2013": "SO₄₂\u2013 or SO₄²⁻",
    "[M \u2212 H]\u2013": "[M \u2212 H]\u2013 or [M \u2212 H]⁻",
    "[Fe(CN)6]3\u2013": "[Fe(CN)₆]₃\u2013 or [Fe(CN)₆]³⁻",
  };
  for (const [text, expected] of Object.entries(cases))
    assert.equal(show(text), expected, text);
});

test("the formatting is the same with warnings", () => {
  const found: AmbiguousIon[] = [];
  const features = featuresWithWarnings(found);
  assert.deepEqual(features.ionFormula("N3- and Fe3+"), FEATURES.ionFormula("N3- and Fe3+"));
  features.chemFormula("O2-");
  assert.deepEqual(found.map(i => i.formula), ["N3-"]);
});

test("describes each different ion once, and not too many", () => {
  assert.deepEqual(describe(findAmbiguousIons("N3- N3-"), "en-US"), ["N3- was read as N₃⁻. It could also be N³⁻."]);
  assert.deepEqual(describe(findAmbiguousIons("O2-"), "ja-JP"), ["O2- を O²⁻ としました。O₂⁻ の可能性もあります。"]);
  assert.match(describe(findAmbiguousIons("BF4\u2013"), "en")[0]!, /^The "\u2013" in BF4\u2013 is a dash/);
  assert.match(describe(findAmbiguousIons("BF4\u2013"), "ja")[0]!, /^BF4\u2013 の「\u2013」はダッシュ/);
  const lines = describe(findAmbiguousIons("N3- O2- FeCl2+ VO2+ CoBr2+ CrCl2+ TiO2+"), "en");
  assert.equal(lines.length, 6);
  assert.equal(lines.at(-1), "Ambiguous ions not shown: 2.");
  assert.deepEqual(describe([], "en"), []);
});

test("the VSTO add-ins have the same texts", () => {
  for (const [file, locale] of [["Resources.resx", "en"], ["Resources.ja.resx", "ja"]] as const) {
    const resx = readFileSync(new URL(`../../ChemFormatter.Lib/Properties/${file}`, import.meta.url), "utf8");
    const textOf = (name: string, ...values: string[]) =>
      new RegExp(`<data name="${name}"[^>]*>\\s*<value>([^<]*)</value>`).exec(resx)![1]!.replace(/\{(\d)\}/g, (_, i) => values[Number(i)]!);
    const describeAll = (text: string) => describe(findAmbiguousIons(text), locale);
    assert.deepEqual(describeAll("N3-"), [textOf("TextWarningIon", "N3-", "N₃⁻", "N³⁻")]);
    assert.deepEqual(describeAll("BF4\u2013"), [textOf("TextWarningDash", "BF4\u2013", "\u2013")]);
    assert.equal(describeAll("N3- O2- FeCl2+ VO2+ CoBr2+ CrCl2+ TiO2+").at(-1), textOf("TextWarningMore", "2"));
  }
});

test("the ions with two readings in docs/FORMATTING_RULES.md are correct", () => {
  const read = (text: string) => formatWithUnicode(text, FEATURES.ionFormula).text;
  const rowsOf = (file: string) => [...readFileSync(new URL(`../../docs/${file}`, import.meta.url), "utf8")
    .matchAll(/^\| `(.+?)` \| (\S+).*? \| (\S+).*? \| (Yes|No|あり|なし) \| `(.+?)` \|\r?$/gm)]
    .map(([, text, expected, other, warning, brackets]) => ({ text: text!, expected: expected!, other: other!, hasWarning: warning === "Yes" || warning === "あり", brackets: brackets! }));
  const rows = rowsOf("FORMATTING_RULES.md");
  assert.ok(rows.length > 20);
  for (const { text, expected, other, hasWarning, brackets } of rows) {
    assert.equal(read(text), expected, text);
    assert.equal(show(text), hasWarning ? `${expected} or ${other}` : "", text);
    assert.equal(read(brackets).replace(/^\[(.+)\]/, "$1"), other, brackets);
  }
  assert.deepEqual(rowsOf("FORMATTING_RULES.ja.md"), rows);
});
