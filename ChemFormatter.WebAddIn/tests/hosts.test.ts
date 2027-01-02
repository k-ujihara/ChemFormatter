import assert from "node:assert/strict";
import { test } from "node:test";
import { FEATURES, featuresWithSurrogatePairs } from "../src/core/features.ts";
import { featuresWithCharacters, withCharacters } from "../src/core/unicode.ts";
import { NMR_FORMATS } from "../src/core/nmr.ts";
import * as excel from "../src/hosts/excel.ts";
import * as powerpoint from "../src/hosts/powerpoint.ts";
import * as word from "../src/hosts/word.ts";
import { runAction } from "../src/run.ts";
import { getIgnoreIsotopes, setIgnoreIsotopes } from "../src/settings.ts";
import { FakeWord } from "./fake-word.ts";

const rejects = (promise: Promise<unknown>, key: string) => assert.rejects(promise, { key });

test("Word: formats the right occurrences in several paragraphs", async () => {
  const doc = new FakeWord("3 CH3OH 3\nHC#CCH3 ３");
  doc.install();
  await word.format(FEATURES.chemFormula);
  assert.equal(doc.toString(), "3 CH<sub>3</sub>OH 3\nHC≡CCH<sub>3</sub> ３");
});

test("Word: formats only the selection", async () => {
  const doc = new FakeWord("CH3 CH3 CH3");
  doc.install();
  doc.select(4, 7);
  await word.format(FEATURES.chemFormula);
  assert.equal(doc.toString(), "CH3 CH<sub>3</sub> CH3");
});

test("formulas are read without isotopes only while the setting is on", async () => {
  const stored = new Map<string, string>();
  const run = async (action: "chemFormula" | "ionFormula" | "chemName", text: string) => {
    const doc = new FakeWord(text);
    doc.install(["WordApi"]);
    const { Office } = globalThis as unknown as { Office: { context: object; HostType?: object } };
    Office.HostType = { Word: "Word", Excel: "Excel", PowerPoint: "PowerPoint" };
    Object.assign(Office.context, { host: "Word" });
    assert.equal(await runAction(action), undefined);
    return doc.toString();
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => { stored.set(key, value); } }, configurable: true,
  });
  assert.equal(await run("chemFormula", "13CO2"), "<sup>13</sup>CO<sub>2</sub>");
  assert.equal(getIgnoreIsotopes(), false);
  setIgnoreIsotopes(true);
  assert.equal(await run("chemFormula", "13CO2"), "13CO<sub>2</sub>");
  assert.equal(await run("ionFormula", "23Na+"), "23Na<sup>+</sup>");
  assert.equal(await run("chemName", "[13C]glucose"), "[<sup>13</sup>C]glucose");
  setIgnoreIsotopes(false);
  assert.equal(await run("ionFormula", "23Na+"), "<sup>23</sup>Na<sup>+</sup>");
});

test("Word: sub-digits cycle", async () => {
  const doc = new FakeWord("R1-3");
  doc.install();
  for (const expected of ["R<sub>1-3</sub>", "R<sup>1-3</sup>", "R1-3"]) {
    await word.format(FEATURES.subDigits);
    assert.equal(doc.toString(), expected);
  }
});

test("Word: superscript replaces subscript in ions", async () => {
  const doc = new FakeWord("SO42-");
  doc.install();
  await word.format(FEATURES.ionFormula);
  assert.equal(doc.toString(), "SO<sub>4</sub><sup>2-</sup>");
});

test("Word: style as characters and back", async () => {
  const doc = new FakeWord("CHCl3");
  doc.install();
  await word.format(FEATURES.chemFormula);
  await word.format(FEATURES.styleAsChar);
  assert.equal(doc.toString(), "CHCl₃");
  await word.format(FEATURES.styleAsChar);
  assert.equal(doc.toString(), "CHCl<sub>3</sub>");
});

test("Word and PowerPoint: a superscript with two code units and back", async () => {
  for (const host of [word, powerpoint]) {
    const doc = new FakeWord("xFq!");
    doc.install();
    if (host === powerpoint)
      installPowerPoint(doc);
    for (const i of [1, 2])
      doc.chars[i]!.font.superscript = true;
    // Without the setting, q stays formatted.
    await host.format(FEATURES.styleAsChar);
    assert.equal(doc.toString(), "xꟳ<sup>q</sup>!");
    doc.select(0, doc.chars.length);
    if (host === powerpoint)
      installPowerPoint(doc);
    await host.format(FEATURES.styleAsChar);
    assert.equal(doc.toString(), "x<sup>Fq</sup>!");
    doc.select(0, doc.chars.length);
    if (host === powerpoint)
      installPowerPoint(doc);
    await host.format(SURROGATE_PAIRS.styleAsChar);
    assert.equal(doc.toString(), "xꟳ𐞥!");
    assert.ok(doc.chars.every(({ font }) => font.name === "Arial"));
    doc.select(0, doc.chars.length);
    if (host === powerpoint)
      installPowerPoint(doc);
    await host.format(SURROGATE_PAIRS.styleAsChar);
    assert.equal(doc.toString(), "x<sup>Fq</sup>!");
  }
});

test("Word and PowerPoint: small capitals are characters without formatting", async () => {
  for (const host of [word, powerpoint]) {
    for (const apis of [[], ["WordApiDesktop"]]) {
      const doc = new FakeWord("DL-Ala, D-gluco-hexose");
      if (host === powerpoint)
        installPowerPoint(doc);
      else
        doc.install(apis);
      const size = doc.chars[0]!.font.size;
      // The second time, D is still found before gluco.
      for (let i = 0; i < 2; i++) {
        await host.format(FEATURES.chemName);
        assert.equal(doc.toString(), "ᴅʟ-Ala, ᴅ-<i>gluco</i>-hexose");
        doc.select(0, doc.chars.length);
        if (host === powerpoint)
          installPowerPoint(doc);
      }
      assert.ok(doc.chars.every(({ font }) => font.size === size));
    }
  }
});

test("Word: formatted small capitals become characters, which stay", async () => {
  const doc = new FakeWord("l-Ala");
  doc.install(["WordApiDesktop"]);
  doc.chars[0]!.font.smallCaps = true;
  await word.format(FEATURES.styleAsChar);
  assert.equal(doc.toString(), "ʟ-Ala");
  await word.format(FEATURES.styleAsChar);
  assert.equal(doc.toString(), "ʟ-Ala");

  // A capital in small capitals looks like a normal capital.
  const capital = new FakeWord("L");
  capital.install(["WordApiDesktop"]);
  capital.chars[0]!.font.smallCaps = true;
  await word.format(FEATURES.styleAsChar);
  assert.equal(capital.toString(), "<small>L</small>");
});

function installPowerPoint(doc: FakeWord) {
  const selected = Object.assign(doc.selection, {
    getSubstring(start: number, length: number) {
      const range = doc.selection.between(start, start + length);
      return { load() {}, font: range.font, get text() { return range.text; }, set text(value) { range.insertText(value); } };
    },
  });
  Object.assign(globalThis, {
    PowerPoint: { run: (f: (c: unknown) => unknown) => f({ sync: async () => {}, presentation: { getSelectedTextRangeOrNullObject: () => selected } }) },
  });
}

const SURROGATE_PAIRS = featuresWithSurrogatePairs(FEATURES);

test("Word and PowerPoint: italic letters as characters and back", async () => {
  const doc = new FakeWord("t-Bu, N-x\nt H2");
  for (const i of [0, 6, 10, 13])
    doc.chars[i]!.font.italic = true;
  doc.chars[13]!.font.subscript = true;
  const original = doc.toString();
  doc.install();
  await word.format(SURROGATE_PAIRS.styleAsChar);
  // Digits have no italic form, but this one has a subscript form.
  assert.equal(doc.toString(), "𝑡-Bu, 𝑁-x\n𝑡 H<i>₂</i>");
  assert.ok(doc.chars.every(({ font }) => font.name === "Arial"));
  doc.select(0, doc.chars.length);
  await word.format(SURROGATE_PAIRS.styleAsChar);
  assert.equal(doc.toString(), original);
  assert.ok(doc.chars.every(({ font }) => font.name === "Arial"));
});

test("Word and PowerPoint: bold and bold italic characters", async () => {
  const doc = new FakeWord("1a 2b 3c");
  doc.install();
  for (const i of [0, 1, 3, 4])
    doc.chars[i]!.font.bold = true;
  for (const i of [3, 4])
    doc.chars[i]!.font.italic = true;
  const original = doc.toString();
  for (const host of [word, powerpoint]) {
    doc.select(0, doc.chars.length);
    if (host === powerpoint)
      installPowerPoint(doc);
    await host.format(SURROGATE_PAIRS.styleAsChar);
    assert.equal(doc.toString(), "𝟏𝐚 <i>𝟐</i>𝒃 3c");
    doc.select(0, doc.chars.length);
    if (host === powerpoint)
      installPowerPoint(doc);
    await host.format(SURROGATE_PAIRS.styleAsChar);
    assert.equal(doc.toString(), original);
  }
});

test("Word: sans-serif characters and back", async () => {
  const doc = new FakeWord("1a t");
  doc.install();
  doc.chars[1]!.font.bold = true;
  doc.chars[3]!.font.italic = true;
  const original = doc.toString();
  await word.format(featuresWithSurrogatePairs(FEATURES, true).styleAsChar);
  assert.equal(doc.toString(), "1𝗮 𝘵");
  // Both kinds are changed back, whichever is used for new characters.
  doc.select(0, doc.chars.length);
  await word.format(SURROGATE_PAIRS.styleAsChar);
  assert.equal(doc.toString(), original);
});

const CHARACTERS = featuresWithCharacters(FEATURES);

test("Word: characters instead of formatting", async () => {
  const doc = new FakeWord("SO42- L-Ala, t-BuOH");
  doc.install(["WordApiDesktop"]);
  doc.select(0, 5);
  await word.format(CHARACTERS.ionFormula);
  await rejects(word.format(CHARACTERS.ionFormula), "nothingFound");
  doc.select(0, doc.chars.length);
  await word.format(CHARACTERS.chemName);
  assert.equal(doc.toString(), "SO₄²⁻ ʟ-Ala, <i>t</i>-BuOH");
  // This command still converts between characters and formatting.
  await word.format(CHARACTERS.styleAsChar);
  assert.equal(doc.toString(), "SO<sub>4</sub><sup>2-</sup> ʟ-Ala, <i>t</i>-BuOH");
});

test("Word and PowerPoint: characters with two code units instead of formatting", async () => {
  const analyze = withCharacters(() => [{ kind: "superscript", start: 1, length: 1 }, { kind: "italic", start: 1, length: 2 }, { kind: "superscript", start: 3, length: 1 }], true);
  for (const host of [word, powerpoint]) {
    const doc = new FakeWord("aqbqc");
    doc.install();
    if (host === powerpoint)
      installPowerPoint(doc);
    await host.format(analyze);
    assert.equal(doc.toString(), "a<i>𐞥b</i>𐞥c");
    assert.ok(doc.chars.every(({ font }) => font.name === "Arial"));
  }
});

test("Word: characters replace earlier formatting, and missing ones are formatted", async () => {
  const doc = new FakeWord("CH3");
  doc.install();
  await word.format(FEATURES.chemFormula);
  await word.format(CHARACTERS.chemFormula);
  assert.equal(doc.toString(), "CH₃");

  const rotation = new FakeWord("[a]D20 +25.5");
  rotation.install();
  await word.format(CHARACTERS.opticalRotation);
  assert.equal(rotation.toString(), "[α]<sub>D</sub>²⁰ +25.5");

  const digits = new FakeWord("R1-3");
  digits.install();
  for (const expected of ["R₁₋₃", "R¹⁻³", "R1-3"]) {
    await word.format(CHARACTERS.subDigits);
    assert.equal(digits.toString(), expected);
  }
});

test("Word: NMR to a table and back keeps comments and surrounding text", async () => {
  const doc = new FakeWord("NMR δ 1.4 (1H, s), 1.9 (3H, d, J = 7.3 Hz, CH3). End");
  doc.install();
  const text = doc.toPlain();
  doc.chars[text.indexOf("CH3") + 2]!.font.subscript = true;
  doc.chars[text.indexOf("J")]!.font.italic = true;
  const original = doc.toString();

  doc.select(text.indexOf("δ"), text.indexOf(". End"));
  await word.formatNmr();
  assert.equal(doc.toString(), "NMR δ \n1.4\t1H\ts\t\t\n1.9\t3H\td\t7.3\tCH<sub>3</sub>\n. End");

  await word.formatNmr();
  // As in the VSTO add-in, the text after the table stays in its own paragraph.
  assert.equal(doc.toString().replace("\n", ""), original);
});

test("Word: coupling constants with the names of atoms keep their formatting", async () => {
  const doc = new FakeWord("1.9 (3H, d, 3J1,2 = 7.3 Hz, CH)");
  doc.install();
  const at = doc.toPlain().indexOf("3J");
  doc.chars[at]!.font.superscript = true;
  doc.chars[at + 1]!.font.italic = true;
  for (const i of [2, 3, 4])
    doc.chars[at + i]!.font.subscript = true;
  const original = doc.toString();

  await word.formatNmr();
  assert.equal(doc.toString(), "1.9\t3H\td\t<sup>3</sup><i>J</i><sub>1,2</sub> = 7.3 Hz\tCH");

  await word.formatNmr();
  assert.equal(doc.toString(), original);
});

test("Word: coupling constants with names are formatted", async () => {
  const doc = new FakeWord("7.6 (1H, dd, J1 = J2 = 7.7 Hz), 7.3 (1H, dt, J6,7 = 3.5 Hz, J < 1.0 Hz)");
  doc.install();
  await word.formatNmr();
  assert.equal(doc.toString(), "7.6\t1H\tdd\t<i>J1</i> = <i>J2</i> = 7.7 Hz\t\n7.3\t1H\tdt\t<i>J</i><sub>6,7</sub> = 3.5 Hz, <i>J</i> < 1.0 Hz\t");
  await word.formatNmr();
  assert.equal(doc.toString(), "7.6 (1H, dd, <i>J1</i> = <i>J2</i> = 7.7 Hz), 7.3 (1H, dt, <i>J</i><sub>6,7</sub> = 3.5 Hz, <i>J</i> < 1.0 Hz)");
});

test("Word: the NMR format is saved in the document", async () => {
  const doc = new FakeWord("1.4\t1H\td\t7");
  doc.install();
  assert.equal(await word.getNmrFormat(), NMR_FORMATS.IPJC);
  await word.setNmrFormat(NMR_FORMATS.PlainPJIC);
  assert.equal(doc.properties.get("NMR Format"), "d, J = 7.3 Hz, 1H");
  await word.formatNmr();
  assert.equal(doc.toString(), "1.4 (d, J = 7 Hz, 1H)");
});

test("Word: messages, without changing the document", async () => {
  const doc = new FakeWord("hello");
  doc.install();
  await rejects(word.format(FEATURES.chemFormula), "nothingFound");
  await rejects(word.formatNmr(), "nmrNotRecognized");
  doc.select(0, 0);
  await rejects(word.format(FEATURES.chemFormula), "noSelection");
  assert.equal(doc.toString(), "hello");
});

test("PowerPoint", async () => {
  // The same text model works, with positions instead of searches.
  const doc = new FakeWord("t-BuOH, H2O, HC#CH");
  doc.install();
  installPowerPoint(doc);
  await powerpoint.format(FEATURES.chemFormula);
  assert.equal(doc.toString(), "<i>t</i>-BuOH, H<sub>2</sub>O, HC≡CH");
  await powerpoint.format(CHARACTERS.chemFormula);
  assert.equal(doc.toString(), "<i>t</i>-BuOH, H₂O, HC≡CH");
  await powerpoint.format(SURROGATE_PAIRS.styleAsChar);
  await powerpoint.format(SURROGATE_PAIRS.styleAsChar);
  assert.equal(doc.toString(), "𝑡-BuOH, H₂O, HC≡CH");
});

test("Excel: cells", async () => {
  const values: unknown[][] = [["CH3OH", 12], ["=A1", "R¹"]];
  const formulas = [["CH3OH", 12], ["=A1&\"\"", "R¹"]];
  const writes: string[] = [];
  const used = {
    load() {}, isNullObject: false, values, formulas,
    getCell: (r: number, c: number) => ({ set values(v: string[][]) { writes.push(`${r},${c}:${v[0]![0]}`); } }),
  };
  const areas = { load() {}, items: [{ getUsedRangeOrNullObject: () => used }] };
  Object.assign(globalThis, {
    Office: { context: { requirements: { isSetSupported: () => false } } },
    Excel: { run: (f: (c: unknown) => unknown) => f({ sync: async () => {}, workbook: { getSelectedRanges: () => ({ areas }) } }) },
  });
  await excel.format(FEATURES.subDigits);
  assert.deepEqual(writes, ["0,0:CH₃OH", "1,1:'R1"]);
  await rejects(excel.format(FEATURES.chemName), "nothingFound");

  const format = async (text: string, feature: keyof typeof FEATURES, sansSerif = false) => {
    values.splice(0, 2, [text]);
    formulas.splice(0, 2, [text]);
    writes.length = 0;
    await excel.format(FEATURES[feature], sansSerif);
    return writes.join();
  };
  // Italic and bold become characters, whose number of code units is different.
  assert.equal(await format("t-BuOH and t-BuOH", "chemFormula"), "0,0:𝑡-BuOH and 𝑡-BuOH");
  assert.equal(await format("t-BuOH", "chemFormula", true), "0,0:𝘵-BuOH");
  // The style of characters that were made before can be changed.
  assert.equal(await format("𝑡-BuOH", "chemFormula", true), "0,0:𝘵-BuOH");
  await rejects(format("𝑡-BuOH", "chemFormula"), "nothingFound");
  // Unicode has no italic digits and periods, which is not reported when the rest was formatted.
  assert.equal(await format("J. Am. Chem. Soc. 2020, 142, 1234", "citation"), "0,0:𝐽. 𝐴𝑚. 𝐶ℎ𝑒𝑚. 𝑆𝑜𝑐. 𝟐𝟎𝟐𝟎, 142, 1234");
  // A missing subscript is reported, after the rest was formatted.
  await rejects(format("[a]D20 +25.5", "opticalRotation"), "cellFormatting");
  assert.match(writes.join(), /²⁰/);
});

test("Excel: bold and italic in shapes are formatting, or characters with the setting", async () => {
  const run = async (original: string, feature: keyof typeof FEATURES, mathInShapes: boolean) => {
    const chars = original.split("").map(char => ({ char, italic: false, bold: false }));
    const range = {
      load() {}, text: original,
      getSubstring: (start: number, length: number) => ({
        font: {
          set italic(value: boolean) { chars.slice(start, start + length).forEach(c => { c.italic = value; }); },
          set bold(value: boolean) { chars.slice(start, start + length).forEach(c => { c.bold = value; }); },
        },
        set text(value: string) { chars.splice(start, length, ...value.split("").map(char => ({ ...chars[start]!, char }))); },
      }),
    };
    const shape = { load() {}, isNullObject: false, textFrame: { textRange: range } };
    Object.assign(globalThis, {
      Office: { context: { requirements: { isSetSupported: () => true } } },
      Excel: { run: (f: (c: unknown) => unknown) => f({ sync: async () => {}, workbook: { getActiveShapeOrNullObject: () => shape } }) },
    });
    await excel.format(FEATURES[feature], false, mathInShapes);
    const marked = (kind: "italic" | "bold") => chars.filter(c => c[kind]).map(c => c.char).join("");
    return [chars.map(c => c.char).join(""), marked("italic"), marked("bold")];
  };
  assert.deepEqual(await run("t-BuOH, t-BuLi, CH3OH", "chemFormula", false), ["t-BuOH, t-BuLi, CH₃OH", "tt", ""]);
  assert.deepEqual(await run("t-BuOH, t-BuLi, CH3OH", "chemFormula", true), ["𝑡-BuOH, 𝑡-BuLi, CH₃OH", "", ""]);
  // What has no character is still formatted.
  assert.deepEqual(await run("Org. Lett. 2020, 22, 1234", "citation", true), ["𝑂𝑟𝑔. 𝐿𝑒𝑡𝑡. 𝟐𝟎𝟐𝟎, 22, 1234", ". .22", ""]);
  await rejects(run("water", "chemFormula", true), "nothingFound");
});
