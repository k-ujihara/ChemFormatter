import { nextScript } from "../../ChemFormatter.WebAddIn/src/core/commands.ts";
import type { Analyzer, Command, Script } from "../../ChemFormatter.WebAddIn/src/core/commands.ts";
import { style, toMathCharacter, unstyle } from "../../ChemFormatter.WebAddIn/src/core/scripts.ts";

type TextRange = GoogleAppsScript.Slides.TextRange;
type PageElement = GoogleAppsScript.Slides.PageElement;

/** A paragraph. Positions of commands count from start, which counts from the start of the range. */
interface Part { range: TextRange; start: number; content: string }

/** Formats the selected text, cells, or shapes. Each paragraph is analyzed separately. */
export function format(analyze: Analyzer): "done" | "noSelection" | "nothingFound" {
  const parts = selectedRanges().flatMap(paragraphsIn);
  if (parts.every(part => part.content.trim() === ""))
    return "noSelection";

  // Everything is analyzed before the presentation is changed.
  const work = parts.map(part => ({ part, commands: analyze(part.content) }));
  if (work.every(({ commands }) => commands.length === 0))
    return "nothingFound";
  // From the end, because a replacement can be longer than the original, which moves the paragraphs after it.
  for (const { part, commands } of work.reverse())
    for (const command of commands)
      apply(part, command);
  return "done";
}

function selectedRanges(): TextRange[] {
  const selection = SlidesApp.getActivePresentation().getSelection() as GoogleAppsScript.Slides.Selection | null;
  // A cursor in a shape also selects the shape, so the type decides. Selected slides are not formatted.
  switch (selection?.getSelectionType()) {
    case SlidesApp.SelectionType.TEXT:
      return [selection!.getTextRange()];
    case SlidesApp.SelectionType.TABLE_CELL:
      return selection!.getTableCellRange().getTableCells().flatMap(textOf);
    case SlidesApp.SelectionType.PAGE_ELEMENT:
      return selection!.getPageElementRange().getPageElements().flatMap(textsIn);
    default:
      return [];
  }
}

function textsIn(element: PageElement): TextRange[] {
  switch (element.getPageElementType()) {
    case SlidesApp.PageElementType.SHAPE:
      return [element.asShape().getText()];
    case SlidesApp.PageElementType.GROUP:
      return element.asGroup().getChildren().flatMap(textsIn);
    case SlidesApp.PageElementType.TABLE: {
      const table = element.asTable();
      const ranges: TextRange[] = [];
      for (let row = 0; row < table.getNumRows(); row++)
        for (let column = 0; column < table.getNumColumns(); column++)
          ranges.push(...textOf(table.getCell(row, column)));
      return ranges;
    }
    default:
      return [];
  }
}

/** Merged cells other than the first one have no text. */
function textOf(cell: GoogleAppsScript.Slides.TableCell): TextRange[] {
  const range = cell.getText() as TextRange | null;
  return range ? [range] : [];
}

function paragraphsIn(range: TextRange): Part[] {
  let start = 0;
  return range.asString().split("\n").map(content => {
    const part = { range, start, content };
    start += content.length + 1;
    return part;
  });
}

function apply({ range, start: offset, content }: Part, command: Command): void {
  const start = offset + command.start;
  const text = range.getRange(start, start + command.length);
  switch (command.kind) {
    case "italic":
      text.getTextStyle().setItalic(true);
      break;
    case "bold":
      text.getTextStyle().setBold(true);
      break;
    case "smallCaps":
      reduceSize(text);
      break;
    case "subscript":
    case "superscript":
      setScript(text, command.kind);
      break;
    case "changeScript":
      // The first character decides, because the style of mixed text cannot be read.
      setScript(text, nextScript(scriptOf(range.getRange(start, start + 1))));
      break;
    case "replace":
      // Keeps the formatting of the first character.
      text.setText(command.text);
      break;
    case "character":
      setScript(text, "normal");
      text.setText(command.text);
      break;
    case "styleByChar": {
      const script = scriptOf(text);
      const plain = content[command.start]!;
      const char = script === "normal" ? undefined : style(plain, script, command.withSurrogatePairs);
      if (char !== undefined) {
        setScript(text, "normal");
        text.setText(char);
      } else if (script === "normal" && command.withSurrogatePairs) {
        const textStyle = text.getTextStyle();
        const math = toMathCharacter(plain, Boolean(textStyle.isBold()), Boolean(textStyle.isItalic()), command.sansSerif);
        if (!math)
          break;
        if (math.bold)
          textStyle.setBold(false);
        if (math.italic)
          textStyle.setItalic(false);
        text.setText(math.text);
      }
      break;
    }
    case "unstyleByChar": {
      const plain = unstyle(content.slice(command.start, command.start + command.length));
      if (plain.smallCaps)
        reduceSize(text);
      else if (!plain.math)
        setScript(text, plain.script);
      if (plain.math?.bold)
        text.getTextStyle().setBold(true);
      if (plain.math?.italic)
        text.getTextStyle().setItalic(true);
      text.setText(plain.char);
      break;
    }
  }
}

/** Small capitals do not change letters that are already capitals. The same as in PowerPoint. */
function reduceSize(text: TextRange): void {
  const size = text.getTextStyle().getFontSize() as number | null;
  if (size)
    text.getTextStyle().setFontSize(size * 0.8);
}

function scriptOf(text: TextRange): Script {
  switch (text.getTextStyle().getBaselineOffset()) {
    case SlidesApp.TextBaselineOffset.SUBSCRIPT: return "subscript";
    case SlidesApp.TextBaselineOffset.SUPERSCRIPT: return "superscript";
    default: return "normal";
  }
}

function setScript(text: TextRange, script: Script): void {
  const { NONE, SUBSCRIPT, SUPERSCRIPT } = SlidesApp.TextBaselineOffset;
  text.getTextStyle().setBaselineOffset({ normal: NONE, subscript: SUBSCRIPT, superscript: SUPERSCRIPT }[script]);
}
