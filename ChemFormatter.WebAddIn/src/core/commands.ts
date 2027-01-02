/** What analysis tells the hosts to do. Positions count from 0 at the start of the analyzed text. */
export type Command =
  | { kind: "italic" | "bold" | "smallCaps" | "subscript" | "superscript"; start: number; length: number }
  /** Cycles through normal, subscript, and superscript. */
  | { kind: "changeScript"; start: number; length: number }
  /** Replacements always have as many characters as the text they replace, so positions stay valid. */
  | { kind: "replace"; start: number; length: number; text: string }
  /** Replaces a character with one that has the style in itself, such as ₃. The subscript or superscript formatting is removed.
   * Both can have two code units, so these are the last commands, in order from the end of the text. */
  | { kind: "character"; start: number; length: number; text: string;
      /** For a bold or italic character such as 𝑡, which the Google add-on and Excel use: the formatting to remove instead of subscript or superscript. */
      math?: { bold: boolean; italic: boolean } }
  /** Subscript, superscript, small capital, bold, or italic formatting of a character to a Unicode character, and back. The number of code units can change. */
  | { kind: "styleByChar"; start: number; length: number; withSurrogatePairs: boolean; sansSerif: boolean }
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
