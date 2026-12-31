import assert from "node:assert/strict";
import { test } from "node:test";
import { FEATURES } from "../../ChemFormatter.WebAddIn/src/core/features.ts";
import { format } from "../src/sheets.ts";
import { FakeRichText, install, rich } from "./fake-sheets.ts";

const cellOf = (text: string, feature: keyof typeof FEATURES) => {
  const grid = [[rich(text)]];
  install(grid, [[1, 1, 1, 1]]);
  return [format(FEATURES[feature]), String(grid[0]![0])];
};

test("subscripts and superscripts become Unicode characters, and italic and bold are formatting", () => {
  assert.deepEqual(cellOf("CH3OH", "chemFormula"), ["done", "CH₃OH"]);
  assert.deepEqual(cellOf("t-BuOH + HC#CCH3", "chemFormula"), ["done", "<i>t</i>-BuOH + HC≡CCH₃"]);
  assert.deepEqual(cellOf("SO42-", "ionFormula"), ["done", "SO₄²⁻"]);
  assert.deepEqual(cellOf("(2E,4Z)-hexa-2,4-diene", "chemName"), ["done", "(2<i>E</i>,4<i>Z</i>)-hexa-2,4-diene"]);
  assert.deepEqual(cellOf("J. Am. Chem. Soc. 2017, 123, 1.", "citation"), ["done", "<i>J. Am. Chem. Soc.</i> <b>2017</b>, <i>123</i>, 1."]);
});

test("digits change between subscript, superscript, and normal", () => {
  const grid = [[rich("R1-3")]];
  install(grid, [[1, 1, 1, 1]]);
  for (const expected of ["R₁₋₃", "R¹⁻³", "R1-3"]) {
    assert.equal(format(FEATURES.subDigits), "done");
    assert.equal(String(grid[0]![0]), expected);
  }
});

test("tells the user when a character has no subscript form", () => {
  assert.deepEqual(cellOf("[a]D20 +25.5 (c 1.5)", "opticalRotation"), ["missingCharacters", "[α]D²⁰ +25.5 (<i>c</i> 1.5)"]);
});

test("numbers, dates, formulas, and cells that need no change are left alone", () => {
  const date = new Date();
  const formula = { formula: '="CH3"', value: "CH3" };
  const grid = [[rich("CH3"), 3, date, formula, rich("abc"), ""]];
  const { writes } = install(grid, [[1, 1, 1, 6]]);
  assert.equal(format(FEATURES.chemFormula), "done");
  assert.deepEqual(writes, ["1,1"]);
  assert.deepEqual(grid[0]!.slice(1, 4), [3, date, formula]);
});

test("whole columns, several ranges, and overlapping ranges", () => {
  const grid = [[rich("R1"), rich("R1")], [rich("R1"), rich("R1")], [rich("R1"), rich("R1")]];
  const { writes } = install(grid, [[1, 1, 1000, 1], [2, 1, 1, 2]]);
  assert.equal(format(FEATURES.subDigits), "done");
  assert.deepEqual(grid.map(row => row.map(String)), [["R₁", "R1"], ["R₁", "R₁"], ["R₁", "R1"]]);
  assert.deepEqual(writes, ["1,1", "2,1", "3,1", "2,2"]);
});

test("existing formatting and links are kept", () => {
  const text = new FakeRichText([
    ...rich("CH3", { color: "red", bold: true, size: 12 }).chars,
    ...rich("OH", { color: "blue" }).chars.map(c => ({ ...c, link: "https://example.com/" })),
  ]);
  const grid = [[text]];
  install(grid, [[1, 1, 1, 1]]);
  format(FEATURES.chemFormula);
  const { chars } = grid[0]![0]!;
  assert.equal(chars.map(c => c.char).join(""), "CH₃OH");
  assert.deepEqual(chars.map(c => c.color), ["red", "red", "red", "blue", "blue"]);
  assert.deepEqual(chars.map(c => c.link), [undefined, undefined, undefined, "https://example.com/", "https://example.com/"]);
  assert.equal(chars[2]!.bold, true);
  assert.equal(chars[2]!.size, 12);
});

test("small capitals reduce the font size to an integer", () => {
  const grid = [[rich("L-phenylalanine", { size: 11 }), rich("L-phenylalanine")]];
  install(grid, [[1, 1, 1, 2]]);
  assert.equal(format(FEATURES.chemName), "done");
  assert.deepEqual(grid[0]!.map(c => c.chars.slice(0, 2).map(({ size }) => size)), [[9, 11], [16, undefined]]);
});

test("reports an empty selection and nothing to format", () => {
  install([[rich("CH3")]], null);
  assert.equal(format(FEATURES.chemFormula), "noCells");
  install([[rich("CH3"), 1]], [[1, 2, 1, 1]]);
  assert.equal(format(FEATURES.chemFormula), "noCells");
  install([[rich("CH3")]], [[5, 5, 2, 2]]);
  assert.equal(format(FEATURES.chemFormula), "noCells");
  assert.deepEqual(cellOf("abc", "chemFormula"), ["nothingFound", "abc"]);
});
