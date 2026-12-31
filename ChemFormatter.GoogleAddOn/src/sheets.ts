import type { Analyzer, Command } from "../../ChemFormatter.WebAddIn/src/core/commands.ts";
import { formatWithUnicode } from "../../ChemFormatter.WebAddIn/src/core/unicode.ts";

type Range = GoogleAppsScript.Spreadsheet.Range;
type RichText = GoogleAppsScript.Spreadsheet.RichTextValue;

/** The font size of new spreadsheets, for text whose size cannot be read. */
const DEFAULT_FONT_SIZE = 10;

interface Cell { range: Range; row: number; column: number; richText: RichText; content: string }

/**
 * Formats the text in the selected cells. Apps Script cannot make a part of a cell subscript or
 * superscript, so those become Unicode characters. Italic, bold, and font size are applied.
 */
export function format(analyze: Analyzer): "done" | "noCells" | "nothingFound" | "missingCharacters" {
  const cells = selectedCells();
  if (cells.length === 0)
    return "noCells";

  // Everything is analyzed before the sheet is changed.
  const work = cells.map(cell => {
    const { text, rest } = formatWithUnicode(cell.content, analyze);
    const styles = rest.filter(isStyle);
    return { cell, text, styles, missing: styles.length < rest.length };
  });
  const changes = work.filter(({ cell, text, styles }) => text !== cell.content || styles.length > 0);
  for (const { cell, text, styles } of changes)
    cell.range.getCell(cell.row + 1, cell.column + 1).setRichTextValue(build(cell, text, styles));
  if (work.some(({ missing }) => missing))
    return "missingCharacters";
  return changes.length > 0 ? "done" : "nothingFound";
}

const isStyle = ({ kind }: Command) => kind === "italic" || kind === "bold" || kind === "smallCaps";

/** Numbers, dates, and formulas are left alone. */
function selectedCells(): Cell[] {
  const sheet = SpreadsheetApp.getActiveSheet();
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();
  const seen = new Set<string>();
  const cells: Cell[] = [];
  for (const selected of (sheet.getActiveRangeList()?.getRanges() ?? [])) {
    // Whole columns may be selected.
    const top = selected.getRow();
    const left = selected.getColumn();
    const rows = Math.min(selected.getLastRow(), lastRow) - top + 1;
    const columns = Math.min(selected.getLastColumn(), lastColumn) - left + 1;
    if (rows < 1 || columns < 1)
      continue;
    const range = sheet.getRange(top, left, rows, columns);
    const formulas = range.getFormulas();
    const richTexts = range.getRichTextValues();
    range.getValues().forEach((values, row) => values.forEach((value: unknown, column) => {
      const richText = richTexts[row]![column];
      if (typeof value !== "string" || value.trim() === "" || formulas[row]![column] || !richText || richText.getText() !== value)
        return;
      // Selected ranges can overlap.
      const key = `${top + row},${left + column}`;
      if (!seen.has(key))
        cells.push({ range, row, column, richText, content: value });
      seen.add(key);
    }));
  }
  return cells;
}

function build({ range, row, column, richText, content }: Cell, text: string, styles: Command[]): RichText {
  const builder = richText.copy();
  if (text !== content) {
    // This clears the formatting, which is put back. The new text has the same length.
    builder.setText(text);
    for (const run of richText.getRuns()) {
      const start = run.getStartIndex();
      const end = run.getEndIndex();
      if (start >= end)
        continue;
      const link = run.getLinkUrl();
      // Before the style, because a link changes the color and the underline.
      if (link)
        builder.setLinkUrl(start, end, link);
      builder.setTextStyle(start, end, run.getTextStyle());
    }
  }
  for (const { kind, start, length } of styles) {
    const style = SpreadsheetApp.newTextStyle();
    if (kind === "italic")
      style.setItalic(true);
    else if (kind === "bold")
      style.setBold(true);
    else {
      // There are no small capitals. The same as in PowerPoint, but the size has to be an integer.
      const size = richText.getTextStyle(start, start + length).getFontSize()
        ?? range.getCell(row + 1, column + 1).getFontSize() ?? DEFAULT_FONT_SIZE;
      style.setFontSize(Math.max(1, Math.round(size * 0.8)));
    }
    builder.setTextStyle(start, start + length, style.build());
  }
  return builder.build();
}
