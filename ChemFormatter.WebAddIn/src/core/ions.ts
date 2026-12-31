/*
 * Decides whether the digit before a sign is a number of atoms, as in NO3-, or a charge, as in Fe3+.
 *
 * The charge that the digit would give is compared with the usual valences:
 * - Anions: in ZnCl3-, a charge of 3- would need zinc with -2. With two or more elements, the digit is a number of atoms.
 * - Cations: molecular ions with a charge of 4+ or more, or small ones without a metal and with 2+ or 3+, are very rare.
 * - Cations with a metal and 2 or 3 stay ambiguous: chromium is +3 both in [CrCl]2+ and in [CrCl2]+. They are read as a charge.
 *
 * The same rules and lists are in ChemFormatter.Lib/SingleChargeIons.cs. Tests check that the lists are equal, and that
 * both read the ions in ChemFormatter.LibTests/Ions.tsv correctly.
 */

/** Ions with a single charge that the valences do not decide. */
const ANIONS = "N3 Br3 I3 I5 I7 Sb3F16 CB11H12 BArF24";
const CATIONS = "N2 H3 N5 Ag(NH3)2 Cu(NH3)2 Ag(py)2 Ag(PPh3)2 Au(PPh3)2 AuPPh3 AuPMe3 AuPEt3 Ag(CO)2 Au(CO)2 Cu(CO)2 Cu(CO)3 Ag(C2H4)3 FeCp2 CoCp2 NiCp2 Fe(C5H5)2 Co(C5H5)2 NbO2 NpO2 PuO2 AmO2 SnMe3 SnBu3 SnPh3 PbMe3";
/** Ions with a charge that the rules would read as a number of atoms, such as [Fe(CN)5NO]2-. */
const CHARGED_ANIONS = "Fe(CN)5NO2 Ru(CN)5NO2 Os(CN)5NO2";

const NONMETALS_AND_GROUPS = "H D B C N O F Si P S Cl Ge As Se Br Sb Te I Xe Kr X R Me Et Pr Bu Ph Ar Cy Cp Bn Bz Ac Tf Ts Ms Tol Mes Boc Cbz Fmoc nBu iBu sBu tBu nPr iPr";
const METALS = "Li Be Na Mg Al K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Cs Ba La Ce Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Th Pa U Np Pu Am";
const LIGANDS = "en py bpy phen acac";
/** The highest oxidation states. */
const HIGHEST = "B3 Si4 Ge4 P5 As5 S6 Se6 Te6 V5 Nb5 Ta5 Cr6 Mo6 W6 Mn7 Tc7 Re7";

export const ION_LISTS = { ANIONS, CATIONS, CHARGED_ANIONS, NONMETALS_AND_GROUPS, METALS, LIGANDS, HIGHEST };

const setOf = (list: string) => new Set(list.split(" "));
const ANION_SET = setOf(ANIONS);
const CATION_SET = setOf(CATIONS);
const CHARGED_ANION_SET = setOf(CHARGED_ANIONS);
const NONMETAL_SET = setOf(NONMETALS_AND_GROUPS);
const KNOWN_SET = setOf([NONMETALS_AND_GROUPS, METALS, LIGANDS].join(" "));
const METAL_SET = setOf(METALS);
const HIGHEST_STATE = new Map(HIGHEST.split(" ").map(s => [s.slice(0, -1), Number(s.slice(-1))]));
const LIGAND_STATE = new Map([["O", -2], ["F", -1], ["Cl", -1], ["Br", -1], ["I", -1], ["H", 1]]);

const RE_TOKEN = /(?:(?<unit>Tol|Mes|Boc|Cbz|Fmoc|[nist](?:Bu|Pr)|(?<=\()(?:en|py|bpy|phen|acac)(?=\))|N(?=i(?:Bu|Pr))|D(?=[0-9O)])|(?!D(?![a-z]))[A-Z][a-z]?)|(?<bracket>[()]))(?<n>[0-9]*)/y;

interface Formula { counts: Map<string, number>; first: string; /** undefined after a parenthesis */ last: string | undefined }

/** Returns undefined if the text is not a formula, as with the abbreviation EDTA. */
function parseFormula(text: string): Formula | undefined {
  const stack = [new Map<string, number>()];
  let first: string | undefined;
  let last: string | undefined;
  let index = 0;
  while (index < text.length) {
    RE_TOKEN.lastIndex = index;
    const match = RE_TOKEN.exec(text);
    if (!match)
      return undefined;
    index += match[0].length;
    const { unit, bracket, n } = match.groups!;
    const count = n ? Number(n) : 1;
    if (bracket === "(") {
      if (n)
        return undefined;
      stack.push(new Map());
    } else if (bracket) {
      const inner = stack.pop()!;
      const outer = stack.at(-1);
      if (!outer)
        return undefined;
      for (const [key, value] of inner)
        outer.set(key, (outer.get(key) ?? 0) + value * count);
      last = undefined;
    } else {
      if (!KNOWN_SET.has(unit!))
        return undefined;
      const top = stack.at(-1)!;
      top.set(unit!, (top.get(unit!) ?? 0) + count);
      first ??= unit;
      last = unit;
    }
  }
  return stack.length === 1 && first !== undefined ? { counts: stack[0]!, first, last } : undefined;
}

// Pr is praseodymium at the start of a formula, and propyl elsewhere.
const isMetal = ({ first }: Formula, unit: string) => METAL_SET.has(unit) || unit === "Pr" && first === "Pr" || !NONMETAL_SET.has(unit);

/** In PO3F2-, phosphorus would be +7 as PO3F2 with -, but is +5 as PO3F with 2-. */
function needsCharge({ counts, last }: Formula, digit: number): boolean {
  const centers = [...counts.keys()].filter(unit => !LIGAND_STATE.has(unit));
  const highest = HIGHEST_STATE.get(centers[0] ?? "");
  const lastState = LIGAND_STATE.get(last ?? "");
  if (centers.length !== 1 || highest === undefined || lastState === undefined)
    return false;
  let total = 0;
  for (const [unit, count] of counts)
    total += count * (LIGAND_STATE.get(unit) ?? highest);
  return total < -1 && total - lastState * (digit - 1) === -digit;
}

/**
 * Returns true if the last digit of the text, which is followed by a sign, belongs to a number of atoms.
 * If the text starts with something unknown, as in 2NO3 and XylCO2, only the end is read.
 */
export function endsWithAtoms(text: string, isAnion: boolean): boolean {
  const run = /[A-Za-z0-9()]*$/.exec(text.slice(-100))![0];
  for (let start = 0; start < run.length; start++) {
    const before = run.slice(0, start);
    // After a capital letter, it may be the end of an abbreviation, such as CO2 in DABCO2+.
    if (start > 0 && !(/[A-Z]/.test(run[start]!) && !/[A-Z]$/.test(before)) && !(run[start] === "(" && /^[0-9]+$/.test(before)))
      continue;
    const text = run.slice(start);
    const formula = parseFormula(text);
    if (!formula)
      continue;
    if ((isAnion ? ANION_SET : CATION_SET).has(text))
      return true;
    const digit = /(?<![0-9])[2-9]$/.test(text) ? Number(text.slice(-1)) : 0;
    if (!digit || formula.counts.size < 2 || formula.last !== undefined && isMetal(formula, formula.last))
      return false;
    if (isAnion)
      return !CHARGED_ANION_SET.has(text) && !needsCharge(formula, digit);
    return digit >= 4 || !before.includes(")") && ![...formula.counts.keys()].some(unit => isMetal(formula, unit));
  }
  return false;
}
