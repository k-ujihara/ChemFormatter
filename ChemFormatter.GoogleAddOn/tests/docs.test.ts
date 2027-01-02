import assert from "node:assert/strict";
import { test } from "node:test";
import { FEATURES, featuresWithSurrogatePairs } from "../../ChemFormatter.WebAddIn/src/core/features.ts";
import { featuresWithCharacters, featuresWithMathCharacters, withCharacters } from "../../ChemFormatter.WebAddIn/src/core/unicode.ts";
import { format } from "../src/docs.ts";
import { FakeContainer, FakeText, image, install, partial, whole } from "./fake-docs.ts";

test("formats whole paragraphs", () => {
  const texts = [new FakeText("3 CH3OH 3"), new FakeText("t-BuOH")];
  install(texts.map(t => whole(new FakeContainer("PARAGRAPH", [t]))));
  assert.equal(format(FEATURES.chemFormula), "done");
  assert.deepEqual(texts.map(String), ["3 CH<sub>3</sub>OH 3", "<i>t</i>-BuOH"]);
});

test("formats only the selected part", () => {
  const text = new FakeText("CH3 CH3 CH3");
  install([partial(text, 4, 6)]);
  format(FEATURES.chemFormula);
  assert.equal(String(text), "CH3 CH<sub>3</sub> CH3");
});

test("finds text in tables and between images", () => {
  const [a, b, c] = [new FakeText("CH3"), new FakeText("CH4"), new FakeText("NH3")];
  const cell = new FakeContainer("TABLE_CELL", [new FakeContainer("PARAGRAPH", [a])]);
  install([
    whole(new FakeContainer("TABLE", [new FakeContainer("TABLE_ROW", [cell])])),
    whole(new FakeContainer("LIST_ITEM", [b, image, c])),
    whole(image),
  ]);
  format(FEATURES.chemFormula);
  assert.deepEqual([a, b, c].map(String), ["CH<sub>3</sub>", "CH<sub>4</sub>", "NH<sub>3</sub>"]);
});

test("superscript replaces subscript in ions", () => {
  const text = new FakeText("Ca2+ + SO42- → CaSO4");
  install([partial(text, 0, text.chars.length - 1)]);
  format(FEATURES.ionFormula);
  assert.equal(String(text), "Ca<sup>2+</sup> + SO<sub>4</sub><sup>2-</sup> → CaSO<sub>4</sub>");
});

test("chemical names", () => {
  const text = new FakeText("(2E,4Z)-N,N-x");
  install([whole(text)]);
  format(FEATURES.chemName);
  assert.equal(String(text), "(2<i>E</i>,4<i>Z</i>)-<i>N</i>,<i>N</i>-x");
});

test("replaced characters keep their formatting", () => {
  const text = new FakeText("HC#CCH3");
  Object.assign(text.chars[2]!, { color: "red", size: 20, align: "SUPERSCRIPT" });
  install([whole(text)]);
  format(FEATURES.chemFormula);
  assert.equal(String(text), "HC<sup>≡</sup>CCH<sub>3</sub>");
  assert.equal(text.chars[2]!.color, "red");
  assert.equal(text.chars[2]!.size, 20);

  const alone = new FakeText("#");
  install([whole(alone)]);
  format(FEATURES.chemFormula);
  assert.equal(String(alone), "≡");
});

test("small capitals are characters of the same size, also when formatted again", () => {
  const text = new FakeText("DL-Ala, D-gluco-hexose", 10);
  install([whole(text)]);
  for (let i = 0; i < 2; i++) {
    format(FEATURES.chemName);
    assert.equal(String(text), "ᴅʟ-Ala, ᴅ-<i>gluco</i>-hexose");
  }
  assert.ok(text.chars.every(c => c.size === 10));
});

test("characters instead of formatting", () => {
  const features = featuresWithCharacters(FEATURES);
  const text = new FakeText("L-Ala, CH3, [a]D20 +25", 10);
  install([whole(text)]);
  format(FEATURES.chemFormula);
  for (const name of ["chemName", "chemFormula", "opticalRotation"] as const)
    format(features[name]);
  assert.equal(String(text), "ʟ-Ala, CH₃, [α]<sub>D</sub>²⁰ +25");
  format(features.styleAsChar);
  assert.equal(String(text), "ʟ-Ala, CH<sub>3</sub>, [α]<sub>D</sub><sup>20</sup> +25");
});

test("characters with two code units instead of formatting", () => {
  const text = new FakeText("aqbqc");
  install([whole(text)]);
  format(() => [{ kind: "superscript", start: 1, length: 1 }]);
  format(withCharacters(() => [{ kind: "superscript", start: 1, length: 1 }, { kind: "italic", start: 2, length: 1 }, { kind: "superscript", start: 3, length: 1 }], true));
  assert.equal(String(text), "a𐞥<i>b</i>𐞥c");
  format(featuresWithSurrogatePairs(FEATURES).styleAsChar);
  assert.equal(String(text), "a<sup>q</sup><i>b</i><sup>q</sup>c");
});

test("tells when there is nothing to do", () => {
  install(null);
  assert.equal(format(FEATURES.chemFormula), "noSelection");
  install([whole(image)]);
  assert.equal(format(FEATURES.chemFormula), "noSelection");
  install([whole(new FakeText("abc"))]);
  assert.equal(format(FEATURES.chemFormula), "nothingFound");
});

test("sub-digits cycle", () => {
  const text = new FakeText("R1-3");
  install([whole(text)]);
  for (const expected of ["R<sub>1-3</sub>", "R<sup>1-3</sup>", "R1-3"]) {
    format(FEATURES.subDigits);
    assert.equal(String(text), expected);
  }
});

test("journal references and optical rotations", () => {
  const reference = new FakeText("J. Am. Chem. Soc. 2017, 123, 1-10.");
  install([whole(reference)]);
  format(FEATURES.citation);
  assert.equal(String(reference), "<i>J. Am. Chem. Soc.</i> <b>2017</b>, <i>123</i>, 1-10.");

  const rotation = new FakeText("[a]D20 +25.5 (c 1.5)");
  install([whole(rotation)]);
  format(FEATURES.opticalRotation);
  assert.equal(String(rotation), "[α]<sub>D</sub><sup>20</sup> +25.5 (<i>c</i> 1.5)");
});

test("style as characters and back", () => {
  const text = new FakeText("SO42-");
  install([whole(text)]);
  format(FEATURES.ionFormula);
  format(FEATURES.styleAsChar);
  assert.equal(String(text), "SO₄²⁻");
  format(FEATURES.styleAsChar);
  assert.equal(String(text), "SO<sub>4</sub><sup>2-</sup>");
});

test("italic letters as characters and back", () => {
  const text = new FakeText("t-Bu, N-x");
  install([whole(text)]);
  format(FEATURES.chemName);
  Object.assign(text.chars[0]!, { color: "red" });
  format(featuresWithSurrogatePairs(FEATURES).styleAsChar);
  assert.equal(String(text), "𝑡-Bu, 𝑁-x");
  assert.deepEqual(text.chars.slice(0, 3).map(c => c.color), ["red", "red", undefined]);
  format(featuresWithSurrogatePairs(FEATURES).styleAsChar);
  assert.equal(String(text), "<i>t</i>-Bu, <i>N</i>-x");
});

test("bold and bold italic characters", () => {
  const text = new FakeText("1a2b");
  text.chars.forEach((c, i) => { c.bold = true; c.italic = i > 1; });
  install([whole(text)]);
  format(featuresWithSurrogatePairs(FEATURES).styleAsChar);
  assert.equal(String(text), "𝟏𝐚<i>𝟐</i>𝒃");
  format(featuresWithSurrogatePairs(FEATURES).styleAsChar);
  assert.deepEqual(text.chars.map(c => [c.char, c.bold, c.italic]), [["1", true, false], ["a", true, false], ["2", true, true], ["b", true, true]]);
});

test("bold and italic characters instead of formatting", () => {
  const run = (content: string, feature: keyof typeof FEATURES, features: typeof FEATURES) => {
    const range = new FakeText(content);
    install([whole(range)]);
    return [format(features[feature]), String(range)];
  };
  const features = featuresWithMathCharacters(FEATURES);
  assert.deepEqual(run("t-BuOH, CH3OH, t-BuOK", "chemFormula", features).at(-1), "𝑡-BuOH, CH<sub>3</sub>OH, 𝑡-BuOK");
  assert.deepEqual(run("t-BuOH, CH3OH", "chemFormula", featuresWithMathCharacters(featuresWithCharacters(FEATURES), true)).at(-1), "𝘵-BuOH, CH₃OH");
  assert.deepEqual(run("(2𝐸,4Z)-hexa-2,4-diene", "chemName", features).at(-1), "(2𝐸,4𝑍)-hexa-2,4-diene");
  assert.deepEqual(run("J. Org. Chem. 2017, 82, 1.", "citation", features).at(-1), "𝐽<i>. </i>𝑂𝑟𝑔<i>. </i>𝐶ℎ𝑒𝑚<i>.</i> 𝟐𝟎𝟏𝟕, <i>82</i>, 1.");
  // Without the italic formatting that was there before.
  const italic = new FakeText("t-BuOH");
  italic.setItalic(0, 0, true);
  const range = italic;
  install([whole(range)]);
  format(features.chemFormula);
  assert.equal(String(italic), "𝑡-BuOH");
});
