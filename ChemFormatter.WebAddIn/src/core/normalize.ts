const SMALL_FORMS = ",、.・;:?!-(){}[]#&*+-<>=あ\\$%@ああああ";

const SINGLE: Record<number, string> = {
  // The hyphen (U+2010), the en dash (U+2013), and the minus sign (U+2212) have different meanings, so they stay as they are.
  0x2011: "\u2010", 0x2019: "'", 0x3000: " ",
  // ACS journals use these private use characters for the em dash and the double bond.
  0xe5f8: "\u2014", 0xe5fb: "=",
  // Small capitals made by an earlier run, as in ᴅ-glucose, are read as D and L.
  0x1d05: "D", 0x029f: "L",
  0xffe0: "¢", 0xffe1: "£", 0xffe2: "¬", 0xffe3: "¯", 0xffe4: "¦", 0xffe5: "¥", 0xffe8: "|",
};

/**
 * The hyphen-minus (U+002D) is typed for all of these, so the rules read it as any of them. These are for normalized text.
 * The en dash is only for ranges of numbers. In names it means something else, as in L–L and d–f.
 */
export const HYPHEN = String.raw`[\-\u2010]`;
export const RANGE = String.raw`[\-\u2010\u2013]`;
export const MINUS = String.raw`[\-\u2212]`;

/** For text to write or to look up. */
export const toHyphenMinus = (text: string) => text.replace(/[\u2010\u2013\u2212]/g, "-");

/** Always converts one UTF-16 code unit to one, so that positions are valid in the original text. */
export function normalize(text: string): string {
  let result = "";
  for (let i = 0; i < text.length; i++)
    result += normalizeChar(text[i]!);
  return result;
}

function normalizeChar(char: string): string {
  const code = char.charCodeAt(0);
  const single = SINGLE[code];
  if (single !== undefined)
    return single;
  if (code >= 0xfe50 && code <= 0xfe6f) {
    const small = SMALL_FORMS[code - 0xfe50];
    if (small !== undefined && small !== "あ")
      return small;
  }
  if (code >= 0xff00 && code <= 0xff5f)
    return String.fromCharCode(code - 0xff00 + 0x20);
  if (code >= 0xffe9 && code <= 0xffec)
    return String.fromCharCode(code - 0xffe9 + 0x2190);
  return char;
}
