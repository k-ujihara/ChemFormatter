import type { Analyzer } from "../core/commands.ts";
import { formatWithAllCharacters, withAllCharacters, withCharacters } from "../core/unicode.ts";
import { UserMessage } from "../errors.ts";

/**
 * Excel add-ins cannot format a part of the text in a cell, so subscripts, superscripts, small capitals, italic, and bold
 * become Unicode characters. Text in a shape can be italic or bold, but not subscript or superscript. With mathInShapes,
 * italic and bold become characters there too.
 */
export async function format(analyze: Analyzer, sansSerif = false, mathInShapes = false): Promise<void> {
  await Excel.run(async context => {
    if (Office.context.requirements.isSetSupported("ExcelApi", "1.19")) {
      const shape = context.workbook.getActiveShapeOrNullObject();
      shape.load("isNullObject");
      await context.sync();
      if (!shape.isNullObject)
        return await formatShape(context, shape, mathInShapes ? withAllCharacters(analyze, sansSerif) : withCharacters(analyze, true));
    }
    await formatCells(context, analyze, sansSerif);
  });
}

async function formatShape(context: Excel.RequestContext, shape: Excel.Shape, analyze: Analyzer) {
  const range = shape.textFrame.textRange;
  range.load("text");
  await context.sync();

  let changed = false;
  let skipped = false;
  // Replacements that change the length come last and from the end, so the other positions stay valid.
  for (const command of analyze(range.text)) {
    const { kind, start, length } = command;
    if (kind === "italic" || kind === "bold") {
      range.getSubstring(start, length).font[kind] = true;
    } else if (kind === "replace") {
      // One at a time, so that each character keeps its formatting.
      for (let i = 0; i < length; i++) {
        if (command.text[i] === range.text[start + i])
          continue;
        range.getSubstring(start + i, 1).text = command.text[i]!;
        changed = true;
      }
      continue;
    } else if (kind === "character") {
      const part = range.getSubstring(start, length);
      // The character has the style in itself.
      if (command.math?.bold)
        part.font.bold = false;
      if (command.math?.italic)
        part.font.italic = false;
      part.text = command.text;
    } else {
      skipped = true;
      continue;
    }
    changed = true;
  }
  await context.sync();
  report(changed, skipped);
}

async function formatCells(context: Excel.RequestContext, analyze: Analyzer, sansSerif: boolean) {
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
  let hasPlain = false;
  for (const range of ranges) {
    if (range.isNullObject)
      continue;
    range.values.forEach((row, r) => row.forEach((value, c) => {
      // Numbers, dates, and formulas are left alone.
      if (typeof value !== "string" || value === "" || value !== range.formulas[r]![c])
        return;
      const { text, rest } = formatWithAllCharacters(value, analyze, sansSerif);
      for (const { kind, start, length } of rest) {
        // Unicode has no italic digits or bold and italic punctuation. Almost every citation has some, so that alone is not reported.
        if (kind !== "italic" && kind !== "bold")
          skipped = true;
        else if (/[\p{L}\p{N}]/u.test(value.slice(start, start + length)))
          hasPlain = true;
      }
      if (text !== value) {
        range.getCell(r, c).values = [[asText(text)]];
        changed = true;
      }
    }));
  }
  await context.sync();
  report(changed, skipped || (hasPlain && !changed));
}

/** Keeps Excel from reading the text as a formula, or, when it is plain ASCII such as "Mar1", as a date. */
export const asText = (text: string) => /^[=+\-@']|^[\x20-\x7e]*$/.test(text) ? `'${text}` : text;

function report(changed: boolean, skipped: boolean) {
  if (skipped)
    throw new UserMessage("cellFormatting");
  if (!changed)
    throw new UserMessage("nothingFound");
}
