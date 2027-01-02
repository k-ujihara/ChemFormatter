import type { Analyzer, Command } from "./commands.ts";
import { ELEMENTS, HYPHEN_IN_LIGAND, OXIDATION_STATE, endsWithAtoms } from "./ions.ts";
import { HYPHEN, MINUS, RANGE } from "./normalize.ts";
import { B, W, group } from "./regex.ts";
import { FROM_MATH, FROM_SUBSCRIPT, FROM_SUPERSCRIPT, TO_SMALL_CAPITAL, TO_SUBSCRIPT, hasMathCharacter, style } from "./scripts.ts";

type SimpleKind = Exclude<Command["kind"], "replace" | "character" | "styleByChar">;

const ITALIC_PREFIXES = "syn|anti|meso|racemi|cis|trans|rel|l|d|dl|i|endo|exo|sec|tert|n|s|t|o|m|p|vic|gem|cisoid|transoid|r|t|c|ent|gauche|erythro|threo|rac|ambo|allo|myo|scyllo|chiro|sn|aci|sym|ortho|para|peri|ipso|fac|nido|closo|arachno|catena";
// These are also parts of ordinary words, such as k-mer-based and meta-analysis. The co of a copolymer is between hyphens. The prefixes of sugars follow D or L, as in D-gluco-hexose.
const ITALIC_PREFIXES_IN_CONTEXT = `(?<=${HYPHEN})co|epi(?!${HYPHEN}(?:fluoresc|illumin|detect|genetic|scop))|(?<!${HYPHEN})mer|meta(?!${HYPHEN}(?:analy|regress|hybrid|inflamm))|(?<=${B}\\d*(?:D|L|DL)${HYPHEN})(?:gluco|manno|galacto|gulo|altro|ido|talo|ribo|arabino|xylo|lyxo|glycero)`;

const RE_R_DIGIT = new RegExp(String.raw`[A-Za-z](?<x>\d+(${RANGE}\d+)?)`, "dgu");
/** Cp* and Cp'. */
export const DECORATED_CP = String.raw`Cp[*'\u2032\u2033]+`;
// After CnHm, a number after a hyphen is a position, not the end of a range, as in C6H3-3,5-(CF3)2.
// 0.7 in La0.7Sr0.3MnO3 is one number, but 4.5 in CuSO4.5H2O is not, because a molecule of a hydrate or the like follows.
const DECIMAL = String.raw`(?:0\.[0-9]+|[0-9]+\.[0-9]+(?!\(?(?:[HD](?![a-z])|C[0-9]*H|CF3|Me|Et|NH3|THF|thf|DMF|dmf|DMSO|dmso|TFA|py)))(?![0-9]|\.[0-9])`;
const RE_SUBSCRIPT = new RegExp(String.raw`(?:[)}\]A-Za-z\u2160-\u2167]|${DECORATED_CP})(?<x>(?:${DECIMAL}|\d+)((?<!C\d*H\d+)${RANGE}(?:${DECIMAL}|\d+))?)`, "dgu");
// Numbers with variables, as in YBa2Cu3O7-x and Li1-xCoO2, general formulas such as CnH2n+2, and repeats such as (CH2)n. The n in [M]n+ is a charge, and (ESI)m/z is not a repeat.
const VARIABLE_PARTS = [
  String.raw`(?<=[)\]}A-Za-z])(?:(?:0\.[0-9]+|[0-9]+\.[0-9]+(?!\(?(?:[HD](?![a-z])|C[0-9]*H|CF3|Me|Et|NH3|THF|thf|DMF|dmf|DMSO|dmso|TFA|py)))(?![0-9]|\.[0-9])|[0-9]+)(?:(?:\+|[\-\u2010\u2013\u2212])(?:[0-9](?:\.[0-9]+)?)?[xyz\u03b4](?![a-z]))+(?:/[0-9])?`,
  String.raw`(?<=(?<![A-Za-z])C)[0-9]?[nm](?=[HF][0-9]?[nm])|(?<=(?<![A-Za-z])C[0-9]?[nm][HF])[0-9]?[nm](?:(?:\+|[\-\u2010\u2013\u2212])[0-9]+)?(?![a-z])`,
  String.raw`(?<=[A-Za-z][0-9]*(?:[)\]}][0-9]*)*[)\]}])[0-9]?[nm](?:(?:\+|[\-\u2010\u2013\u2212])[0-9]+)?(?![a-z0-9]|/z|[ML](?![A-Za-z])|\+|[\-\u2010\u2013\u2212](?![A-Z(\[]))`,
  String.raw`(?<=[A-Za-z0-9)\]](?:@E@)|[)\]]|[0-9)\]]T)x(?![a-z0-9])|(?<=(?<![A-Za-z])(?:@E@))x(?=[A-Z(\[])`.replaceAll("@E@", ELEMENTS),
];
const RE_VARIABLE = new RegExp(`(?<x>${VARIABLE_PARTS.join("|")})`, "dgu");
// y and z are read only together with x, as in CoxMnyO2. Dy is an element, and Hz is a unit.
const RE_OTHER_VARIABLE = new RegExp(String.raw`(?<x>(?<=[A-Za-z0-9)\]](?:@E@)|[)\]])(?:(?<!D)y|(?<!H)z)(?![a-z0-9]))`.replaceAll("@E@", ELEMENTS), "dgu");
const RE_OXIDATION_STATE = new RegExp(`(?<x>${OXIDATION_STATE})`, "dgu");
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
const CHARGE = String.raw`(?:(?<![0-9]\.[0-9]*)(?:(?<=\])(?:1\d?|[2-9])|(?<=O\d{2})8(?=${MINUS})|(?<!(?<!\d)1)[2-7]))?`;
const NOT_AFTER_PREFIX = String.raw`(?<!(?<![A-Za-z])(?:[Cc]is|[Tt]rans|[Ff]ac|[Mm]er|[Rr]ac|[Mm]eso|[Ss]yn|[Aa]nti|[Cc]loso|[Nn]ido|[Aa]rachno)(?=${MINUS}[A-Z\[(]))(?<![\u03b7\u03ba\u03bc\u00b5][0-9]{0,2}(?=${MINUS}))`;
// The hyphens around positions, as in C6H3-3,5-(CF3)2 and 1,2-Me2, are not charges, and neither is that of a range such as 1.5-2.5.
const NOT_AROUND_POSITION = String.raw`(?<![0-9]\.[0-9]+(?=${MINUS}[0-9]))(?<!C[0-9]*H[0-9]+(?=${MINUS}[0-9]))(?<!(?:,|H[0-9]+${MINUS})[0-9]{1,2}(?=${MINUS}[A-Z(]))`;
const RE_ION = new RegExp(String.raw`(?:${MOLECULAR_ION}|${DECORATED_CP}|[)}\]A-Za-z0-9])${NOT_AFTER_PREFIX}(?<x>(?!${CHARGE}${SIGN_IN_BRACKETS})${CHARGE}${NOT_AROUND_POSITION}(?!${HYPHEN_IN_LIGAND})(?:\+|${MINUS}))`, "dgu");
// The two digits in C20H22+ are a number of atoms, but in C12H82+ they are C12H8 and 2+, because 82 atoms are too many.
const RE_HYDROCARBON_ION = new RegExp(String.raw`(?<![A-Za-z0-9)\]}])C(?<c>\d*)H(?<h>[2-9][23])(?=\+|${MINUS})`, "gu");
// Both words of cis-trans are italic, although no hyphen follows the second. An en dash is also used between them.
const PAIRS = [["cis", "trans"], ["trans", "cis"], ["syn", "anti"], ["anti", "syn"], ["endo", "exo"], ["exo", "endo"]]
  .map(([a, b]) => `${a}(?=${RANGE}${b}${B})|(?<=${B}${a}${RANGE})${b}${B}`).join("|");
const RE_ITALIC_PREFIX = new RegExp(`${B}(?<x>(?:${ITALIC_PREFIXES}|${ITALIC_PREFIXES_IN_CONTEXT})(?=${HYPHEN})|${PAIRS})`, "dgu");
// A position of a fused ring has a letter, as in 8aR and 3a1R.
// Without a position, these letters have other meanings too: E in E. coli and vitamin E, Z in Z-Ala-OH and Lys(Z) for a protecting group, R in R = Me for a group, and S for a sulfur atom.
// So they are read only in brackets with other descriptors, near words about isomers, in pairs such as E/Z and R and S, in pro-R, and before a hyphen and a name, as in R-BINAP and Z-stilbene but not in R-OH.
const DESCRIPTOR_WITHOUT_POSITION = [
  String.raw`(?<=[(\[](?:(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?(?:[EZMP\u0394\u039b]|[RS](?:ax|a|p|[A-Z][a-z]?)?|[rs])\*?[,/] ?)*(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?)(?:RS|SR|[RS])(?=\*?(?:[,/] ?(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?(?:[EZMP\u0394\u039b]|[RS](?:ax|a|p|[A-Z][a-z]?)?|[rs])\*?)*[)\]])`,
  String.raw`(?<=(?<![A-Za-z])[(\[](?:(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?(?:[EZMP\u0394\u039b]|[RS](?:ax|a|p|[A-Z][a-z]?)?|[rs])\*?[,/] ?)*(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?)(?:EZ|ZE|[EZ])(?=(?:[,/] ?(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?(?:[EZMP\u0394\u039b]|[RS](?:ax|a|p|[A-Z][a-z]?)?|[rs])\*?)*[)\]])`,
  String.raw`(?:RS|SR|[RS])(?=\*?(?:[,/](?:RS|SR|[RS])\*?)*[ \-\u2010](?:(?:stereo)?isomer|enantiomer|diastereo(?:iso)?mer|epimer|configur))`,
  String.raw`(?:EZ|ZE|[EZ])(?=(?:[,/](?:EZ|ZE|[EZ]))*[ \-\u2010](?:(?:stereo)?isomer|diastereo(?:iso)?mer|configur|geomet|alkene|olefin|double|enol|oxime|imine|hydrazone))`,
  String.raw`(?<=(?:(?:stereo)?isomer|enantiomer|diastereo(?:iso)?mer|epimer|configur)[a-z]* (?:(?:is|was|as|of|to be) )?(?:(?:EZ|ZE|RS|SR|[EZRS])[,/])*)(?:EZ|ZE|RS|SR|[EZRS])`,
  String.raw`(?<=(?:assigned|determined|established) (?:as|to be) )(?:EZ|ZE|RS|SR|[EZRS])`,
  String.raw`(?:RS|SR|[RS])(?=(?: ?[/\u2192\u2194\u21c4] ?| and | or )(?:RS|SR|[RS])(?![A-Za-z0-9]))`,
  String.raw`(?<=(?<![A-Za-z0-9])(?:RS|SR|[RS])(?: ?[/\u2192\u2194\u21c4] ?| and | or ))(?:RS|SR|[RS])`,
  String.raw`(?:EZ|ZE|[EZ])(?=(?: ?[/\u2192\u2194\u21c4\-\u2010\u2013] ?| and | or )(?:EZ|ZE|[EZ])(?![A-Za-z0-9]))`,
  String.raw`(?<=(?<![A-Za-z0-9])(?:EZ|ZE|[EZ])(?: ?[/\u2192\u2194\u21c4\-\u2010\u2013] ?| and | or ))(?:EZ|ZE|[EZ])`,
  String.raw`(?<=pro[\-\u2010])[RS]`,
  String.raw`(?<![A-Z0-9)\]][\-\u2010])(?:RS|SR|[RS])(?=(?:,(?:RS|SR|[RS]))*[\-\u2010](?!(?:(?:[HBCNOFPSXR]|Si|Cl|Br|Me|Et|Ph)(?![A-Za-z0-9])|(?:OH|NH|CN|SH|PH|CO|NO|CH|CF|SO|PO|B|O|N|S)(?:[0-9(]|(?![A-Za-z0-9]))|COOH|CHO(?![A-Za-z0-9])|group|substitu|factor)))`,
  String.raw`(?<![A-Z0-9)\]][\-\u2010])(?:EZ|ZE|[EZ])(?=(?:,(?:EZ|ZE|[EZ]))*[\-\u2010](?:[0-9(]|(?!protect|group|score|stack|value|ring|factor|(?:iso|nor|homo)?(?:alanin|arginin|asparagin|aspart|cystein|glutam|glycin|histidin|leucin|lysin|methionin|phenylalanin|prolin|serin|threonin|tryptophan|tyrosin|valin|amino))[a-z\u03b1-\u03c9]))`,
].join("|");
const RE_STEREO = new RegExp(String.raw`${B}(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]*(?<x>EZ|ZE|RS|SR|[EZRS])${B}|(?<n>${DESCRIPTOR_WITHOUT_POSITION})${B})`, "dgu");
const RE_SMALL_CAPS = new RegExp(`${B}\\d*(?<x>D|L|DL)(?=(?:,(?:D|L|DL))*${HYPHEN})`, "dgu");
// A nitrogen atom with a number, as in N1-benzyl-N2,N2-dimethylethane-1,2-diamine. N2-flow and N2-purged are about the gas. O4 and O6 are positions in nucleic acids, as in O6-methylguanine, but O4-H4 and N1-Pd1 are bonds and O6-coordinated has six atoms. O2 and O3 are read only before the name of a group, as in O2-methylcytosine, because they are also gases, as in O2-saturated.
const GROUP_AFTER_O = String.raw`${HYPHEN}(?:(?:iso|(?:sec|tert|[nst])${HYPHEN})?(?:[Mm]ethyl|[Ee]thyl|[Pp]ropyl|[Bb]utyl|[Pp]entyl|[Hh]exyl|[Aa]llyl|[Bb]enzyl|[Bb]enzoyl|[Aa]cetyl|[Pp]ivaloyl|[Pp]henyl|[Tt]osyl|[Tt]rityl|[Ss]ilyl|[Aa]lkyl|[Aa]ryl|[Aa]cyl)|(?:Me|Et|Bn|Bz|Ac|Ph|Piv|Ts)(?![a-z]))`;
const NUMBERED_N = String.raw`N(?![0-9]{1,2}['\u2032]*${HYPHEN}(?:atom|label|enrich|(?:${ELEMENTS})[0-9]+${B}|[HBCNOFPSI]${B}))(?!2${HYPHEN}(?:adsor|atm|fill|fix|flow|flush|free|gas|purg|saturat|sparg))(?=\d{1,2}['\u2032]*(?:,N\d|${HYPHEN}[A-Za-z0-9(\[]))|O(?=[46]['\u2032]*${HYPHEN}(?!coordinat|donor)[a-z(\[]|[2346]['\u2032]*${GROUP_AFTER_O})`;
// An element symbol is italic only if it is a position: before a hyphen, as in N-methyl and N,N'-dimethyl, H after a number, as in 1H-indole, and in parentheses, as in (glycinato-N,O) and (O,N)-chelate. So metals, halogens, and elements alone are not italic. C-H is a bond, and As-prepared is an ordinary word.
const ATOM = `(?:H|B|C|N|O|Si|P|S|Ge|As(?!${HYPHEN}(?:cast|deposit|fabricat|grown|isolat|made|obtain|prepar|purchas|receiv|spun|synth))|Se|Sb|Te|(?<![0-9]['\u2032\u2019]*${HYPHEN})Bi(?!${HYPHEN}[0-9]))`;
const MORE_POSITIONS = String.raw`(?:\(sp[23]?\))?['\u00b4\u2032-\u2034\u2019]*(?:,(?:${ATOM}?(?:\(sp[23]?\)|[0-9]*[a-z]?)|[0-9]+[a-z]?['\u00b4\u2032-\u2034\u2019]*[NO]|[\u03b1-\u03c9])['\u00b4\u2032-\u2034\u2019]*|, [NOPS]['\u00b4\u2032-\u2034\u2019]*)*`;
const POSITION = String.raw`${ATOM}${B}(?=${MORE_POSITIONS}${HYPHEN}(?!(?:H|B|C|N|O|F|Si|P|S|Cl|Br|I)${B}))|(?<=[a-z]${HYPHEN}(?:${ATOM}['\u00b4\u2032-\u2034\u2019]*,)*)${ATOM}${B}(?=${MORE_POSITIONS}\))|(?<=\()${ATOM}(?=(?:,${ATOM})+\)${HYPHEN})|(?<=\((?:${ATOM},)+)${ATOM}(?=(?:,${ATOM})*\)${HYPHEN})`;
// A number can be before the symbol too, as in 1'H and 5N,6O-oxomethylidene. Bi in 1,1'-Bi-2-naphthol is the prefix bi.
const RE_ELEMENT = new RegExp(String.raw`${B}(?:[0-9]+[a-z]?[0-9]*['\u00b4\u2032-\u2034\u2019]*(?<x>H${B}|[NO]${B}(?=${MORE_POSITIONS}${HYPHEN}(?!contain|coordinat|donor|dop|enrich|label)[a-z(\[]))|(?<n>${POSITION}|${NUMBERED_N}))`, "dgu");
// The letters of a fused ring, as in benzo[d]thiazole and [1,2-a:3,4-b']. More than one letter is a run, as in [cd] and [ghi]. [a]D is an optical rotation.
const FUSION = String.raw`(?:(?:[0-9]+['′″]*,)*[0-9]+['′″]*${HYPHEN})?[a-z]+['′″]*`;
const RE_FUSION = new RegExp(String.raw`\[${FUSION}(?:[,:;]${FUSION})*\](?! ?(?:[0-9]{2}(?:\.[0-9])? ?)?D)`, "gu");
// Ar with F as a superscript is a fluorinated aryl group, as in BArF4 and B(ArF)4. In BArF24, 24 is the number of fluorine atoms. ArF alone is argon fluoride.
const RE_FLUORINATED_ARYL = /(?<=(?:BAr|\(Ar))(?<x>F)(?=(?<=BArF)[2-4](?![0-9])|(?<=\(ArF)\))/dgu;
// The number of atoms that are bound, as in (η5-C5H5).
const RE_HAPTICITY = new RegExp(String.raw`[\u03b7\u03ba](?<x>[1-9][0-9]?)(?=${HYPHEN})`, "dgu");
// Both isotopes of bromine and of chlorine are common, so mass spectra have formulas such as CuBr79Br. Directly after Br or Cl, these numbers are mass numbers.
const RE_MASS_NUMBER = /(?<=Br|Cl)(?<x>(?:79|81)(?=Br)|(?:35|37)(?=Cl))/dgu;

/** Mass numbers, except those of H and Li. 12C and 16O are left out, because 12CO2 and 16O2 have coefficients. */
export const ISOTOPES = "B 10 11,C 11 13 14,N 14 15,O 17 18,F 18 19,Na 23,Al 27,Si 29 30,P 31 32 33,S 32 33 34 35,Cl 35 37,Fe 54 56 57,Co 57 59 60,Ni 58 60 61,Cu 63 64 65,Zn 64 66 67 68,Ga 67 68 69 71,Ge 70 72 73 74 76,As 75,Se 74 75 76 77 78 80 82,Br 79 81,Rb 85 87,Y 89 90,Zr 89 90,Mo 92 94 95 96 97 98 100,Tc 99 99m,Ru 96 98 99 100 101 102 104,Rh 103,Pd 102 104 105 106 108 110,Ag 107 109,Cd 110 111 112 113 114 116,In 111 113 115,Sn 112 114 115 116 117 118 119 120 122 124,Sb 121 123,Te 120 122 123 124 125 126 128 130,I 123 124 125 127 131,Xe 129 131,Cs 133 137,Lu 177,W 180 182 183 184 186,Re 185 186 187 188,Os 186 187 188 189 190 192,Ir 191 192 193,Pt 192 194 195 196 198,Au 197 198,Hg 196 198 199 200 201 202 204,Tl 203 205,Pb 204 206 207 208,Bi 209 213,At 211,Ra 223 226,Ac 225,Th 227 232,U 233 235 238,Pu 238 239 240";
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

/** Parts such as 7-x and 2n+2. */
function findVariables(text: string): Command[] {
  const parts = find(text, RE_VARIABLE, "subscript");
  return parts.some(({ start, length }) => text.slice(start, start + length).includes("x")) ? [...parts, ...find(text, RE_OTHER_VARIABLE, "subscript")] : parts;
}

const findSubscripts: Analyzer = text => {
  const variables = findVariables(text);
  const names = [...text.matchAll(RE_NAME_WITH_NUMBERS)].map(match => group(match, "x")!);
  const isIn = (parts: { start: number; length: number }[], index: number) => parts.some(part => part.start <= index && index < part.start + part.length);
  return [
    ...find(text, RE_SUBSCRIPT, "subscript").filter(({ start }) => !isIn(names, start) && !isIn(variables, start)),
    ...variables,
    ...find(text, /(?<x>[xyznm\u03b4])/dgu, "italic").filter(({ start }) => isIn(variables, start)),
  ];
};

const findTripleBonds: Analyzer = text =>
  [...text.matchAll(/#/g)].map(match => ({ kind: "replace", start: match.index, length: 1, text: "≡" }));

const findMassNumbers: Analyzer = text => {
  const commands = [...find(text, RE_MASS_NUMBER, "superscript"), ...find(text, RE_NMR_MASS_NUMBER, "superscript")];
  // After an atom with a mass number, as in 78Se80Se, the next number is a mass number too if it can be one.
  const isLabeled = (index: number) => commands.some(({ start, length }) => start + length === index);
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
    if (mass && (digits === mass && isLabeled(match.index) || atom !== "C" && !isNumberOfAtoms(atom, digits, digits.length > mass.length, text.slice(Math.max(0, match.index - 100), match.index + atom.length))))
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
  const variables = findVariables(text);
  const isInVariable = ({ start, length }: { start: number; length: number }) => variables.some(part => part.start < start + length && start + length <= part.start + part.length);
  return find(text, RE_ION, "superscript").filter(command => !isInVariable(command)).map(command => {
    const sign = command.start + command.length - 1;
    return command.length > 1 && (signs.has(sign) || endsWithAtoms(text.slice(Math.max(0, sign - 100), sign), text[sign] !== "+")) ? { ...command, start: sign, length: 1 } : command;
  });
}

export const analyzeSubDigits: Analyzer = text => find(text, RE_R_DIGIT, "changeScript");

// Directly after an atom or a bracket, (S) and (R) are an atom and a group, as in P(O)(S) and C(R)3, unless a name follows. So they are in bonds such as C=S and C–S.
const RE_NOT_STEREO = new RegExp(String.raw`(?<=[A-Za-z0-9)\]]\()(?<x>[RS])(?=\)(?!${HYPHEN}))|(?<=[=\u2261#]|(?:(?:${ELEMENTS})[0-9]*|[)\]])${RANGE})(?<n>[RS])(?![A-Za-z0-9])|(?<![A-Za-z0-9])(?:[RS])(?=[=\u2261#]|${RANGE}(?:${ELEMENTS})(?![A-Za-z0-9]))`, "gu");
const findPrefixesInFormula: Analyzer = text => {
  const atoms = new Set([...text.matchAll(RE_NOT_STEREO)].map(match => match.index));
  return findPrefixes(text).filter(({ kind, start, length }) => !(kind === "italic" && length === 1 && atoms.has(start)));
};

/** ignoreIsotopes: 13 of 13CO2 is a number of molecules, and not the mass number of C. */
export const analyzeChemFormula = (ignoreIsotopes: boolean): Analyzer => text => [
  ...findPrefixesInFormula(text),
  ...findSubscripts(text),
  ...find(text, RE_OXIDATION_STATE, "superscript"),
  ...(ignoreIsotopes ? [] : findMassNumbers(text)),
  ...find(text, RE_HAPTICITY, "superscript"),
  ...find(text, RE_FLUORINATED_ARYL, "superscript"),
  ...findTripleBonds(text),
];

export const analyzeIonFormula = (ignoreIsotopes: boolean): Analyzer => text => [
  ...findSubscripts(text),
  ...find(text, RE_OXIDATION_STATE, "superscript"),
  ...(ignoreIsotopes ? [] : findMassNumbers(text)),
  ...find(text, RE_HAPTICITY, "superscript"),
  ...find(text, RE_FLUORINATED_ARYL, "superscript"),
  ...findCharges(text),
  ...findTripleBonds(text),
];

// The mass number of H, as in [2H3], [1-3H], and (2-2H). A position comes before the H of (2H)-one and [2H-pyran], so these are not read.
const RE_HYDROGEN_MASS = new RegExp(String.raw`(?<x>(?<=(?<!['\u2032][\-\u2010])\[(?:[^\[\]]*(?:[\-\u2010]|[A-Z][a-z]?[0-9]*,))?)[23](?=H[0-9]{0,2}(?:\]|,(?![0-9]+[a-z]?H(?![0-9]))))|(?<=\((?:[0-9]+['\u2032]?,)*[0-9]+['\u2032]?[\-\u2010])[23](?=H[0-9]{0,2}\))|(?<=\()[23](?=H[2-9][0-9]?\))|(?<![A-Za-z0-9.])[23](?=H[\-\u2010](?:label|enrich)))`, "dgu");
// Lists of descriptors with a space after a comma, as in (R, Sp), and with C, P, and Os, as in (RC,SFe). These three are read only together with one of the others or if a hyphen follows the bracket, as in (SP)-phosphine, because RC, SP, and SOs are also abbreviations, as in reversed phase (RP). RS and SN are not read. Without brackets, p, a, and ax are read before words such as isomer, as in the Rp isomer.
const STEREO_SUBSCRIPT = "ax|a|p|Fe|Ru|Rh|Ir|Co|Re|Mn|Mo|Si";
const STEREO_SUBSCRIPT_IN_LIST = "C|P|Os";
const LOCANT_OF_STEREO = "(?:[0-9]+[a-z]?[0-9]*)?";
const STEREO_ITEM = `${LOCANT_OF_STEREO}(?:[EZ]|[RS](?:${STEREO_SUBSCRIPT}|${STEREO_SUBSCRIPT_IN_LIST})?)`;
const STEREO_ITEM_WITH_SUBSCRIPT = `${LOCANT_OF_STEREO}[RS](?:${STEREO_SUBSCRIPT})`;
// Numbers of deuterium atoms, as in DMSO-d6, d6-DMSO, and [D6]DMSO, and descriptors of planes and axes, as in (Rp), (Sa), and (R,SFe). The number of d electrons of a metal, as in d8-metal, is not read.
const RES_WITH_SUBSCRIPT = [
  String.raw`(?<=(?:[a-z]{3}|[A-Z]{2}|[0-9)\]])[\-\u2010])(?<d>d)(?<n>[1-9][0-9]?)(?![A-Za-z0-9])`,
  String.raw`(?<![A-Za-z0-9\-\u2010])(?<d>d)(?<n>[1-9][0-9]?)(?=[\-\u2010](?:DMSO|DMF|THF|MeOH|EtOH|MeCN|acetone|acetonitrile|benzene|chloroform|dichloromethane|ethanol|methanol|pyridine|toluene))`,
  String.raw`\[D(?<n>[1-9][0-9]?)\]`,
  String.raw`(?<![A-Za-z0-9])(?<d>[RS])(?<n>ax|a|p)(?=[ \-\u2010](?:(?:stereo)?isomer|enantiomer|diastereo(?:iso)?mer|epimer|configur))`,
  String.raw`(?<=[(\[,](?:[0-9]+[a-z]?[0-9]*)?)(?<d>[RS])(?<n>${STEREO_SUBSCRIPT})(?=[,)\]])`,
  String.raw`(?<=[(\[](?:${STEREO_ITEM}, ?)*${STEREO_ITEM}, ${LOCANT_OF_STEREO})(?<d>[RS])(?<n>${STEREO_SUBSCRIPT})(?=[,)\]])`,
  String.raw`(?<=[(\[](?:${STEREO_ITEM}, ?)*${STEREO_ITEM_WITH_SUBSCRIPT}, ?(?:${STEREO_ITEM}, ?)*${LOCANT_OF_STEREO})(?<d>[RS])(?<n>${STEREO_SUBSCRIPT_IN_LIST})(?=(?:, ?${STEREO_ITEM})*[)\]])`,
  String.raw`(?<=[(\[](?:${STEREO_ITEM}, ?)*${LOCANT_OF_STEREO})(?<d>[RS])(?<n>${STEREO_SUBSCRIPT_IN_LIST})(?=(?:, ?${STEREO_ITEM})*, ?${STEREO_ITEM_WITH_SUBSCRIPT}(?:, ?${STEREO_ITEM})*[)\]])`,
  String.raw`(?<=[(\[](?:${STEREO_ITEM}, ?)*${LOCANT_OF_STEREO})(?<d>[RS])(?<n>${STEREO_SUBSCRIPT_IN_LIST})(?=(?:, ?${STEREO_ITEM})*[)\]]${HYPHEN})`,
].map(pattern => new RegExp(pattern, "dgu"));
// One deuterium atom, as in chloroform-d and ethen-1-d.
const RE_ONE_DEUTERIUM = new RegExp(String.raw`(?<x>(?<=(?:[a-z][\-\u2010](?:[0-9]+,)*[0-9]+|chloroform|[a-z]{2}ol)[\-\u2010])d(?![A-Za-z0-9\-\u2010\u2019\u2032']))`, "dgu");
// Other descriptors of axes, as in (aR), and M, P, r, and s, as in (M)-helicene and (1r,4r)-4-methyl. (6r) without a hyphen after it is often the number of a compound.
const RE_OTHER_STEREO = new RegExp(String.raw`(?<x>(?<=[(,][ap])[RS](?=[,)])|(?<=\((?:(?:(?:[0-9]+[a-z]?[0-9]*)?(?:[EZMP]|[RS](?:ax|a|p|Fe)?)|[0-9]+[a-z]?[0-9]*[rs])\*?,)*(?:(?:[0-9]+[a-z]?[0-9]*)?(?=[MP])|[0-9]+[a-z]?[0-9]*(?=[rs])))[MPrs](?=\*?(?:,(?:(?:[0-9]+[a-z]?[0-9]*)?(?:[EZMP]|[RS](?:ax|a|p|Fe)?)|[0-9]+[a-z]?[0-9]*[rs])\*?)*\)[\-\u2010]))`, "dgu");
// The number of bonds, as in 1λ4-thiadiazole.
const RE_BONDING_NUMBER = new RegExp(String.raw`(?<x>(?<=\u03bb)[2-8](?=[\-\u2010][A-Za-z(\[]|,[0-9]+[a-z]?\u03bb))`, "dgu");
// Copolymers, as in PS-b-PMMA and poly(styrene-block-butadiene).
const RE_COPOLYMER = new RegExp(String.raw`(?<x>(?<=[\-\u2010])(?:block|graft|alt|ran|stat|b|g)(?=[\-\u2010](?:P[A-Z(]|[Pp]oly(?!mer)))|(?<=(?<![A-Za-z])(?:P|[Pp]oly)[(\[](?:[^()]|\([^()]*\))*[\-\u2010])(?:block|graft|alt|ran|stat|b|g)(?=[\-\u2010](?!(?:D|L|DL)[\-\u2010])))`, "dgu");

/** Mass numbers, and the numbers of atoms after them, as in [13C6]. */
const findIsotopesInName: Analyzer = text => {
  // 32S in (30S,32S,35R) is a stereodescriptor, but 35S in [35S] is an isotope.
  const isStereo = ({ start, length }: Command) => /^S(?![a-z])/u.test(text.slice(start + length)) && !/\[(?:[0-9,]+[\-\u2010])?$/u.test(text.slice(0, start));
  const masses = [...findMassNumbers(text).filter(command => !isStereo(command)), ...find(text, RE_HYDROGEN_MASS, "superscript")];
  // Another isotope can follow after a comma, as in [13C6,15N2]. The list grows in the loop, so a third one is found too.
  for (const { start, length } of masses) {
    const end = start + length;
    const match = /^[A-Z][a-z]?(?:[0-9]{1,2})?,(?<mass>[1-9][0-9]{1,2}m?)(?<element>[A-Z][a-z]?)/u.exec(text.slice(end));
    if (!match || !MASS_NUMBERS.get(match.groups!["element"]!)?.includes(match.groups!["mass"]!))
      continue;
    const next = end + match[0].indexOf(",") + 1;
    // 35S is a stereodescriptor outside square brackets.
    if (!masses.some(mass => mass.start === next) && (match.groups!["element"] !== "S" || /\[[^\[\]]*$/u.test(text.slice(0, next))))
      masses.push({ kind: "superscript", start: next, length: match.groups!["mass"]!.length });
  }
  return masses.flatMap((command): Command[] => {
    const end = command.start + command.length;
    const match = /^(?<element>[A-Z][a-z]?)(?<count>[0-9]{1,2})(?![0-9])/u.exec(text.slice(end));
    return match ? [command, { kind: "subscript", start: end + match.groups!["element"]!.length, length: match.groups!["count"]!.length }] : [command];
  });
};

export const analyzeChemName: Analyzer = text => {
  const isotopes = findIsotopesInName(text);
  const withSubscripts = RES_WITH_SUBSCRIPT.flatMap(re => [...text.matchAll(re)]).flatMap((match): Command[] => {
    const letter = group(match, "d");
    const { start, length } = group(match, "n")!;
    return [...(letter ? [{ kind: "italic", start: letter.start, length: letter.length } as const] : []), { kind: "subscript", start, length }];
  });
  // C in 13C is not italic, and Ra in (Ra) is not radium.
  const isIsotope = (index: number) => isotopes.some(({ kind, start, length }) => kind === "superscript" && start + length === index);
  const isSubscript = (index: number) => withSubscripts.some(({ kind, start, length }) => kind === "subscript" && start <= index && index < start + length);
  const elements = find(text, RE_ELEMENT, "italic");
  // The number of a position is a superscript, as in N1-benzyl and O6-methylguanine.
  const numbers = elements.flatMap(({ start, length }): Command[] => {
    const digits = /^[0-9]+/u.exec(text.slice(start + length));
    return digits ? [{ kind: "superscript", start: start + length, length: digits[0].length }] : [];
  });
  return [
    ...[...findPrefixes(text), ...elements].filter(({ start, length }) => !isIsotope(start) && !isSubscript(start + length - 1)),
    ...numbers,
    ...findFusionLetters(text),
    ...find(text, RE_OTHER_STEREO, "italic"),
    ...find(text, RE_COPOLYMER, "italic"),
    ...find(text, RE_ONE_DEUTERIUM, "italic"),
    ...find(text, RE_BONDING_NUMBER, "superscript"),
    ...isotopes,
    ...withSubscripts,
  ];
};

// [α]D20 +25.4° (c 1.23, CHCl3). The temperature is also written before D, or after a space if a value follows. The groups d1 and t1
// are for the first of these. The conditions are in parentheses, or after a comma, as in [α]25D = +14.6, c = 2.0, in MeOH.
const TEMPERATURE = String.raw`[0-9]{2}(?:\.[0-9])?(?: ?°C)?`;
const SIGN = String.raw`[+\-\u2010\u2212\u2013±]`;
/** Signs such as = and ~ before the value. */
const BEFORE_VALUE = String.raw`[=:~\u223c\u2248]`;
const RE_ALPHA_D = new RegExp(
  String.raw`\[(?<a>a|α)\] ?(?:(?<t1>${TEMPERATURE}) ?(?<d1>D)|(?<d2>D)(?:(?<t2>${TEMPERATURE})| (?<t3>${TEMPERATURE})(?= ?(?:${BEFORE_VALUE}|${SIGN})))?)(?!${W})`
  + String.raw`(?:(?: ?(?:${BEFORE_VALUE}|was |of )){0,2} ?(?:[\u2014${SIGN.slice(1)} ?)?[0-9]+(?:\.[0-9]+)?(?: ?± ?[0-9]+(?:\.[0-9]+)?)? ?°?)?`
  + String.raw`(?: ?\((?<conditions>[^()\[\]\r\n]*)\)|,? (?<open>c(?:\.? ?= ?|\. ?| )[0-9]+(?:\.[0-9]+)?(?:, (?:in )?[A-Za-z0-9/]+)?))?`, "dgu");
const RE_CONCENTRATION = /(?<=^|[,;] )(?<x>c)(?=\.? ?=? ?[0-9])/dgu;
/** Solvents with digits. Without a concentration, the conditions are read only if they are the names of solvents, as in (CHCl3) and (in CH3OH/H2O). */
export const SOLVENTS_WITH_DIGITS = "CHCl3 CDCl3 CH2Cl2 CCl4 CH3OH CD3OD C2H5OH CF3CH2OH CH3CN CD3CN H2O D2O C6H6 C5H5N CS2 CH3NO2";
const SOLVENT = `(?:${SOLVENTS_WITH_DIGITS.replaceAll(" ", "|")}|[A-Za-z]+)`;
const RE_SOLVENTS = new RegExp(`^(?:in )?${SOLVENT}(?:[/:,\\-\u2010\u2013 ]+${SOLVENT})*$`, "u");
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
    if (conditions && (concentration.length > 0 || RE_SOLVENTS.test(conditions.text)))
      for (const command of [...concentration, ...find(conditions.text, RE_SOLVENT_DIGITS, "subscript")])
        commands.push({ ...command, start: command.start + conditions.start });
  }
  return commands;
};

// A comma is a part of the name only before these. Otherwise it follows an author, as in J. Smith, J. Am. Chem. Soc.
const AFTER_COMMA = String.raw`Int\.? Ed\b|Part |Sect\b|Ser\b|Sci\.? (?:Ser|Ed)\b|Gen\.? Subj\b|Div\b|Perkin |Dalton |Faraday |Chem\.? Commun\b|Trends |[A-Z] [0-9]|[A-E]:|Funct\b|Genet\b|Cryst\.? Eng\b|Sulfur\b|(?:and )?Silicon\b|Surfactants\b|Deterg|Seifen?\b|Anstrichm|Nucleotides\b|Nanotubes\b|Carbon Nanostruct`;
// A colon is a part of the name after an abbreviation or the letter of a section, as in J. Phys.: Condens. Matter and J. Photochem. Photobiol. B: Biol. Initials and et al. are shorter.
const COLON = String.raw`(?:(?<=[A-Za-z]{3}\.|(?:Sect\.?|Part|Ser\.?|,) [A-Z]|[a-z]{3}\. [A-E]): ?(?=[A-Z])|(?<=Sect\.? [A-Z]): ?(?=[a-z])|: (?=Proc\b|Struct\b)|(?<=Drug Targets): (?=[A-Z])|(?<=Tetrahedron): (?=Asymmetry\b))`;
const AFTER_DASH = String.raw`[Ee]ur\.? J\b|A European |Asian J\b|An Asian |(?:Lung|Cell|Heart|Renal|Endocrinol|Gastrointest|Regul)\b`;
const WORD = String.raw`${W}+(?:(?:\.?${HYPHEN}|'|\.?/|\.(?=[A-Z]\.))${W}+)*\.?`;
const PLACE = String.raw`\([A-Z][A-Za-z]*(?:,? [A-Z][A-Za-z]*)*\)`;
const NAME = String.raw`(?<name>${WORD}(?: (?:& )?${WORD}| ?[\-\u2010\u2013\u2014] ?(?=${AFTER_DASH})${WORD}|(?<=\(BBA\)) ?[\-\u2010\u2013\u2014] ?${WORD}|, (?=${AFTER_COMMA})${WORD}|(?<=Biophys\.? Acta), (?=[A-Z])${WORD}|${COLON}${WORD}| ${PLACE})*)`;
const YEAR = String.raw`(?<year>\d\d\d\d)`;
const MONTH = "(January|February|March|April|May|June|July|August|September|October|November|December|Jan.|Feb.|Mar.|Apr.|May.|Jun.|Jul.|Aug.|Sept.|Oct.|Nov.|Dec.)";
const VOLUME = String.raw`(?<volume>(ED${HYPHEN})?[A-Z]?\d+(${RANGE}\d+)?)`;
const NO = String.raw`\d+`;
// Also 133ra56, 18A301, 797S-811S, 419-427 e414, Unit 5.20, ENEURO.0100-17.2017, and funk-0009-2016.
const PAGES = String.raw`(Unit \d+(\.\d+)*|[A-Z]{3,}\.\d+${HYPHEN}\d+\.\d{4}|[A-Za-z]{2,8}${HYPHEN}\d{4}${HYPHEN}\d{4}|[A-Za-z]{0,4}\d+([A-Za-z]{1,2}\d+|[A-Z](?!\w))?(${RANGE}[A-Za-z]{0,4}\d+([A-Z](?!\w))?)?([ .]e\d+)?)`;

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
  // Small capitals are always characters, so they are not changed back, and do not decide the direction.
  const isStyled = (c: string) => FROM_SUBSCRIPT.has(c) || FROM_SUPERSCRIPT.has(c) && (withSurrogatePairs || c.length === 1) || withSurrogatePairs && FROM_MATH.has(c);
  const isStylable = (c: string) => TO_SUBSCRIPT.has(c) || style(c, "superscript", withSurrogatePairs) !== undefined || TO_SMALL_CAPITAL.has(c.toUpperCase()) || withSurrogatePairs && hasMathCharacter(c);
  const unstyle = chars.some(({ char }) => isStyled(char));
  const target = unstyle ? isStyled : isStylable;
  return chars.filter(({ char }) => target(char)).reverse()
    .map(({ start, length }): Command => unstyle ? { kind: "unstyleByChar", start, length } : { kind: "styleByChar", start, length, withSurrogatePairs, sansSerif });
};
