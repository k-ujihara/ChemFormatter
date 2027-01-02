import type { Analyzer, Command, Script } from "./commands.ts";
import { nextScript } from "./commands.ts";
import type { FEATURES } from "./features.ts";
import { normalize, toHyphenMinus } from "./normalize.ts";
import { style, toMathCharacter, toSmallCapitals, unstyle } from "./scripts.ts";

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

/**
 * Uses Unicode characters such as 𝑡 instead of bold and italic formatting. What has no such character, such as an italic digit or
 * a period, is still formatted. This goes around withCharacters when both are used.
 */
export const withMathCharacters = (analyze: Analyzer, sansSerif = false): Analyzer => text => {
  // Text that was formatted before is analyzed as if it were plain, so that it can be formatted again.
  let end = 0;
  const plain = [...text].flatMap(original => {
    const { char, math } = unstyle(original);
    return (math ? [char] : original.split("")).map(c => {
      const length = math ? original.length : 1;
      end += length;
      return { char: c, math, start: end - length, length };
    });
  });
  const startOf = (index: number) => plain[index]?.start ?? text.length;
  const commands: Command[] = [];
  const characters: (Command & { kind: "character" })[] = [];
  const styles = plain.map(() => ({ bold: false, italic: false }));
  // Characters that are replaced in another way, such as with ₙ.
  const replaced = new Set<number>();

  for (const found of analyze(plain.map(c => c.char).join(""))) {
    const { kind, start, length } = found;
    const command = { ...found, start: startOf(start), length: startOf(start + length) - startOf(start) };
    if (kind === "bold" || kind === "italic") {
      styles.slice(start, start + length).forEach(s => { s[kind] = true; });
    } else if (command.kind === "character" || (command.kind === "replace" && command.length !== length)) {
      // The number of code units can change, so it has to be done from the end.
      characters.push({ kind: "character", start: command.start, length: command.length, text: command.text });
      for (let i = start; i < start + length; i++)
        replaced.add(i);
    } else {
      commands.push(command);
      if (found.kind === "replace")
        found.text.split("").forEach((char, i) => { plain[start + i]!.char = char; });
    }
  }

  plain.forEach(({ char, math: before, start, length }, i) => {
    const wanted = styles[i]!;
    if (replaced.has(i) || !(wanted.bold || wanted.italic))
      return;
    const math = toMathCharacter(char, wanted.bold || Boolean(before?.bold), wanted.italic || Boolean(before?.italic), sansSerif);
    if (!math)
      return;
    const { bold, italic } = math;
    if (math.text !== text.slice(start, start + length))
      characters.push({ kind: "character", start, length, text: math.text, math: { bold, italic } });
    wanted.bold &&= !bold;
    wanted.italic &&= !italic;
  });
  for (const kind of ["bold", "italic"] as const) {
    for (let i = 0; i < plain.length; i++) {
      const first = i;
      while (i < plain.length && styles[i]![kind])
        i++;
      if (i > first)
        commands.push({ kind, start: startOf(first), length: startOf(i) - startOf(first) });
    }
  }
  return [...commands, ...characters.sort((a, b) => b.start - a.start)];
};

/** All features with bold and italic characters, except the one that converts between characters and formatting. */
export function featuresWithMathCharacters(features: typeof FEATURES, sansSerif = false): typeof FEATURES {
  const entries = Object.entries(features).map(([name, analyze]) => [name, name === "styleAsChar" ? analyze : withMathCharacters(analyze, sansSerif)]);
  return Object.fromEntries(entries) as typeof FEATURES;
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
 * Formats with Unicode subscripts, superscripts, and small capitals instead of fonts. The result has the same length as
 * the original, so the positions of the remaining commands are valid in it.
 */
export const formatWithUnicode = (original: string, analyze: Analyzer): UnicodeResult =>
  replaceCharacters(original, withCharacters(analyze)(original));

/** Uses Unicode characters for everything that has one: subscripts, superscripts, small capitals, bold, and italic. */
export const withAllCharacters = (analyze: Analyzer, sansSerif = false): Analyzer =>
  withMathCharacters(withCharacters(analyze, true), sansSerif);

/**
 * Also uses Unicode characters for bold and italic, such as 𝑡, for Excel cells, where add-ins cannot format a part of the text.
 * The length can change, so the positions of the remaining commands are those in the original.
 */
export const formatWithAllCharacters = (original: string, analyze: Analyzer, sansSerif = false): UnicodeResult =>
  replaceCharacters(original, withAllCharacters(analyze, sansSerif)(original));

/** Commands that change the length come last and from the end of the text, so the positions stay valid. */
function replaceCharacters(original: string, commands: Command[]): UnicodeResult {
  const chars = original.split("");
  const rest: Command[] = [];
  for (const command of commands) {
    if (command.kind === "replace" || command.kind === "character")
      chars.splice(command.start, command.length, ...command.text.split(""));
    else
      rest.push(command);
  }
  return { text: chars.join(""), rest };
}
