import type { Analyzer } from "./commands.ts";
import { FEATURES } from "./features.ts";
import { MINUS, normalize, toHyphenMinus } from "./normalize.ts";
import { TO_SUBSCRIPT, TO_SUPERSCRIPT } from "./scripts.ts";
import { formatWithUnicode } from "./unicode.ts";

/**
 * An ion whose plain text has two likely readings. The readings are in Unicode, such as N₃⁻.
 * dash is the hyphen or dash that was not read as a minus sign, as in BF4–.
 */
export interface AmbiguousIon { formula: string; read: string; other: string; dash?: string }

const NONMETAL = "(?:Si|Cl|Br|Se|[HBCNOFPSI])";
const PART = String.raw`[A-Z][a-z]?\d*`;
// One digit after a nonmetal, such as XeF5+. SO42- has two digits and Fe3+ is a metal, so they are not matched.
const RE_ONE_DIGIT = new RegExp(
  String.raw`(?<![A-Za-z0-9)\]}])(?:${PART}|\((?:${PART})+\)\d*)*(?<=${NONMETAL}[2-7])(?:\+|${MINUS})(?![A-Za-z0-9(])`, "gu");
// C20H22+ is C20H22 with + or C20H2 with 2+.
const RE_HYDROCARBON = new RegExp(String.raw`(?<![A-Za-z0-9)\]}])C(?<c>\d*)H(?<h>[2-9][23])(?:\+|${MINUS})(?![A-Za-z0-9(])`, "gu");
// A hyphen or a dash where a charge would be. In CH2–CH3 it is a bond.
const RE_DASH = new RegExp(
  String.raw`(?:(?<![A-Za-z0-9)\]}])(?:${PART}|\((?:${PART})+\)\d*)+|\[[^\[\]\s]+(?: [+\-\u2212\u2010\u2013] [^\[\]\s]+)*\]\d?)[\u2010\u2013](?=[\s,.;:)\]]|$)`, "gu");
/** Elements whose ions with one atom are common, such as S2-, so there is no need to ask. */
const RE_COMMON = /^(?:S|Se|P|C|B|Si)\d[+\-]$/;

const convert = (text: string, map: Map<string, string>) => text.split("").map(c => map.get(c) ?? c).join("");
const withAtoms = (ion: string) => ion.slice(0, -1).replace(/\d+/g, n => convert(n, TO_SUBSCRIPT)) + convert(ion.slice(-1), TO_SUPERSCRIPT);

/** Finds only ions for which a mistake is likely. No result does not mean that there is no other reading. */
export function findAmbiguousIons(original: string): AmbiguousIon[] {
  const text = normalize(original);
  const hydrocarbons = [...text.matchAll(RE_HYDROCARBON)]
    // C6H62+ cannot have 62 hydrogen atoms.
    .filter(({ groups }) => Number(groups!["h"]) <= 2 * Number(groups!["c"] || 1) + 3);
  const dashes = [...text.matchAll(RE_DASH)].map(({ 0: match, index }) => {
    const formula = original.slice(index, index + match.length);
    const ion = `${formula.slice(0, -1)}-`;
    const show = (s: string) => formatWithUnicode(s, FEATURES.ionFormula).text;
    return { formula, read: show(formula), other: show(ion), dash: formula.slice(-1) };
  });
  const digits = [...text.matchAll(RE_ONE_DIGIT), ...hydrocarbons]
    .sort((a, b) => a.index - b.index)
    .map(([formula]) => toHyphenMinus(formula))
    .filter(formula => !RE_COMMON.test(formula))
    .flatMap(formula => {
      const read = formatWithUnicode(formula, FEATURES.ionFormula).text;
      const atoms = withAtoms(formula);
      // The digit is read as a number of atoms. Only for azide is the other reading, nitride, also common.
      const other = read !== atoms ? atoms : formula === "N3-" ? "N³⁻" : undefined;
      return other ? [{ formula, read, other }] : [];
    });
  return [...dashes, ...digits];
}

/** The features, which also add the ambiguous ions in the text to found. */
export function featuresWithWarnings(found: AmbiguousIon[]): typeof FEATURES {
  const ionFormula: Analyzer = text => {
    found.push(...findAmbiguousIons(text));
    return FEATURES.ionFormula(text);
  };
  return { ...FEATURES, ionFormula };
}

const MAX_WARNINGS = 5;

/** One line for each different ion. */
export function describe(ions: AmbiguousIon[], locale: string): string[] {
  const ja = locale.toLowerCase().startsWith("ja");
  const different = [...new Map(ions.map(ion => [ion.formula, ion])).values()];
  const lines = different.slice(0, MAX_WARNINGS).map(({ formula, read, other, dash }) =>
    dash && ja ? `${formula} の「${dash}」はダッシュかハイフンなので、電荷にしませんでした。電荷なら、マイナス (−) か半角の - に直してください。`
    : dash ? `The "${dash}" in ${formula} is a dash or a hyphen, so it was not read as a charge. If it is a charge, change it to a minus sign (−) or -.`
    : ja ? `${formula} を ${read} としました。${other} の可能性もあります。` : `${formula} was read as ${read}. It could also be ${other}.`);
  const more = different.length - MAX_WARNINGS;
  if (more > 0)
    lines.push(ja ? `ほかに ${more} 種類のイオンがあいまいです。` : `Ambiguous ions not shown: ${more}.`);
  return lines;
}
