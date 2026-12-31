import type { Analyzer, Command } from "./commands.ts";
import { SINGLE_CHARGE_ION } from "./ions.ts";
import { HYPHEN, MINUS, RANGE } from "./normalize.ts";
import { B, W, group } from "./regex.ts";
import { FROM_SUBSCRIPT, FROM_SUPERSCRIPT, TO_SUBSCRIPT, TO_SUPERSCRIPT } from "./scripts.ts";

type SimpleKind = Exclude<Command["kind"], "replace">;

const ITALIC_PREFIXES = "syn|anti|meso|racemi|cis|trans|rel|l|d|dl|i|endo|exo|sec|tert|n|s|t|o|m|p|vic|gem|cisoid|transoid|r|t|c|ent|gache|erythro|threo";
const ELEMENTS = "H|He|Li|Be|B|C|N|O|F|Ne|Na|Mg|Al|Si|P|S|Cl|Ar|K|Ca|Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Ga|Ge|As|Se|Br|Kr|Rb|Sr|Y|Zr|Nb|Mo|Tc|Ru|Rh|Pd|Ag|Cd|In|Sn|Sb|Te|I|Xe|Cs|Ba|La|Ce|Pr|Nd|Pm|Sm|Eu|Gd|Tb|Dy|Ho|Er|Tm|Yb|Lu|Hf|Ta|W|Re|Os|Ir|Pt|Au|Hg|Tl|Pb|Bi|Po|At|Rn|Fr|Ra|Ac|Th|Pa|U|Np|Pu|Am|Cm|Bk|Cf|Es|Fm|Md|No|Lr";

const RE_R_DIGIT = new RegExp(String.raw`[A-Za-z](?<x>\d+(${RANGE}\d+)?)`, "dgu");
const RE_SUBSCRIPT = new RegExp(String.raw`[)}\]A-Za-z](?<x>\d+(${RANGE}\d+)?)`, "dgu");
// In square brackets, a sign before a letter or a digit is not a charge, as in [M-H]-.
const SIGN_IN_BRACKETS = String.raw`(?:\+|${MINUS})[A-Za-z0-9][^\[\]]*\]`;
// In a molecular formula such as C17H17N2O3+, the last number is a number of atoms. Two digits such as 62 in C4H4O62-
// are left to the rule for charges, and so are metals, as in C10H10Fe2+.
const MOLECULAR_ION = String.raw`(?<![A-Za-z0-9)\]}])C\d*H\d*(?:[A-Z][a-z]?\d*)*(?<=(?:[HBCNOFPSI]|Si|Cl|Br|Se)(?:[2-9]|1\d|[2-9][4-7]))(?=\+|${MINUS})`;
const RE_ION = new RegExp(String.raw`(?:${SINGLE_CHARGE_ION}|${MOLECULAR_ION}|[)}\]A-Za-z0-9])(?<x>(?![2-7]?${SIGN_IN_BRACKETS})[2-7]?(?:\+|${MINUS}))`, "dgu");
// Both words of cis-trans are italic, although no hyphen follows the second. An en dash is also used between them.
const PAIRS = [["cis", "trans"], ["trans", "cis"], ["syn", "anti"], ["anti", "syn"], ["endo", "exo"], ["exo", "endo"]]
  .map(([a, b]) => `${a}(?=${RANGE}${b}${B})|(?<=${B}${a}${RANGE})${b}${B}`).join("|");
const RE_ITALIC_PREFIX = new RegExp(`${B}(?<x>(?:${ITALIC_PREFIXES})(?=${HYPHEN})|${PAIRS})`, "dgu");
const RE_STEREO = new RegExp(`${B}\\d*(?<x>E|Z|EZ|ZE|R|S|RS|SR)${B}`, "dgu");
const RE_SMALL_CAPS = new RegExp(`${B}(?<x>D|L|DL)${HYPHEN}`, "dgu");
const RE_ELEMENT = new RegExp(`${B}\\d*(?<x>${ELEMENTS})${B}`, "dgu");

function find(text: string, regex: RegExp, kind: SimpleKind): Command[] {
  return [...text.matchAll(regex)].map(match => {
    const { start, length } = group(match, "x")!;
    return { kind, start, length };
  });
}

const findPrefixes: Analyzer = text => [
  ...find(text, RE_ITALIC_PREFIX, "italic"),
  ...find(text, RE_STEREO, "italic"),
  ...find(text, RE_SMALL_CAPS, "smallCaps"),
];

const findTripleBonds: Analyzer = text =>
  [...text.matchAll(/#/g)].map(match => ({ kind: "replace", start: match.index, length: 1, text: "≡" }));

export const analyzeSubDigits: Analyzer = text => find(text, RE_R_DIGIT, "changeScript");

export const analyzeChemFormula: Analyzer = text => [
  ...findPrefixes(text),
  ...find(text, RE_SUBSCRIPT, "subscript"),
  ...findTripleBonds(text),
];

export const analyzeIonFormula: Analyzer = text => [
  ...find(text, RE_SUBSCRIPT, "subscript"),
  ...find(text, RE_ION, "superscript"),
  ...findTripleBonds(text),
];

export const analyzeChemName: Analyzer = text => [
  ...findPrefixes(text),
  ...find(text, RE_ELEMENT, "italic"),
];

// [α]D20 +25.4° (c 1.23, CHCl3)
const RE_ALPHA_D = new RegExp(
  String.raw`\[(?<a>a|α)\](?<d>D)(?<temp>\d\d(?:\.\d)?)?${B} (?<deg>(?:\+|${MINUS})\d+(?:\.\d+)?°?)?( \((?<c>c) (?<conc>\d+(?:\.\d+)?)(?:, (?<solv>.+))?\))?`, "dgu");

export const analyzeOpticalRotation: Analyzer = text => {
  const commands: Command[] = [];
  for (const match of text.matchAll(RE_ALPHA_D)) {
    const add = (name: string, kind: SimpleKind) => {
      const g = group(match, name);
      if (g)
        commands.push({ kind, start: g.start, length: g.length });
    };
    const a = group(match, "a")!;
    if (a.text !== "α")
      commands.push({ kind: "replace", start: a.start, length: a.length, text: "α" });
    add("d", "subscript");
    add("temp", "superscript");
    add("c", "italic");
  }
  return commands;
};

const NAME = String.raw`(?<name>(${W}+\.?)( ${W}+\.?)*)`;
const YEAR = String.raw`(?<year>\d\d\d\d)`;
const MONTH = "(January|February|March|April|May|June|July|August|September|October|November|December|Jan.|Feb.|Mar.|Apr.|May.|Jun.|Jul.|Aug.|Sept.|Oct.|Nov.|Dec.)";
const VOLUME = String.raw`(?<volume>(ED${HYPHEN})?\d+)`;
const NO = String.raw`\d+`;
const PAGES = String.raw`((A|e)?\d+(${RANGE}(A|e)?\d+)?)`;

/** Each style, with the kinds of formatting for its groups. */
const JOURNAL_STYLES: { pattern: string; format: [string, SimpleKind][] }[] = [
  { // ACS: J. Am. Chem. Soc. 2001, 123, 4567-4569.
    pattern: String.raw`${NAME} ${YEAR}, ${VOLUME}(\(${NO}\))?, ${PAGES}`,
    format: [["name", "italic"], ["year", "bold"], ["volume", "italic"]],
  },
  { // Nature: J. Am. Chem. Soc. 123, 4567-4569 (2001).
    pattern: String.raw`${NAME} ${VOLUME}(\(${NO}\))?, ${PAGES} \(${YEAR}\)`,
    format: [["name", "italic"], ["volume", "bold"]],
  },
  { // IEEE Transactions on Image Processing, vol. 19, no. 9, pp. 2265-77, 2010.
    pattern: String.raw`${NAME}, ([Vv]ol\. ${VOLUME}, ([Nn]o\. ${NO}, )?pp\. ${PAGES}, (${MONTH} )?${YEAR}|to be published)`,
    format: [["name", "italic"]],
  },
];

const JOURNAL_REGEXES = JOURNAL_STYLES.map(({ pattern, format }) => ({
  whole: new RegExp(String.raw`^${pattern}\.?\s*$`, "du"),
  part: new RegExp(String.raw`${B}${pattern}\.`, "dgu"),
  format,
}));

export const analyzeJournalReference: Analyzer = text => {
  const toCommands = (match: RegExpMatchArray, format: [string, SimpleKind][]): Command[] =>
    format.map(([name, kind]) => {
      const { start, length } = group(match, name)!;
      return { kind, start, length };
    });

  for (const { whole, format } of JOURNAL_REGEXES) {
    const match = whole.exec(text);
    if (match)
      return toCommands(match, format);
  }
  return JOURNAL_REGEXES.flatMap(({ part, format }) =>
    [...text.matchAll(part)].flatMap(match => toCommands(match, format)));
};

/** Must be given the text as it is, not normalized. */
export const analyzeStyleByChar: Analyzer = text => {
  const chars = text.split("");
  const isStyled = (c: string) => FROM_SUBSCRIPT.has(c) || FROM_SUPERSCRIPT.has(c);
  const isStylable = (c: string) => TO_SUBSCRIPT.has(c) || TO_SUPERSCRIPT.has(c);
  const unstyle = chars.some(isStyled);
  const target = unstyle ? isStyled : isStylable;
  return chars.flatMap((c, start): Command[] =>
    target(c) ? [{ kind: unstyle ? "unstyleByChar" : "styleByChar", start, length: 1 }] : []);
};
