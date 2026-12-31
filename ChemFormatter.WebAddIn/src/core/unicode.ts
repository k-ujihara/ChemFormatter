import type { Analyzer, Command, Script } from "./commands.ts";
import { nextScript } from "./commands.ts";
import { normalize, toHyphenMinus } from "./normalize.ts";
import { style, toSmallCapitals, unstyle } from "./scripts.ts";

export interface UnicodeResult {
  text: string;
  /** Commands that characters cannot express: italic, bold, and missing characters. */
  rest: Command[];
}

/**
 * Formats with Unicode subscripts, superscripts, and small capitals instead of fonts, for Excel cells, where
 * add-ins cannot format a part of the text. The result has the same length as the original.
 */
export function formatWithUnicode(original: string, analyze: Analyzer): UnicodeResult {
  const chars = original.split("");
  // Text that was formatted before is analyzed as if it were plain, so that it can be formatted again.
  const plain = chars.map(unstyle);
  const rest: Command[] = [];

  for (const command of analyze(normalize(plain.map(c => c.char).join("")))) {
    const end = command.start + command.length;
    let script: Script;
    switch (command.kind) {
      case "replace":
        for (let i = command.start; i < end; i++)
          chars[i] = command.text[i - command.start]!;
        continue;
      case "smallCaps":
        for (let i = command.start; i < end; i++)
          chars[i] = toSmallCapitals(plain[i]!.char);
        continue;
      case "subscript":
      case "superscript":
        script = command.kind;
        break;
      case "changeScript":
        script = nextScript(plain[command.start]!.script);
        break;
      default:
        rest.push(command);
        continue;
    }
    const styled = plain.slice(command.start, end).map(c => style(toHyphenMinus(normalize(c.char)), script));
    if (styled.some(c => c === undefined))
      rest.push(command);
    else
      styled.forEach((c, i) => chars[command.start + i] = c!);
  }
  return { text: chars.join(""), rest };
}
