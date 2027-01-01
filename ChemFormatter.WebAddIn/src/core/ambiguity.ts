import { DECORATED_CP, findHydrocarbonIons } from "./analyzers.ts";
import type { Analyzer } from "./commands.ts";
import { FEATURES } from "./features.ts";
import { isHalideOrHydroxide } from "./ions.ts";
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
// One digit after a nonmetal, an organic group, or a parenthesis, such as CrCl2+, which is [CrCl]2+ or [CrCl2]+. SO42- has two digits and Fe3+ is a metal, so they are not matched.
const RE_ONE_DIGIT = new RegExp(
  String.raw`(?<![A-Za-z0-9)\]}]|${DECORATED_CP})(?:${PART}|\((?:${PART}|\((?:${PART})+\)\d*)+\)\d*)*(?<=(?:${NONMETAL}|Me|Et|Bu|Ph|Cp|\))[2-7])(?:\+|${MINUS})(?![A-Za-z0-9(])`, "gu");
// A hyphen or a dash where a charge would be. In CH2–CH3 it is a bond.
const RE_DASH = new RegExp(
  String.raw`(?:(?<![A-Za-z0-9)\]}]|${DECORATED_CP})(?:${PART}|\((?:${PART})+\)\d*)+|\[[^\[\]\s]+(?: [+\-\u2212\u2010\u2013] [^\[\]\s]+)*\]\d?)[\u2010\u2013](?=[\s,.;:)\]]|$)`, "gu");
/** Elements whose ions with one atom are common, such as S2-, so there is no need to ask. */
const RE_COMMON = /^(?:S|Se|P|C|B|Si)\d[+\-]$/;

const convert = (text: string, map: Map<string, string>) => text.split("").map(c => map.get(c) ?? c).join("");
const show = (ion: string, chargeLength: number) =>
  ion.slice(0, -chargeLength).replace(/\d+/g, n => convert(n, TO_SUBSCRIPT)) + convert(ion.slice(-chargeLength), TO_SUPERSCRIPT);
const withAtoms = (ion: string) => show(ion, 1);
const withCharge = (ion: string) => show(ion, 2);

/** Finds only ions for which a mistake is likely. No result does not mean that there is no other reading. */
export function findAmbiguousIons(original: string, { ionFormula } = FEATURES): AmbiguousIon[] {
  const text = normalize(original);
  // C20H22+ is read as C20H22 with +, but could be C20H2 with 2+.
  const hydrocarbons = findHydrocarbonIons(text)
    .map(({ 0: match, index }) => ({ index, formula: text.slice(index, index + match.length + 1), end: index + match.length + 1 }))
    .filter(({ end }) => !/^[A-Za-z0-9(]/.test(text.slice(end)))
    .map(({ index, formula }) => ({ index, formula, isHydrocarbon: true }));
  const dashes = [...text.matchAll(RE_DASH)].map(({ 0: match, index }) => {
    const formula = original.slice(index, index + match.length);
    const ion = `${formula.slice(0, -1)}-`;
    const show = (s: string) => formatWithUnicode(s, ionFormula).text;
    return { formula, read: show(formula), other: show(ion), dash: formula.slice(-1) };
  });
  const oneDigit = [...text.matchAll(RE_ONE_DIGIT)].map(({ 0: formula, index }) => ({ index, formula, isHydrocarbon: false }));
  const digits = [...oneDigit, ...hydrocarbons]
    .sort((a, b) => a.index - b.index)
    .map(ion => ({ ...ion, formula: toHyphenMinus(ion.formula) }))
    .filter(({ formula }) => !RE_COMMON.test(formula))
    .flatMap(({ formula, isHydrocarbon }) => {
      const read = formatWithUnicode(formula, ionFormula).text;
      const atoms = withAtoms(formula);
      // When the digit is read as a number of atoms, the other reading is likely only for azide (nitride), hydrocarbons, and ions such as CrCl2+.
      const other = read !== atoms ? atoms : isHydrocarbon || formula === "N3-" || formula.endsWith("+") && isHalideOrHydroxide(formula.slice(0, -1)) ? withCharge(formula) : undefined;
      return other ? [{ formula, read, other }] : [];
    });
  return [...dashes, ...digits];
}

/** The features, which also add the ambiguous ions in the text to found. */
export function featuresWithWarnings(found: AmbiguousIon[], features = FEATURES): typeof FEATURES {
  const ionFormula: Analyzer = text => {
    found.push(...findAmbiguousIons(text, features));
    return features.ionFormula(text);
  };
  return { ...features, ionFormula };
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
