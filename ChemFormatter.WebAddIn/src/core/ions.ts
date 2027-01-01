/*
 * Decides whether the digit before a sign is a number of atoms, as in NO3-, or a charge, as in Fe3+.
 *
 * The charge that the digit would give is compared with the usual valences:
 * - Anions: in ZnCl3-, a charge of 3- would need zinc with -2. With two or more elements, the digit is a number of atoms.
 * - Cations: molecular ions with a charge of 4+ or more, or small ones without a metal and with 2+ or 3+, are very rare.
 * - Cations with a metal and 2 or 3 stay ambiguous: chromium is +3 both in [CrCl]2+ and in [CrCl2]+.
 *   One metal with two or three halogens, (OH) or alkyl groups is read as [CrCl2]+, and the others as a charge.
 *
 * The same rules and lists are in ChemFormatter.Lib/SingleChargeIons.cs. Tests check that the lists are equal, and that
 * both read the ions in ChemFormatter.LibTests/Ions.tsv correctly.
 */

/** Ions with a single charge that the valences do not decide. */
const ANIONS = "N3 Br3 I3 I5 I7 Cl3 O3";
const CATIONS = "N2 H3 N5 O2 Cl2 Br2 I2 Cl3 Br3 I3";

const NONMETALS_AND_GROUPS = "H D B C N O F Si P S Cl Ge As Se Br Sb Te I At Xe Kr X R Me Et Pr Bu Ph Ar Cy Cp Bn Bz Ac Tf Ts Ms Tol Mes Boc Cbz Fmoc nBu iBu sBu tBu nPr iPr";
const METALS = "Li Be Na Mg Al K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Cs Ba La Ce Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Th Pa U Np Pu Am Cm Bk Cf Es Fr Ra Po";
/** Metals that seldom have more than six ligands. */
const SIX_COORDINATE = "Ti V Cr Mn Fe Co Ni Mo Tc Ru Rh W Re Os Ir Pt";
const LIGANDS = "en py bpy phen acac";
/**
 * The highest oxidation states, such as 6 for Fe. The order does not matter, but is by group of the periodic table:
 * nonmetals and metalloids, groups 1 and 2, metals of groups 13 to 16, group 3, lanthanides, groups 4 to 12, and actinides.
 * Pr is not here, because it can also be propyl.
 */
const HIGHEST = "B3 Si4 Ge4 P5 As5 S6 Se6 Te6 Li1 Na1 K1 Rb1 Cs1 Fr1 Be2 Mg2 Ca2 Sr2 Ba2 Ra2 Al3 Ga3 In3 Tl3 Sn4 Pb4 Bi5 Po6 Sc3 Y3 La3 Ce4 Nd4 Pm3 Sm3 Eu3 Gd3 Tb4 Dy4 Ho3 Er3 Tm3 Yb3 Lu3 Ti4 Zr4 Hf4 V5 Nb5 Ta5 Cr6 Mo6 W6 Mn7 Tc7 Re7 Fe6 Ru8 Os8 Co4 Rh6 Ir9 Ni4 Pd4 Pt6 Cu3 Ag3 Au5 Zn2 Cd2 Hg2 Th4 Pa5 U6 Np7 Pu7 Am6 Cm4 Bk4 Cf4 Es3";
/** Oxides of metals with a charge of 2+, although the metal could have a higher oxidation state, such as vanadyl and ferryl. */
const OXO_DICATIONS = "VO2 FeO2 RuO2 OsO2";
/** Electrons for the 18-electron rule, with neutral ligands. */
const VALENCE_ELECTRONS = "Ti:4 V:5 Cr:6 Mn:7 Fe:8 Co:9 Ni:10 Cu:11 Zn:12 Zr:4 Nb:5 Mo:6 Tc:7 Ru:8 Rh:9 Pd:10 Ag:11 Cd:12 Hf:4 Ta:5 W:6 Re:7 Os:8 Ir:9 Pt:10 Au:11 Hg:12";
const SOFT_LIGANDS = "(CO):2 (CS):2 (PH3):2 (PF3):2 (PMe3):2 (PEt3):2 (PBu3):2 (PtBu3):2 (PiPr3):2 (PCy3):2 (PPh3):2 (PMe2Ph):2 (PMePh2):2 (P(OMe)3):2 (P(OEt)3):2 (P(OPh)3):2 (AsPh3):2 (C2H4):2 (CNMe):2 (MeNC):2 (CNtBu):2 (tBuNC):2 (CNPh):2 (IMes):2 (IPr):2 (dppm):4 (dppe):4 (dppp):4 (dppb):4 (dppf):4 (dmpe):4 (depe):4 (dcpe):4 (cod):4 (COD):4 (nbd):4 (C6H6):6 (C6Me6):6 (triphos):6 (CO2):2 (PR3):2 (PTol3):2 (C3H6):2 (C8H14):2 (coe):2 (C4H6):4 (C8H12):4 (dmpm):4 (C6H5Me):6 (C6H5CH3):6 (C6H3Me3):6 (C10H14):6 (cymene):6 (np3):8";
const HARD_LIGANDS = "(NH3):2 (H2O):2 (OH2):2 (py):2 (MeCN):2 (NCMe):2 (CH3CN):2 (NCCH3):2 (PhCN):2 (thf):2 (THF):2 (dmso):2 (DMSO):2 (dmf):2 (DMF):2 (Et2O):2 (MeOH):2 (NMe3):2 (NEt3):2 (en):4 (pn):4 (bpy):4 (bipy):4 (phen):4 (dmbpy):4 (tmeda):4 (TMEDA):4 (dme):4 (dien):6 (terpy):6 (tpy):6 (tacn):6 (trien):8 (tren):8 (cyclam):8 (cyclen):8 (pz):2 (pyz):2 (C5H5N):2 (NC5H5):2 (trpy):6 (TACN):6 (Me3tacn):6 (Me3TACN):6 (TMC):8 (tepa):10 (tetren):10 (Me7-tetren):10 (TPMA):8 (tpma):8 (TPA):8 (tpa):8 (TMPA):8 (6-Me3-TPA):8 (BPQA):8 (BPMEN):8 (mep):8 (N4Py):10 (N4PyMe2):10 (N4Py-OMe2):10 (N4Py-Cl2):10 (N4Py-NO2):10 (N4Py-NMe2):10 (N3Py-Qn):10 (N3PyQ):10 (N3PyI):10 (N3PyBzim):10 (N2Py2Qn):10 (N2Py2B):10 (N2Py2I):10 (N2Py2Bzim):10 (N2Py2Pz):10 (2PyN2Q):10 (Bn-TPEN):10 (Me-TPEN):10 (Me-TPPN):10 (TPEN):12 (MePy2TACN):10 (PY5):10 (PY5Me2):10 (PaPy3H):10 (PaPy2QH):10 (H-dpaq):10";
/** Each of these raises the oxidation state by one. */
const ANIONIC_LIGANDS = "(CN):1 (NC):1 (NCS):1 (SCN):1 (NCO):1 (OCN):1 (N3):1 (OH):1 (NO2):1 (ONO):1 (NO3):1 (OAc):1 (OTf):1 (CH3):1 (C6H5):1 (NO):3 (acac):3 (hfac):3 (ppy):3 (pic):3 (C3H5):3 (allyl):3 (C2H5):1 (CH2Ph):1 Cl:1 Br:1 Me:1 Et:1 Pr:1 Bu:1 Ph:1 Ar:1 Bn:1 Cy:1 Tol:1 Mes:1 (Ph):1 (Ar):1 F:1 I:1 H:1 R:1 (CH3COO):1 (CH3CO2):1 (O2CMe):1 (CF3SO3):1 (ONO2):1 (gly):3 (dmgH):3 (Hdmg):3 (dbm):3 (tfac):3 (Tp):5 Tp:5 (C7H7):7 (PaPy3):9 (PaPy2Q):9 (dpaq):9";
/** Each of these raises the oxidation state by two. */
const DIANIONIC_LIGANDS = "(O):2 (S):2 (SO3):2 (SO4):2 (CO3):2 (ox):2 (C2O4):2 (mnt):2 (bdt):2 (cat):2 (ida):4 (IDA):4 (salen):6 (por):6 (TPP):6 (tpp):6 (OEP):6 (oep):6 (Pc):6 (pc):6";
/** Ligands that take one place, although they give as many electrons as those with two. */
const ONE_PLACE = "(NO) (O) (S) (SO3) (SO4)";

export const ION_LISTS = { ANIONS, CATIONS, NONMETALS_AND_GROUPS, METALS, SIX_COORDINATE, LIGANDS, HIGHEST, OXO_DICATIONS, VALENCE_ELECTRONS, SOFT_LIGANDS, HARD_LIGANDS, ANIONIC_LIGANDS, DIANIONIC_LIGANDS, ONE_PLACE };

export const ELEMENTS = "H|He|Li|Be|B|C|N|O|F|Ne|Na|Mg|Al|Si|P|S|Cl|Ar|K|Ca|Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Ga|Ge|As|Se|Br|Kr|Rb|Sr|Y|Zr|Nb|Mo|Tc|Ru|Rh|Pd|Ag|Cd|In|Sn|Sb|Te|I|Xe|Cs|Ba|La|Ce|Pr|Nd|Pm|Sm|Eu|Gd|Tb|Dy|Ho|Er|Tm|Yb|Lu|Hf|Ta|W|Re|Os|Ir|Pt|Au|Hg|Tl|Pb|Bi|Po|At|Rn|Fr|Ra|Ac|Th|Pa|U|Np|Pu|Am|Cm|Bk|Cf|Es|Fm|Md|No|Lr";
/** Elements with oxidation states as Roman numerals, as in FeIV. V, W, U, M, P, and S have their own conditions. Ln is any lanthanide. */
export const ELEMENTS_WITH_NUMERALS = "Ti Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te La Ce Pr Nd Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Ln Hf Ta Re Os Ir Pt Au Hg Tl Pb Bi Th Np Pu Am";
/**
 * The numeral after the symbol, and a second one as in FeII/III. I alone is iodine, as in CuI, and V alone is vanadium, unless a bracket or
 * a multiple bond follows, as in FeV(O). VIII could be a number, so it is vanadium(III) only in the same places.
 * The characters from U+2160 to U+2167 are only numerals, so they are read after every element.
 */
export const OXIDATION_STATE = String.raw`(?:(?:(?<=(?:ELEMENTS|(?<![A-Za-z])[WUM]))(?:VIII|VII|VI|IV|III|II)|(?<=(?<![A-Za-z])V)(?:IV|(?:III|II)(?=[(=\u2261#]))|(?<=(?<![A-Za-z])P)III|(?<=(?<![A-Za-z])S)(?:IV|VI)|(?<=(?:ELEMENTS|(?<![A-Za-z])[VW]))V(?=[(=\u2261#]))(?![IVnr])(?:\/(?:VIII|VII|VI|IV|V|III|II|I)(?![A-Za-z]))?|(?<=(?:ANY|Ln|(?<![A-Za-z])M))[\u2160-\u2167](?:\/[\u2160-\u2167])?)`.replaceAll("ANY", ELEMENTS).replaceAll("ELEMENTS", ELEMENTS_WITH_NUMERALS.replaceAll(" ", "|"));

/** The hyphens in the names of ligands in the lists, such as Me7-tetren and N3Py-Qn. They are not charges. */
export const HYPHEN_IN_LIGAND = HARD_LIGANDS.split(" ").map(item => item.slice(1, item.indexOf(")"))).flatMap(name => [...name.matchAll(/-/g)]
  .map(({ index }) => [name.slice(0, index), name.slice(index + 1)].map(part => part.replaceAll("-", String.raw`[\-\u2010]`))))
  .map(([before, after]) => String.raw`(?<=(?<![A-Za-z0-9)\]}])${before})[\-\u2010](?=${after}(?![A-Za-z]))`).join("|");

const setOf = (list: string) => new Set(list.split(" "));
const ANION_SET = setOf(ANIONS);
const OXO_DICATION_SET = setOf(OXO_DICATIONS);
const CATION_SET = setOf(CATIONS);
const NONMETAL_SET = setOf(NONMETALS_AND_GROUPS);
const KNOWN_SET = setOf([NONMETALS_AND_GROUPS, METALS, LIGANDS].join(" "));
const METAL_SET = setOf(METALS);
const HIGHEST_STATE = new Map(HIGHEST.split(" ").map(s => [s.slice(0, -1), Number(s.slice(-1))]));
const LIGAND_STATE = new Map([["O", -2], ["F", -1], ["Cl", -1], ["Br", -1], ["I", -1], ["H", 1]]);
const LAST_LIGAND_STATE = new Map([["S", -2], ["Se", -2], ["N", -3]]);

const RE_TOKEN = /(?:(?<unit>Tol|Mes|Boc|Cbz|Fmoc|[nist](?:Bu|Pr)|(?<=\()(?:en|py|bpy|phen|acac)(?=\))|N(?=i(?:Bu|Pr))|D(?=[0-9O)])|(?!D(?![a-z]))[A-Z][a-z]?)|(?<bracket>[()]))(?<n>[0-9]*)/y;

const RE_HALIDE_OR_HYDROXIDE = new RegExp(String.raw`^(?:Pr|${METALS.replaceAll(" ", "|")})(?:F|Cl|Br|I|\(OH\))[23]$`);

/** Returns true for a metal with two or three halogens or (OH), such as CrCl2 and Fe(OH)2. With +, CrCl2+ could also be [CrCl]2+. */
export const isHalideOrHydroxide = (text: string): boolean => RE_HALIDE_OR_HYDROXIDE.test(text);

const RE_SIX_LIGANDS = new RegExp(String.raw`^(?:${SIX_COORDINATE.replaceAll(" ", "|")})(?<ligands>(?:(?:F|Cl|Br|I|\([^()]+\))[2-5]?)+)(?:NO|F|Cl|Br|I|\([^()]+\))[2-4]$`);

/**
 * Returns true for a metal with two or three oxygen atoms that has no more than its highest oxidation state as a cation with a single charge:
 * +5 in [NbO2]+ and +7 in [MnO3]+. TiO2+ and MoO3+ would need more, so the digit is a charge. VO2+ (vanadyl) and a few others are exceptions.
 */
function isOxoCation(text: string): boolean {
  const { metal = "", n } = /^(?<metal>[A-Z][a-z]?)O(?<n>[23])$/.exec(text)?.groups ?? {};
  return !OXO_DICATION_SET.has(text) && METAL_SET.has(metal) && 2 * Number(n) + 1 <= (HIGHEST_STATE.get(metal) ?? 0);
}

/** Returns true for n molecules of a pentafluoride with one fluoride ion, such as Sb2F11 and Sb5F26: F is 5n + 1. */
function isPolyfluoroAnion(text: string): boolean {
  const { n, f } = /^(?:P|As|Sb|Bi|Nb|Ta)(?<n>[0-9]{0,2})F(?<f>[0-9]{1,3})$/.exec(text)?.groups ?? {};
  return f !== undefined && Number(f) === 5 * Number(n || 1) + 1;
}

/**
 * Returns true for an anion of one metal with six ligands, such as Fe(CN)5NO2 and TcCl5(OH)2, in which the last digit is a charge.
 * There is no place for a seventh ligand.
 */
function isChargedWithSixLigands(text: string): boolean {
  const ligands = RE_SIX_LIGANDS.exec(text)?.groups!.ligands ?? "";
  return [...ligands.matchAll(/(?:F|Cl|Br|I|\([^()]+\))([2-5]?)/g)].reduce((sum, [, n]) => sum + Number(n || 1), 0) === 5;
}

const electronsOf = (list: string) => new Map(list.replaceAll("-", "").split(" ").map(s => s.split(":")).map(([unit, n]) => [unit!, Number(n)]));
const METAL_ELECTRONS = electronsOf(VALENCE_ELECTRONS);
const SOFT = electronsOf(SOFT_LIGANDS);
const HARD = electronsOf(HARD_LIGANDS);
const ANIONIC = electronsOf(ANIONIC_LIGANDS);
const DIANIONIC = electronsOf(DIANIONIC_LIGANDS);
const ONE_PLACE_SET = setOf(ONE_PLACE);
const SIX_COORDINATE_SET = setOf(SIX_COORDINATE);
/** The longest first, so that Mes is not read as Me. */
const alternatives = (...maps: Map<string, number>[]) => maps.flatMap(map => [...map.keys()]).sort((a, b) => b.length - a.length).map(s => s.replace(/[()]/g, "\\$&")).join("|");
/** Cyclopentadienyl groups: Cp, MeCp, Ind, and a ring with any substituents, such as (C5H4Me) and (C5Me5). Cp* is read as Cp. */
const SUBSTITUENT = String.raw`(?:SiMe3|CO2Me|CO2Et|CO2H|COOH|COMe|CHO|CF3|CH3|C2H5|PPh2|NH2|NMe2|[nist](?:Pr|Bu)|Me|Et|Pr|Bu|Ph|Ar|Bn|Cl|Br|F|I|R|H|\([^()]+\))`;
const CYCLOPENTADIENYL = String.raw`(?:Me|Et)?Cp|Ind|\((?:(?:Me|Et|[nist]Pr|[nist]Bu)?Cp|Ind|Flu|C9H7|C13H9|C5(?:${SUBSTITUENT}[2-5]?)+)\)`;
const RE_CYCLOPENTADIENYL = new RegExp(`^(?:${CYCLOPENTADIENYL})$`);
const RE_SUBSTITUENT = new RegExp(`${SUBSTITUENT}(?<n>[2-5]?)`, "g");
/** Halogens, H, (OH), alkyl and aryl groups, and cyclopentadienyl groups, which all raise the oxidation state by one. Ar is an aryl group here, but argon if it is alone, as in Ar2+. */
const MONOVALENT = String.raw`(?:${CYCLOPENTADIENYL}|F|Cl|Br|I|H|[nist]?(?:Pr|Bu)|Me|Et|Ph|Ar|Bn|Cy|Tol|Mes|R|\((?:OH|CH3|C2H5|C3H7|C4H9|C6H5|[nist]?(?:Pr|Bu)|Me|Et|Ph|Ar|Bn|Cy|Tol|Mes|R)\))`;
const RE_METAL_WITH_MONOVALENT = new RegExp(`^(?:${MONOVALENT}[2-9]?)*(?:Pr|${METALS.replaceAll(" ", "|")})(?:${MONOVALENT}[2-9]?)*${MONOVALENT}[23]$`);

const LIGAND = `(?:${CYCLOPENTADIENYL}|${alternatives(SOFT, HARD, ANIONIC, DIANIONIC)})[2-9]?`;
const RE_COMPLEX = new RegExp(`^(?<before>(?:${LIGAND})*)(?<metal>${alternatives(METAL_ELECTRONS)})(?<oxo>O[23]?(?=\\())?(?<after>(?:${LIGAND})+)$`);
const RE_LIGAND = new RegExp(`(?<ligand>${CYCLOPENTADIENYL}|${alternatives(SOFT, HARD, ANIONIC, DIANIONIC)})(?<n>[2-9]?)`, "g");

interface Complex { metal: string; electrons: number; /** The sum of the charges of the ligands. */ charges: number; places: number; hasSoft: boolean; hasHard: boolean; hasOxo: boolean; hasDianionic: boolean; hasCyclopentadienyl: boolean }

/** Reads a complex of one metal, with the last digit as a number of ligands. Returns undefined if a ligand is not known. */
function readComplex(text: string): Complex | undefined {
  const groups = RE_COMPLEX.exec(text)?.groups;
  if (!groups)
    return undefined;
  const ligands = [groups.before!, groups.after!].flatMap(part => [...part.matchAll(RE_LIGAND)]).map(m => ({ ligand: m.groups!.ligand!, count: Number(m.groups!.n || 1) }));
  // Oxides without other ligands, such as V(O)2, have their own rule.
  if (ligands.every(({ ligand }) => ligand === "(O)"))
    return undefined;
  if (groups.oxo)
    ligands.push({ ligand: "(O)", count: Number(groups.oxo.slice(1) || 1) });
  const complex: Complex = { metal: groups.metal!, electrons: METAL_ELECTRONS.get(groups.metal!)!, charges: 0, places: 0, hasSoft: false, hasHard: false, hasOxo: false, hasDianionic: false, hasCyclopentadienyl: false };
  for (const { ligand, count } of ligands) {
    const isCyclopentadienyl = RE_CYCLOPENTADIENYL.test(ligand);
    // (C5H11) is not a ring.
    if (isCyclopentadienyl && ligand.startsWith("(C5")
      && [...ligand.slice(3, -1).matchAll(RE_SUBSTITUENT)].reduce((sum, r) => sum + Number(r.groups!.n || 1), 0) !== 5)
      return undefined;
    const donated = isCyclopentadienyl ? 5 : (ANIONIC.get(ligand) ?? DIANIONIC.get(ligand) ?? SOFT.get(ligand) ?? HARD.get(ligand))!;
    const charge = isCyclopentadienyl || ANIONIC.has(ligand) ? 1 : DIANIONIC.has(ligand) ? 2 : 0;
    complex.hasSoft ||= SOFT.has(ligand);
    complex.hasHard ||= HARD.has(ligand);
    complex.hasOxo ||= ligand === "(O)";
    complex.hasDianionic ||= charge === 2;
    complex.hasCyclopentadienyl ||= isCyclopentadienyl;
    complex.electrons += donated * count;
    complex.charges += charge * count;
    // With its charge, a ligand has two electrons for each place.
    complex.places += (ONE_PLACE_SET.has(ligand) ? 1 : (donated + charge) / 2) * count;
  }
  return complex;
}

/**
 * Decides whether the last digit of a complex cation of one metal is a number of ligands, as in [CpFe(CO)2]+ and [Co(en)2Cl2]+.
 * It is, unless this would give more than 18 electrons, as with Ru(NH3)5(CO)2+, a seventh ligand in a complex with NH3 and the like,
 * as with Cr(H2O)5Cl2+, or an unusual oxidation state: +1 without soft ligands, as with Ni(NH3)2+, except for Cu, Ag and Au, and
 * other than +2 for Zn, Cd and Hg. With ligands such as oxalate, it must not be above the highest one, and with an oxo ligand, it is at least +4.
 * Returns undefined if the text is not a complex with known ligands.
 */
function isComplexWithAtoms(text: string): boolean | undefined {
  const complex = readComplex(text);
  if (!complex)
    return undefined;
  const group = METAL_ELECTRONS.get(complex.metal)!;
  const state = complex.charges + 1;
  if (group === 12)
    return state === 2;
  return complex.electrons - 1 <= 18 && !(complex.hasHard && complex.places > 6) && (state > 1 || complex.hasSoft || group === 11)
    && !(complex.hasDianionic && state > HIGHEST_STATE.get(complex.metal)!) && !(complex.hasOxo && state < 4);
}

/**
 * Returns true for a complex anion in which the last digit is a charge, because the metal would have more than six places taken,
 * as in Fe(CN)4(bpy)2-. Complexes with cyclopentadienyl groups are left out.
 */
function isAnionWithoutPlace(complex: Complex, digit: number): boolean {
  return digit <= 4 && complex.places > 6 && !complex.hasCyclopentadienyl && SIX_COORDINATE_SET.has(complex.metal);
}

interface Formula { counts: Map<string, number>; hasPraseodymium: boolean; first: string; /** undefined after a parenthesis */ last: string | undefined }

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
  return stack.length === 1 && first !== undefined ? { counts: stack[0]!, hasPraseodymium: /^Pr(?!N|S|P(?![hr])|C(?!l)|B(?![ru])|OH)/.test(text), first, last } : undefined;
}

// Pr is praseodymium at the start of a formula, as in PrCl2+, and propyl elsewhere, as in SnPr3+, and before N, P, S, C, B and OH, as in PrNMe3+.
const isMetal = ({ hasPraseodymium }: Formula, unit: string) => METAL_SET.has(unit) || unit === "Pr" && hasPraseodymium || !NONMETAL_SET.has(unit);

/** In PO3F2-, phosphorus would be +7 as PO3F2 with -, but is +5 as PO3F with 2-. The same is true for S, Se and N at the end, as in WO3S2-. */
function needsCharge(formula: Formula, digit: number): boolean {
  const { counts, first, last } = formula;
  const centers = [...counts.keys()].filter(unit => !LIGAND_STATE.has(unit) && unit !== last);
  const highest = HIGHEST_STATE.get(centers[0] ?? "");
  // N3 after a nonmetal is an azide, as in SO3N3-.
  const lastState = LIGAND_STATE.get(last ?? "")
    ?? (last !== first && (last !== "N" || isMetal(formula, first)) ? LAST_LIGAND_STATE.get(last ?? "") : undefined);
  if (centers.length !== 1 || highest === undefined || lastState === undefined)
    return false;
  let total = 0;
  for (const [unit, count] of counts)
    total += count * (unit === last ? lastState : LIGAND_STATE.get(unit) ?? highest);
  return total < -1 && total - lastState * (digit - 1) === -digit;
}

/**
 * Returns true if the last digit of the text, which is followed by a sign, belongs to a number of atoms.
 * If the text starts with something unknown, as in 2NO3 and XylCO2, only the end is read.
 */
export function endsWithAtoms(text: string, isAnion: boolean): boolean {
  const run = /[A-Za-z0-9()]*$/.exec(text.slice(-100).replace(/[\u03b7\u03ba\u03bc\u00b5][0-9]*[\-\u2010]/g, "")
    .replace(/(?<=C[0-9]*H[0-9]+)[\-\u2010][0-9][0-9,]*[\-\u2010](?=[A-Z(])/g, "").replace(/Cp[*'\u2032\u2033]+/g, "Cp")
    .replace(new RegExp(OXIDATION_STATE, "g"), "")
    // N3PyQ' has the same places as N3PyQ.
    .replace(new RegExp(HYPHEN_IN_LIGAND, "g"), "").replace(/(?<=\((?:N3Py|2PyN2)Q)['\u2019\u2032](?=\))/g, ""))![0];
  // BArF with the number of fluorine atoms on its four aryl groups, such as BArF20 and BArF24.
  const fluorines = /B(?:Ar|AR)F([0-9]{2})$/.exec(run)?.[1];
  if (isAnion && fluorines && Number(fluorines) % 4 === 0)
    return true;
  for (let start = 0; start < run.length; start++) {
    const before = run.slice(0, start);
    // After a capital letter, it may be the end of an abbreviation, such as CO2 in DABCO2+.
    if (start > 0 && !(/[A-Z]/.test(run[start]!) && !/[A-Z]$/.test(before)) && !(run[start] === "(" && /^[0-9]+$/.test(before)))
      continue;
    const text = run.slice(start);
    if (!isAnion && /(?<![0-9])[2-9]$/.test(text) && /^[0-9]*$/.test(before)) {
      if (RE_METAL_WITH_MONOVALENT.test(text))
        return true;
      const isAtoms = isComplexWithAtoms(text);
      if (isAtoms !== undefined)
        return isAtoms || text.slice(-1) >= "4" || CATION_SET.has(text);
    }
    const formula = parseFormula(text);
    if (isAnion && /(?<![0-9])[2-9]$/.test(text) && /^[0-9]*$/.test(before)) {
      const complex = readComplex(text);
      if (complex && isAnionWithoutPlace(complex, Number(text.slice(-1))))
        return false;
      // Ligands such as (thf) and (ox) are not formulas.
      if (complex && !formula)
        return complex.charges - 1 <= HIGHEST_STATE.get(complex.metal)!;
    }
    if (!formula)
      continue;
    if ((isAnion ? ANION_SET : CATION_SET).has(text) || isAnion && isPolyfluoroAnion(text))
      return true;
    const digit = /(?<![0-9])[2-9]$/.test(text) ? Number(text.slice(-1)) : 0;
    if (!digit || formula.counts.size < 2 || formula.last !== undefined && isMetal(formula, formula.last))
      return false;
    if (isAnion)
      return !isChargedWithSixLigands(text) && !needsCharge(formula, digit);
    return digit >= 4 || !before.includes(")") && ![...formula.counts.keys()].some(unit => isMetal(formula, unit))
      || /^[0-9]*$/.test(before) && isOxoCation(text);
  }
  return false;
}
