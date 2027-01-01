import type { Analyzer, Script } from "../core/commands.ts";
import { nextScript } from "../core/commands.ts";
import { DEFAULT_NMR_FORMAT, convertNmr, nmrFormatFromLabel } from "../core/nmr.ts";
import type { CopyStyle, NmrFormat } from "../core/nmr.ts";
import { normalize } from "../core/normalize.ts";
import { style, toMathCharacter, toSmallCapitals, unstyle } from "../core/scripts.ts";
import { UserMessage } from "../errors.ts";
import { getPieces, locate } from "./word-text.ts";

/** The custom document property that the VSTO add-in also uses. */
const NMR_FORMAT_PROPERTY = "NMR Format";
const COPIED_FONT = ["bold", "italic", "subscript", "superscript", "underline", "color"] as const;

export async function format(analyze: Analyzer): Promise<void> {
  await Word.run(async context => {
    const selection = await getPieces(context, context.document.getSelection());
    if (selection.text.trim() === "")
      throw new UserMessage("noSelection");

    // Each paragraph is analyzed separately, so that no part spans paragraphs.
    const commands = selection.pieces.flatMap(piece =>
      analyze(piece.text).map(command => ({ ...command, start: command.start + piece.start })));
    if (commands.length === 0)
      throw new UserMessage("nothingFound");

    // All ranges are taken before anything is changed.
    const ranges = await locate(context, selection, commands);
    const hasSmallCaps = Office.context.requirements.isSetSupported("WordApiDesktop", "1.3");
    ranges.forEach(range => range.load(`text,font/subscript,font/superscript,font/bold,font/italic,font/name,font/size${hasSmallCaps ? ",font/smallCaps" : ""}`));
    await context.sync();

    const setSmallCaps = (range: Word.Range, text: string) => {
      if (hasSmallCaps) {
        range.font.smallCaps = true;
        range.insertText(text.toLowerCase(), "Replace");
      } else {
        if (range.font.size)
          range.font.size *= 0.8;
        if (text !== range.text)
          range.insertText(text, "Replace");
      }
    };
    commands.forEach((command, i) => {
      const range = ranges[i]!;
      const { font, text } = range;
      const script: Script = font.subscript ? "subscript" : font.superscript ? "superscript" : "normal";
      switch (command.kind) {
        case "italic":
          font.italic = true;
          break;
        case "bold":
          font.bold = true;
          break;
        case "smallCaps":
          setSmallCaps(range, text);
          break;
        case "subscript":
        case "superscript":
          setScript(font, command.kind);
          break;
        case "changeScript":
          setScript(font, nextScript(script));
          break;
        case "replace":
          range.insertText(command.text, "Replace");
          break;
        case "character":
          setScript(font, "normal");
          insertCharacter(range, command.text);
          break;
        case "styleByChar": {
          const char = script === "normal" ? undefined : style(text, script, command.withSurrogatePairs);
          if (char !== undefined) {
            setScript(font, "normal");
            insertCharacter(range, char);
          } else if (script === "normal" && hasSmallCaps && font.smallCaps && toSmallCapitals(text) !== text && text === text.toLowerCase()) {
            // A capital looks like a normal capital also in small capitals, so only lowercase letters are converted.
            font.smallCaps = false;
            range.insertText(toSmallCapitals(text), "Replace");
          } else if (script === "normal" && command.withSurrogatePairs) {
            const math = toMathCharacter(text, font.bold === true, font.italic === true, command.sansSerif);
            if (!math)
              break;
            if (math.bold)
              font.bold = false;
            if (math.italic)
              font.italic = false;
            insertCharacter(range, math.text);
          }
          break;
        }
        case "unstyleByChar": {
          const plain = unstyle(text);
          if (plain.smallCaps) {
            setSmallCaps(range, plain.char);
            break;
          }
          if (plain.math) {
            if (plain.math.bold)
              font.bold = true;
            if (plain.math.italic)
              font.italic = true;
            range.insertText(plain.char, "Replace");
            break;
          }
          setScript(font, plain.script);
          range.insertText(plain.char, "Replace");
          break;
        }
      }
    });
    await context.sync();
  });
}

function insertCharacter(range: Word.Range, char: string) {
  const { name } = range.font;
  const inserted = range.insertText(char, "Replace");
  // Word changes the font to one such as Cambria Math, which would stay when the letter is changed back.
  if ((char.length > 1 || char === "ℎ") && name)
    inserted.font.name = name;
}

function setScript(font: Word.Font, script: Script) {
  // Turned off first, because turning one on is not documented to turn the other off.
  if (script !== "subscript")
    font.subscript = false;
  if (script !== "superscript")
    font.superscript = false;
  if (script !== "normal")
    font[script] = true;
}

export async function formatNmr(): Promise<void> {
  const nmrFormat = await getNmrFormat();
  await Word.run(async context => {
    const selection = await getPieces(context, context.document.getSelection());
    if (selection.text.trim() === "")
      throw new UserMessage("noSelection");
    const conversion = convertNmr(normalize(selection.text), nmrFormat);
    if (!conversion)
      throw new UserMessage("nmrNotRecognized");

    // The new text, and where characters need formatting in it.
    let text = "";
    const italics: number[] = [];
    const copies: { from: number; to: number; style?: CopyStyle }[] = [];
    for (const segment of conversion.segments) {
      if ("copyFrom" in segment) {
        for (let i = 0; i < segment.length; i++)
          copies.push({ from: segment.copyFrom + i, to: text.length + i, style: segment.style });
        text += selection.text.slice(segment.copyFrom, segment.copyFrom + segment.length);
      } else {
        if (segment.italic)
          italics.push(text.length);
        text += segment.text;
      }
    }

    const { start, length } = conversion;
    const [first, last, ...originals] = await locate(context, selection, [
      { start, length: 1 }, { start: start + length - 1, length: 1 },
      ...copies.map(c => ({ start: c.from, length: 1 })),
    ]);
    originals.forEach(range => range.load(COPIED_FONT.map(name => `font/${name}`).join(",")));

    const pieceAt = (position: number) => selection.pieces.filter(p => p.start <= position).at(-1)!;
    const firstPiece = pieceAt(start);
    let source = first!.expandTo(last!);
    if (conversion.to === "table") {
      // The table gets its own paragraphs when there is other text around.
      const before = firstPiece.paragraph.getRange("Start").expandTo(first!.getRange("Start"));
      const after = last!.getRange("End").expandTo(pieceAt(start + length - 1).paragraph.getRange("Content").getRange("End"));
      before.load("text");
      after.load("text");
      await context.sync();
      if (before.text !== "") {
        text = "\n" + text;
        italics.forEach((_, i) => italics[i]!++);
        copies.forEach(copy => copy.to++);
      }
      if (after.text !== "")
        text += "\n";
    } else {
      await context.sync();
      // When the selection starts in the paragraph above, the text continues that paragraph.
      // This reverses the conversion to a table, which leaves such a selection.
      const above = selection.pieces[selection.pieces.indexOf(firstPiece) - 1];
      if (above)
        source = above.range.getRange("End").expandTo(source);
    }

    const copyStyles = {
      none: {},
      italic: { italic: true },
      subscript: { subscript: true, superscript: false },
      superscript: { subscript: false, superscript: true },
    };
    const fonts = originals.map((range, i) => ({ ...Object.fromEntries(COPIED_FONT.map(name => [name, range.font[name]])), ...copyStyles[copies[i]!.style ?? "none"] }));
    const inserted = source.insertText(text, "Replace");
    inserted.font.set({ bold: false, italic: false, subscript: false, superscript: false });
    inserted.select();
    await context.sync();

    if (italics.length + copies.length > 0) {
      const result = await getPieces(context, inserted);
      if (result.text.trimEnd() !== text.trimEnd())
        throw new UserMessage("cannotLocate");
      const targets = await locate(context, result, [...italics, ...copies.map(c => c.to)].map(position => ({ start: position, length: 1 })));
      targets.forEach((range, i) => range.font.set(i < italics.length ? { italic: true } : fonts[i - italics.length]!));
      await context.sync();
    }
  });
}

export async function getNmrFormat(): Promise<NmrFormat> {
  return await Word.run(async context => {
    const property = context.document.properties.customProperties.getItemOrNullObject(NMR_FORMAT_PROPERTY);
    property.load("value,isNullObject");
    await context.sync();
    return property.isNullObject ? DEFAULT_NMR_FORMAT : nmrFormatFromLabel(String(property.value));
  });
}

export async function setNmrFormat(nmrFormat: NmrFormat): Promise<void> {
  await Word.run(async context => {
    context.document.properties.customProperties.add(NMR_FORMAT_PROPERTY, nmrFormat.label);
    await context.sync();
  });
}
