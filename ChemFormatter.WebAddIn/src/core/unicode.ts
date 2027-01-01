import type { Analyzer, Command, Script } from "./commands.ts";
import { nextScript } from "./commands.ts";
import type { FEATURES } from "./features.ts";
import { normalize, toHyphenMinus } from "./normalize.ts";
import { style, toSmallCapitals, unstyle } from "./scripts.ts";

/**
 * Uses Unicode characters such as ₃ instead of formatting as subscript, superscript, or small capitals.
 * When a character is missing in Unicode, such as the subscript D, the command stays as it is.
 * So it does when the character has two code units, such as the superscript q, unless withSurrogatePairs is true.
 * The same rules are in ChemFormatter.Lib/CharacterFormatting.cs.
 */
export const withCharacters = (analyze: Analyzer, withSurrogatePairs = false): Analyzer => text => {
  // Text that was formatted before is analyzed as if it were plain, so that it can be formatted again.
  const plain = toPlain(text, withSurrogatePairs);
  const startOf = (index: number) => plain[index]?.start ?? text.length;
  const commands: Command[] = [];
  // Commands can overlap, and the last one counts.
  const chars = new Map<number, string>();

  for (const found of analyze(plain.map(c => c.char).join(""))) {
    const { kind, start, length } = found;
    const command = { ...found, start: startOf(start), length: startOf(start + length) - startOf(start) };
    let convert: (char: string) => string | undefined;
    if (kind === "smallCaps") {
      convert = toSmallCapitals;
    } else if (kind === "subscript" || kind === "superscript" || kind === "changeScript") {
      const script: Script = kind === "changeScript" ? nextScript(plain[start]!.script) : kind;
      convert = char => style(toHyphenMinus(normalize(char)), script, withSurrogatePairs);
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
  // From the end, because a character can have two code units, which moves the text after it.
  for (const [index, char] of [...chars].sort(([a], [b]) => b - a)) {
    const { start, length } = plain[index]!;
    if (char !== text.slice(start, start + length))
      commands.push({ kind: "character", start, length, text: char });
  }
  return commands;
};

/** One entry for each code unit of the plain text. A character such as the superscript q has two code units in the original text. */
function toPlain(text: string, withSurrogatePairs: boolean): { char: string; script: Script; start: number; length: number }[] {
  let start = 0;
  return [...text].flatMap(original => {
    const { char, script, math } = unstyle(original);
    const isStyled = !math && char !== original && (withSurrogatePairs || original.length === 1);
    return (isStyled ? [char] : original.split("")).map(c => {
      const length = isStyled ? original.length : 1;
      start += length;
      return { char: c, script, start: start - length, length };
    });
  });
}

/** All features with characters, except the one that converts between characters and formatting. */
export function featuresWithCharacters(features: typeof FEATURES, withSurrogatePairs = false): typeof FEATURES {
  const entries = Object.entries(features).map(([name, analyze]) => [name, name === "styleAsChar" ? analyze : withCharacters(analyze, withSurrogatePairs)]);
  return Object.fromEntries(entries) as typeof FEATURES;
}

export interface UnicodeResult {
  text: string;
  /** Commands that characters cannot express: italic, bold, and missing characters. */
  rest: Command[];
}

/**
 * Formats with Unicode subscripts, superscripts, and small capitals instead of fonts, for Excel cells, where
 * add-ins cannot format a part of the text. The result has the same length as the original,
 * because those add-ins have no setting for characters with two code units.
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
