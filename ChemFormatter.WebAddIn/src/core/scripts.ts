import type { Script } from "./commands.ts";

// All Latin and Greek letters that Unicode has as subscripts and superscripts. Most fonts do not have the newest ones yet: the
// superscript S (Unicode 17), the superscripts ψ and ω, and the subscripts w, y, and z (Unicode 18). The superscripts q, ψ, and ω have
// two UTF-16 code units. The minus sign (U+2212) is before the hyphen-minus, so that the characters are changed back to the hyphen-minus.
const SUB = ["aehijklmnoprstuvwxyzβγρφχ0123456789+−-=()", "ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥ₝ₓ₞₟ᵦᵧᵨᵩᵪ₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎"] as const;
const SUP = [
  "ABCDEFGHIJKLMNOPQRSTUVWabcdefghijklmnopqrstuvwxyzβγδθφχψω0123456789+−-=()",
  "ᴬᴮꟲᴰᴱꟳᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾꟴᴿ꟱ᵀᵁⱽᵂᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖ𐞥ʳˢᵗᵘᵛʷˣʸᶻᵝᵞᵟᶿᵠᵡ𝿳𝿴⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾",
] as const;
// Unicode has no small capital X.
const SMALL_CAPITALS = ["ABCDEFGHIJKLMNOPQRSTUVWYZΓΛΠΡΨΩ", "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡʏᴢᴦᴧᴨᴩᴪꭥ"] as const;

const zip = (from: string, to: string) => new Map([...from].map((c, i) => [c, [...to][i]!]));

export const TO_SUBSCRIPT = zip(SUB[0], SUB[1]);
export const TO_SUPERSCRIPT = zip(SUP[0], SUP[1]);
export const FROM_SUBSCRIPT = zip(SUB[1], SUB[0]);
export const FROM_SUPERSCRIPT = zip(SUP[1], SUP[0]);

export const TO_SMALL_CAPITAL = zip(SMALL_CAPITALS[0], SMALL_CAPITALS[1]);
export const FROM_SMALL_CAPITAL = zip(SMALL_CAPITALS[1], SMALL_CAPITALS[0]);


/** A mathematical character, and the formatting that it stands for. */
export interface MathCharacter { text: string; bold: boolean; italic: boolean }

/** First characters, numbers of characters, and the first mathematical characters. Digits have only a bold form. */
const MATH: { bold: boolean; italic: boolean; sansSerif?: true; ranges: [string, number, number][] }[] = [
  { bold: true, italic: false, ranges: [["A", 26, 0x1d400], ["a", 26, 0x1d41a], ["Α", 25, 0x1d6a8], ["α", 25, 0x1d6c2], ["0", 10, 0x1d7ce]] },
  { bold: false, italic: true, ranges: [["A", 26, 0x1d434], ["a", 26, 0x1d44e], ["Α", 25, 0x1d6e2], ["α", 25, 0x1d6fc]] },
  { bold: true, italic: true, ranges: [["A", 26, 0x1d468], ["a", 26, 0x1d482], ["Α", 25, 0x1d71c], ["α", 25, 0x1d736]] },
  { bold: true, italic: false, sansSerif: true, ranges: [["A", 26, 0x1d5d4], ["a", 26, 0x1d5ee], ["Α", 25, 0x1d756], ["α", 25, 0x1d770], ["0", 10, 0x1d7ec]] },
  { bold: false, italic: true, sansSerif: true, ranges: [["A", 26, 0x1d608], ["a", 26, 0x1d622]] },
  { bold: true, italic: true, sansSerif: true, ranges: [["A", 26, 0x1d63c], ["a", 26, 0x1d656], ["Α", 25, 0x1d790], ["α", 25, 0x1d7aa]] },
];
const MATH_CHARACTERS = MATH.flatMap(({ bold, italic, sansSerif = false, ranges }) => ranges.flatMap(([first, count, start]) =>
  Array.from({ length: count }, (_, i) => {
    const char = String.fromCodePoint(first.codePointAt(0)! + i);
    // They take two UTF-16 code units, except the serif italic h, which Unicode has elsewhere.
    const text = char === "h" && !bold && !sansSerif ? "ℎ" : String.fromCodePoint(start + i);
    return { char, text, bold, italic, sansSerif };
  }))).filter(({ char }) => /[\p{L}\d]/u.test(char)); // There is no letter between Ρ and Σ.
const mathKey = (char: string, bold: boolean, italic: boolean, sansSerif: boolean) => `${char}${bold}${italic}${sansSerif}`;
const TO_MATH = new Map(MATH_CHARACTERS.map(c => [mathKey(c.char, c.bold, c.italic, c.sansSerif), c]));
export const FROM_MATH = new Map(MATH_CHARACTERS.map(c => [c.text, c]));
const MATH_SOURCES = new Set(MATH_CHARACTERS.map(c => c.char));

export const hasMathCharacter = (char: string) => MATH_SOURCES.has(char);

/**
 * Finds the character for bold, italic, or both. A bold italic digit gives the bold one, so the italic formatting has to stay.
 * Unicode has no sans-serif italic Greek letters, so those are serif.
 */
export function toMathCharacter(char: string, bold: boolean, italic: boolean, sansSerif = false): MathCharacter | undefined {
  return TO_MATH.get(mathKey(char, bold, italic, sansSerif))
    ?? (bold ? TO_MATH.get(mathKey(char, true, false, sansSerif)) : TO_MATH.get(mathKey(char, bold, italic, false)));
}

/** Letters without a small capital stay as they are. */
export const toSmallCapitals = (text: string) => [...text].map(c => TO_SMALL_CAPITAL.get(c.toUpperCase()) ?? c).join("");

/** Splits a Unicode subscript, superscript, small capital, or mathematical character into the plain character and its style. A small capital gives a capital. */
export function unstyle(char: string): { char: string; script: Script; smallCaps?: true; math?: MathCharacter } {
  const math = FROM_MATH.get(char);
  if (math !== undefined)
    return { char: math.char, script: "normal", math };
  const capital = FROM_SMALL_CAPITAL.get(char);
  if (capital !== undefined)
    return { char: capital, script: "normal", smallCaps: true };
  const sub = FROM_SUBSCRIPT.get(char);
  if (sub !== undefined)
    return { char: sub, script: "subscript" };
  const sup = FROM_SUPERSCRIPT.get(char);
  if (sup !== undefined)
    return { char: sup, script: "superscript" };
  return { char, script: "normal" };
}

/** Returns undefined when Unicode has no such character, or only one with two UTF-16 code units and those are not wanted. */
export function style(char: string, script: Script, withSurrogatePairs: boolean): string | undefined {
  const styled = findStyled(char, script);
  return styled && (withSurrogatePairs || styled.length === 1) ? styled : undefined;
}

function findStyled(char: string, script: Script): string | undefined {
  switch (script) {
    case "normal": return char;
    case "subscript": return TO_SUBSCRIPT.get(char);
    case "superscript": return TO_SUPERSCRIPT.get(char);
  }
}
