import type { Analyzer, Script } from "../core/commands.ts";
import { nextScript } from "../core/commands.ts";
import { style, toMathCharacter, unstyle } from "../core/scripts.ts";
import { UserMessage } from "../errors.ts";

export async function format(analyze: Analyzer): Promise<void> {
  await PowerPoint.run(async context => {
    const selected = context.presentation.getSelectedTextRangeOrNullObject();
    selected.load("text,isNullObject");
    await context.sync();
    if (selected.isNullObject || selected.text.trim() === "")
      throw new UserMessage("noSelection");

    const commands = analyze(selected.text);
    if (commands.length === 0)
      throw new UserMessage("nothingFound");
    const ranges = commands.map(({ start, length }) => {
      const range = selected.getSubstring(start, length);
      range.load("text,font/subscript,font/superscript,font/bold,font/italic,font/size");
      return range;
    });
    await context.sync();

    // Replacements that change the length come last and from the end, so the other ranges stay valid.
    commands.forEach((command, i) => {
      const range = ranges[i]!;
      const { font, text } = range;
      const script: Script = font.subscript ? "subscript" : font.superscript ? "superscript" : "normal";
      switch (command.kind) {
        case "italic":
          font.italic = true;
          break;
        case "bold":
          font.bold = true;
          break;
        case "smallCaps":
          // The same as the VSTO add-in.
          if (font.size)
            font.size *= 0.8;
          break;
        case "subscript":
        case "superscript":
          setScript(font, command.kind);
          break;
        case "changeScript":
          setScript(font, nextScript(script));
          break;
        case "replace":
          range.text = command.text;
          break;
        case "character":
          setScript(font, "normal");
          range.text = command.text;
          break;
        case "styleByChar": {
          const char = script === "normal" ? undefined : style(text, script, command.withSurrogatePairs);
          if (char !== undefined) {
            setScript(font, "normal");
            range.text = char;
          } else if (script === "normal" && command.withSurrogatePairs) {
            const math = toMathCharacter(text, font.bold === true, font.italic === true, command.sansSerif);
            if (!math)
              break;
            if (math.bold)
              font.bold = false;
            if (math.italic)
              font.italic = false;
            range.text = math.text;
          }
          break;
        }
        case "unstyleByChar": {
          const plain = unstyle(text);
          if (plain.smallCaps) {
            if (font.size)
              font.size *= 0.8;
          } else if (plain.math) {
            if (plain.math.bold)
              font.bold = true;
            if (plain.math.italic)
              font.italic = true;
          } else {
            setScript(font, plain.script);
          }
          range.text = plain.char;
          break;
        }
      }
    });
    await context.sync();
  });
}

function setScript(font: PowerPoint.ShapeFont, script: Script) {
  if (script !== "subscript")
    font.subscript = false;
  if (script !== "superscript")
    font.superscript = false;
  if (script !== "normal")
    font[script] = true;
}
