import { MINUS, RANGE, toHyphenMinus } from "./normalize.ts";
import { group } from "./regex.ts";

export interface NmrFormat {
  /** Also the value saved in the document, which the VSTO add-in reads. Do not translate or change. */
  label: string;
  integrationFirst: boolean;
  italicJ: boolean;
}

export const NMR_FORMATS = {
  IPJC: { label: "1H, d, *J* = 7.3 Hz", integrationFirst: true, italicJ: true },
  PJIC: { label: "d, *J* = 7.3 Hz, 1H", integrationFirst: false, italicJ: true },
  PlainIPJC: { label: "1H, d, J = 7.3 Hz", integrationFirst: true, italicJ: false },
  PlainPJIC: { label: "d, J = 7.3 Hz, 1H", integrationFirst: false, italicJ: false },
} satisfies Record<string, NmrFormat>;

export const DEFAULT_NMR_FORMAT: NmrFormat = NMR_FORMATS.IPJC;

export const nmrFormatFromLabel = (label: string | undefined): NmrFormat =>
  Object.values(NMR_FORMATS).find(f => f.label === label) ?? DEFAULT_NMR_FORMAT;

export interface Peak {
  shift: string;
  integration?: string;
  pattern?: string;
  couplings?: string[];
  /** Position of coupling constants that name atoms or the number of bonds, as in 3J3,4 = 7.9 Hz. They are kept as they are, with the formatting. */
  labeled?: { start: number; length: number };
  /** Position of the comment, whose formatting has to be kept. */
  comment?: { start: number; length: number };
}

/** A piece of the converted text: typed text, or a copy of a part of the original with its formatting. */
export type Segment = { text: string; italic?: boolean } | { copyFrom: number; length: number; style?: CopyStyle };

/** Formatting that is added to a copy. */
export type CopyStyle = "italic" | "subscript" | "superscript";

export interface NmrConversion {
  to: "text" | "table";
  /** The part of the original to replace. */
  start: number;
  length: number;
  segments: Segment[];
}

const SHIFT = String.raw`(?<shift>(?:\+|${MINUS})?\d+(?:\.\d*)?(?:(?: ?${RANGE} ?| to )(?:\+|${MINUS})?\d+(?:\.\d*)?)?)`;
const INTEGRATION = String.raw`(?<integration>\d+(?:\.\d+)? ?(?!Hz)[A-Z][a-z]?)`;
// qi, qu, st, and sxt are short for quintet or sextet. c, ls, and sl are Spanish or Portuguese: cuarteto and broad singlet.
const PATTERN = String.raw`(?<pattern>(?:(?:br\.?|app?\.?|broad),? |br?\.?)?(?:m|s|h|c|oct|[dtqp]{1,5}|d[hm]|ds|qn|qi|qu|quint?|quintet|st|sxt|sext|sextet|sept?|septet|hept|heptet|heptuplet|ls|sl)\.?(?:,? ?br\.?|,? broad)?|br\.?)`;
const J = String.raw`\d+(?:\.\d+)?(?:\s*Hz)?`;
const COUPLINGS = String.raw`(?<couplings>${J}(?:\s*,\s*${J})*)`;
const SEPARATOR = String.raw`(?:\s*[,;]\s*(?:and )?| and )`;
// A name such as J7,6, 3J3,4, 2JHF, or Jtrans.
const ATOMS = String.raw`[A-Za-z0-9*'\u2032\u2033]{1,8}`;
const LABEL = String.raw`(?:[1-9] ?)?J(?: ?\(?${ATOMS}(?:(?:, ?|[\-\u2010\u2013/])${ATOMS})*\)?)?`;
const LABELED_J = String.raw`(?:${LABEL} ?= ?)*${LABEL} ?[=<] ?${J}(?:${SEPARATOR}${J})*`;
const LABELED = `(?<labeled>${LABELED_J}(?:${SEPARATOR}${LABELED_J})*)`;
// J1 and J2 are read as the first and the second value. Others, such as 3J, say more than their order.
const TEXT_COUPLINGS = String.raw`(?:J[1-9]? ?= ?(?<couplings>${J}(?:${SEPARATOR}(?:J[1-9]? ?= ?)?${J})*)|${LABELED})`;
const TABLE_COMMENT = String.raw`(?<comment>[^\t\r\n]*)`;
// Data that were not read must not be hidden in the comment: coupling constants, integrations, lone numbers, and the next
// peak, which follows a closing parenthesis.
const NOT_READ = String.raw`(?!.*(?:${LABEL} ?[=<]|\d ?Hz))(?!(?:.*[,;])? ?\d+(?:\.\d+)?(?: ?H)?(?:[,;]|\)?$))`;
const SHORT_COMMENT = String.raw`(?<comment>${NOT_READ}\S*)`;
const COMMENT = String.raw`(?<comment>${NOT_READ}(?:[^()\r\n]|\((?:[^()\r\n]|\([^()\r\n]*\))*\))*)`;
// A comment before the coupling constants, as in 6.97 (d, 1H, H-7, J7,6 = 3.6 Hz).
const OTHER_DATA = String.raw`${LABEL} ?[=<]|\d ?Hz`;
const NUMBER_IN_LIST = String.raw`\d+(?:\.\d+)?(?: ?H)?[,;]`;
const COMMENT_BEFORE_J = String.raw`(?<comment>(?! ?${NUMBER_IN_LIST})(?:(?!${OTHER_DATA}|[,;] ?${NUMBER_IN_LIST})(?:[^()\r\n]|\((?:(?!${OTHER_DATA})[^()\r\n]|\([^()\r\n]*\))*\)))+?)`;

const re = (pattern: string) => new RegExp(`^${pattern}$`, "du");
const RE_TAB_INTEGRATION_FIRST = re(String.raw`${SHIFT}(?:\t(?:${INTEGRATION})?)?(?:\t(?:${PATTERN})?)?(?:\t(?:${COUPLINGS}|${LABELED})?)?(?:\t${TABLE_COMMENT})?`);
const RE_TAB_PATTERN_FIRST = re(String.raw`${SHIFT}(?:\t(?:${PATTERN})?)?(?:\t(?:${COUPLINGS}|${LABELED})?)?(?:\t(?:${INTEGRATION})?)?(?:\t${TABLE_COMMENT})?`);
// 1.35 ppm (s, 3H). The unit is left out of the table.
const TEXT_SHIFT = `${SHIFT}(?: ?ppm)?`;
const RE_TEXT = [
  // 1.23 (1H, d, J = 7.3 Hz, CH)
  re(String.raw`${TEXT_SHIFT}(?: \(${INTEGRATION}(?:, ?${PATTERN}(?:, ?${TEXT_COUPLINGS})?)?(?:[,;] ?${COMMENT})?\))?`),
  // 1.23 (d, J = 7.3 Hz, 1H, CH)
  re(String.raw`${TEXT_SHIFT} \((?:${PATTERN}(?:, ?${TEXT_COUPLINGS})?, ?)?${INTEGRATION}(?:[,;] ?${COMMENT})?\)`),
  // 1.23 (d, 1H, J = 7.3 Hz, CH)
  re(String.raw`${TEXT_SHIFT} \(${PATTERN}, ?${INTEGRATION}, ?${TEXT_COUPLINGS}(?:[,;] ?${COMMENT})?\)`),
  // 14.6 (CH3). A single letter is a comment, because it is often the name of an atom.
  re(String.raw`${TEXT_SHIFT} \(${SHORT_COMMENT}\)`),
  // 14.6 (d, J = 7.3 Hz) and 14.6 (d, CH)
  re(String.raw`${TEXT_SHIFT} \(${PATTERN}, ?${TEXT_COUPLINGS}(?:[,;] ?${COMMENT})?\)`),
  re(String.raw`${TEXT_SHIFT} \(${PATTERN}[,;] ?${COMMENT}\)`),
  // 1.23 (d, 1H, CH, J = 7.3 Hz) and 1.23 (1H, d, CH, J = 7.3 Hz)
  re(String.raw`${TEXT_SHIFT} \((?:${INTEGRATION}, ?)?${PATTERN}[,;] ?${COMMENT_BEFORE_J}[,;] ?${TEXT_COUPLINGS}\)`),
  re(String.raw`${TEXT_SHIFT} \(${PATTERN}, ?${INTEGRATION}[,;] ?${COMMENT_BEFORE_J}[,;] ?${TEXT_COUPLINGS}\)`),
];

function toPeak(match: RegExpExecArray, offset: number): Peak {
  const value = (name: string) => match.groups![name]?.trim() ? match.groups![name] : undefined;
  const range = (name: string) => {
    const g = value(name) === undefined ? undefined : group(match, name);
    return g && { start: g.start + offset, length: g.length };
  };
  return {
    shift: toHyphenMinus(match.groups!["shift"]!),
    integration: value("integration"),
    pattern: value("pattern"),
    couplings: value("couplings")?.match(/(?<![\d.J])\d+(?:\.\d+)?/g) ?? undefined,
    labeled: range("labeled"),
    comment: range("comment"),
  };
}

export function parseTableLine(line: string, offset = 0): Peak | undefined {
  const matches = [RE_TAB_INTEGRATION_FIRST, RE_TAB_PATTERN_FIRST].map(r => r.exec(line));
  const match = matches.find(m => m?.groups!["integration"]) ?? matches.find(m => m);
  return match ? toPeak(match, offset) : undefined;
}

export function parseTextItem(item: string, offset = 0): Peak | undefined {
  for (const regex of RE_TEXT) {
    const match = regex.exec(item);
    if (match)
      return toPeak(match, offset);
  }
  return undefined;
}

/** Splits at commas outside parentheses. Returns undefined when a parenthesis is not closed. */
export function splitItems(text: string): { start: number; text: string }[] | undefined {
  const items: { start: number; text: string }[] = [];
  let start = 0;
  let depth = 0;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (c === "(")
      depth++;
    else if (c === ")")
      depth = Math.max(0, depth - 1);
    else if (c === undefined || (c === "," && depth === 0)) {
      if (depth > 0)
        return undefined;
      while (start < i && text[start] === " ")
        start++;
      if (start < i || c !== undefined)
        items.push({ start, text: text.slice(start, i) });
      start = i + 1;
    }
  }
  return items;
}

// The number of bonds, J, and the names of atoms, as in 3J6,7. The number in J1 and J2 belongs to the symbol. Names in
// parentheses are not formatted.
const RE_LABEL_PARTS = new RegExp(String.raw`(?<![A-Za-z0-9.])(?:(?<bonds>[1-9]) ?)?(?<symbol>J(?:[1-9](?= ?[=<]))?)(?: ?(?<atoms>${ATOMS}(?:(?:, ?|[\-\u2010\u2013/])${ATOMS})*)(?= ?[=<]))?`, "dgu");

/** Copies coupling constants with names, and formats the names. J becomes italic if the format says so. */
function copyLabeled(text: string, { start, length }: { start: number; length: number }, format: NmrFormat): Segment[] {
  const segments: Segment[] = [];
  let from = start;
  const end = start + length;
  const copyTo = (to: number, style?: CopyStyle) => {
    if (to > from)
      segments.push({ copyFrom: from, length: to - from, ...(style && { style }) });
    from = to;
  };
  for (const match of text.slice(start, end).matchAll(RE_LABEL_PARTS)) {
    for (const [name, style] of [["bonds", "superscript"], ["symbol", "italic"], ["atoms", "subscript"]] as const) {
      const position = match.indices!.groups![name];
      if (!position || (style === "italic" && !format.italicJ))
        continue;
      copyTo(start + position[0]);
      copyTo(start + position[1], style);
    }
  }
  copyTo(end);
  return segments;
}

/** Skips spaces, line breaks, and δ before the first peak. */
const bodyStart = (text: string) => /^\s*δ?\s*/.exec(text)![0].length;

function tableToText(text: string, format: NmrFormat): NmrConversion | undefined {
  const start = bodyStart(text);
  const body = text.slice(start).replace(/[\r\n]+\.?\s*$/, "");
  const segments: Segment[] = [];
  let offset = start;
  for (const line of body.split("\n")) {
    const peak = parseTableLine(line, offset);
    if (!peak)
      return undefined;
    offset += line.length + 1;

    if (segments.length > 0)
      segments.push({ text: ", " });
    segments.push({ text: peak.shift });

    const integration: Segment[][] = peak.integration ? [[{ text: peak.integration }]] : [];
    const pattern: Segment[][] = [];
    if (peak.pattern)
      pattern.push([{ text: peak.pattern }]);
    if (peak.couplings)
      pattern.push([{ text: "J", italic: format.italicJ }, { text: ` = ${peak.couplings.join(", ")} Hz` }]);
    if (peak.labeled)
      pattern.push(copyLabeled(text, peak.labeled, format));
    const details = format.integrationFirst ? [...integration, ...pattern] : [...pattern, ...integration];
    if (peak.comment)
      details.push([{ copyFrom: peak.comment.start, length: peak.comment.length }]);
    if (details.length > 0) {
      details.forEach((detail, i) => segments.push({ text: i === 0 ? " (" : ", " }, ...detail));
      segments.push({ text: ")" });
    }
  }
  return { to: "text", start, length: body.length, segments };
}

function textToTable(text: string, format: NmrFormat): NmrConversion | undefined {
  const start = bodyStart(text);
  const body = text.slice(start).trimEnd().replace(/\.$/, "");
  const items = splitItems(body);
  if (!items || items.length === 0)
    return undefined;
  const segments: Segment[] = [];
  for (const item of items) {
    const peak = parseTextItem(item.text, start + item.start);
    if (!peak)
      return undefined;
    const integration = `\t${peak.integration ?? ""}`;
    segments.push({ text: (segments.length > 0 ? "\n" : "") + peak.shift + (format.integrationFirst ? integration : "") + `\t${peak.pattern ?? ""}\t${peak.couplings?.join(", ") ?? ""}` });
    if (peak.labeled)
      segments.push(...copyLabeled(text, peak.labeled, format));
    segments.push({ text: (format.integrationFirst ? "" : integration) + "\t" });
    if (peak.comment)
      segments.push({ copyFrom: peak.comment.start, length: peak.comment.length });
  }
  return { to: "table", start, length: body.length, segments };
}

/** Converts a tab-separated table to running text, or the other way around. Lines are separated by "\n". */
export function convertNmr(text: string, format: NmrFormat): NmrConversion | undefined {
  return tableToText(text, format) ?? textToTable(text, format);
}
