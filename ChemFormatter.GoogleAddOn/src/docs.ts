import type { Analyzer, Command } from "../../ChemFormatter.WebAddIn/src/core/commands.ts";

type Text = GoogleAppsScript.Document.Text;
type Element = GoogleAppsScript.Document.Element;

/** A part of a text element. Positions of commands count from start. */
interface Part { text: Text; start: number; content: string }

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

function selectedParts(): Part[] {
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

function apply({ text, start: offset }: Part, command: Command): void {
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
      // Apps Script has no small capitals. The same as in PowerPoint.
      text.setFontSize(start, end, fontSizeAt(text, start) * 0.8);
      break;
    case "subscript":
      text.setTextAlignment(start, end, DocumentApp.TextAlignment.SUBSCRIPT);
      break;
    case "superscript":
      text.setTextAlignment(start, end, DocumentApp.TextAlignment.SUPERSCRIPT);
      break;
    case "replace": {
      const attributes = text.getAttributes(start);
      const alignment = text.getTextAlignment(start);
      // Inserted first, because a text element must not become empty.
      text.insertText(end + 1, command.text);
      text.deleteText(start, end);
      const newEnd = start + command.text.length - 1;
      text.setAttributes(start, newEnd, attributes);
      if (alignment)
        text.setTextAlignment(start, newEnd, alignment);
      break;
    }
    default:
      throw new Error(`Not supported in Google Docs yet: ${command.kind}`);
  }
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
