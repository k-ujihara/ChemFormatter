/** A simulation of the parts of DocumentApp that src/docs.ts uses. */
interface Char { char: string; italic?: boolean; bold?: boolean; size?: number | null; align: string; color?: string }

export class FakeText {
  chars: Char[];
  parent: unknown;
  constructor(content: string, size: number | null = 10) {
    this.chars = content.split("").map(char => ({ char, size, align: "NORMAL" }));
  }
  getType() { return "TEXT"; }
  asText() { return this; }
  getParent() { return this.parent; }
  getText() { return this.chars.map(c => c.char).join(""); }
  #range(start: number, end: number) {
    if (start < 0 || end < start || end >= this.chars.length)
      throw new Error(`Out of range: ${start}-${end}`);
    return this.chars.slice(start, end + 1);
  }
  setItalic(s: number, e: number, italic: boolean) { this.#range(s, e).forEach(c => { c.italic = italic; }); }
  isItalic(offset: number) { return this.#range(offset, offset)[0]!.italic ?? null; }
  isBold(offset: number) { return this.#range(offset, offset)[0]!.bold ?? null; }
  setBold(s: number, e: number, bold: boolean) { this.#range(s, e).forEach(c => { c.bold = bold; }); }
  setFontSize(s: number, e: number, size: number) { this.#range(s, e).forEach(c => { c.size = size; }); }
  getFontSize(offset: number) { return this.#range(offset, offset)[0]!.size; }
  setTextAlignment(s: number, e: number, align: string) { this.#range(s, e).forEach(c => { c.align = align; }); }
  getTextAlignment(offset: number) { return this.#range(offset, offset)[0]!.align; }
  getAttributes(offset: number) {
    const { italic, bold, size, color } = this.#range(offset, offset)[0]!;
    return { italic, bold, size, color };
  }
  setAttributes(s: number, e: number, attributes: Partial<Char>) { this.#range(s, e).forEach(c => Object.assign(c, attributes)); }
  // Inserted text is plain here, so the test fails if the formatting is not restored.
  insertText(offset: number, text: string) {
    if (offset > this.chars.length)
      throw new Error(`Out of range: ${offset}`);
    this.chars.splice(offset, 0, ...new FakeText(text).chars);
  }
  deleteText(s: number, e: number) {
    this.#range(s, e);
    if (e - s + 1 === this.chars.length)
      throw new Error("A text element must not become empty");
    this.chars.splice(s, e - s + 1);
  }
  toString() {
    return this.chars.map(({ char, italic, bold, align }) => {
      const tag = align === "SUBSCRIPT" ? "sub" : align === "SUPERSCRIPT" ? "sup" : italic ? "i" : bold ? "b" : "";
      return tag ? `<${tag}>${char}</${tag}>` : char;
    }).join("").replace(/<\/(\w+)><\1>/g, "");
  }
}

export class FakeContainer {
  children: unknown[];
  parent?: FakeContainer;
  type: string;
  heading: string;
  constructor(type: string, children: unknown[], heading = "NORMAL") {
    this.type = type;
    this.children = children;
    this.heading = heading;
    for (const child of children)
      if (child instanceof FakeText || child instanceof FakeContainer)
        child.parent = this;
  }
  getType() { return this.type; }
  getNumChildren() { return this.children.length; }
  getChild(i: number) { return this.children[i]; }
  asParagraph() { return this; }
  asListItem() { return this; }
  getHeading() { return this.heading; }
  getParent() { return this.parent; }
  getChildIndex(child: unknown) { return this.children.indexOf(child); }
  getNextSibling() { return this.parent!.children[this.parent!.children.indexOf(this) + 1] ?? null; }
  removeFromParent() {
    if (!this.getNextSibling())
      throw new Error("Can't remove the last paragraph in a document section.");
    this.parent!.children.splice(this.parent!.children.indexOf(this), 1);
  }
  clear() { this.children = []; }
  copy() {
    return new FakeContainer(this.type, this.children.map(child => {
      const text = new FakeText("");
      text.chars = (child as FakeText).chars.map(c => ({ ...c }));
      return text;
    }), this.heading);
  }
  #insert(type: string, index: number, child: FakeContainer) {
    if (child.type !== type || child.parent)
      throw new Error("Not a detached " + type);
    child.parent = this;
    this.children.splice(index, 0, child);
    return child;
  }
  insertParagraph(index: number, child: FakeContainer) { return this.#insert("PARAGRAPH", index, child); }
  insertListItem(index: number, child: FakeContainer) { return this.#insert("LIST_ITEM", index, child); }
  toString(): string { return this.children.join(this.type === "BODY_SECTION" ? "\n" : ""); }
}

/** A document with a paragraph for each line. */
export const body = (text: string, type = "PARAGRAPH") =>
  new FakeContainer("BODY_SECTION", text.split("\n").map(line => new FakeContainer(type, line ? [new FakeText(line)] : [])));

export const image = { getType: () => "INLINE_IMAGE" };

export const whole = (element: unknown) => ({ getElement: () => element, isPartial: () => false, getStartOffset: () => -1, getEndOffsetInclusive: () => -1 });
export const partial = (element: FakeText, start: number, end: number) =>
  ({ getElement: () => element, isPartial: () => true, getStartOffset: () => start, getEndOffsetInclusive: () => end });

/** @param headingSizes font sizes of the paragraph styles */
export function install(rangeElements: unknown[] | null, headingSizes: Record<string, number> = {}) {
  const enumOf = (...names: string[]) => Object.fromEntries(names.map(n => [n, n]));
  const alerts: string[] = [];
  let selected = rangeElements;
  (globalThis as Record<string, unknown>).DocumentApp = {
    ElementType: enumOf("TEXT", "PARAGRAPH", "LIST_ITEM"),
    TextAlignment: enumOf("NORMAL", "SUBSCRIPT", "SUPERSCRIPT"),
    ParagraphHeading: enumOf("NORMAL", "HEADING1"),
    Attribute: enumOf("FONT_SIZE"),
    getActiveDocument: () => ({
      getSelection: () => selected && { getRangeElements: () => selected },
      setSelection: (range: unknown[]) => { selected = range; },
      newRange: () => ({
        addElement: (text: FakeText, start: number, end: number) => ({ build: () => [partial(text, start, end)] }),
        addElementsBetween: (first: FakeContainer, last: FakeContainer) => {
          const { children } = first.parent!;
          return { build: () => children.slice(children.indexOf(first), children.indexOf(last) + 1).map(whole) };
        },
      }),
      getBody: () => ({ getHeadingAttributes: (h: string) => ({ FONT_SIZE: headingSizes[h] ?? null }) }),
    }),
    getUi: () => ({ alert: (text: string) => alerts.push(text) }),
  };
  (globalThis as Record<string, unknown>).Session = { getActiveUserLocale: () => "en" };
  return alerts;
}
