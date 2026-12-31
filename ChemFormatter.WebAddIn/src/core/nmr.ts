import { HYPHEN, MINUS, toHyphenMinus } from "./normalize.ts";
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
  /** Position of the comment, whose formatting has to be kept. */
  comment?: { start: number; length: number };
}

/** A piece of the converted text: typed text, or a copy of a part of the original with its formatting. */
export type Segment = { text: string; italic?: boolean } | { copyFrom: number; length: number };

export interface NmrConversion {
  to: "text" | "table";
  /** The part of the original to replace. */
  start: number;
  length: number;
  segments: Segment[];
}

const SHIFT = String.raw`(?<shift>(?:\+|${MINUS})?\d+(?:\.\d*)?(?:${HYPHEN}(?:\+|${MINUS})?\d+(?:\.\d*)?)?)`;
const INTEGRATION = String.raw`(?<integration>\d+(?:\.\d+)?[A-Z][a-z]?)`;
const PATTERN = "(?<pattern>(?:br )?(?:m|s|d|t|q|quin|sext|sep|oct|dd|dt|dq|td|tt|tq|qd|qt|qq))";
const J = String.raw`\d+(?:\.\d+)?(?:\s+Hz)?`;
const COUPLINGS = String.raw`(?<couplings>${J}(?:\s*,\s*${J})*)`;
const COMMENT = String.raw`(?<comment>\S*)`;

const re = (pattern: string) => new RegExp(`^${pattern}$`, "du");
const RE_TAB_INTEGRATION_FIRST = re(String.raw`${SHIFT}(?:\t(?:${INTEGRATION})?)?(?:\t(?:${PATTERN})?)?(?:\t(?:${COUPLINGS})?)?(?:\t${COMMENT})?`);
const RE_TAB_PATTERN_FIRST = re(String.raw`${SHIFT}(?:\t(?:${PATTERN})?)?(?:\t(?:${COUPLINGS})?)?(?:\t(?:${INTEGRATION})?)?(?:\t${COMMENT})?`);
const RE_TEXT_COMMENT_ONLY = re(String.raw`${SHIFT}(?: \(${COMMENT}\))?`);
const RE_TEXT_INTEGRATION_FIRST = re(String.raw`${SHIFT}(?: \(${INTEGRATION}(?:, ${PATTERN}(?:, J = ${COUPLINGS})?)?(?:, ${COMMENT})?\))?`);
const RE_TEXT_PATTERN_FIRST = re(String.raw`${SHIFT}(?: \((?:${PATTERN}(?:, J = ${COUPLINGS})?, )?${INTEGRATION}(?:, ${COMMENT})?\))?`);

function toPeak(match: RegExpExecArray, offset: number): Peak {
  const value = (name: string) => match.groups![name]?.trim() ? match.groups![name] : undefined;
  const comment = value("comment") === undefined ? undefined : group(match, "comment");
  return {
    shift: toHyphenMinus(match.groups!["shift"]!),
    integration: value("integration"),
    pattern: value("pattern"),
    couplings: value("couplings")?.match(/\d+(?:\.\d+)?/g) ?? undefined,
    comment: comment && { start: comment.start + offset, length: comment.length },
  };
}

export function parseTableLine(line: string, offset = 0): Peak | undefined {
  const matches = [RE_TAB_INTEGRATION_FIRST, RE_TAB_PATTERN_FIRST].map(r => r.exec(line));
  const match = matches.find(m => m?.groups!["integration"]) ?? matches.find(m => m);
  return match ? toPeak(match, offset) : undefined;
}

export function parseTextItem(item: string, offset = 0): Peak | undefined {
  for (const regex of [RE_TEXT_INTEGRATION_FIRST, RE_TEXT_PATTERN_FIRST, RE_TEXT_COMMENT_ONLY]) {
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
    const pattern = `\t${peak.pattern ?? ""}\t${peak.couplings?.join(", ") ?? ""}`;
    segments.push({
      text: (segments.length > 0 ? "\n" : "") + peak.shift
        + (format.integrationFirst ? integration + pattern : pattern + integration) + "\t",
    });
    if (peak.comment)
      segments.push({ copyFrom: peak.comment.start, length: peak.comment.length });
  }
  return { to: "table", start, length: body.length, segments };
}

/** Converts a tab-separated table to running text, or the other way around. Lines are separated by "\n". */
export function convertNmr(text: string, format: NmrFormat): NmrConversion | undefined {
  return tableToText(text, format) ?? textToTable(text, format);
}
