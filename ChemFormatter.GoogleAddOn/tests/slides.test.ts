import assert from "node:assert/strict";
import { test } from "node:test";
import { FEATURES, featuresWithSurrogatePairs } from "../../ChemFormatter.WebAddIn/src/core/features.ts";
import { featuresWithCharacters, featuresWithMathCharacters } from "../../ChemFormatter.WebAddIn/src/core/unicode.ts";
import { format } from "../src/slides.ts";
import { FakeRange, cell, group, image, install, shape, table, text } from "./fake-slides.ts";

const inShape = (content: string, feature: keyof typeof FEATURES) => {
  const range = text(content);
  install({ type: "PAGE_ELEMENT", elements: [shape(range)] });
  return [format(FEATURES[feature]), String(range)];
};

test("all features", () => {
  assert.deepEqual(inShape("HC#CCH2OH, t-BuOH", "chemFormula"), ["done", "HC≡CCH<sub>2</sub>OH, <i>t</i>-BuOH"]);
  assert.deepEqual(inShape("Ca2+ + SO42- → CaSO4", "ionFormula"), ["done", "Ca<sup>2+</sup> + SO<sub>4</sub><sup>2-</sup> → CaSO<sub>4</sub>"]);
  assert.deepEqual(inShape("(2E,4Z)-hexa-2,4-diene", "chemName"), ["done", "(2<i>E</i>,4<i>Z</i>)-hexa-2,4-diene"]);
  assert.deepEqual(inShape("J. Am. Chem. Soc. 2017, 123, 1.", "citation"), ["done", "<i>J. Am. Chem. Soc.</i> <b>2017</b>, <i>123</i>, 1."]);
  assert.deepEqual(inShape("[a]D20 +25.5 (c 1.5)", "opticalRotation"), ["done", "[α]<sub>D</sub><sup>20</sup> +25.5 (<i>c</i> 1.5)"]);
});

test("each paragraph is formatted at its own position", () => {
  assert.deepEqual(inShape("CH3\n\nHC#CH\nCH4", "chemFormula"), ["done", "CH<sub>3</sub>\n\nHC≡CH\nCH<sub>4</sub>"]);
});

test("formats only the selected text, also when its shape is reported", () => {
  const range = text("CH3 CH3 CH3");
  install({ type: "TEXT", range: range.getRange(4, 7), elements: [shape(range)] });
  assert.equal(format(FEATURES.chemFormula), "done");
  assert.equal(String(range), "CH3 CH<sub>3</sub> CH3");
});

test("a cursor or a selected slide formats nothing", () => {
  const range = text("CH3");
  for (const selected of [
    { type: "TEXT", range: range.getRange(1, 1), elements: [shape(range)], cells: [cell(range)] },
    { type: "PAGE", elements: [shape(range)] },
    { type: "CURRENT_PAGE" },
    { type: "PAGE_ELEMENT", elements: [image] },
    null,
  ]) {
    install(selected);
    assert.equal(format(FEATURES.chemFormula), "noSelection");
  }
  assert.equal(String(range), "CH3");
  assert.deepEqual(inShape("abc", "chemFormula"), ["nothingFound", "abc"]);
});

test("cells, tables with merged cells, and groups", () => {
  const [a, b, c, d] = [text("CH3"), text("CH4"), text("NH3"), text("H2O")];
  install({ type: "TABLE_CELL", cells: [cell(a), cell(null)], elements: [table([a, null], [b, c])] });
  format(FEATURES.chemFormula);
  assert.deepEqual([a, b, c].map(String), ["CH<sub>3</sub>", "CH4", "NH3"]);

  install({ type: "PAGE_ELEMENT", elements: [table([b, null]), group(shape(c), image, group(shape(d)))] });
  format(FEATURES.chemFormula);
  assert.deepEqual([b, c, d].map(String), ["CH<sub>4</sub>", "NH<sub>3</sub>", "H<sub>2</sub>O"]);
});

test("sub-digits cycle, also when the styles are mixed", () => {
  const range = text("R1-3");
  install({ type: "PAGE_ELEMENT", elements: [shape(range)] });
  for (const expected of ["R<sub>1-3</sub>", "R<sup>1-3</sup>", "R1-3"]) {
    format(FEATURES.subDigits);
    assert.equal(String(range), expected);
  }
  range.chars[1]!.baseline = "SUBSCRIPT";
  format(FEATURES.subDigits);
  assert.equal(String(range), "R<sup>1-3</sup>");
});

test("style as characters and back", () => {
  const range = text("SO42-");
  install({ type: "PAGE_ELEMENT", elements: [shape(range)] });
  format(FEATURES.ionFormula);
  format(FEATURES.styleAsChar);
  assert.equal(String(range), "SO₄²⁻");
  format(FEATURES.styleAsChar);
  assert.equal(String(range), "SO<sub>4</sub><sup>2-</sup>");
});

test("small capitals are characters of the same size", () => {
  const range = text("L-Ala", 20);
  install({ type: "PAGE_ELEMENT", elements: [shape(range)] });
  for (let i = 0; i < 2; i++)
    format(FEATURES.chemName);
  assert.equal(String(range), "ʟ-Ala");
  assert.deepEqual(range.chars.slice(0, 2).map(c => c.size), [20, 20]);
});

test("characters instead of formatting", () => {
  const features = featuresWithCharacters(FEATURES);
  const range = text("L\nSO42-", 20);
  install({ type: "PAGE_ELEMENT", elements: [shape(range)] });
  format(FEATURES.ionFormula);
  format(features.ionFormula);
  assert.equal(String(range), "L\nSO₄²⁻");
  range.getRange(0, 1).setText("ʟ");
  format(features.styleAsChar);
  assert.equal(String(range), "ʟ\nSO<sub>4</sub><sup>2-</sup>");
  assert.equal(range.chars[0]!.size, 20);
});

test("italic letters as characters and back, in several paragraphs", () => {
  const range = text("t-Bu, N-x\nN-y");
  install({ type: "PAGE_ELEMENT", elements: [shape(range)] });
  const selected = { type: "PAGE_ELEMENT", elements: [] as unknown[] };
  format(FEATURES.chemName);
  format(featuresWithSurrogatePairs(FEATURES).styleAsChar);
  assert.equal(String(new FakeRange(range.chars)), "𝑡-Bu, 𝑁-x\n𝑁-y");
  selected.elements = [shape(new FakeRange(range.chars))];
  install(selected);
  format(featuresWithSurrogatePairs(FEATURES).styleAsChar);
  assert.equal(String(new FakeRange(range.chars)), "<i>t</i>-Bu, <i>N</i>-x\n<i>N</i>-y");
});

test("bold and bold italic characters", () => {
  const range = text("1a2b");
  range.chars.slice(0, 4).forEach((c, i) => { c.bold = true; c.italic = i > 1; });
  for (const expected of ["𝟏𝐚<i>𝟐</i>𝒃", "<b>1a</b><i>2b</i>"]) {
    install({ type: "PAGE_ELEMENT", elements: [shape(new FakeRange(range.chars))] });
    format(featuresWithSurrogatePairs(FEATURES).styleAsChar);
    assert.equal(String(new FakeRange(range.chars)), expected);
  }
});

test("bold and italic characters instead of formatting", () => {
  const run = (content: string, feature: keyof typeof FEATURES, features: typeof FEATURES) => {
    const range = text(content);
    install({ type: "PAGE_ELEMENT", elements: [shape(range)] });
    return [format(features[feature]), String(range)];
  };
  const features = featuresWithMathCharacters(FEATURES);
  assert.deepEqual(run("t-BuOH, CH3OH, t-BuOK", "chemFormula", features).at(-1), "𝑡-BuOH, CH<sub>3</sub>OH, 𝑡-BuOK");
  assert.deepEqual(run("t-BuOH, CH3OH", "chemFormula", featuresWithMathCharacters(featuresWithCharacters(FEATURES), true)).at(-1), "𝘵-BuOH, CH₃OH");
  assert.deepEqual(run("(2𝐸,4Z)-hexa-2,4-diene", "chemName", features).at(-1), "(2𝐸,4𝑍)-hexa-2,4-diene");
  assert.deepEqual(run("J. Org. Chem. 2017, 82, 1.", "citation", features).at(-1), "𝐽<i>. </i>𝑂𝑟𝑔<i>. </i>𝐶ℎ𝑒𝑚<i>.</i> 𝟐𝟎𝟏𝟕, <i>82</i>, 1.");
  // Without the italic formatting that was there before.
  const italic = text("t-BuOH");
  italic.getRange(0, 1).getTextStyle().setItalic(true);
  const range = italic;
  install({ type: "PAGE_ELEMENT", elements: [shape(range)] });
  format(features.chemFormula);
  assert.equal(String(italic), "𝑡-BuOH");
});
