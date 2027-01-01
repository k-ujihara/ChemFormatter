import { convertNmr } from "../../ChemFormatter.WebAddIn/src/core/nmr.ts";
import type { CopyStyle, NmrConversion, NmrFormat } from "../../ChemFormatter.WebAddIn/src/core/nmr.ts";
import { normalize } from "../../ChemFormatter.WebAddIn/src/core/normalize.ts";
import { copyStyle, pasteStyle, selectedParts } from "./docs.ts";
import type { Part, Style, Text } from "./docs.ts";

type Paragraph = GoogleAppsScript.Document.Paragraph;
type Parent = GoogleAppsScript.Document.Body;

/** A selected paragraph. offset is the position of its selected part in the whole selection. */
interface Line extends Part { paragraph: Paragraph; index: number; offset: number }

/** Text to write, with the characters whose formatting differs from the rest. */
interface Content { text: string; italics: number[]; styles: { position: number; style: Style; added?: CopyStyle }[] }

export function formatNmr(nmrFormat: NmrFormat): "done" | "noSelection" | "nmrNotRecognized" {
  const parts = selectedParts();
  if (parts.every(part => part.content.trim() === ""))
    return "noSelection";
  const lines = toLines(parts);
  if (!lines)
    return "nmrNotRecognized";

  // Shift+Enter is "\r" in Google Docs.
  const selected = lines.map(line => line.content).join("\n").replace(/\r/g, "\n");
  const conversion = convertNmr(normalize(selected), nmrFormat);
  if (!conversion)
    return "nmrNotRecognized";

  const lineAt = (position: number) => lines.filter(line => line.offset <= position).pop()!;
  const first = lineAt(conversion.start);
  const last = lineAt(conversion.start + conversion.length - 1);
  if (conversion.to === "table" && first !== last)
    return "nmrNotRecognized";

  // Read before the document is changed.
  const base = copyStyle(first.text, first.start + conversion.start - first.offset);
  const contents = toContents(conversion, selected, position => {
    const line = lineAt(position);
    return copyStyle(line.text, line.start + position - line.offset);
  });
  if (conversion.to === "table")
    writeTable(first, conversion, contents, base);
  else
    writeText(lines, first, last, conversion, contents[0]!, base);
  return "done";
}

/** Returns undefined unless the parts are paragraphs that contain only text and follow one another. */
function toLines(parts: Part[]): Line[] | undefined {
  const lines: Line[] = [];
  let offset = 0;
  for (const part of parts) {
    const paragraph = part.text.getParent() as unknown as Paragraph;
    if (paragraph.getNumChildren() !== 1)
      return undefined;
    const index = paragraph.getParent().getChildIndex(paragraph);
    // In a table, each cell has its own paragraphs, which start from 0 again.
    const previous = lines[lines.length - 1];
    if (previous && index <= previous.index)
      return undefined;
    lines.push({ ...part, paragraph, index, offset });
    offset += part.content.length + 1;
  }
  return lines;
}

/** Splits the result into paragraphs. */
function toContents(conversion: NmrConversion, selected: string, styleAt: (position: number) => Style): Content[] {
  const contents: Content[] = [{ text: "", italics: [], styles: [] }];
  for (const segment of conversion.segments) {
    let current = contents[contents.length - 1]!;
    if ("copyFrom" in segment) {
      for (let i = 0; i < segment.length; i++) {
        current.styles.push({ position: current.text.length + i, style: styleAt(segment.copyFrom + i), added: segment.style });
      }
      current.text += selected.slice(segment.copyFrom, segment.copyFrom + segment.length);
      continue;
    }
    segment.text.split("\n").forEach((text, i) => {
      if (i > 0)
        contents.push(current = { text: "", italics: [], styles: [] });
      if (segment.italic)
        current.italics.push(current.text.length);
      current.text += text;
    });
  }
  return contents;
}

function insert(target: Text, at: number, { text, italics, styles }: Content, base: Style): void {
  target.insertText(at, text);
  const end = at + text.length - 1;
  pasteStyle(target, at, end, base);
  target.setBold(at, end, false);
  target.setItalic(at, end, false);
  target.setTextAlignment(at, end, DocumentApp.TextAlignment.NORMAL);
  for (const position of italics)
    target.setItalic(at + position, at + position, true);
  for (const { position, style, added } of styles) {
    pasteStyle(target, at + position, at + position, style);
    if (added === "italic")
      target.setItalic(at + position, at + position, true);
    else if (added)
      target.setTextAlignment(at + position, at + position, added === "subscript" ? DocumentApp.TextAlignment.SUBSCRIPT : DocumentApp.TextAlignment.SUPERSCRIPT);
  }
}

function writeText(lines: Line[], first: Line, last: Line, { start, length }: NmrConversion, content: Content, base: Style): void {
  // When the selection starts in the paragraph above, the text continues that paragraph.
  const above = lines[lines.indexOf(first) - 1];
  const continued = above && above.index === first.index - 1 ? above : undefined;
  const target = continued ?? first;
  const at = continued ? continued.text.getText().length : first.start + start - first.offset;
  insert(target.text, at, content, base);

  // From the end, so that nothing moves before it is deleted.
  for (const line of lines.slice(lines.indexOf(first), lines.indexOf(last) + 1).reverse()) {
    const shift = line === target ? content.text.length : 0;
    const from = line.start + Math.max(0, start - line.offset);
    const to = line.start + Math.min(line.content.length, start + length - line.offset);
    if (shift === 0 && from === 0 && to === line.text.getText().length)
      removeParagraph(line.paragraph);
    else
      line.text.deleteText(from + shift, to + shift - 1);
  }
  const doc = DocumentApp.getActiveDocument();
  doc.setSelection(doc.newRange().addElement(target.text, at, at + content.text.length - 1).build());
}

function writeTable(line: Line, { start, length }: NmrConversion, contents: Content[], base: Style): void {
  const { paragraph, text } = line;
  const parent = paragraph.getParent() as unknown as Parent;
  const from = line.start + start - line.offset;
  const to = from + length;
  const size = text.getText().length;

  // Copies of the paragraph keep its style, such as the indentation.
  let index = line.index;
  const addCopy = (edit: (copy: Text) => void) => {
    const inserted = insertCopy(parent, ++index, paragraph);
    edit(inserted.getChild(0).asText());
    return inserted;
  };
  const rows = contents.map(content => addCopy(copy => {
    insert(copy, 0, content, base);
    copy.deleteText(content.text.length, content.text.length + size - 1);
  }));
  // The text around the table gets its own paragraphs.
  if (to < size)
    addCopy(copy => copy.deleteText(0, to - 1));
  if (from > 0)
    text.deleteText(from, size - 1);
  else
    paragraph.removeFromParent();

  const doc = DocumentApp.getActiveDocument();
  doc.setSelection(doc.newRange().addElementsBetween(rows[0]!, rows[rows.length - 1]!).build());
}

function insertCopy(parent: Parent, index: number, paragraph: Paragraph): Paragraph {
  const copy = paragraph.copy();
  return copy.getType() === DocumentApp.ElementType.LIST_ITEM
    ? parent.insertListItem(index, copy as unknown as GoogleAppsScript.Document.ListItem) as unknown as Paragraph
    : parent.insertParagraph(index, copy);
}

/** Google Docs does not allow the last paragraph to be removed, so it is left empty. */
function removeParagraph(paragraph: Paragraph): void {
  if (paragraph.getNextSibling())
    paragraph.removeFromParent();
  else
    paragraph.clear();
}
