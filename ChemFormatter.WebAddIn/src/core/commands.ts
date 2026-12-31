/** What analysis tells the hosts to do. Positions count from 0 at the start of the analyzed text. */
export type Command =
  | { kind: "italic" | "bold" | "smallCaps" | "subscript" | "superscript"; start: number; length: number }
  /** Cycles through normal, subscript, and superscript. */
  | { kind: "changeScript"; start: number; length: number }
  /** Replacements always have as many characters as the text they replace, so positions stay valid. */
  | { kind: "replace"; start: number; length: number; text: string }
  /** Replaces a character with one that has the style in itself, such as ₃. The subscript or superscript formatting is removed. */
  | { kind: "character"; start: number; length: 1; text: string }
  /** Subscript, superscript, small capital, bold, or italic formatting of a character to a Unicode character, and back. The number of code units can change. */
  | { kind: "styleByChar"; start: number; length: number; withBoldItalic: boolean; sansSerif: boolean }
  | { kind: "unstyleByChar"; start: number; length: number };

export type Analyzer = (text: string) => Command[];
export type Script = "normal" | "subscript" | "superscript";

export function nextScript(script: Script): Script {
  switch (script) {
    case "normal": return "subscript";
    case "subscript": return "superscript";
    case "superscript": return "normal";
  }
}
