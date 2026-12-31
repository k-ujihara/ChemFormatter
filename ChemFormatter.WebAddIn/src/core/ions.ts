import { MINUS } from "./normalize.ts";

/*
 * Ions with a single charge whose formula ends with a digit. Without these, the digit would be read as a
 * part of the charge, as in Fe3+. An entry also applies at the end of a longer formula: CO2 covers CH3CO2-.
 * For this reason H2 is not listed: FeOH2+ is [FeOH]2+.
 *
 * The same lists are in ChemFormatter.Lib/SingleChargeIons.cs. A test checks that they are equal.
 */
const ANIONS = [
  // Oxoanions
  "NO2 NO3 PO2 PO3 H2PO4 H2AsO4 SO2 SO3 HSO4 HSeO3 HSeO4 ClO2 ClO3 ClO4 BrO2 BrO3 BrO4 IO3 IO4 MnO4 TcO4 ReO4 HCrO4 VO3 NbO3 TaO3 BO2 AlO2 AsO2 BiO3",
  // Carbon and organic groups
  "HCO3 CO2 HC2O4 C2H3O2 CHO2 HO2 CH2 CH3 NH2 B(OH)4 Al(OH)4 B(CN)4 Ag(CN)2 Au(CN)2 Cu(CN)2 BPh4 B(C6H5)4 B(C6F5)4",
  // Hydrides and halides
  "BH4 AlH4 BF4 BCl4 BBr4 BI4 AlF4 AlCl4 AlBr4 AlI4 GaCl4 InCl4 FeCl4 AuCl4 AuBr4 PF6 AsF6 SbF6 SbCl6 NbF6 NbCl6 TaF6 TaCl6 PCl6 SnCl3 GeCl3 PbI3 CuCl2 CuBr2 CuI2 AgCl2 AuCl2 HF2 ICl2 ICl4 IBr2 BrF4",
  // Homonuclear
  "N3 Br3 I3 I5 I7",
];

const CATIONS = [
  // Ammonium and other onium ions
  "NH2 NH3 NH4 N2H5 PH4 AsH4 NMe2 NMe3 NMe4 NEt2 NEt3 NEt4 NPr4 NBu4 NR3 NR4 PMe4 PEt4 PBu4 PPh4 AsPh4 SMe2 SMe3 OMe2 OMe3 OEt3 N(CH3)4 N(C2H5)4 N(C4H9)4 P(C6H5)4 CH3OH2 C2H5OH2 ROH2",
  // Carbocations
  "CH2 CH3 CH5 CMe3 CHPh2 CPh3",
  // Others
  "NO2 N2 H3 NF4 PCl4 PBr4 Ag(NH3)2 Cu(NH3)2",
];

const toPattern = (lines: string[]) => lines.join(" ").split(" ").map(ion => ion.replace(/[()]/g, "\\$&")).join("|");

/** Matches a listed ion that is followed by its sign. The sign is not a part of the match. */
export const SINGLE_CHARGE_ION = `(?:${toPattern(ANIONS)})(?=${MINUS})|(?:${toPattern(CATIONS)})(?=\\+)`;

export const SINGLE_CHARGE_IONS = { anions: ANIONS.join(" "), cations: CATIONS.join(" ") };
