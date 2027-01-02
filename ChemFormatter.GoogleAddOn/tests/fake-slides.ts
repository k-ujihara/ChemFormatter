/** A simulation of the parts of SlidesApp that src/slides.ts uses. */
interface Char { char: string; italic?: boolean; bold?: boolean; size?: number; baseline?: string; color?: string }

export class FakeRange {
  chars: Char[];
  start: number;
  end: number;
  constructor(chars: Char[], start = 0, end = chars.length) { this.chars = chars; this.start = start; this.end = end; }
  asString() { return this.chars.slice(this.start, this.end).map(c => c.char).join(""); }
  getRange(start: number, end: number) {
    if (start < 0 || end < start || this.start + end > this.end)
      throw new Error(`Out of range: ${start}-${end}`);
    return new FakeRange(this.chars, this.start + start, this.start + end);
  }
  setText(text: string) {
    const { char: _, ...style } = this.chars[this.start]!;
    this.chars.splice(this.start, this.end - this.start, ...text.split("").map(char => ({ char, ...style })));
    this.end = this.start + text.length;
    return this;
  }
  getTextStyle() {
    const chars = this.chars.slice(this.start, this.end);
    // The final newline cannot be formatted alone, and commands must not contain one.
    if (chars.some(c => c.char === "\n"))
      throw new Error("Contains a newline");
    // Mixed styles are read as null.
    const get = (key: keyof Char, normal: unknown = null) => new Set(chars.map(c => c[key])).size === 1 ? chars[0]![key] ?? normal : null;
    const set = (style: Partial<Char>) => { chars.forEach(c => Object.assign(c, style)); };
    return {
      setItalic: (italic: boolean) => set({ italic }),
      isItalic: () => get("italic"),
      isBold: () => get("bold"),
      setBold: (bold: boolean) => set({ bold }),
      getFontSize: () => get("size"),
      setFontSize: (size: number) => set({ size }),
      getBaselineOffset: () => get("baseline", "NONE"),
      setBaselineOffset: (baseline: string) => set({ baseline }),
    };
  }
  toString() {
    return this.chars.map(({ char, italic, bold, baseline }) => {
      const tag = baseline === "SUBSCRIPT" ? "sub" : baseline === "SUPERSCRIPT" ? "sup" : italic ? "i" : bold ? "b" : "";
      return tag ? `<${tag}>${char}</${tag}>` : char;
    }).join("").replace(/<\/(\w+)><\1>/g, "").replace(/\n$/, "");
  }
}

/** All text of a shape or a cell. It always ends with a newline. */
export const text = (content: string, size?: number) => new FakeRange(`${content}\n`.split("").map(char => ({ char, size })));

export const shape = (range: FakeRange) => ({ getPageElementType: () => "SHAPE", asShape: () => ({ getText: () => range }) });
export const group = (...children: unknown[]) => ({ getPageElementType: () => "GROUP", asGroup: () => ({ getChildren: () => children }) });
export const cell = (range: FakeRange | null) => ({ getText: () => range });
export const table = (...rows: (FakeRange | null)[][]) => ({
  getPageElementType: () => "TABLE",
  asTable: () => ({ getNumRows: () => rows.length, getNumColumns: () => rows[0]!.length, getCell: (r: number, c: number) => cell(rows[r]![c]!) }),
});
export const image = { getPageElementType: () => "IMAGE" };

export interface Selected { type: string; range?: FakeRange; cells?: unknown[]; elements?: unknown[] }

export function install(selected: Selected | null) {
  const enumOf = (...names: string[]) => Object.fromEntries(names.map(n => [n, n]));
  const alerts: string[] = [];
  Object.assign(globalThis, {
    SlidesApp: {
      SelectionType: enumOf("NONE", "TEXT", "TABLE_CELL", "PAGE", "PAGE_ELEMENT", "CURRENT_PAGE"),
      PageElementType: enumOf("SHAPE", "IMAGE", "TABLE", "GROUP"),
      TextBaselineOffset: enumOf("NONE", "SUBSCRIPT", "SUPERSCRIPT"),
      getActivePresentation: () => ({
        getSelection: () => selected && {
          getSelectionType: () => selected.type,
          getTextRange: () => selected.range ?? null,
          getTableCellRange: () => selected.cells ? { getTableCells: () => selected.cells } : null,
          getPageElementRange: () => selected.elements ? { getPageElements: () => selected.elements } : null,
        },
      }),
      getUi: () => ({ alert: (message: string) => alerts.push(message) }),
    },
    Session: { getActiveUserLocale: () => "en" },
  });
  return alerts;
}
