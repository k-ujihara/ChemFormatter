import { nextScript } from "../../ChemFormatter.WebAddIn/src/core/commands.ts";
import type { Analyzer, Command, Script } from "../../ChemFormatter.WebAddIn/src/core/commands.ts";
import { style, toMathCharacter, unstyle } from "../../ChemFormatter.WebAddIn/src/core/scripts.ts";

export type Text = GoogleAppsScript.Document.Text;
type Element = GoogleAppsScript.Document.Element;

/** A part of a text element. Positions of commands count from start. */
export interface Part { text: Text; start: number; content: string }

/** The formatting of a character. */
export interface Style { attributes: object; alignment: GoogleAppsScript.Document.TextAlignment | null }

/** The font size of new documents, for text whose size cannot be read. */
const DEFAULT_FONT_SIZE = 11;

/** Formats the selection. Each text element, which is normally a paragraph, is analyzed separately. */
export function format(analyze: Analyzer): "done" | "noSelection" | "nothingFound" {
  const parts = selectedParts();
  if (parts.every(part => part.content.trim() === ""))
    return "noSelection";

  // Everything is analyzed before the document is changed.
  const work = parts.map(part => ({ part, commands: analyze(part.content) }));
  if (work.every(({ commands }) => commands.length === 0))
    return "nothingFound";
  for (const { part, commands } of work)
    for (const command of commands)
      apply(part, command);
  return "done";
}

export function selectedParts(): Part[] {
  const selection = DocumentApp.getActiveDocument().getSelection();
  if (!selection)
    return [];
  return selection.getRangeElements().flatMap(range => {
    const element = range.getElement();
    if (!range.isPartial())
      return textsIn(element).map(text => ({ text, start: 0, content: text.getText() }));
    const text = element.asText();
    const start = range.getStartOffset();
    return [{ text, start, content: text.getText().slice(start, range.getEndOffsetInclusive() + 1) }];
  });
}

/** Text elements are looked for one by one, so that images between them do not shift positions. */
function textsIn(element: Element): Text[] {
  if (element.getType() === DocumentApp.ElementType.TEXT)
    return [element.asText()];
  // Elements such as images have no children.
  const container = element as unknown as Partial<GoogleAppsScript.Document.ContainerElement>;
  if (!container.getNumChildren || !container.getChild)
    return [];
  const texts: Text[] = [];
  for (let i = 0; i < container.getNumChildren(); i++)
    texts.push(...textsIn(container.getChild(i)));
  return texts;
}

function apply({ text, start: offset, content }: Part, command: Command): void {
  const start = offset + command.start;
  const end = start + command.length - 1; // inclusive
  switch (command.kind) {
    case "italic":
      text.setItalic(start, end, true);
      break;
    case "bold":
      text.setBold(start, end, true);
      break;
    case "smallCaps":
      reduceSize(text, start, end);
      break;
    case "subscript":
    case "superscript":
      setScript(text, start, end, command.kind);
      break;
    case "changeScript":
      setScript(text, start, end, nextScript(scriptAt(text, start)));
      break;
    case "replace":
      replace(text, start, end, command.text);
      break;
    case "character":
      replace(text, start, end, command.text);
      setScript(text, start, start + command.text.length - 1, "normal");
      break;
    case "styleByChar": {
      const script = scriptAt(text, start);
      const plain = content[command.start]!;
      const char = script === "normal" ? undefined : style(plain, script, command.withSurrogatePairs);
      if (char !== undefined) {
        replace(text, start, end, char);
        setScript(text, start, start + char.length - 1, "normal");
      } else if (script === "normal" && command.withSurrogatePairs) {
        const math = toMathCharacter(plain, Boolean(text.isBold(start)), Boolean(text.isItalic(start)), command.sansSerif);
        if (!math)
          break;
        if (math.bold)
          text.setBold(start, end, false);
        if (math.italic)
          text.setItalic(start, end, false);
        replace(text, start, end, math.text);
      }
      break;
    }
    case "unstyleByChar": {
      const plain = unstyle(content.slice(command.start, command.start + command.length));
      replace(text, start, end, plain.char);
      if (plain.smallCaps)
        reduceSize(text, start, start);
      else if (!plain.math)
        setScript(text, start, start, plain.script);
      if (plain.math?.bold)
        text.setBold(start, start, true);
      if (plain.math?.italic)
        text.setItalic(start, start, true);
      break;
    }
  }
}

function scriptAt(text: Text, offset: number): Script {
  switch (text.getTextAlignment(offset)) {
    case DocumentApp.TextAlignment.SUBSCRIPT: return "subscript";
    case DocumentApp.TextAlignment.SUPERSCRIPT: return "superscript";
    default: return "normal";
  }
}

function setScript(text: Text, start: number, end: number, script: Script): void {
  const { NORMAL, SUBSCRIPT, SUPERSCRIPT } = DocumentApp.TextAlignment;
  text.setTextAlignment(start, end, { normal: NORMAL, subscript: SUBSCRIPT, superscript: SUPERSCRIPT }[script]);
}

/** Replaces characters, and keeps the formatting of the first one. */
function replace(text: Text, start: number, end: number, replacement: string): void {
  const style = copyStyle(text, start);
  // Inserted first, because a text element must not become empty.
  text.insertText(end + 1, replacement);
  text.deleteText(start, end);
  pasteStyle(text, start, start + replacement.length - 1, style);
}

export const copyStyle = (text: Text, offset: number): Style =>
  ({ attributes: text.getAttributes(offset), alignment: text.getTextAlignment(offset) });

export function pasteStyle(text: Text, start: number, end: number, { attributes, alignment }: Style): void {
  text.setAttributes(start, end, attributes);
  if (alignment)
    text.setTextAlignment(start, end, alignment);
}

/** Apps Script has no small capitals. The same as in PowerPoint. */
function reduceSize(text: Text, start: number, end: number): void {
  text.setFontSize(start, end, fontSizeAt(text, start) * 0.8);
}

function fontSizeAt(text: Text, offset: number): number {
  const own = text.getFontSize(offset) as number | null;
  if (own)
    return own;
  // The size comes from the style of the paragraph.
  const parent = text.getParent();
  const type = parent.getType();
  const heading = type === DocumentApp.ElementType.PARAGRAPH ? parent.asParagraph().getHeading()
    : type === DocumentApp.ElementType.LIST_ITEM ? parent.asListItem().getHeading()
    : DocumentApp.ParagraphHeading.NORMAL;
  const body = DocumentApp.getActiveDocument().getBody();
  const sizeOf = (h: GoogleAppsScript.Document.ParagraphHeading) =>
    (body.getHeadingAttributes(h) as Record<string, number | null>)[String(DocumentApp.Attribute.FONT_SIZE)];
  return sizeOf(heading) || sizeOf(DocumentApp.ParagraphHeading.NORMAL) || DEFAULT_FONT_SIZE;
}
