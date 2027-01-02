import assert from "node:assert/strict";
import { test } from "node:test";
import { NMR_FORMATS } from "../../ChemFormatter.WebAddIn/src/core/nmr.ts";
import { formatNmr } from "../src/nmr.ts";
import { FakeContainer, FakeText, body, install, partial, whole } from "./fake-docs.ts";

const textOf = (doc: FakeContainer, line: number) => (doc.children[line] as FakeContainer).children[0] as FakeText;
const run = () => formatNmr(NMR_FORMATS.IPJC);

test("text to a table and back keeps comments and surrounding text", () => {
  const doc = body("NMR δ 1.4 (1H, s), 1.9 (3H, d, J = 7.3 Hz, CH3). End\nnext");
  const text = textOf(doc, 0);
  const line = text.getText();
  text.setTextAlignment(line.indexOf("CH3") + 2, line.indexOf("CH3") + 2, "SUBSCRIPT");
  text.setItalic(line.indexOf("J"), line.indexOf("J"), true);
  text.setFontSize(0, line.length - 1, 14);

  install([partial(text, line.indexOf("δ"), line.indexOf(". End") - 1)]);
  assert.equal(run(), "done");
  assert.equal(String(doc), "NMR δ \n1.4\t1H\ts\t\t\n1.9\t3H\td\t7.3\tCH<sub>3</sub>\n. End\nnext");
  assert.ok(textOf(doc, 2).chars.every(c => c.size === 14));

  // The new table is selected, so the button converts it back.
  assert.equal(run(), "done");
  assert.equal(String(doc), "NMR δ \n1.4 (1H, s), 1.9 (3H, d, <i>J</i> = 7.3 Hz, CH<sub>3</sub>)\n. End\nnext");
  assert.ok(textOf(doc, 1).chars.every(c => c.size === 14));
});

test("coupling constants with names are formatted", () => {
  const doc = body("7.6 (1H, dd, J1 = J2 = 7.7 Hz), 7.3 (1H, d, 3J6,7 = 3.5 Hz)\nnext");
  const text = textOf(doc, 0);
  install([partial(text, 0, text.getText().length - 1)]);
  assert.equal(run(), "done");
  assert.equal(String(doc), "7.6\t1H\tdd\t<i>J1</i> = <i>J2</i> = 7.7 Hz\t\n7.3\t1H\td\t<sup>3</sup><i>J</i><sub>6,7</sub> = 3.5 Hz\t\nnext");
  assert.equal(run(), "done");
  assert.equal(String(doc), "7.6 (1H, dd, <i>J1</i> = <i>J2</i> = 7.7 Hz), 7.3 (1H, d, <sup>3</sup><i>J</i><sub>6,7</sub> = 3.5 Hz)\nnext");
});

test("a table continues the paragraph above when the selection starts there", () => {
  const doc = body("NMR δ \n1.4\t1H\n1.9\t3H\nnext");
  install([partial(textOf(doc, 0), 4, 5), whole(doc.children[1]), whole(doc.children[2])]);
  assert.equal(run(), "done");
  assert.equal(String(doc), "NMR δ 1.4 (1H), 1.9 (3H)\nnext");
});

test("a whole paragraph, also in a list", () => {
  for (const type of ["PARAGRAPH", "LIST_ITEM"]) {
    const doc = body("1.4 (1H, s), 1.9 (3H, t)", type);
    install([whole(doc.children[0])]);
    assert.equal(run(), "done");
    assert.equal(String(doc), "1.4\t1H\ts\t\t\n1.9\t3H\tt\t\t");
    // The last paragraph of a document cannot be removed.
    assert.equal(run(), "done");
    assert.equal(String(doc), "1.4 (1H, s), 1.9 (3H, t)\n");
  }
});

test("lines separated by Shift+Enter in one paragraph", () => {
  const doc = body("1.4\t1H\r1.9\t3H");
  install([whole(doc.children[0])]);
  assert.equal(run(), "done");
  assert.equal(String(doc), "1.4 (1H), 1.9 (3H)");
});

test("typed text is plain, also when the original is bold", () => {
  const doc = body("1.4\t1H\td\t7");
  textOf(doc, 0).setBold(0, 7, true);
  install([whole(doc.children[0])]);
  run();
  assert.equal(String(doc), "1.4 (1H, d, <i>J</i> = 7 Hz)");
});

test("messages, without changing the document", () => {
  install(null);
  assert.equal(run(), "noSelection");
  const doc = body("hello");
  install([whole(doc.children[0])]);
  assert.equal(run(), "nmrNotRecognized");
  assert.equal(String(doc), "hello");

  // Cells of a table are not lines.
  const cells = [body("1.4"), body("1.9")];
  install(cells.map(cell => whole(cell.children[0])));
  assert.equal(run(), "nmrNotRecognized");
  assert.deepEqual(cells.map(String), ["1.4", "1.9"]);
});
