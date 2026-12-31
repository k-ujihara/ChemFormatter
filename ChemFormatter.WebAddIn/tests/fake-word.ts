// A small in-memory model of the parts of Word that the add-in uses. It works immediately and ignores
// load and sync, so it does not detect a missing load. It shows how the code is meant to work, not that
// real Word behaves the same.
export interface Char { c: string; font: Record<string, any> }

export class FakeWord {
  chars: Char[];
  selection!: FakeRange;
  properties = new Map<string, string>();

  constructor(text: string) {
    // Positions count UTF-16 code units.
    this.chars = text.split("").map(c => ({ c, font: { bold: false, italic: false, subscript: false, superscript: false, name: "Arial", size: 10, underline: "None", color: "#000000" } }));
    this.select(0, text.length);
  }

  select(start: number, end: number) {
    this.selection = new FakeRange(this, this.chars.slice(start, end), start);
  }

  install(sets: string[] = []) {
    const customProperties = {
      getItemOrNullObject: (key: string) => ({ load() {}, isNullObject: !this.properties.has(key), value: this.properties.get(key) }),
      add: (key: string, value: string) => this.properties.set(key, value),
    };
    const context = { sync: async () => {}, document: { getSelection: () => this.selection, properties: { customProperties } } };
    Object.assign(globalThis, {
      Word: { run: (f: (c: unknown) => unknown) => f(context) },
      Office: { context: { requirements: { isSetSupported: (set: string) => sets.includes(set) } } },
    });
  }

  toPlain() { return this.chars.map(m => m.c).join(""); }

  /** The document in HTML-like notation. */
  toString() {
    const tags = { bold: "b", italic: "i", subscript: "sub", superscript: "sup", smallCaps: "small" };
    return this.chars.map(({ c, font }) => {
      for (const [name, tag] of Object.entries(tags))
        if (font[name])
          c = `<${tag}>${c}</${tag}>`;
      return c;
    }).join("").replace(/<\/(\w+)><\1>/g, "");
  }
}

class FakeRange {
  doc: FakeWord;
  members: Char[];
  emptyAt: Char | undefined;
  isNullObject = false;

  constructor(doc: FakeWord, members: Char[], at: number) {
    this.doc = doc;
    this.members = members;
    this.emptyAt = doc.chars[at];
  }

  get start() {
    const char = this.members[0] ?? this.emptyAt;
    return char ? this.doc.chars.indexOf(char) : this.doc.chars.length;
  }
  get end() { return this.start + this.members.length; }
  get text() { return this.members.map(m => m.c).join(""); }

  between(start: number, end: number) { return new FakeRange(this.doc, this.doc.chars.slice(start, end), start); }
  load() {}
  select() { this.doc.selection = this; }
  expandTo(other: FakeRange) { return this.between(Math.min(this.start, other.start), Math.max(this.end, other.end)); }
  getRange(location: string) {
    return location === "Start" ? this.between(this.start, this.start) : location === "End" ? this.between(this.end, this.end) : this;
  }
  intersectWithOrNullObject(other: FakeRange) {
    const start = Math.max(this.start, other.start);
    const end = Math.min(this.end, other.end);
    const range = this.between(start, Math.max(start, end));
    range.isNullObject = start > end;
    return range;
  }
  get paragraphs() {
    const items: FakeRange[] = [];
    let start = 0;
    this.doc.toPlain().split("\n").forEach(line => {
      const end = start + line.length;
      if (end >= this.start && (start < this.end || start === this.start))
        items.push(this.between(start, end));
      start = end + 1;
    });
    return { load() {}, items };
  }
  search(text: string) {
    const char = text === "^^" ? "^" : text;
    // Like Word, also finds full-width characters.
    let end = 0;
    const items = [...this.text].map(c => ({ c, members: this.members.slice(end, end += c.length) }))
      .filter(({ c }) => c.normalize("NFKC") === char.normalize("NFKC"))
      .map(({ members }) => new FakeRange(this.doc, members, this.doc.chars.indexOf(members[0]!)));
    return { load() {}, items };
  }
  insertText(text: string) {
    const start = this.start;
    const font = this.members[0]?.font ?? this.doc.chars[start - 1]?.font ?? {};
    const added = text.split("").map(c => ({ c, font: { ...font } }));
    this.doc.chars.splice(start, this.members.length, ...added);
    this.members = added;
    // Like Word, changes the font for mathematical letters.
    if (/\p{Script=Common}/u.test(text) && /\p{L}/u.test(text))
      this.font.name = "Cambria Math";
    return this;
  }
  get font() {
    const members = this.members;
    return new Proxy({} as Record<string, any>, {
      get: (_, name: string) => name === "set"
        ? (values: object) => members.forEach(m => Object.assign(m.font, values))
        : members.every(m => m.font[name] === members[0]!.font[name]) ? members[0]?.font[name] : null,
      set: (_, name: string, value) => {
        members.forEach(m => m.font[name] = value);
        return true;
      },
    });
  }
}
