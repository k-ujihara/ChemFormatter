import type { Analyzer } from "../core/commands.ts";
import { formatWithUnicode } from "../core/unicode.ts";
import { UserMessage } from "../errors.ts";

/**
 * Excel add-ins cannot format a part of the text in a cell, so subscripts and superscripts become
 * Unicode characters. Text in a shape can be italic or bold, but not subscript or superscript.
 */
export async function format(analyze: Analyzer): Promise<void> {
  await Excel.run(async context => {
    if (Office.context.requirements.isSetSupported("ExcelApi", "1.19")) {
      const shape = context.workbook.getActiveShapeOrNullObject();
      shape.load("isNullObject");
      await context.sync();
      if (!shape.isNullObject)
        return await formatShape(context, shape, analyze);
    }
    await formatCells(context, analyze);
  });
}

async function formatShape(context: Excel.RequestContext, shape: Excel.Shape, analyze: Analyzer) {
  const range = shape.textFrame.textRange;
  range.load("text,font/size");
  await context.sync();
  const { text, rest } = formatWithUnicode(range.text, analyze);

  let changed = false;
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== range.text[i]) {
      range.getSubstring(i, 1).text = text[i]!;
      changed = true;
    }
  }
  let skipped = false;
  for (const { kind, start, length } of rest) {
    const font = range.getSubstring(start, length).font;
    if (kind === "italic")
      font.italic = true;
    else if (kind === "bold")
      font.bold = true;
    else if (kind === "smallCaps" && range.font.size)
      font.size = range.font.size * 0.8;
    else {
      skipped = true;
      continue;
    }
    changed = true;
  }
  await context.sync();
  report(changed, skipped);
}

async function formatCells(context: Excel.RequestContext, analyze: Analyzer) {
  const areas = context.workbook.getSelectedRanges().areas;
  areas.load("items");
  await context.sync();
  // Whole columns may be selected.
  const ranges = areas.items.map(area => {
    const used = area.getUsedRangeOrNullObject(true);
    used.load("isNullObject,values,formulas");
    return used;
  });
  await context.sync();

  let changed = false;
  let skipped = false;
  for (const range of ranges) {
    if (range.isNullObject)
      continue;
    range.values.forEach((row, r) => row.forEach((value, c) => {
      // Numbers, dates, and formulas are left alone.
      if (typeof value !== "string" || value === "" || value !== range.formulas[r]![c])
        return;
      const { text, rest } = formatWithUnicode(value, analyze);
      skipped ||= rest.length > 0;
      if (text !== value) {
        range.getCell(r, c).values = [[asText(text)]];
        changed = true;
      }
    }));
  }
  await context.sync();
  report(changed, skipped);
}

/** Keeps Excel from reading the text as a formula, or, when it is plain ASCII such as "Mar1", as a date. */
export const asText = (text: string) => /^[=+\-@']|^[\x20-\x7e]*$/.test(text) ? `'${text}` : text;

function report(changed: boolean, skipped: boolean) {
  if (skipped)
    throw new UserMessage("cellFormatting");
  if (!changed)
    throw new UserMessage("nothingFound");
}
