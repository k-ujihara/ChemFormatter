import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Analyzer, Command, Script } from "../src/core/commands.ts";
import { COUNTED_BEFORE_MASS, ISOTOPES, SOLVENTS_WITH_DIGITS } from "../src/core/analyzers.ts";
import { FEATURES, FEATURES_WITHOUT_ISOTOPES, featuresWithSurrogatePairs } from "../src/core/features.ts";
import type { FeatureName } from "../src/core/features.ts";
import { NMR_FORMATS, convertNmr, parseTableLine, parseTextItem, splitItems } from "../src/core/nmr.ts";
import type { NmrFormat, Peak } from "../src/core/nmr.ts";
import { normalize } from "../src/core/normalize.ts";
import { ELEMENTS_WITH_NUMERALS, ION_LISTS } from "../src/core/ions.ts";
import { FROM_MATH, TO_SMALL_CAPITAL, TO_SUBSCRIPT, TO_SUPERSCRIPT, style, toMathCharacter, toSmallCapitals, unstyle } from "../src/core/scripts.ts";
import { formatWithUnicode, withCharacters } from "../src/core/unicode.ts";

const TAGS: Partial<Record<Command["kind"], string>> = { italic: "i", bold: "b", smallCaps: "small", subscript: "sub", superscript: "sup" };

const TESTED = { ...FEATURES, chemFormulaWithoutIsotopes: FEATURES_WITHOUT_ISOTOPES.chemFormula, ionFormulaWithoutIsotopes: FEATURES_WITHOUT_ISOTOPES.ionFormula };

/** Shows the result in the notation of README.md. */
function render(feature: keyof typeof TESTED, text: string): string {
  const chars = text.split("").map(char => ({ char, tag: "", script: "" }));
  for (const c of TESTED[feature](text))
    for (let i = c.start; i < c.start + c.length; i++) {
      if (c.kind === "replace")
        chars[i]!.char = c.text[i - c.start]!;
      else if (c.kind === "subscript" || c.kind === "superscript")
        chars[i]!.script = TAGS[c.kind]!;
      else
        chars[i]!.tag = TAGS[c.kind]!;
    }
  // A character can have both, as x in O7-x.
  const wrap = (text: string, tag: string) => tag ? `<${tag}>${text}</${tag}>` : text;
  return chars.map(({ char, tag, script }) => wrap(wrap(char, tag), script)).join("").replace(/<\/(su[bp])><\1>/g, "").replace(/<\/(\w+)><\1>/g, "");
}

test("examples in README.md", () => {
  const cases: [FeatureName, string, string][] = [
    ["chemFormula", "CH3OH", "CH<sub>3</sub>OH"],
    ["chemFormula", "HC#CCH2OH", "HC≡CCH<sub>2</sub>OH"],
    ["chemFormula", "(CH3)2CHOH", "(CH<sub>3</sub>)<sub>2</sub>CHOH"],
    ["chemFormula", "t-BuOH", "<i>t</i>-BuOH"],
    ["ionFormula", "Na+ + Cl- → NaCl", "Na<sup>+</sup> + Cl<sup>-</sup> → NaCl"],
    ["ionFormula", "Ca2+ + SO42- → CaSO4", "Ca<sup>2+</sup> + SO<sub>4</sub><sup>2-</sup> → CaSO<sub>4</sub>"],
    ["chemName", "tert-butyldimethylsilane", "<i>tert</i>-butyldimethylsilane"],
    ["chemName", "(2E,4Z)-hexa-2,4-diene", "(2<i>E</i>,4<i>Z</i>)-hexa-2,4-diene"],
    ["chemName", "L-phenylalanine", "<small>L</small>-phenylalanine"],
    ["chemName", "acetone O-ethyl S-methyl monothioketal", "acetone <i>O</i>-ethyl <i>S</i>-methyl monothioketal"],
    ["chemName", "dichloro(N,N,N',N'-x)zinc(II)", "dichloro(<i>N</i>,<i>N</i>,<i>N</i>',<i>N</i>'-x)zinc(II)"],
    ["citation", "J. Am. Chem. Soc. 2017, 123(1), 1-10.", "<i>J. Am. Chem. Soc.</i> <b>2017</b>, <i>123</i>(1), 1-10."],
    ["citation", "Proc. Natl. Acad. Sci. USA 104, 1234–1235 (2007).", "<i>Proc. Natl. Acad. Sci. USA</i> <b>104</b>, 1234–1235 (2007)."],
    ["citation", "Phys. Rev., vol. 134, pp. A635-A646, Dec. 1965.", "<i>Phys. Rev.</i>, vol. 134, pp. A635-A646, Dec. 1965."],
    ["citation", "IEEE Transactions on Antennas and Propagation, to be published.", "<i>IEEE Transactions on Antennas and Propagation</i>, to be published."],
    ["opticalRotation", "[a]D20 -25.5° (c 1.5, CHCl3)", "[α]<sub>D</sub><sup>20</sup> -25.5° (<i>c</i> 1.5, CHCl<sub>3</sub>)"],
  ];
  for (const [feature, text, expected] of cases)
    assert.equal(render(feature, text), expected);
});

test("a digit before the sign is a number of atoms in listed ions, and a charge in others", () => {
  const cases = {
    "NO3-": "NO<sub>3</sub><sup>-</sup>",
    "NH4+": "NH<sub>4</sub><sup>+</sup>",
    "HCO3-": "HCO<sub>3</sub><sup>-</sup>",
    "MnO4-": "MnO<sub>4</sub><sup>-</sup>",
    "HSO4-": "HSO<sub>4</sub><sup>-</sup>",
    "H2PO4-": "H<sub>2</sub>PO<sub>4</sub><sup>-</sup>",
    "ClO4-": "ClO<sub>4</sub><sup>-</sup>",
    "BF4-": "BF<sub>4</sub><sup>-</sup>",
    "PF6-": "PF<sub>6</sub><sup>-</sup>",
    "I3-": "I<sub>3</sub><sup>-</sup>",
    "N3-": "N<sub>3</sub><sup>-</sup>",
    "CH3CO2-": "CH<sub>3</sub>CO<sub>2</sub><sup>-</sup>",
    "CF3SO3-": "CF<sub>3</sub>SO<sub>3</sub><sup>-</sup>",
    "CH3NH3+": "CH<sub>3</sub>NH<sub>3</sub><sup>+</sup>",
    "NBu4+": "NBu<sub>4</sub><sup>+</sup>",
    "Ag(NH3)2+": "Ag(NH<sub>3</sub>)<sub>2</sub><sup>+</sup>",
    "B(OH)4-": "B(OH)<sub>4</sub><sup>-</sup>",
    "NH4+ + NO3- → NH4NO3": "NH<sub>4</sub><sup>+</sup> + NO<sub>3</sub><sup>-</sup> → NH<sub>4</sub>NO<sub>3</sub>",
    "Fe3+": "Fe<sup>3+</sup>",
    "Co2+": "Co<sup>2+</sup>",
    "O2-": "O<sup>2-</sup>",
    "SO42-": "SO<sub>4</sub><sup>2-</sup>",
    "CO32-": "CO<sub>3</sub><sup>2-</sup>",
    "SO32-": "SO<sub>3</sub><sup>2-</sup>",
    "PO43-": "PO<sub>4</sub><sup>3-</sup>",
    "HPO42-": "HPO<sub>4</sub><sup>2-</sup>",
    "MnO42-": "MnO<sub>4</sub><sup>2-</sup>",
    "Cr2O72-": "Cr<sub>2</sub>O<sub>7</sub><sup>2-</sup>",
    "Hg22+": "Hg<sub>2</sub><sup>2+</sup>",
    "H3O+": "H<sub>3</sub>O<sup>+</sup>",
    "[Fe(CN)6]3-": "[Fe(CN)<sub>6</sub>]<sup>3-</sup>",
    "VO2+": "VO<sup>2+</sup>",
    "FeCl2+": "FeCl<sub>2</sub><sup>+</sup>",
  };
  for (const [text, expected] of Object.entries(cases))
    assert.equal(render("ionFormula", text), expected);
});

test("a sign before a letter or a digit in square brackets is not a charge", () => {
  const cases = {
    "[M-H]-": "[M-H]<sup>-</sup>",
    "[M+H]+": "[M+H]<sup>+</sup>",
    "[M + H]+": "[M + H]<sup>+</sup>",
    "[2M+Na]+": "[2M+Na]<sup>+</sup>",
    "[M+2H]2+": "[M+2H]<sup>2+</sup>",
    "[M-tBu+H]+": "[M-tBu+H]<sup>+</sup>",
    "[M+H-H2O]+": "[M+H-H<sub>2</sub>O]<sup>+</sup>",
    "[Ir(tBu3-terpy)(CO)]+": "[Ir(tBu<sub>3</sub>-terpy)(CO)]<sup>+</sup>",
    "[M-H]- and [M+Cl]-": "[M-H]<sup>-</sup> and [M+Cl]<sup>-</sup>",
    "[Na+]": "[Na<sup>+</sup>]",
    "[NH4+ Cl-]": "[NH<sub>4</sub><sup>+</sup> Cl<sup>-</sup>]",
    "Na+ [BF4]-": "Na<sup>+</sup> [BF<sub>4</sub>]<sup>-</sup>",
    "[M\u2212H]\u2212": "[M\u2212H]<sup>\u2212</sup>",
  };
  for (const [text, expected] of Object.entries(cases))
    assert.equal(render("ionFormula", text), expected);
});

test("the last number of a molecular formula is a number of atoms", () => {
  const cases = {
    "C20H22+": "C<sub>20</sub>H<sub>22</sub><sup>+</sup>",
    "C10H22+": "C<sub>10</sub>H<sub>22</sub><sup>+</sup>",
    "C10H22\u2212": "C<sub>10</sub>H<sub>22</sub><sup>\u2212</sup>",
    "C2H42+": "C<sub>2</sub>H<sub>4</sub><sup>2+</sup>",
    "C6H62+": "C<sub>6</sub>H<sub>6</sub><sup>2+</sup>",
    "C12H82+": "C<sub>12</sub>H<sub>8</sub><sup>2+</sup>",
    "C8H82-": "C<sub>8</sub>H<sub>8</sub><sup>2-</sup>",
    "C14H102+": "C<sub>14</sub>H<sub>10</sub><sup>2+</sup>",
    "XeF3+": "XeF<sub>3</sub><sup>+</sup>",
    "XeF5+": "XeF<sub>5</sub><sup>+</sup>",
    "ClF2+": "ClF<sub>2</sub><sup>+</sup>",
    "ClF4+": "ClF<sub>4</sub><sup>+</sup>",
    "BrF2+": "BrF<sub>2</sub><sup>+</sup>",
    "BrF4+": "BrF<sub>4</sub><sup>+</sup>",
    "IF4+": "IF<sub>4</sub><sup>+</sup>",
    "IF6+": "IF<sub>6</sub><sup>+</sup>",
    "SF3+": "SF<sub>3</sub><sup>+</sup>",
    "CrCl2+": "CrCl<sub>2</sub><sup>+</sup>",
    "N(CN)2-": "N(CN)<sub>2</sub><sup>-</sup>",
    "NTf2-": "NTf<sub>2</sub><sup>-</sup>",
    "CF3BF3-": "CF<sub>3</sub>BF<sub>3</sub><sup>-</sup>",
    "Sb3F16-": "Sb<sub>3</sub>F<sub>16</sub><sup>-</sup>",
    "CB11H12-": "CB<sub>11</sub>H<sub>12</sub><sup>-</sup>",
    "Al(OC(CF3)3)4-": "Al(OC(CF<sub>3</sub>)<sub>3</sub>)<sub>4</sub><sup>-</sup>",
    "Mn(CO)5-": "Mn(CO)<sub>5</sub><sup>-</sup>",
    "CH3PPh3+": "CH<sub>3</sub>PPh<sub>3</sub><sup>+</sup>",
    "H3F2+": "H<sub>3</sub>F<sub>2</sub><sup>+</sup>",
    "CH3C(OH)2+": "CH<sub>3</sub>C(OH)<sub>2</sub><sup>+</sup>",
    "FeCp2+": "FeCp<sub>2</sub><sup>+</sup>",
    "Fe(OH)2+": "Fe(OH)<sub>2</sub><sup>+</sup>",
    "VO2+": "VO<sup>2+</sup>",
    "CrCl3+": "CrCl<sub>3</sub><sup>+</sup>",
    "C17H17N2O3+": "C<sub>17</sub>H<sub>17</sub>N<sub>2</sub>O<sub>3</sub><sup>+</sup>",
    "C24H26ClNaNO7+": "C<sub>24</sub>H<sub>26</sub>ClNaNO<sub>7</sub><sup>+</sup>",
    "C10H15+": "C<sub>10</sub>H<sub>15</sub><sup>+</sup>",
    "C10H12+": "C<sub>10</sub>H<sub>12</sub><sup>+</sup>",
    "C20H25O12-": "C<sub>20</sub>H<sub>25</sub>O<sub>12</sub><sup>-</sup>",
    "CHO2-": "CHO<sub>2</sub><sup>-</sup>",
    "C2H3O2-": "C<sub>2</sub>H<sub>3</sub>O<sub>2</sub><sup>-</sup>",
    "C8H8Br2+": "C<sub>8</sub>H<sub>8</sub>Br<sub>2</sub><sup>+</sup>",
    "C21H22N2O2Na+": "C<sub>21</sub>H<sub>22</sub>N<sub>2</sub>O<sub>2</sub>Na<sup>+</sup>",
    "C4H4O62-": "C<sub>4</sub>H<sub>4</sub>O<sub>6</sub><sup>2-</sup>",
    "C6H5O73-": "C<sub>6</sub>H<sub>5</sub>O<sub>7</sub><sup>3-</sup>",
    "C10H12N2O82-": "C<sub>10</sub>H<sub>12</sub>N<sub>2</sub>O<sub>8</sub><sup>2-</sup>",
    "C10H10Fe2+": "C<sub>10</sub>H<sub>10</sub>Fe<sup>2+</sup>",
    "C30H24N6Ru2+": "C<sub>30</sub>H<sub>24</sub>N<sub>6</sub>Ru<sup>2+</sup>",
    "Fe(C5H5)2+": "Fe(C<sub>5</sub>H<sub>5</sub>)<sub>2</sub><sup>+</sup>",
    "Mn(C5H5)2+": "Mn(C<sub>5</sub>H<sub>5</sub>)<sub>2</sub><sup>+</sup>",
    "Co2+": "Co<sup>2+</sup>",
    "Cd2+": "Cd<sup>2+</sup>",
    "Cr3+": "Cr<sup>3+</sup>",
    "Ce4+": "Ce<sup>4+</sup>",
    "HRMS calcd for C17H17N2O3+ 297.1": "HRMS calcd for C<sub>17</sub>H<sub>17</sub>N<sub>2</sub>O<sub>3</sub><sup>+</sup> 297.1",
  };
  for (const [text, expected] of Object.entries(cases))
    assert.equal(render("ionFormula", text), expected);
});

test("both words of pairs such as cis-trans are italic", () => {
  const cases = {
    "cis-trans isomers": "<i>cis</i>-<i>trans</i> isomers",
    "cis\u2010trans isomers": "<i>cis</i>\u2010<i>trans</i> isomers",
    "cis\u2013trans isomers": "<i>cis</i>\u2013<i>trans</i> isomers",
    "trans-cis-isomer": "<i>trans</i>-<i>cis</i>-isomer",
    "syn\u2013anti": "<i>syn</i>\u2013<i>anti</i>",
    "endo-exo": "<i>endo</i>-<i>exo</i>",
    "cis\u2212trans": "cis\u2212trans",
    "cis\u2013anti": "cis\u2013anti",
    "cis\u2013transition": "cis\u2013transition",
  };
  for (const [text, expected] of Object.entries(cases))
    assert.equal(render("chemName", text), expected);
});

test("minus signs are charges, hyphens join, en dashes are ranges, and the hyphen-minus is all of them", () => {
  const cases: [FeatureName, string, string][] = [
    ["ionFormula", "NO3\u2212", "NO<sub>3</sub><sup>\u2212</sup>"],
    ["ionFormula", "SO42\u2212", "SO<sub>4</sub><sup>2\u2212</sup>"],
    ["ionFormula", "[M \u2212 H]\u2212", "[M \u2212 H]<sup>\u2212</sup>"],
    ["ionFormula", "NO3\u2013", "NO<sub>3</sub>\u2013"],
    ["ionFormula", "Cl\u2013", "Cl\u2013"],
    ["ionFormula", "Cl\u2010", "Cl\u2010"],
    ["ionFormula", "R1\u20133", "R<sub>1\u20133</sub>"],
    ["chemName", "t\u2010butyl", "<i>t</i>\u2010butyl"],
    ["chemName", "t\u2013butyl", "t\u2013butyl"],
    ["chemName", "L\u2013L", "L\u2013L"],
    ["chemName", "8 d\u2013f", "8 d\u2013f"],
    ["chemFormula", "t\u2013BuOH", "t\u2013BuOH"],
    ["citation", "J. Am. Chem. Soc. 2001, 123, 4567\u20134569.", "<i>J. Am. Chem. Soc.</i> <b>2001</b>, <i>123</i>, 4567\u20134569."],
    ["chemName", "t\u2212butyl", "t\u2212butyl"],
    ["opticalRotation", "[α]D20 \u221225.4 (c 1.2)", "[α]<sub>D</sub><sup>20</sup> \u221225.4 (<i>c</i> 1.2)"],
  ];
  for (const [feature, text, expected] of cases)
    assert.equal(render(feature, text), expected);
  assert.equal(formatWithUnicode("SO42\u2212", FEATURES.ionFormula).text, "SO₄²⁻");
  assert.equal(formatWithUnicode("R1\u20133", FEATURES.subDigits).text, "R₁₋₃");
  assert.equal(normalize("-\u2212\u2010\u2011\u2013"), "-\u2212\u2010\u2010\u2013");

  assert.equal(parseTextItem(normalize("7.12\u20137.17 (m, 2H)"))?.shift, "7.12-7.17");
  assert.equal(parseTextItem(normalize("\u22120.05 (s, 9H)"))?.shift, "-0.05");
  assert.equal(parseTextItem(normalize("\u20130.05 (s, 9H)")), undefined);
  assert.equal(parseTextItem(normalize("7.12\u22127.17 (m, 2H)")), undefined);
});

test("texts are formatted as in the shared file", () => {
  // The VSTO add-ins read the same file in their tests, so both give the same results.
  const cases = readFileSync(new URL("../../ChemFormatter.LibTests/Formatting.tsv", import.meta.url), "utf8")
    .replace(/\\u([0-9a-f]{4})/g, (_, code: string) => String.fromCharCode(parseInt(code, 16)))
    .trim().split(/\r?\n/).map(line => line.split("\t") as [keyof typeof TESTED, string, string]);
  assert.equal(new Set(cases.map(([feature]) => feature)).size, 7);
  const wrong = cases.filter(([feature, text, expected]) => render(feature, text) !== expected).map(([feature, text]) => `${feature} ${render(feature, text)}`);
  assert.deepEqual(wrong, []);
});

test("the examples in docs/FORMATTING_RULES.md are correct", () => {
  // The comment before each table of examples has the name of the feature.
  const read = (file: string) => {
    let feature = "";
    return readFileSync(new URL(`../../docs/${file}`, import.meta.url), "utf8").split(/\r?\n/).flatMap(line => {
      feature = /^<!-- examples: (\w+) -->$/.exec(line)?.[1] ?? (line.startsWith("#") ? "" : feature);
      const match = feature ? /^\| `(.+?)` \| (.+?) \| .+ \|$/.exec(line) : null;
      return match ? [{ feature: feature as keyof typeof TESTED, text: match[1]!, expected: match[2]! }] : [];
    });
  };
  const examples = read("FORMATTING_RULES.md");
  assert.ok(examples.length > 50);
  for (const { feature, text, expected } of examples)
    assert.equal(render(feature, text), expected, text);
  assert.deepEqual(read("FORMATTING_RULES.ja.md"), examples);
});

test("ions are read as in the shared file", () => {
  // The VSTO add-ins read the same file in their tests.
  const lines = readFileSync(new URL("../../ChemFormatter.LibTests/Ions.tsv", import.meta.url), "utf8").trim().split(/\r?\n/).map(line => line.split("\t"));
  const wrong = lines.filter(([ion, expected]) => formatWithUnicode(ion!, FEATURES.ionFormula).text !== expected).map(([ion]) => `${ion} ${formatWithUnicode(ion!, FEATURES.ionFormula).text}`);
  assert.deepEqual(wrong, []);
});

test("the VSTO add-ins have the same lists for ions", () => {
  const code = readFileSync(new URL("../../ChemFormatter.Lib/SingleChargeIons.cs", import.meta.url), "utf8");
  for (const [name, list] of Object.entries(ION_LISTS)) {
    const nameInCSharp = name.toLowerCase().replace(/(?:^|_)(.)/g, (_, c: string) => c.toUpperCase());
    assert.equal(new RegExp(`const string ${nameInCSharp} = "([^"]*)"`).exec(code)?.[1], list, name);
  }
});

test("the VSTO add-ins have the same lists for mass numbers", () => {
  const code = readFileSync(new URL("../../ChemFormatter.Lib/CommandFactory.cs", import.meta.url), "utf8");
  assert.equal(/const string Isotopes = "([^"]*)"/.exec(code)?.[1], ISOTOPES);
  assert.equal(/const string CountedBeforeMass = "([^"]*)"/.exec(code)?.[1], COUNTED_BEFORE_MASS);
});

test("the VSTO add-ins have the same lists for oxidation states and solvents", () => {
  const read = (file: string) => readFileSync(new URL(`../../ChemFormatter.Lib/${file}`, import.meta.url), "utf8");
  assert.equal(/const string ElementsWithNumerals = "([^"]*)"/.exec(read("SingleChargeIons.cs"))?.[1], ELEMENTS_WITH_NUMERALS);
  assert.equal(/const string SolventsWithDigits = "([^"]*)"/.exec(read("AlphaDQuery.cs"))?.[1], SOLVENTS_WITH_DIGITS);
  for (const [file, separator] of [["FORMATTING_RULES.md", ", "], ["FORMATTING_RULES.ja.md", "、"]] as const) {
    const text = readFileSync(new URL(`../../docs/${file}`, import.meta.url), "utf8");
    assert.ok(text.includes(ELEMENTS_WITH_NUMERALS.replaceAll(" ", separator)), file);
    assert.ok(text.includes(SOLVENTS_WITH_DIGITS.replaceAll(" ", separator)), file);
  }
});

test("the ligands in docs/FORMATTING_RULES.md are those of the rules", () => {
  const lists = [ION_LISTS.SOFT_LIGANDS, ION_LISTS.HARD_LIGANDS, ION_LISTS.ANIONIC_LIGANDS, ION_LISTS.DIANIONIC_LIGANDS].map(list => list.replace(/:\d+/g, ""));
  for (const file of ["FORMATTING_RULES.md", "FORMATTING_RULES.ja.md"]) {
    const lines = readFileSync(new URL(`../../docs/${file}`, import.meta.url), "utf8").split(/\r?\n/);
    const start = lines.indexOf("<!-- ligands -->") + 3;
    assert.deepEqual(lines.slice(start, start + 4).map(line => line.split("|")[2]!.trim().replaceAll("`", "")), lists, file);
  }
});

test("the mass numbers in docs/FORMATTING_RULES.md are those of the rules", () => {
  for (const file of ["FORMATTING_RULES.md", "FORMATTING_RULES.ja.md"]) {
    const lines = readFileSync(new URL(`../../docs/${file}`, import.meta.url), "utf8").split(/\r?\n/);
    const table = lines.slice(lines.indexOf("<!-- isotopes -->") + 3);
    const isotopes = table.slice(0, table.indexOf("")).map(line => line.split("|").slice(1, 3).map(cell => cell.trim().replaceAll(",", "")).join(" "));
    assert.equal(isotopes.join(","), ISOTOPES, file);
    const symbols = lines.slice(lines.indexOf("<!-- counted before mass numbers -->") + 3).slice(0, 3).map(line => line.split("|")[2]!.trim().replaceAll("`", ""));
    assert.equal(symbols.join(" "), COUNTED_BEFORE_MASS, file);
  }
});

test("things that are not formatted", () => {
  assert.equal(render("chemFormula", "F-F"), "F-F");
  assert.equal(render("chemName", "(II)"), "(II)");
});

test("letters of any language are word characters, as in .NET", () => {
  assert.equal(render("chemFormula", "化合物t-BuOH"), "化合物t-BuOH");
  assert.equal(render("citation", "日本化学会誌 2001, 12, 3."), "<i>日本化学会誌</i> <b>2001</b>, <i>12</i>, 3.");
});

test("normalize keeps the length", () => {
  assert.equal(normalize("０１２３４５６７８９，．"), "0123456789,.");
  const all = Array.from({ length: 0x10000 }, (_, i) => String.fromCharCode(i)).join("");
  assert.equal(normalize(all).length, all.length);
});

test("formatting with Unicode characters", () => {
  const f = (feature: FeatureName, text: string) => formatWithUnicode(text, FEATURES[feature]).text;
  assert.equal(f("chemFormula", "CH3OH"), "CH₃OH");
  assert.equal(f("chemFormula", "¹³CHCl₃"), "¹³CHCl₃");
  assert.equal(f("ionFormula", "SO42-"), "SO₄²⁻");
  assert.equal(f("ionFormula", "ＳＯ４"), "ＳＯ₄");
  assert.equal(f("subDigits", "R1-3"), "R₁₋₃");
  assert.equal(f("subDigits", "R₁₋₃"), "R¹⁻³");
  assert.equal(f("subDigits", "R¹⁻³"), "R1-3");
  assert.equal(f("chemName", "DL-Ala"), "ᴅʟ-Ala");
  assert.equal(f("chemName", "ᴅ-gluco-hexose"), "ᴅ-gluco-hexose");
  assert.deepEqual(formatWithUnicode("t-BuOH", FEATURES.chemFormula).rest, [{ kind: "italic", start: 0, length: 1 }]);
  // There is no subscript D.
  const rotation = formatWithUnicode("[a]D20 +25.5", FEATURES.opticalRotation);
  assert.equal(rotation.text, "[α]D²⁰ +25.5");
  assert.equal(rotation.rest.length, 1);
});

test("subscripts and superscripts in Unicode", () => {
  const all = (text: string, script: Script) => [...text].map(c => style(c, script, true) ?? "?").join("");
  const superscripts = "CFQSfsqβγδθφχψω";
  assert.equal(all(superscripts, "superscript"), "ꟲꟳꟴ꟱ᶠˢ𐞥ᵝᵞᵟᶿᵠᵡ𝿳𝿴");
  assert.equal([...all(superscripts, "superscript")].map(c => unstyle(c).char).join(""), superscripts);
  assert.equal(all("twyzβγρφχ", "subscript"), "ₜ₝₞₟ᵦᵧᵨᵩᵪ");
  assert.equal(toSmallCapitals("γλπρψω"), "ᴦᴧᴨᴩᴪꭥ");
  // Both are changed to the same character, which is changed back to the one on the keyboard.
  assert.equal(all("\u2212-", "superscript"), "⁻⁻");
  assert.equal(unstyle("⁻").char, "-");
  assert.deepEqual(featuresWithSurrogatePairs(FEATURES).styleAsChar("x𐞥").map(c => `${c.start}+${c.length}`), ["1+2"]);
  // Characters with two code units need the setting.
  assert.deepEqual(FEATURES.styleAsChar("𐞥"), []);
  assert.equal(style("q", "superscript", false), undefined);
  assert.equal(style("S", "superscript", false), "꟱");
  assert.equal(formatWithUnicode("BArF4-", FEATURES.ionFormula).text, "BArꟳ₄⁻");
});

test("characters with two code units instead of formatting", () => {
  // Superscripts for q and ω, and the rest in italics
  const analyze: Analyzer = () => ([["superscript", 1], ["italic", 2], ["superscript", 3], ["italic", 4]] as const).map(([kind, start]) => ({ kind, start, length: 1 }));
  const positions = (commands: Command[]) => commands.map(c => `${c.start}+${c.length}`).join();
  const replace = (text: string, commands: Command[]) =>
    commands.reduce((t, c) => c.kind === "character" ? t.slice(0, c.start) + c.text + t.slice(c.start + c.length) : t, text);
  const text = replace("aqbωc", withCharacters(analyze, true)("aqbωc"));
  assert.equal(text, "a𐞥b𝿴c");
  // The last ones are from the end, so the positions stay valid.
  assert.equal(positions(withCharacters(analyze, true)("aqbωc")), "2+1,4+1,3+1,1+1");
  // Formatted again, the positions are those in the text with longer characters.
  assert.equal(positions(withCharacters(analyze, true)(text)), "3+1,6+1");
  // Other characters with two code units, such as emoji, are left alone.
  assert.equal(formatWithUnicode("😀CH3", FEATURES.chemFormula).text, "😀CH₃");
  // Without the setting, they stay formatted and are not read.
  assert.equal(formatWithUnicode("aqbωc", analyze).text, "aqbωc");
  assert.equal(positions(withCharacters(analyze)("aqbωc")), "1+1,2+1,3+1,4+1");
  // From two code units to one
  assert.equal(replace("a𐞥", withCharacters(() => [{ kind: "changeScript", start: 1, length: 1 }], true)("a𐞥")), "aq");
});

test("the VSTO add-ins have the same subscripts and superscripts", () => {
  const code = readFileSync(new URL("../../ChemFormatter.Lib/StyleByCharQuery.cs", import.meta.url), "utf8");
  const list = (name: string) => new RegExp(`const string ${name} = "([^"]*)"`).exec(code)![1]!;
  const pairs = (from: string, to: string) => [...from].map((c, i) => [c, [...to][i]]);
  assert.deepEqual([...TO_SUBSCRIPT], pairs(list("SubscriptSources"), list("Subscripts")));
  assert.deepEqual([...TO_SUPERSCRIPT], pairs(list("SuperscriptSources"), list("Superscripts")));
});

test("the VSTO add-ins have the same small capitals", () => {
  const code = readFileSync(new URL("../../ChemFormatter.Lib/StyleByCharQuery.cs", import.meta.url), "utf8");
  const [, capitals, small] = /const string Capitals = "([^"]*)";\s*const string SmallCapitals = "([^"]*)";/.exec(code)!;
  assert.equal(capitals, [...TO_SMALL_CAPITAL.keys()].join(""));
  assert.equal(small, [...TO_SMALL_CAPITAL.values()].join(""));
  assert.equal(toSmallCapitals("lxFq"), "ʟxꜰꞯ");
});

test("bold and italic characters", () => {
  const f = (text: string, bold: boolean, italic: boolean, sansSerif = false) => [...text].map(c => toMathCharacter(c, bold, italic, sansSerif)?.text ?? "?").join("");
  assert.equal(f("AZazhΑΩαω", false, true), "𝐴𝑍𝑎𝑧ℎ𝛢𝛺𝛼𝜔");
  assert.equal(f("AZazhΑΩαω09", true, false), "𝐀𝐙𝐚𝐳𝐡𝚨𝛀𝛂𝛚𝟎𝟗");
  assert.equal(f("AZazhΑΩαω", true, true), "𝑨𝒁𝒂𝒛𝒉𝜜𝜴𝜶𝝎");
  assert.equal(f("AZazhΑΩαω", false, true, true), "𝘈𝘡𝘢𝘻𝘩𝛢𝛺𝛼𝜔");
  assert.equal(f("AZazhΑΩαω09", true, false, true), "𝗔𝗭𝗮𝘇𝗵𝝖𝝮𝝰𝞈𝟬𝟵");
  assert.equal(f("AZazhΑΩαω", true, true, true), "𝘼𝙕𝙖𝙯𝙝𝞐𝞨𝞪𝟂");
  assert.equal(FROM_MATH.size, 577);
  // The italic formatting stays, because there is only a bold digit.
  assert.equal(toMathCharacter("1", true, true)?.italic, false);
  assert.equal(f("1", false, true) + f("a", false, false), "??");
  const positions = (features: typeof FEATURES) => features.styleAsChar("𝑡-Bu₃ 𝑁😀").map(c => `${c.start}+${c.length}`);
  assert.deepEqual(positions(featuresWithSurrogatePairs(FEATURES)), ["7+2", "5+1", "0+2"]);
  assert.deepEqual(positions(FEATURES), ["5+1"]);
});

test("splitItems", () => {
  const texts = (text: string) => splitItems(text)?.map(i => i.text);
  assert.deepEqual(texts("1,2"), ["1", "2"]);
  assert.deepEqual(texts("1(c,d), 2"), ["1(c,d)", "2"]);
  assert.equal(texts("1(c,d,2"), undefined);
});

test("NMR lines", () => {
  type Expected = [text: string, integration: string | undefined, pattern: string | undefined, couplings: string | undefined, comment: number];
  const check = (parse: (text: string) => Peak | undefined, cases: Expected[]) => {
    for (const [text, integration, pattern, couplings, comment] of cases) {
      const peak = parse(text);
      assert.deepEqual(
        [peak?.integration, peak?.pattern, peak?.couplings?.join(", "), peak?.comment?.length ?? 0],
        [integration, pattern, couplings, comment], text);
    }
  };
  check(parseTableLine, [
    ["1.23\t\t\t", undefined, undefined, undefined, 0],
    ["1.23\ts", undefined, "s", undefined, 0],
    ["1.23\t1H\tbr s", "1H", "br s", undefined, 0],
    ["1.23\t1H\tdd\t4.5, 1.3\tCH", "1H", "dd", "4.5, 1.3", 2],
    ["1.23-1.55\t1H\tm\t\tCH", "1H", "m", undefined, 2],
    ["1.23\tdd\t4.5, 1.3\t1H\tCH", "1H", "dd", "4.5, 1.3", 2],
    ["1.23\ts\t1H\tCH", "1H", "s", undefined, 2],
  ]);
  check(parseTextItem, [
    ["1.00 (comment)", undefined, undefined, undefined, 7],
    ["1.00 (1H, d, J = 7.3, 1.0 Hz)", "1H", "d", "7.3, 1.0", 0],
    ["1.00 (1H, comment)", "1H", undefined, undefined, 7],
    ["1.00 (d, J = 7.3, 1.0, 1H, comment)", "1H", "d", "7.3, 1.0", 7],
  ]);
});

test("NMR peaks are read as in the shared file", () => {
  // The VSTO add-ins read the same file in their tests.
  const unescape = (text: string) => text.replace(/\\u([0-9a-f]{4})/g, (_, code: string) => String.fromCharCode(parseInt(code, 16)));
  const read = (peak: string) => {
    const text = normalize(peak);
    const p = (text.includes("\t") ? parseTableLine : parseTextItem)(text);
    return p ? [p.shift, p.integration, p.pattern, p.labeled ? text.slice(p.labeled.start, p.labeled.start + p.labeled.length) : p.couplings?.join(", "), p.comment && text.slice(p.comment.start, p.comment.start + p.comment.length)].join("\t") : "not read";
  };
  for (const line of readFileSync(new URL("../../ChemFormatter.LibTests/NmrPeaks.tsv", import.meta.url), "utf8").trimEnd().split(/\r?\n/)) {
    const tab = line.indexOf("\t");
    assert.equal(read(unescape(line.slice(0, tab))), line.slice(tab + 1), line);
  }
});

test("the NMR spectra in docs/FORMATTING_RULES.md are read as described", () => {
  // The VSTO add-ins check the same examples in their tests.
  const read = (file: string) => {
    let kind = "";
    return readFileSync(new URL(`../../docs/${file}`, import.meta.url), "utf8").split(/\r?\n/).flatMap(line => {
      kind = /^<!-- nmr: (.+) -->$/.exec(line)?.[1] ?? (line.startsWith("#") ? "" : kind);
      const text = kind && /^\| `(.+?)` \|/.exec(line)?.[1];
      return text ? [{ kind, text }] : [];
    });
  };
  const examples = read("FORMATTING_RULES.md");
  assert.ok(examples.length > 20);
  for (const { kind, text } of examples)
    assert.equal(convertNmr(normalize(text), NMR_FORMATS.IPJC)?.to ?? "not read", kind === "read" ? "table" : kind, text);
  assert.deepEqual(read("FORMATTING_RULES.ja.md"), examples);
});

test("NMR conversion", () => {
  const convert = (text: string, format: NmrFormat = NMR_FORMATS.IPJC) => {
    const c = convertNmr(text, format);
    return c && c.segments.map(s => {
      const t = "copyFrom" in s ? text.slice(s.copyFrom, s.copyFrom + s.length) : s.text;
      const tag = "copyFrom" in s ? s.style && { italic: "i", subscript: "sub", superscript: "sup" }[s.style] : s.italic && "i";
      return tag ? `<${tag}>${t}</${tag}>` : t;
    }).join("");
  };
  const table = "1.45\t1H\t\t\t\n1.55\t3H\td\t1.3\t\n1.95\t1.4H\tdd\t7.3, 2.3\tCH3";
  const text = "1.45 (1H), 1.55 (3H, d, J = 1.3 Hz), 1.95 (1.4H, dd, J = 7.3, 2.3 Hz, CH3)";
  assert.equal(convert(table), text.replaceAll("J", "<i>J</i>"));
  assert.equal(convert(table, NMR_FORMATS.PlainIPJC), text);
  assert.equal(convert(`δ ${text}.`), table);
  assert.equal(convert(table, NMR_FORMATS.PlainPJIC), "1.45 (1H), 1.55 (d, J = 1.3 Hz, 3H), 1.95 (dd, J = 7.3, 2.3 Hz, 1.4H, CH3)");
  // Coupling constants with names are copied as they are.
  const named = "6.97\t1H\tdd\tJ7,6 = 3.7 Hz, J < 1.0 Hz\tH-7\n1.20\t3H\td\t3JH,H = 7.1 Hz\t";
  const namedText = "6.97 (1H, dd, J7,6 = 3.7 Hz, J < 1.0 Hz, H-7), 1.20 (3H, d, 3JH,H = 7.1 Hz)";
  const mark = (s: string) => s.replace("J7,6", "<i>J</i><sub>7,6</sub>").replace("J6,7", "<i>J</i><sub>6,7</sub>").replace("3JH,H", "<sup>3</sup><i>J</i><sub>H,H</sub>").replace(/J[12](?= =)|J(?= <)/g, "<i>$&</i>");
  const plain = (s: string) => mark(s).replace(/<\/?i>/g, "");
  assert.equal(convert(named, NMR_FORMATS.PlainIPJC), plain(namedText));
  assert.equal(convert(namedText, NMR_FORMATS.PlainIPJC), plain(named));
  const equal = "7.62\t1H\tdd\tJ1 = J2 = 7.7 Hz\t\n7.38\t1H\tdt\tJ6,7 = 3.5 Hz, J < 1.0 Hz\t";
  const equalText = "7.62 (1H, dd, J1 = J2 = 7.7 Hz), 7.38 (1H, dt, J6,7 = 3.5 Hz, J < 1.0 Hz)";
  assert.equal(mark("J1 = J2 = 7.7, J6,7"), "<i>J1</i> = <i>J2</i> = 7.7, <i>J</i><sub>6,7</sub>");
  for (const [table, text] of [[named, namedText], [equal, equalText]] as const) {
    assert.equal(convert(table), mark(text));
    assert.equal(convert(text), mark(table));
  }
  assert.equal(convert("6.97 (d, J7,6 = 3.7 Hz, 1H)", NMR_FORMATS.PJIC), "6.97\td\t<i>J</i><sub>7,6</sub> = 3.7 Hz\t1H\t");
  for (const [label, expected] of [
    ["Jtrans = 16.1 Hz", "<i>J</i><sub>trans</sub> = 16.1 Hz"],
    ["3J3,1\u2032 = 6.8, 3J3,4 = 3.1 Hz", "<sup>3</sup><i>J</i><sub>3,1\u2032</sub> = 6.8, <sup>3</sup><i>J</i><sub>3,4</sub> = 3.1 Hz"],
    ["3 J 1,2=3 J 1',2'=8.1 Hz", "<sup>3</sup> <i>J</i> <sub>1,2</sub>=<sup>3</sup> <i>J</i> <sub>1',2'</sub>=8.1 Hz"],
    ["3J = 7.9 Hz", "<sup>3</sup><i>J</i> = 7.9 Hz"],
    ["1JC\u2013F = 245.1 Hz", "<sup>1</sup><i>J</i><sub>C-F</sub> = 245.1 Hz".replace("-", "\u2013")],
    ["1J(C,F) = 245.1 Hz", "<sup>1</sup><i>J</i>(C,F) = 245.1 Hz"],
    ["J22a, 22b = 9.0 Hz", "<i>J</i><sub>22a, 22b</sub> = 9.0 Hz"],
  ])
    assert.equal(convert(`6.9 (1H, d, ${label}, CH)`), `6.9\t1H\td\t${expected}\tCH`);
  assert.equal(convert("hello"), undefined);
  assert.equal(convert("δ "), undefined);
});
