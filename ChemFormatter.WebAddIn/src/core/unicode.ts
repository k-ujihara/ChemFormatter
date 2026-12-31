import type { Analyzer, Command, Script } from "./commands.ts";
import { nextScript } from "./commands.ts";
import type { FEATURES } from "./features.ts";
import { normalize, toHyphenMinus } from "./normalize.ts";
import { style, toSmallCapitals, unstyle } from "./scripts.ts";

/**
 * Uses Unicode characters such as ₃ instead of formatting as subscript, superscript, or small capitals.
 * When a character is missing in Unicode, such as the subscript D, the command stays as it is.
 * The same rules are in ChemFormatter.Lib/CharacterFormatting.cs.
 */
export const withCharacters = (analyze: Analyzer): Analyzer => text => {
  // Text that was formatted before is analyzed as if it were plain, so that it can be formatted again.
  const plain = text.split("").map(unstyle);
  const commands: Command[] = [];
  // Commands can overlap, and the last one counts.
  const chars = new Map<number, string>();

  for (const command of analyze(plain.map(c => c.char).join(""))) {
    const { kind, start, length } = command;
    let convert: (char: string) => string | undefined;
    if (kind === "smallCaps") {
      convert = toSmallCapitals;
    } else if (kind === "subscript" || kind === "superscript" || kind === "changeScript") {
      const script: Script = kind === "changeScript" ? nextScript(plain[start]!.script) : kind;
      convert = char => style(toHyphenMinus(normalize(char)), script);
    } else {
      commands.push(command);
      continue;
    }
    const converted = plain.slice(start, start + length).map(c => convert(c.char));
    const isMissing = converted.includes(undefined);
    if (isMissing)
      commands.push(command);
    converted.forEach((char, i) => isMissing ? chars.delete(start + i) : chars.set(start + i, char!));
  }
  for (const [start, char] of chars)
    if (char !== text[start])
      commands.push({ kind: "character", start, length: 1, text: char });
  return commands;
};

/** All features with characters, except the one that converts between characters and formatting. */
export function featuresWithCharacters(features: typeof FEATURES): typeof FEATURES {
  const entries = Object.entries(features).map(([name, analyze]) => [name, name === "styleAsChar" ? analyze : withCharacters(analyze)]);
  return Object.fromEntries(entries) as typeof FEATURES;
}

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
  const rest: Command[] = [];
  for (const command of withCharacters(analyze)(original)) {
    if (command.kind === "replace" || command.kind === "character")
      chars.splice(command.start, command.length, ...command.text.split(""));
    else
      rest.push(command);
  }
  return { text: chars.join(""), rest };
}
