/** A simulation of the parts of SpreadsheetApp that src/sheets.ts uses. */
interface Style { italic?: boolean; bold?: boolean; size?: number; color?: string }
interface Char extends Style { char: string; link?: string }

const styleOf = ({ italic, bold, size, color }: Style): Style => ({ italic, bold, size, color });

class FakeStyle {
  style: Style;
  constructor(style: Style = {}) { this.style = style; }
  setItalic(italic: boolean) { this.style.italic = italic; return this; }
  setBold(bold: boolean) { this.style.bold = bold; return this; }
  setFontSize(size: number) {
    if (!Number.isInteger(size))
      throw new Error("The font size must be an integer");
    this.style.size = size;
    return this;
  }
  getFontSize() { return this.style.size ?? null; }
  build() { return this; }
}

/** Both the value and its builder. */
export class FakeRichText {
  chars: Char[];
  start: number;
  constructor(chars: Char[], start = 0) { this.chars = chars; this.start = start; }
  getText() { return this.chars.map(c => c.char).join(""); }
  getStartIndex() { return this.start; }
  getEndIndex() { return this.start + this.chars.length; }
  getLinkUrl() { return this.chars[0]?.link ?? null; }
  getTextStyle(start = 0, _end = 0) { return new FakeStyle(styleOf(this.chars[start]!)); }
  getRuns() {
    const runs: FakeRichText[] = [];
    const key = (c: Char) => JSON.stringify([styleOf(c), c.link]);
    this.chars.forEach((c, i) => {
      if (i > 0 && key(c) === key(this.chars[i - 1]!))
        runs.at(-1)!.chars.push(c);
      else
        runs.push(new FakeRichText([c], i));
    });
    return runs;
  }
  copy() { return new FakeRichText(this.chars.map(c => ({ ...c }))); }
  build() { return this; }
  setText(text: string) { this.chars = text.split("").map(char => ({ char })); return this; }
  #range(start: number, end: number) {
    if (start < 0 || end <= start || end > this.chars.length)
      throw new Error(`Out of range: ${start}-${end}`);
    return this.chars.slice(start, end);
  }
  setTextStyle(start: number, end: number, { style }: FakeStyle) {
    const set = Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined));
    this.#range(start, end).forEach(c => Object.assign(c, set));
    return this;
  }
  setLinkUrl(start: number, end: number, link: string) {
    this.#range(start, end).forEach(c => Object.assign(c, { link, color: "link" }));
    return this;
  }
  toString() {
    return this.chars.map(({ char, italic, bold }) => {
      const tag = italic ? "i" : bold ? "b" : "";
      return tag ? `<${tag}>${char}</${tag}>` : char;
    }).join("").replace(/<\/(\w+)><\1>/g, "");
  }
}

export const rich = (text: string, style: Style = {}) => new FakeRichText(text.split("").map(char => ({ char, ...style })));

export interface Formula { formula: string; value: unknown }
type Content = FakeRichText | Formula | number | Date | string;

/** @param selections [row, column, rows, columns], counted from 1 */
export function install(grid: Content[][], selections: number[][] | null) {
  const messages: string[] = [];
  const writes: string[] = [];
  const cell = (r: number, c: number) => grid[r - 1]?.[c - 1] ?? "";
  const isFormula = (content: Content): content is Formula => typeof content === "object" && "formula" in content;
  const range = (row: number, column: number, rows: number, columns: number) => {
    const map = <T>(f: (content: Content) => T) =>
      Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => f(cell(row + r, column + c))));
    return {
      getRow: () => row, getColumn: () => column,
      getLastRow: () => row + rows - 1, getLastColumn: () => column + columns - 1,
      getValues: () => map(c => c instanceof FakeRichText ? c.getText() : isFormula(c) ? c.value : c),
      getFormulas: () => map(c => isFormula(c) ? c.formula : ""),
      getRichTextValues: () => map(c => c instanceof FakeRichText ? c : isFormula(c) && typeof c.value === "string" ? rich(c.value) : null),
      getCell: (r: number, c: number) => range(row + r - 1, column + c - 1, 1, 1),
      getFontSize: () => 20,
      setRichTextValue: (value: FakeRichText) => {
        writes.push(`${row},${column}`);
        grid[row - 1]![column - 1] = value;
      },
    };
  };
  const sheet = {
    getLastRow: () => grid.length,
    getLastColumn: () => Math.max(0, ...grid.map(row => row.length)),
    getActiveRangeList: () => selections && { getRanges: () => selections.map(([r, c, rows, columns]) => range(r!, c!, rows!, columns!)) },
    getRange: range,
  };
  Object.assign(globalThis, {
    SpreadsheetApp: {
      getActiveSheet: () => sheet,
      getActiveSpreadsheet: () => ({ toast: (text: string) => messages.push(text) }),
      newTextStyle: () => new FakeStyle(),
    },
    Session: { getActiveUserLocale: () => "en" },
  });
  return { messages, writes };
}
