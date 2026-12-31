const SMALL_FORMS = ",、.・;:?!-(){}[]#&*+-<>=あ\\$%@ああああ";

const SINGLE: Record<number, string> = {
  // Hyphens and the en dash become U+2010, which is not a minus sign. The minus sign (U+2212) stays as it is.
  0x2011: "\u2010", 0x2013: "\u2010", 0x2019: "'", 0x3000: " ",
  0xffe0: "¢", 0xffe1: "£", 0xffe2: "¬", 0xffe3: "¯", 0xffe4: "¦", 0xffe5: "¥", 0xffe8: "|",
};

/** The hyphen-minus (U+002D) is typed for both, so the rules read it as either. These are for normalized text. */
export const HYPHEN = String.raw`[\-\u2010]`;
export const MINUS = String.raw`[\-\u2212]`;

/** For text to write or to look up. */
export const toHyphenMinus = (text: string) => text.replace(/[\u2010\u2212]/g, "-");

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
