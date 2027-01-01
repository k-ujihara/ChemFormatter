import type { Analyzer, Command } from "./commands.ts";
import { HYPHEN_IN_LIGAND, endsWithAtoms } from "./ions.ts";
import { HYPHEN, MINUS, RANGE } from "./normalize.ts";
import { B, W, group } from "./regex.ts";
import { FROM_MATH, FROM_SMALL_CAPITAL, FROM_SUBSCRIPT, FROM_SUPERSCRIPT, TO_SMALL_CAPITAL, TO_SUBSCRIPT, hasMathCharacter, style } from "./scripts.ts";

type SimpleKind = Exclude<Command["kind"], "replace" | "character" | "styleByChar">;

const ITALIC_PREFIXES = "syn|anti|meso|racemi|cis|trans|rel|l|d|dl|i|endo|exo|sec|tert|n|s|t|o|m|p|vic|gem|cisoid|transoid|r|t|c|ent|gauche|erythro|threo|rac|ambo|allo|myo|scyllo|chiro|sn|aci|sym|ortho|para|peri|ipso|fac|nido|closo|arachno|catena";
// These are also parts of ordinary words, such as k-mer-based and meta-analysis. The co of a copolymer is between hyphens. The prefixes of sugars follow D or L, as in D-gluco-hexose.
const ITALIC_PREFIXES_IN_CONTEXT = `(?<=${HYPHEN})co|(?<!${HYPHEN})mer|meta(?!${HYPHEN}(?:analy|regress|hybrid|inflamm))|(?<=${B}\\d*(?:D|L|DL)${HYPHEN})(?:gluco|manno|galacto|gulo|altro|ido|talo|ribo|arabino|xylo|lyxo|glycero)`;
const ELEMENTS = "H|He|Li|Be|B|C|N|O|F|Ne|Na|Mg|Al|Si|P|S|Cl|Ar|K|Ca|Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Ga|Ge|As|Se|Br|Kr|Rb|Sr|Y|Zr|Nb|Mo|Tc|Ru|Rh|Pd|Ag|Cd|In|Sn|Sb|Te|I|Xe|Cs|Ba|La|Ce|Pr|Nd|Pm|Sm|Eu|Gd|Tb|Dy|Ho|Er|Tm|Yb|Lu|Hf|Ta|W|Re|Os|Ir|Pt|Au|Hg|Tl|Pb|Bi|Po|At|Rn|Fr|Ra|Ac|Th|Pa|U|Np|Pu|Am|Cm|Bk|Cf|Es|Fm|Md|No|Lr";

const RE_R_DIGIT = new RegExp(String.raw`[A-Za-z](?<x>\d+(${RANGE}\d+)?)`, "dgu");
/** Cp* and Cp'. */
export const DECORATED_CP = String.raw`Cp[*'\u2032\u2033]+`;
// After CnHm, a number after a hyphen is a position, not the end of a range, as in C6H3-3,5-(CF3)2.
const RE_SUBSCRIPT = new RegExp(String.raw`(?:[)}\]A-Za-z]|${DECORATED_CP})(?<x>\d+((?<!C\d*H\d+)${RANGE}\d+)?)`, "dgu");
/** Names of ligands in which the numbers are not numbers of atoms, such as N4Py with four N atoms and ED3A with three acetate groups. H3ED3A has three H atoms, and PY5Me2 two Me groups. */
export const NAMES_WITH_NUMBERS = "N4Py N3Py N3PyQ N3PyI N3PyBzim N2Py2Qn N2Py2B N2Py2I N2Py2Bzim N2Py2Pz 2PyN2Q PY5 ED3A";
const RE_NAME_WITH_NUMBERS = new RegExp(String.raw`(?<![A-Za-z0-9)\]}])(?:H[2-9]?)?(?<x>${NAMES_WITH_NUMBERS.replaceAll(" ", "|")})(?=Me2(?![A-Za-z])|(?![A-Za-z]|[0-9](?!\+|${MINUS})))`, "dgu");
// In square brackets, a sign before a letter or a digit is not a charge, as in [M-H]-.
const SIGN_IN_BRACKETS = String.raw`(?:\+|${MINUS})[A-Za-z0-9][^\[\]]*\]`;
// In a molecular formula such as C17H17N2O3+, the last number is a number of atoms. Two digits such as 62 in C4H4O62-
// are left to the rule for charges, and so are metals, as in C10H10Fe2+.
const MOLECULAR_ION = String.raw`(?<![A-Za-z0-9)\]}])C\d*H\d*(?:[A-Z][a-z]?\d*)*(?<=(?:[HBCNOFPSI]|Si|Cl|Br|Se)(?:[2-9]|1\d|[2-9][4-7]))(?=\+|${MINUS})`;
// A charge has one digit from 2 to 7, but can be larger after a square bracket, as in [W4O16]8-, and in large oxoanions such as Nb6O198-.
// A number from 12 to 17 is a number of atoms, as in C2B7H12-, because 1 is not written. The hyphen in cis-[CrCl2(NH3)4]+ is not a charge.
const CHARGE = String.raw`(?:(?<=\])(?:1\d?|[2-9])|(?<=O\d{2})8(?=${MINUS})|(?<!(?<!\d)1)[2-7])?`;
const NOT_AFTER_PREFIX = String.raw`(?<!(?<![A-Za-z])(?:[Cc]is|[Tt]rans|[Ff]ac|[Mm]er|[Rr]ac|[Mm]eso|[Ss]yn|[Aa]nti|[Cc]loso|[Nn]ido|[Aa]rachno)(?=${MINUS}[A-Z\[(]))(?<![\u03b7\u03ba\u03bc\u00b5][0-9]{0,2}(?=${MINUS}))`;
// The hyphens around positions, as in C6H3-3,5-(CF3)2 and 1,2-Me2, are not charges.
const NOT_AROUND_POSITION = String.raw`(?<!C[0-9]*H[0-9]+(?=${MINUS}[0-9]))(?<!(?:,|H[0-9]+${MINUS})[0-9]{1,2}(?=${MINUS}[A-Z(]))`;
const RE_ION = new RegExp(String.raw`(?:${MOLECULAR_ION}|${DECORATED_CP}|[)}\]A-Za-z0-9])${NOT_AFTER_PREFIX}(?<x>(?!${CHARGE}${SIGN_IN_BRACKETS})${CHARGE}${NOT_AROUND_POSITION}(?!${HYPHEN_IN_LIGAND})(?:\+|${MINUS}))`, "dgu");
// The two digits in C20H22+ are a number of atoms, but in C12H82+ they are C12H8 and 2+, because 82 atoms are too many.
const RE_HYDROCARBON_ION = new RegExp(String.raw`(?<![A-Za-z0-9)\]}])C(?<c>\d*)H(?<h>[2-9][23])(?=\+|${MINUS})`, "gu");
// Both words of cis-trans are italic, although no hyphen follows the second. An en dash is also used between them.
const PAIRS = [["cis", "trans"], ["trans", "cis"], ["syn", "anti"], ["anti", "syn"], ["endo", "exo"], ["exo", "endo"]]
  .map(([a, b]) => `${a}(?=${RANGE}${b}${B})|(?<=${B}${a}${RANGE})${b}${B}`).join("|");
const RE_ITALIC_PREFIX = new RegExp(`${B}(?<x>(?:${ITALIC_PREFIXES}|${ITALIC_PREFIXES_IN_CONTEXT})(?=${HYPHEN})|${PAIRS})`, "dgu");
// A locant of a fused ring has a letter, as in 8aR and 3a1R.
const LOCANT = "(?:\\d+[a-z]?\\d*)?";
const RE_STEREO = new RegExp(`${B}${LOCANT}(?<x>E|Z|EZ|ZE|R|S|RS|SR)${B}`, "dgu");
const RE_SMALL_CAPS = new RegExp(`${B}\\d*(?<x>D|L|DL)${HYPHEN}`, "dgu");
// A nitrogen atom with a number, as in N1-benzyl-N2,N2-dimethylethane-1,2-diamine. N2-flow and N2-purged are about the gas.
const NUMBERED_N = String.raw`N(?!2${HYPHEN}(?:adsor|atm|fill|fix|flow|flush|free|gas|purg|saturat|sparg))(?=\d{1,2}['\u2032]*(?:,N\d|${HYPHEN}[A-Za-z0-9(\[]))`;
const RE_ELEMENT = new RegExp(`${B}(?:${LOCANT}(?<x>${ELEMENTS})${B}|(?<n>${NUMBERED_N}))`, "dgu");
// The letters of a fused ring, as in benzo[d]thiazole and [1,2-a:3,4-b']. More than one letter is a run, as in [cd] and [ghi]. [a]D is an optical rotation.
const FUSION = String.raw`(?:(?:[0-9]+['′″]*,)*[0-9]+['′″]*${HYPHEN})?[a-z]+['′″]*`;
const RE_FUSION = new RegExp(String.raw`\[${FUSION}(?:[,:;]${FUSION})*\](?! ?(?:[0-9]{2}(?:\.[0-9])? ?)?D)`, "gu");
// Ar with F as a superscript is a fluorinated aryl group, as in BArF4 and B(ArF)4. In BArF24, 24 is the number of fluorine atoms. ArF alone is argon fluoride.
const RE_FLUORINATED_ARYL = /(?<=(?:BAr|\(Ar))(?<x>F)(?=(?<=BArF)[2-4](?![0-9])|(?<=\(ArF)\))/dgu;
// The number of atoms that are bound, as in (η5-C5H5).
const RE_HAPTICITY = new RegExp(String.raw`[\u03b7\u03ba](?<x>[1-9][0-9]?)(?=${HYPHEN})`, "dgu");
// Mass numbers of bromine and chlorine. 1179 in C18H1179Br is 11 and 79, but 35 in C20H35Cl is a number of atoms.
const RE_MASS_NUMBER = /(?:(?<![A-Za-z0-9)\]}])|(?<=[A-Za-z)\]}][1-9][0-9]{0,2}|Br|Cl))(?<x>(?:79|81)(?=Br)|(?:35|37)(?=Cl))/dgu;

/** Mass numbers of other elements. 12C and 16O are left out, because 12CO2 and 16O2 have coefficients. */
export const ISOTOPES = "B 10 11,C 11 13 14,N 14 15,O 17 18,F 18 19,Na 23,Al 27,Si 29 30,P 31 32 33,S 32 33 34 35,Fe 54 56 57,Co 57 59 60,Ni 58 60 61,Cu 63 64 65,Zn 64 66 67 68,Ga 67 68 69 71,Ge 70 72 73 74 76,As 75,Se 74 75 76 77 78 80 82,Rb 85 87,Y 89 90,Zr 89 90,Mo 92 94 95 96 97 98 100,Tc 99 99m,Ru 96 98 99 100 101 102 104,Rh 103,Pd 102 104 105 106 108 110,Ag 107 109,Cd 110 111 112 113 114 116,In 111 113 115,Sn 112 114 115 116 117 118 119 120 122 124,Sb 121 123,Te 120 122 123 124 125 126 128 130,I 123 124 125 127 131,Xe 129 131,Cs 133 137,Lu 177,W 180 182 183 184 186,Re 185 186 187 188,Os 186 187 188 189 190 192,Ir 191 192 193,Pt 192 194 195 196 198,Au 197 198,Hg 196 198 199 200 201 202 204,Tl 203 205,Pb 204 206 207 208,Bi 209 213,At 211,Ra 223 226,Ac 225,Th 227 232,U 233 235 238,Pu 238 239 240";
/** In formulas without carbon, the mass number can follow the number of these atoms or groups, as in H218O. Large numbers of other atoms are common in clusters. */
export const COUNTED_BEFORE_MASS = "H D N O F P S Si B Cl Br I Se Li Na K Me Et Pr Bu Ph Ar Cy ) ]";
const MASS_NUMBERS = new Map(ISOTOPES.split(",").map(item => [item.split(" ")[0]!, item.split(" ").slice(1)]));
const RE_FIRST_MASS_NUMBER = /(?<![A-Za-z0-9)\]}]|[0-9][.,])(?<x>[1-9][0-9]{1,2}m?)(?=(?<element>[A-Z][a-z]?))/dgu;
// A number in a chemical equation is a coefficient, as in 2 C6H6 + 15 O2.
const RE_BEFORE_COEFFICIENT = /[+\u2192\u21cc] ?$/u;
const RE_AFTER_COEFFICIENT = /^[A-Za-z0-9()[\]]* [+\u2192\u21cc]/u;
// 1H can also be an integration or a locant, and 7Li can have a coefficient, so they are read only in the names of NMR methods, as in 13C{1H} NMR.
const RE_NMR_MASS_NUMBER = /(?<![A-Za-z0-9.])(?<x>[123](?=H)|[67](?=Li))(?=[A-Z][a-z]?(?:\}|(?:[- ,/\u2010\u2013]|, | and )(?:NMR|[0-9]{2}[CNPF](?![A-Za-z0-9]))))/dgu;
const RE_LATER_MASS_NUMBER = /(?<atom>[A-Z][a-z]?|[)\]])(?<digits>[1-9][0-9]{1,5})(?=(?<element>[A-Z][a-z]?))/gu;
const RE_CARBON_BEFORE = /(?<![A-Za-z])C(?<c>[0-9]*)(?:[A-Z][a-z]?[0-9]*)*$/u;

function find(text: string, regex: RegExp, kind: SimpleKind): Command[] {
  return [...text.matchAll(regex)].map(match => {
    const { start, length } = group(match, "x") ?? group(match, "n")!;
    return { kind, start, length };
  });
}

const findPrefixes: Analyzer = text => [
  ...find(text, RE_ITALIC_PREFIX, "italic"),
  ...find(text, RE_STEREO, "italic"),
  ...find(text, RE_SMALL_CAPS, "smallCaps"),
];

const findSubscripts: Analyzer = text => {
  const names = [...text.matchAll(RE_NAME_WITH_NUMBERS)].map(match => group(match, "x")!);
  return find(text, RE_SUBSCRIPT, "subscript").filter(({ start }) => !names.some(name => name.start <= start && start < name.start + name.length));
};

const findTripleBonds: Analyzer = text =>
  [...text.matchAll(/#/g)].map(match => ({ kind: "replace", start: match.index, length: 1, text: "≡" }));

const findMassNumbers: Analyzer = text => {
  const commands = [...find(text, RE_MASS_NUMBER, "superscript"), ...find(text, RE_NMR_MASS_NUMBER, "superscript")];
  for (const match of text.matchAll(RE_FIRST_MASS_NUMBER)) {
    const { start, length, text: mass } = group(match, "x")!;
    if (MASS_NUMBERS.get(match.groups!["element"]!)?.includes(mass) && !RE_BEFORE_COEFFICIENT.test(text.slice(0, start)) && !RE_AFTER_COEFFICIENT.test(text.slice(start)))
      commands.push({ kind: "superscript", start, length });
  }
  for (const match of text.matchAll(RE_LATER_MASS_NUMBER)) {
    const atom = match.groups!["atom"]!;
    const digits = match.groups!["digits"]!;
    const mass = MASS_NUMBERS.get(match.groups!["element"]!)?.find(mass => digits.endsWith(mass) && digits.length <= mass.length + 3);
    const end = match.index + match[0].length;
    if (mass && atom !== "C" && !isNumberOfAtoms(atom, digits, digits.length > mass.length, text.slice(Math.max(0, match.index - 100), match.index + atom.length)))
      commands.push({ kind: "superscript", start: end - mass.length, length: mass.length });
  }
  return commands;
};

/** The digits are one number of atoms if the carbon atoms allow so many, as in C80H132S2 and C700H1100N190O234S6. */
function isNumberOfAtoms(atom: string, digits: string, hasCount: boolean, before: string): boolean {
  const c = RE_CARBON_BEFORE.exec(before)?.groups!["c"];
  // Without a count, as in C5H5N18O, the number has to be much too large. Hydrogen is left out, because boranes and hydrates have many atoms.
  if (!hasCount)
    return c === undefined || atom === "H" || Number(digits) <= 3 * Number(c || 1) + 3;
  return c === undefined ? !COUNTED_BEFORE_MASS.split(" ").includes(atom) : Number(digits) <= (atom === "H" ? 3 : 1) * Number(c || 1) + 3;
}

const isRun = (letters: string) => [...letters].every((c, i) => i === 0 || c.charCodeAt(0) === letters.charCodeAt(i - 1) + 1);

const findFusionLetters: Analyzer = text => [...text.matchAll(RE_FUSION)].flatMap(match => {
  const letters = [...match[0].matchAll(/[a-z]+/g)];
  return letters.every(([run]) => isRun(run))
    ? letters.map(({ 0: run, index }): Command => ({ kind: "italic", start: match.index + index, length: run.length })) : [];
});

/** Finds hydrocarbon ions such as C20H22+ that have no more hydrogen atoms than possible. The sign is not a part of the match. */
export const findHydrocarbonIons = (text: string) => [...text.matchAll(RE_HYDROCARBON_ION)]
  .filter(({ groups }) => Number(groups!["h"]) <= 2 * Number(groups!["c"] || 1) + 3);

function findCharges(text: string): Command[] {
  const signs = new Set(findHydrocarbonIons(text).map(match => match.index + match[0].length));
  return find(text, RE_ION, "superscript").map(command => {
    const sign = command.start + command.length - 1;
    return command.length > 1 && (signs.has(sign) || endsWithAtoms(text.slice(Math.max(0, sign - 100), sign), text[sign] !== "+")) ? { ...command, start: sign, length: 1 } : command;
  });
}

export const analyzeSubDigits: Analyzer = text => find(text, RE_R_DIGIT, "changeScript");

export const analyzeChemFormula: Analyzer = text => [
  ...findPrefixes(text),
  ...findSubscripts(text),
  ...findMassNumbers(text),
  ...find(text, RE_HAPTICITY, "superscript"),
  ...find(text, RE_FLUORINATED_ARYL, "superscript"),
  ...findTripleBonds(text),
];

export const analyzeIonFormula: Analyzer = text => [
  ...findSubscripts(text),
  ...findMassNumbers(text),
  ...find(text, RE_HAPTICITY, "superscript"),
  ...find(text, RE_FLUORINATED_ARYL, "superscript"),
  ...findCharges(text),
  ...findTripleBonds(text),
];

export const analyzeChemName: Analyzer = text => [
  ...findPrefixes(text),
  ...find(text, RE_ELEMENT, "italic"),
  ...findFusionLetters(text),
];

// [α]D20 +25.4° (c 1.23, CHCl3). The temperature is also written before D, or after a space if a value follows. The groups d1 and t1
// are for the first of these. The conditions are in parentheses, or after a comma, as in [α]25D = +14.6, c = 2.0, in MeOH.
const TEMPERATURE = String.raw`[0-9]{2}(?:\.[0-9])?(?: ?°C)?`;
const SIGN = String.raw`[+\-\u2010\u2212\u2013±]`;
const RE_ALPHA_D = new RegExp(
  String.raw`\[(?<a>a|α)\] ?(?:(?<t1>${TEMPERATURE}) ?(?<d1>D)|(?<d2>D)(?:(?<t2>${TEMPERATURE})| (?<t3>${TEMPERATURE})(?= ?(?:=|${SIGN})))?)(?!${W})`
  + String.raw`(?: ?[=:]? ?(?:${SIGN} ?)?[0-9]+(?:\.[0-9]+)?(?: ?± ?[0-9]+(?:\.[0-9]+)?)? ?°?)?`
  + String.raw`(?: ?\((?<conditions>[^()\[\]\r\n]*)\)|,? (?<open>c(?: ?= ?| )[0-9]+(?:\.[0-9]+)?(?:, (?:in )?[A-Za-z0-9/]+)?))?`, "dgu");
const RE_CONCENTRATION = /(?<=^|[,;] )(?<x>c)(?= ?=? ?[0-9])/dgu;
const RE_SOLVENT_DIGITS = /(?<=[A-Za-z)])(?<!(?:^|[,;] )c)(?<x>[0-9]+)/dgu;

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
    add("d1", "subscript");
    add("d2", "subscript");
    add("t1", "superscript");
    add("t2", "superscript");
    add("t3", "superscript");
    const conditions = group(match, "conditions") ?? group(match, "open");
    const concentration = conditions ? find(conditions.text, RE_CONCENTRATION, "italic") : [];
    // Without a concentration, the parentheses may contain anything, such as (Table S2).
    if (conditions && concentration.length > 0)
      for (const command of [...concentration, ...find(conditions.text, RE_SOLVENT_DIGITS, "subscript")])
        commands.push({ ...command, start: command.start + conditions.start });
  }
  return commands;
};

// A comma is a part of the name only before these. Otherwise it follows an author, as in J. Smith, J. Am. Chem. Soc.
const AFTER_COMMA = String.raw`Int\.? Ed\b|Part |Sect\b|Ser\b|Sci\.? (?:Ser|Ed)\b|Gen\.? Subj\b|Div\b|Perkin |Dalton |Faraday |Chem\.? Commun\b|Trends |[A-Z] [0-9]|[A-E]:|Funct\b|Genet\b|Cryst\.? Eng\b|Sulfur\b|(?:and )?Silicon\b|Surfactants\b|Deterg|Nucleotides\b|Nanotubes\b|Carbon Nanostruct`;
// A colon is a part of the name after an abbreviation or the letter of a section, as in J. Phys.: Condens. Matter and J. Photochem. Photobiol. B: Biol. Initials and et al. are shorter.
const COLON = String.raw`(?:(?<=[A-Za-z]{3}\.|(?:Sect\.?|Part|Ser\.?|,) [A-Z]|[a-z]{3}\. [A-E]): ?(?=[A-Z])|: (?=Proc\b|Struct\b)|(?<=Tetrahedron): (?=Asymmetry\b))`;
const AFTER_DASH = String.raw`Eur\.? J\b|A European |Asian J\b|An Asian |(?:Lung|Cell|Heart|Renal|Endocrinol|Gastrointest|Regul)\b`;
const WORD = String.raw`${W}+(?:(?:\.?${HYPHEN}|'|\.(?=[A-Z]\.))${W}+)*\.?`;
const PLACE = String.raw`\([A-Z][A-Za-z]*(?:,? [A-Z][A-Za-z]*)*\)`;
const NAME = String.raw`(?<name>${WORD}(?: (?:& )?${WORD}| ?[\-\u2010\u2013\u2014] ?(?=${AFTER_DASH})${WORD}|, (?=${AFTER_COMMA})${WORD}|(?<=Biophys\.? Acta), (?=[A-Z])${WORD}|${COLON}${WORD}| ${PLACE})*)`;
const YEAR = String.raw`(?<year>\d\d\d\d)`;
const MONTH = "(January|February|March|April|May|June|July|August|September|October|November|December|Jan.|Feb.|Mar.|Apr.|May.|Jun.|Jul.|Aug.|Sept.|Oct.|Nov.|Dec.)";
const VOLUME = String.raw`(?<volume>(ED${HYPHEN})?[A-Z]?\d+(${RANGE}\d+)?)`;
const NO = String.raw`\d+`;
// Also 133ra56, 18A301, 797S-811S, and Unit 5.20.
const PAGES = String.raw`(Unit \d+(\.\d+)*|[A-Za-z]{0,4}\d+([A-Za-z]{1,2}\d+|[A-Z](?!\w))?(${RANGE}[A-Za-z]{0,4}\d+([A-Z](?!\w))?)?)`;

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

/**
 * Must be given the text as it is, not normalized. The commands are in order from the end of the text,
 * because bold and italic characters are longer than the characters they replace, which moves the text after them.
 */
export const analyzeStyleByChar = (withSurrogatePairs: boolean, sansSerif = false): Analyzer => text => {
  let end = 0;
  // By code point, because a bold or italic character has two code units.
  const chars = [...text].map(char => ({ char, start: end, length: (end += char.length, char.length) }));
  const isStyled = (c: string) => FROM_SUBSCRIPT.has(c) || FROM_SUPERSCRIPT.has(c) && (withSurrogatePairs || c.length === 1) || FROM_SMALL_CAPITAL.has(c) || withSurrogatePairs && FROM_MATH.has(c);
  const isStylable = (c: string) => TO_SUBSCRIPT.has(c) || style(c, "superscript", withSurrogatePairs) !== undefined || TO_SMALL_CAPITAL.has(c.toUpperCase()) || withSurrogatePairs && hasMathCharacter(c);
  const unstyle = chars.some(({ char }) => isStyled(char));
  const target = unstyle ? isStyled : isStylable;
  return chars.filter(({ char }) => target(char)).reverse()
    .map(({ start, length }): Command => unstyle ? { kind: "unstyleByChar", start, length } : { kind: "styleByChar", start, length, withSurrogatePairs, sansSerif });
};
