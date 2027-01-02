import { UserMessage } from "../errors.ts";

/** A part of one paragraph. */
export interface Piece { paragraph: Word.Paragraph; range: Word.Range; text: string; start: number }
/** Pieces and their texts joined with "\n". Piece.start is the position in the joined text. */
export interface Pieces { pieces: Piece[]; text: string }

export async function getPieces(context: Word.RequestContext, whole: Word.Range): Promise<Pieces> {
  const paragraphs = whole.paragraphs;
  paragraphs.load("items");
  await context.sync();
  const candidates = paragraphs.items.map(paragraph => {
    const range = paragraph.getRange("Content").intersectWithOrNullObject(whole);
    range.load("text,isNullObject");
    return { paragraph, range };
  });
  await context.sync();

  const pieces: Piece[] = [];
  let start = 0;
  for (const { paragraph, range } of candidates) {
    if (range.isNullObject)
      continue;
    pieces.push({ paragraph, range, text: range.text, start });
    start += range.text.length + 1;
  }
  return { pieces, text: pieces.map(p => p.text).join("\n") };
}

/**
 * Finds the ranges of parts of the text. Word add-ins cannot address text by position, so this searches
 * for a character and takes the occurrence with the same number. Single characters are used because
 * their occurrences never overlap. A part must be within one piece.
 */
export async function locate(
  context: Word.RequestContext, { pieces }: Pieces, parts: readonly { start: number; length: number }[],
): Promise<Word.Range[]> {
  const searches = new Map<string, { results: Word.RangeCollection; piece: Piece; char: string }>();

  const request = (position: number) => {
    const index = pieces.findIndex(p => position >= p.start && position < p.start + p.text.length);
    const piece = pieces[index];
    if (!piece)
      throw new UserMessage("cannotLocate");
    let offset = position - piece.start;
    // The second code unit of a character
    if (offset > 0 && piece.text.codePointAt(offset - 1)! > 0xffff)
      offset--;
    const char = String.fromCodePoint(piece.text.codePointAt(offset)!);
    const key = `${index}:${char}`;
    let search = searches.get(key);
    if (!search) {
      const results = piece.range.search(char === "^" ? "^^" : char, { matchCase: true });
      results.load("items/text");
      searches.set(key, search = { results, piece, char });
    }
    return { search, nth: count(piece.text.slice(0, offset), char) };
  };

  const ends = parts.map(({ start, length }) => {
    const first = request(start);
    // One character can have two code units.
    const isSingle = length === first.search.char.length;
    return { first, last: isSingle ? first : request(start + length - 1), isSingle };
  });
  await context.sync();

  const found = new Map([...searches.values()].map(search => {
    // Word also finds similar characters, such as full-width ones.
    const ranges = search.results.items.filter(r => r.text === search.char);
    // Formatting the wrong place is worse than not formatting.
    if (ranges.length !== count(search.piece.text, search.char))
      throw new UserMessage("cannotLocate");
    return [search, ranges];
  }));
  return ends.map(({ first, last, isSingle }) => {
    const range = found.get(first.search)![first.nth]!;
    return isSingle ? range : range.expandTo(found.get(last.search)![last.nth]!);
  });
}

const count = (text: string, char: string) => text.split(char).length - 1;
