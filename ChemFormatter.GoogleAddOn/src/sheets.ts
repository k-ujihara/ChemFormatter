import type { Analyzer, Command } from "../../ChemFormatter.WebAddIn/src/core/commands.ts";

type Range = GoogleAppsScript.Spreadsheet.Range;
type RichText = GoogleAppsScript.Spreadsheet.RichTextValue;

interface Cell { range: Range; row: number; column: number; richText: RichText; content: string }

/**
 * Formats the text in the selected cells. Apps Script cannot make a part of a cell subscript
 * or superscript, so the analyzer has to give Unicode characters for those (featuresWithCharacters). Italic and bold are applied.
 */
export function format(analyze: Analyzer): "done" | "noCells" | "nothingFound" | "missingCharacters" {
  const cells = selectedCells();
  if (cells.length === 0)
    return "noCells";

  // Everything is analyzed before the sheet is changed.
  const work = cells.map(cell => {
    const commands = analyze(cell.content);
    const replacements = commands.filter(isReplacement);
    const styles = commands.filter(isStyle);
    return { cell, replacements, styles, missing: replacements.length + styles.length < commands.length };
  });
  const changes = work.filter(({ replacements, styles }) => replacements.length > 0 || styles.length > 0);
  for (const { cell, replacements, styles } of changes)
    cell.range.getCell(cell.row + 1, cell.column + 1).setRichTextValue(build(cell, replacements, styles));
  if (work.some(({ missing }) => missing))
    return "missingCharacters";
  return changes.length > 0 ? "done" : "nothingFound";
}

type Replacement = Command & { kind: "replace" | "character" };
const isReplacement = (command: Command): command is Replacement => command.kind === "replace" || command.kind === "character";
const isStyle = ({ kind }: Command) => kind === "italic" || kind === "bold";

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

function build({ richText, content }: Cell, replacements: Replacement[], styles: Command[]): RichText {
  const builder = richText.copy();
  // What each code unit becomes. A character such as 𝑡 has two code units, which moves the text after it.
  const units = content.split("");
  for (const { start, length, text } of replacements)
    for (let i = 0; i < length; i++)
      units[start + i] = i < length - 1 ? text.charAt(i) : text.slice(i);
  const positions = [0];
  for (const unit of units)
    positions.push(positions[positions.length - 1]! + unit.length);
  const text = units.join("");
  if (text !== content) {
    // This clears the formatting, which is put back.
    builder.setText(text);
    for (const run of richText.getRuns()) {
      const start = positions[run.getStartIndex()]!;
      const end = positions[run.getEndIndex()]!;
      if (start >= end)
        continue;
      const link = run.getLinkUrl();
      // Before the style, because a link changes the color and the underline.
      if (link)
        builder.setLinkUrl(start, end, link);
      builder.setTextStyle(start, end, run.getTextStyle());
    }
  }
  const setStyle = ({ start, length }: Command, kind: "bold" | "italic", value: boolean) => {
    const style = SpreadsheetApp.newTextStyle();
    if (kind === "italic")
      style.setItalic(value);
    else
      style.setBold(value);
    builder.setTextStyle(positions[start]!, positions[start + length]!, style.build());
  };
  for (const command of styles)
    setStyle(command, command.kind as "bold" | "italic", true);
  for (const command of replacements) {
    // The character has the style in itself.
    if (command.kind === "character" && command.math?.bold)
      setStyle(command, "bold", false);
    if (command.kind === "character" && command.math?.italic)
      setStyle(command, "italic", false);
  }
  return builder.build();
}
