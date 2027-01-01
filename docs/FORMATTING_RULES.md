# Formatting rules of ChemFormatter

This document describes the algorithm that decides which part of a text gets which formatting. For the structure of the code, see [ARCHITECTURE.md](ARCHITECTURE.md).

The user chooses the command that fits the text. ChemFormatter does not check whether the selected text is, for example, a chemical formula or a name.

| Command | Subscript | Superscript | Italic | Bold | Small capitals | Replacement |
|---|---|---|---|---|---|---|
| [Sub-digits](#sub-digits) | Digits | Digits | | | | |
| [Chemical formula](#chemical-formula) | Numbers of atoms | Mass numbers, hapticity, F of Ar<sup>F</sup> | Prefixes, stereodescriptors | | D, L | `#` to `≡` |
| [Ion formula](#ion-formula) | Numbers of atoms | Charges, and the same as above | | | | `#` to `≡` |
| [Chemical name](#chemical-name) | | | Prefixes, stereodescriptors, element symbols, letters of fused rings | | D, L | |
| [Journal reference](#journal-reference) | | | Journal name, volume | Year, volume | | |
| [Optical rotation](#optical-rotation) | D, digits of the solvent | Temperature | *c* | | | `a` to `α` |
| [Style as characters](#style-as-characters) | | | | | | Formatting to Unicode characters, and back |
| [NMR](#nmr) | | | *J* | | | Table to running text, and back |

The rules are written twice, with the same results: in C# in `ChemFormatter.Lib`, and in TypeScript in `ChemFormatter.WebAddIn/src/core`. Tests check the examples in this document: the tables with a "Result" column, and those of [ions with two readings](#ions-with-two-readings).

## Steps common to all commands

1. Normalize the text, as in the table below. The text in the document is not changed. One character always becomes one character, so positions do not change. Only Style as characters skips this step.

   | Character | Read as |
   |---|---|
   | Full-width letters, digits, and signs | Plain ones |
   | `’` (U+2019) | `'` |
   | U+E5F8 | `—` em dash (U+2014) |
   | U+E5FB | `=` |

   U+E5F8 and U+E5FB are private use characters in articles of the American Chemical Society. Most fonts do not show them.

2. Find the parts to format with the rules of the command. The rest of the text is not changed.
3. Apply the formatting. If two rules match the same character, the superscript replaces the subscript.

Hyphens and similar characters have different meanings:

| Character | Read as |
|---|---|
| `-` hyphen-minus (U+002D), on the keyboard | Any of the following |
| `−` minus sign (U+2212) | A charge or a negative sign |
| `‐` hyphen (U+2010, U+2011) | A hyphen in a name, or a range |
| `–` en dash (U+2013) | A range of numbers, or a pair such as *cis*–*trans* |

Below, "hyphen", "minus", and "range sign" mean these groups, each of which includes the hyphen-minus. The en dash is not read as a hyphen, because L–L and d–f are not prefixes.

"A whole word" means that no letter, digit, or underscore is directly before or after it. Letters of all languages count.

## Sub-digits

Finds digits directly after a letter, with a second number after a range sign, as in R1-3. Each click changes them in this order: normal, subscript, superscript, normal. The formatting of the document decides which is next.

R1-3 ⇒ R<sub>1-3</sub> ⇒ R<sup>1-3</sup> ⇒ R1-3

## Chemical formula

| Part | Condition | Formatting |
|---|---|---|
| Number | Directly after a letter, a closing bracket `)` `]` `}`, or Cp* or Cp'. Not in the names of the ligands N4Py, N3Py, N3PyQ, N3PyI, N3PyBzim, N2Py2Qn, N2Py2B, N2Py2I, N2Py2Bzim, N2Py2Pz, 2PyN2Q, PY5, and ED3A. 2 in N4PyMe2 and PY5Me2 is a subscript | Subscript |
| Range, such as 1-6 | In the same place. After C*n*H*m*, only the first number, because the next one is a position, as in C6H4-4-Me | Subscript |
| 79 or 81 before Br, 35 or 37 before Cl | At the start of a formula, directly after Br or Cl, or after a number of atoms of one to three digits. 35 in C20H35Cl is a number of atoms, because nothing would be left for H | Superscript |
| Mass numbers of other elements, such as 13 before C and 78 before Se | At the start of a formula, except in a chemical equation, where it is a coefficient as in 15O2. Otherwise only if the digits are too many for one number of atoms, as in C10H1278Se and C9H7O2N132S2. 132 in C80H132S2 is a number of atoms. The limit is the number of C plus 3, or for H three times the number of C plus 3. Without C, the limit is 99, and only after the symbols listed in [Mass numbers in formulas without C](#mass-numbers-in-formulas-without-c). If the mass number directly follows another element, as in C9H11NO34S, the limit is three times the number of C plus 3, and H is left out. The isotopes are listed in [Mass numbers](#mass-numbers) | Superscript |
| 1, 2, and 3 before H, 6 and 7 before Li | In names of NMR methods, as in 1H NMR and 13C{1H} | Superscript |
| Number after η or κ | A hyphen follows | Superscript |
| F after Ar | In BArF2 to BArF4, and in (ArF). Not in BArF24, where 24 is the number of fluorine atoms, and not in ArF alone, which could be argon fluoride | Superscript |
| `#` | Always | Replaced with `≡` |
| Prefixes, stereodescriptors, D and L | See [Chemical name](#chemical-name) | Italic, small capitals |

A number at the start, as in 2H2O, is a coefficient and is not changed. Charges are not formatted. Use Ion formula for them.

<!-- examples: chemFormula -->
| Text | Result | Note |
|---|---|---|
| `(CH3)2CHOH` | (CH<sub>3</sub>)<sub>2</sub>CHOH | After a letter and after a bracket |
| `CuSO4·5H2O` | CuSO<sub>4</sub>·5H<sub>2</sub>O | 5 is a coefficient |
| `C1-6 alkyl` | C<sub>1-6</sub> alkyl | A range |
| `C6H4-4-Me` | C<sub>6</sub>H<sub>4</sub>-4-Me | 4 is a position |
| `HC#CCH2OH` | HC≡CCH<sub>2</sub>OH | A triple bond |
| `t-BuOH` | <i>t</i>-BuOH | A prefix |
| `C18H1179Br` | C<sub>18</sub>H<sub>11</sub><sup>79</sup>Br | 11 atoms of H, and ⁷⁹Br |
| `C10H1278SeO` | C<sub>10</sub>H<sub>12</sub><sup>78</sup>SeO | 1278 atoms of H are too many for 10 of C |
| `H218O` | H<sub>2</sub><sup>18</sup>O | 218 atoms of H are too many without C |
| `13CO2` | <sup>13</sup>CO<sub>2</sub> | At the start |
| `14CO2 + 15H2O` | 14CO<sub>2</sub> + 15H<sub>2</sub>O | Coefficients in an equation |
| `C9H1134S` | C<sub>9</sub>H<sub>11</sub><sup>34</sup>S | 11 atoms of H, and ³⁴S |
| `C20H35Cl` | C<sub>20</sub>H<sub>35</sub>Cl | 35 atoms of H |
| `(η5-C5H5)2Fe` | (η<sup>5</sup>-C<sub>5</sub>H<sub>5</sub>)<sub>2</sub>Fe | Hapticity |
| `NaBArF4` | NaBAr<sup>F</sup><sub>4</sub> | A fluorinated aryl group |
| `CH3CO2-` | CH<sub>3</sub>CO<sub>2</sub>- | No charge in this command |

### Mass numbers

A number is read as a mass number only if it is in this table. H (1, 2, 3), Li (6, 7), Cl (35, 37), and Br (79, 81) have their own conditions, which are given above.

The table has natural isotopes and radioactive ones that are often used. It is not complete: a number that is not in it, such as 24 before Mg, is not read as a mass number. ¹²C and ¹⁶O are also not in the table. In 12CO2, for example, the 12 more likely means 12 molecules of CO<sub>2</sub> than the isotope ¹²C.

<!-- isotopes -->
| Element | Mass numbers |
|---|---|
| B | 10, 11 |
| C | 11, 13, 14 |
| N | 14, 15 |
| O | 17, 18 |
| F | 18, 19 |
| Na | 23 |
| Al | 27 |
| Si | 29, 30 |
| P | 31, 32, 33 |
| S | 32, 33, 34, 35 |
| Fe | 54, 56, 57 |
| Co | 57, 59, 60 |
| Ni | 58, 60, 61 |
| Cu | 63, 64, 65 |
| Zn | 64, 66, 67, 68 |
| Ga | 67, 68, 69, 71 |
| Ge | 70, 72, 73, 74, 76 |
| As | 75 |
| Se | 74, 75, 76, 77, 78, 80, 82 |
| Rb | 85, 87 |
| Y | 89, 90 |
| Zr | 89, 90 |
| Mo | 92, 94, 95, 96, 97, 98, 100 |
| Tc | 99, 99m |
| Ru | 96, 98, 99, 100, 101, 102, 104 |
| Rh | 103 |
| Pd | 102, 104, 105, 106, 108, 110 |
| Ag | 107, 109 |
| Cd | 110, 111, 112, 113, 114, 116 |
| In | 111, 113, 115 |
| Sn | 112, 114, 115, 116, 117, 118, 119, 120, 122, 124 |
| Sb | 121, 123 |
| Te | 120, 122, 123, 124, 125, 126, 128, 130 |
| I | 123, 124, 125, 127, 131 |
| Xe | 129, 131 |
| Cs | 133, 137 |
| Lu | 177 |
| W | 180, 182, 183, 184, 186 |
| Re | 185, 186, 187, 188 |
| Os | 186, 187, 188, 189, 190, 192 |
| Ir | 191, 192, 193 |
| Pt | 192, 194, 195, 196, 198 |
| Au | 197, 198 |
| Hg | 196, 198, 199, 200, 201, 202, 204 |
| Tl | 203, 205 |
| Pb | 204, 206, 207, 208 |
| Bi | 209, 213 |
| At | 211 |
| Ra | 223, 226 |
| Ac | 225 |
| Th | 227, 232 |
| U | 233, 235, 238 |
| Pu | 238, 239, 240 |

### Mass numbers in formulas without C

The digits in H218O have two readings: 218 atoms of H, or 2 atoms of H and ¹⁸O. In a formula with C, the number of C shows which one is possible. Without C, the symbol directly before the digits decides:

- If it is in the table below, the last digits are the mass number, because 100 or more of these are unlikely: H218O is H<sub>2</sub><sup>18</sup>O, and Ph3120SnCl is Ph<sub>3</sub><sup>120</sup>SnCl.
- If not, all digits are one number of atoms, because clusters can have so many metal atoms: Cu136S56 is Cu<sub>136</sub>S<sub>56</sub>.

<!-- counted before mass numbers -->
| Symbol before the digits | |
|---|---|
| Atoms | `H` `D` `N` `O` `F` `P` `S` `Si` `B` `Cl` `Br` `I` `Se` `Li` `Na` `K` |
| Groups | `Me` `Et` `Pr` `Bu` `Ph` `Ar` `Cy` |
| Closing brackets, as in (NH4)213CO3 | `)` `]` |

## Ion formula

Numbers of atoms, mass numbers, hapticity, F of Ar<sup>F</sup>, and `#` are treated as in Chemical formula. Prefixes, stereodescriptors, D, and L are not formatted. In addition, charges become superscripts, in three steps.

### Step 1: Is the sign a charge?

`+` or a minus is a charge if it comes directly after a letter, a digit, a closing bracket, or Cp* or Cp'. So a `+` between spaces is not a charge. The exceptions are:

| Not a charge | Example |
|---|---|
| A sign inside square brackets that is directly before a letter or a digit | `[M-H]-`: only the last sign is a charge |
| A hyphen after *cis*, *trans*, *fac*, *mer*, *rac*, *meso*, *syn*, *anti*, *closo*, *nido*, or *arachno*, before a capital letter or a bracket | `cis-[PtCl2(NH3)2]` |
| A hyphen after η, κ, or μ, with or without a number | `(μ-Cl)`, `(η5-C5H5)` |
| A hyphen around positions | `C6H3-3,5-(CF3)2` |

A hyphen that is a bond, as in CH3-CH3, looks the same as a charge. Use Chemical formula for such text.

### Step 2: Which digits could belong to the charge?

The first rule that matches is used.

| Text before the sign | Digits that could be a charge |
|---|---|
| A molecular formula that starts with C and H, has no brackets, and ends with a nonmetal and a number, as in C17H17N2O3+ | None. But if the number has two digits and ends with 2 or 3, as in C4H4O62-, the last digit, except for 12 and 13 |
| A closing square bracket and a number | One digit, or two digits from 10 to 19, as in [As2W19O67]14- |
| O with a number of two digits, 8, and a minus, as in Nb6O198- | 8 |
| A digit from 2 to 7 | This digit. But not in 12 to 17, which are numbers of atoms, because a single atom has no 1 |
| Anything else | None |

If there is no such digit, only the sign becomes a superscript. After a closing square bracket, the digits found here are always a charge. In the other cases, step 3 decides.

### Step 3: Is the digit a charge or a number of atoms?

In principle, an ion that consists of several atoms or ligands is enclosed in square brackets, as in [Fe(CN)<sub>4</sub>(bpy)]<sup>2-</sup> and [RuCl<sub>4</sub>(dmso)<sub>2</sub>]<sup>-</sup>. Then this step is not needed: a digit after the closing bracket is always a charge, and one before it is a number. The rules below are for ions without square brackets, such as NO3- and Fe(CN)4(bpy)2-. They guess what is meant, so square brackets are recommended for complexes.

The digit is a charge in Fe3+, but a number of atoms in NO3-. First, a hydrocarbon with two digits after H, such as C20H22+, is decided: both digits are numbers of atoms if there are no more than 2 × C + 3 hydrogen atoms. C12H82+ has too many, so the charge is 2+.

Then the formula before the sign is read, which includes letters, digits, and round brackets. Hapticity (`η5-`) and positions (`-3,5-`) are left out, and Cp* is read as Cp. If the whole text is not a formula of known elements, groups, and ligands, only its end is read, starting at a later capital letter. If nothing can be read, as in the abbreviation EDTA4-, the digit is a charge.

```mermaid
flowchart TD
    S["Formula with a digit before the sign"] --> B{"Anion BArF with a two-digit number<br/>that can be divided by 4?"}
    B -->|Yes| A["Number of atoms"]
    B -->|No| Q{"Cation with one digit?"}
    Q -->|Yes| M{"One metal with only monovalent groups,<br/>and 2 or 3 at the end? (rule 1)"}
    M -->|Yes| A
    M -->|No| X{"Complex of a transition metal<br/>with known ligands?"}
    X -->|Yes| E{"Possible as a complex? (rule 2)<br/>Or is the digit 4 or more?"}
    E -->|Yes| A
    E -->|No| C["Charge"]
    X -->|No| L
    Q -->|No| L{"In the list of ions,<br/>or a pentafluoride anion? (rule 3)"}
    L -->|Yes| A
    L -->|No| O{"Two or more digits, only one element,<br/>or a metal at the end?"}
    O -->|Yes| C
    O -->|No| N{"Anion or cation?"}
    N -->|Anion| V{"Six ligands without the digit (rule 4),<br/>or above the highest oxidation state? (rule 5)"}
    V -->|Yes| C
    V -->|No| A
    N -->|Cation| P{"4 or more, no metal,<br/>or a possible oxide? (rule 6)"}
    P -->|Yes| A
    P -->|No| C
```

If the answer is a number of atoms, all digits become a subscript and only the sign a superscript. If it is a charge, the last digit and the sign become a superscript, and any digits before them a subscript: SO42- is SO<sub>4</sub><sup>2-</sup>.

**Rule 1: monovalent groups on a metal.** The groups are halogens, H, (OH), alkyl and aryl groups (Me, Et, Pr, Bu, Ph, Ar, and so on), and cyclopentadienyl groups. Valences cannot decide here: chromium is +3 both in [CrCl]<sup>2+</sup> and in [CrCl<sub>2</sub>]<sup>+</sup>. The second reading is used. Some symbols have two meanings:

- Pr is praseodymium at the start of a formula, as in PrCl2+, and propyl elsewhere, as in SnPr3+, and before N, P, S, C, B, OH, or another metal.
- Ar is argon if it is alone, as in Ar2+, and an aryl group elsewhere.

**Rule 2: complexes of one transition metal.** This is used only if all ligands are known: those in the [list of ligands](#ligands), and cyclopentadienyl groups. Cp*, MeCp, and rings with any five substituents, such as (C5H4Me), count as Cp. The digit is assumed to be a number of ligands, with a charge of 1+. It is a charge instead if this assumption gives any of the following:

- More than 18 electrons. The electrons are those of the metal and the ligands, counted as neutral, minus one for the charge.
- More than six places around the metal, if there is a ligand such as NH3, H2O, or bpy.
- An oxidation state of +1 without a ligand such as CO or a phosphine, except for Cu, Ag, and Au.
- An oxidation state other than +2 for Zn, Cd, and Hg.
- An oxidation state above the highest one of the metal, if there is a ligand with a charge of 2-, such as oxalate.
- An oxidation state below +4, if there is an oxo ligand, as in VO(bpy)2+. ReO2(en)2+ has +5, so the digit is a number of ligands.

**Rule 3: listed ions and pentafluorides.** The listed ions have one element and several atoms: N3-, Br3-, I3-, I5-, I7-, Cl3-, and O3-, and N2+, H3+, N5+, O2+, Cl2+, Br2+, I2+, Cl3+, Br3+, and I3+. A pentafluoride anion has P, As, Sb, Bi, Nb, or Ta, with 5*n* + 1 atoms of F for *n* atoms of the element, as in PF6- and Sb2F11-.

**Rule 4: six ligands.** If one of the transition metals that seldom have more than six ligands has five ligands and then another kind of ligand with a digit, there is no place for a seventh ligand, so the digit is a charge. If all ligands are known, the places that they take are counted instead: bpy takes two, so the digit in Fe(CN)4(bpy)2- is a charge, and that in RuCl4(dmso)2- is a number of ligands. This is not used with cyclopentadienyl groups.

**Rule 5: highest oxidation state.** This is for anions in which only one element is not O, a halogen, or H, apart from S, Se, or N at the end. N3 after a nonmetal is an azide, so the rule is not used. The digit is a charge if both are true:

- As a number of atoms, with a charge of 1-, the central atom would need more than its highest oxidation state.
- As a charge, the central atom has exactly its highest oxidation state.

In PO3F2-, phosphorus would be +7 in PO<sub>3</sub>F<sub>2</sub><sup>-</sup>, but is +5 in PO<sub>3</sub>F<sup>2-</sup>.

**Rule 6: oxides of a metal.** In a cation of a metal with O2 or O3, the digit is a number of atoms if the metal then has no more than its highest oxidation state: +5 with two oxygen atoms and +7 with three. The exceptions are VO2+, FeO2+, RuO2+, and OsO2+, in which the digit is a charge.

**Other ions.** The remaining answers in the chart also follow from the usual valences. In an anion of two or more elements, the digit is normally a number of atoms: in ZnCl3-, a charge of 3- would need zinc with -2. In a cation, 4 or more is a number of atoms, as in XeF5+, because molecular ions with such a high charge are very rare. So are 2 and 3 if there is no metal, as in SCl3+.

<!-- examples: ionFormula -->
| Text | Result | Decided by |
|---|---|---|
| `Fe3+` | Fe<sup>3+</sup> | Only one element |
| `NO3-` | NO<sub>3</sub><sup>-</sup> | Anion, no reason for a charge |
| `SO42-` | SO<sub>4</sub><sup>2-</sup> | Two digits |
| `EDTA4-` | EDTA<sup>4-</sup> | Not a formula |
| `[M-H]-` | [M-H]<sup>-</sup> | Step 1 |
| `[Cu(NH3)4]2+` | [Cu(NH<sub>3</sub>)<sub>4</sub>]<sup>2+</sup> | Step 2, square bracket |
| `C17H17N2O3+` | C<sub>17</sub>H<sub>17</sub>N<sub>2</sub>O<sub>3</sub><sup>+</sup> | Step 2, molecular formula |
| `C4H4O62-` | C<sub>4</sub>H<sub>4</sub>O<sub>6</sub><sup>2-</sup> | Step 2, molecular formula, and two digits |
| `C2B7H12-` | C<sub>2</sub>B<sub>7</sub>H<sub>12</sub><sup>-</sup> | Step 2, 12 to 17 |
| `Nb6O198-` | Nb<sub>6</sub>O<sub>19</sub><sup>8-</sup> | Step 2, O and two digits |
| `C20H22+` | C<sub>20</sub>H<sub>22</sub><sup>+</sup> | Hydrocarbon |
| `C12H82+` | C<sub>12</sub>H<sub>8</sub><sup>2+</sup> | Hydrocarbon with too many H |
| `BArF24-` | BArF<sub>24</sub><sup>-</sup> | BArF with a number that can be divided by 4 |
| `CrCl2+` | CrCl<sub>2</sub><sup>+</sup> | Rule 1 |
| `SnPr3+` | SnPr<sub>3</sub><sup>+</sup> | Rule 1, propyl |
| `CpFe(CO)2+` | CpFe(CO)<sub>2</sub><sup>+</sup> | Rule 2, 16 electrons |
| `Ru(NH3)5(CO)2+` | Ru(NH<sub>3</sub>)<sub>5</sub>(CO)<sup>2+</sup> | Rule 2, more than 18 electrons |
| `Cr(H2O)5Cl2+` | Cr(H<sub>2</sub>O)<sub>5</sub>Cl<sup>2+</sup> | Rule 2, a seventh ligand |
| `Zn(NH3)2+` | Zn(NH<sub>3</sub>)<sup>2+</sup> | Rule 2, zinc would be +1 |
| `N3-` | N<sub>3</sub><sup>-</sup> | Rule 3, listed |
| `Sb2F11-` | Sb<sub>2</sub>F<sub>11</sub><sup>-</sup> | Rule 3, pentafluoride |
| `Fe(CN)5NO2-` | Fe(CN)<sub>5</sub>NO<sup>2-</sup> | Rule 4 |
| `PO3F2-` | PO<sub>3</sub>F<sup>2-</sup> | Rule 5 |
| `SnCl5F2-` | SnCl<sub>5</sub>F<sup>2-</sup> | Rule 5 |
| `XeF5+` | XeF<sub>5</sub><sup>+</sup> | Cation with 4 or more |
| `SCl3+` | SCl<sub>3</sub><sup>+</sup> | Cation without a metal |
| `UO2+` | UO<sub>2</sub><sup>+</sup> | Rule 6 |
| `TiO2+` | TiO<sup>2+</sup> | Rule 6, titanium would be +5 |
| `VO2+` | VO<sup>2+</sup> | Rule 6, exception |
| `Sc(H2PO4)2+` | Sc(H<sub>2</sub>PO<sub>4</sub>)<sup>2+</sup> | No rule for a number of atoms |

### Ligands

Rules 2 and 4 know these ligands. Ligands that are written as formulas with other symbols, such as (C2H4), are also read by the other rules.

<!-- ligands -->
| Kind | Ligands |
|---|---|
| Neutral, such as CO, phosphines, and alkenes | `(CO)` `(CS)` `(PH3)` `(PF3)` `(PMe3)` `(PEt3)` `(PBu3)` `(PtBu3)` `(PiPr3)` `(PCy3)` `(PPh3)` `(PMe2Ph)` `(PMePh2)` `(P(OMe)3)` `(P(OEt)3)` `(P(OPh)3)` `(AsPh3)` `(C2H4)` `(CNMe)` `(MeNC)` `(CNtBu)` `(tBuNC)` `(CNPh)` `(IMes)` `(IPr)` `(dppm)` `(dppe)` `(dppp)` `(dppb)` `(dppf)` `(dmpe)` `(depe)` `(dcpe)` `(cod)` `(COD)` `(nbd)` `(C6H6)` `(C6Me6)` `(triphos)` `(CO2)` `(PR3)` `(PTol3)` `(C3H6)` `(C8H14)` `(coe)` `(C4H6)` `(C8H12)` `(dmpm)` `(C6H5Me)` `(C6H5CH3)` `(C6H3Me3)` `(C10H14)` `(cymene)` `(np3)` |
| Other neutral ligands | `(NH3)` `(H2O)` `(OH2)` `(py)` `(MeCN)` `(NCMe)` `(CH3CN)` `(NCCH3)` `(PhCN)` `(thf)` `(THF)` `(dmso)` `(DMSO)` `(dmf)` `(DMF)` `(Et2O)` `(MeOH)` `(NMe3)` `(NEt3)` `(en)` `(pn)` `(bpy)` `(bipy)` `(phen)` `(dmbpy)` `(tmeda)` `(TMEDA)` `(dme)` `(dien)` `(terpy)` `(tpy)` `(tacn)` `(trien)` `(tren)` `(cyclam)` `(cyclen)` `(pz)` `(pyz)` `(C5H5N)` `(NC5H5)` `(trpy)` `(TACN)` `(Me3tacn)` `(Me3TACN)` `(TMC)` `(tepa)` `(tetren)` `(Me7-tetren)` `(TPMA)` `(tpma)` `(TPA)` `(tpa)` `(TMPA)` `(6-Me3-TPA)` `(BPQA)` `(BPMEN)` `(mep)` `(N4Py)` `(N4PyMe2)` `(N4Py-OMe2)` `(N4Py-Cl2)` `(N4Py-NO2)` `(N4Py-NMe2)` `(N3Py-Qn)` `(N3PyQ)` `(N3PyI)` `(N3PyBzim)` `(N2Py2Qn)` `(N2Py2B)` `(N2Py2I)` `(N2Py2Bzim)` `(N2Py2Pz)` `(2PyN2Q)` `(Bn-TPEN)` `(Me-TPEN)` `(Me-TPPN)` `(TPEN)` `(MePy2TACN)` `(PY5)` `(PY5Me2)` `(PaPy3H)` `(PaPy2QH)` `(H-dpaq)` |
| Charge of 1-. NO and C7H7 are also counted here | `(CN)` `(NC)` `(NCS)` `(SCN)` `(NCO)` `(OCN)` `(N3)` `(OH)` `(NO2)` `(ONO)` `(NO3)` `(OAc)` `(OTf)` `(CH3)` `(C6H5)` `(NO)` `(acac)` `(hfac)` `(ppy)` `(pic)` `(C3H5)` `(allyl)` `(C2H5)` `(CH2Ph)` `Cl` `Br` `Me` `Et` `Pr` `Bu` `Ph` `Ar` `Bn` `Cy` `Tol` `Mes` `(Ph)` `(Ar)` `F` `I` `H` `R` `(CH3COO)` `(CH3CO2)` `(O2CMe)` `(CF3SO3)` `(ONO2)` `(gly)` `(dmgH)` `(Hdmg)` `(dbm)` `(tfac)` `(Tp)` `Tp` `(C7H7)` `(PaPy3)` `(PaPy2Q)` `(dpaq)` |
| Charge of 2- | `(O)` `(S)` `(SO3)` `(SO4)` `(CO3)` `(ox)` `(C2O4)` `(mnt)` `(bdt)` `(cat)` `(ida)` `(IDA)` `(salen)` `(por)` `(TPP)` `(tpp)` `(OEP)` `(oep)` `(Pc)` `(pc)` |

The hyphens in these names, as in Me7-tetren and N3Py-Qn, are not read as charges. N3PyQ' and 2PyN2Q' are read as N3PyQ and 2PyN2Q.

Ligands with a higher charge, such as edta and ED3A, are not in the list. The digit after them is then a charge, as in Fe(edta)2-, which is right because a metal has no place for two of them.

### Ions with two readings

For most ions, the rules above give the only likely reading. This section lists typical ions for which both readings are possible, and the reading that is used.

To get the other reading, put the ion in square brackets, as shown in the last column. The digit after the bracket is then always a charge, and the digit inside is a number of atoms.

"Warning" shows whether the user is told about the other reading, in the task pane of the web add-in, the sidebar of the Google add-on, and the VSTO add-ins if the user turned it on. There is also a warning about a hyphen or a dash where a charge would be, as in BF4–, which is not read as a charge. No warning does not mean that there is no other reading.

#### One element

An element with a digit is read as a charge, except for common ions with more than one atom.

| Text | Read as | Other reading | Warning | To get the other reading |
|---|---|---|---|---|
| `N3-` | N₃⁻ (azide) | N³⁻ (nitride) | Yes | `[N]3-` |
| `O2-` | O²⁻ (oxide) | O₂⁻ (superoxide) | Yes | `[O2]-` |
| `S2-` | S²⁻ (sulfide) | S₂⁻ (disulfide radical anion) | No | `[S2]-` |
| `C24-` | C₂⁴⁻ (carbide) | C₂₄⁻ (cluster) | No | `[C24]-` |
| `C36-` | C₃⁶⁻ | C₃₆⁻ (cluster) | No | `[C36]-` |
| `S4+` | S⁴⁺ (oxidation state) | S₄⁺ | No | `[S4]+` |
| `I3+` | I₃⁺ (triiodine cation) | I³⁺ (oxidation state) | No | `[I]3+` |
| `Br3+` | Br₃⁺ | Br³⁺ (oxidation state) | No | `[Br]3+` |
| `I5+` | I⁵⁺ (oxidation state) | I₅⁺ (pentaiodine cation) | Yes | `[I5]+` |
| `I7+` | I⁷⁺ (oxidation state) | I₇⁺ | Yes | `[I7]+` |

#### A metal with halogens or hydroxide

Chromium is +3 both in [CrCl]²⁺ and in [CrCl₂]⁺. With one metal, 2 and 3 after a halogen or (OH) are read as a number of atoms.

| Text | Read as | Other reading | Warning | To get the other reading |
|---|---|---|---|---|
| `FeCl2+` | FeCl₂⁺ | FeCl²⁺ | Yes | `[FeCl]2+` |
| `CrCl2+` | CrCl₂⁺ | CrCl²⁺ | Yes | `[CrCl]2+` |
| `CrCl3+` | CrCl₃⁺ | CrCl³⁺ | Yes | `[CrCl]3+` |
| `ScCl2+` | ScCl₂⁺ | ScCl²⁺ | Yes | `[ScCl]2+` |
| `ThF3+` | ThF₃⁺ | ThF³⁺ | Yes | `[ThF]3+` |
| `NpF3+` | NpF₃⁺ | NpF³⁺ | Yes | `[NpF]3+` |
| `PuF3+` | PuF₃⁺ | PuF³⁺ | Yes | `[PuF]3+` |
| `Fe(OH)2+` | Fe(OH)₂⁺ | Fe(OH)²⁺ | Yes | `[Fe(OH)]2+` |

#### Oxides of metals

The digit is read as a number of atoms if the oxidation state is then possible: +5 in [MO₂]⁺ and +7 in [MO₃]⁺. `VO2+`, `FeO2+`, `RuO2+`, and `OsO2+` are exceptions.

| Text | Read as | Other reading | Warning | To get the other reading |
|---|---|---|---|---|
| `VO2+` | VO²⁺ (vanadium(IV)) | VO₂⁺ (vanadium(V)) | Yes | `[VO2]+` |
| `TiO2+` | TiO²⁺ | TiO₂⁺ | Yes | `[TiO2]+` |
| `FeO2+` | FeO²⁺ | FeO₂⁺ | Yes | `[FeO2]+` |
| `RuO2+` | RuO²⁺ (ruthenium(IV)) | RuO₂⁺ (ruthenium(V)) | Yes | `[RuO2]+` |
| `IrO2+` | IrO₂⁺ (iridium(V)) | IrO²⁺ (iridium(IV)) | No | `[IrO]2+` |
| `CrO2+` | CrO₂⁺ (chromium(V)) | CrO²⁺ (chromium(IV)) | No | `[CrO]2+` |
| `MnO2+` | MnO₂⁺ (manganese(V)) | MnO²⁺ (manganese(IV)) | No | `[MnO]2+` |
| `MoO2+` | MoO₂⁺ (molybdenum(V)) | MoO²⁺ (molybdenum(IV)) | No | `[MoO]2+` |
| `UO2+` | UO₂⁺ (uranium(V)) | UO²⁺ (uranium(IV)) | No | `[UO]2+` |
| `ReO3+` | ReO₃⁺ (rhenium(VII)) | ReO³⁺ (rhenium(V)) | No | `[ReO]3+` |

#### Other cations with a metal

The digit is read as a charge.

| Text | Read as | Other reading | Warning | To get the other reading |
|---|---|---|---|---|
| `Sc(H2PO4)2+` | Sc(H₂PO₄)²⁺ | Sc(H₂PO₄)₂⁺ | Yes | `[Sc(H2PO4)2]+` |

#### Complex cations of a transition metal

The digit is read as a number of ligands if this gives no more than 18 electrons, a usual oxidation state, and no more than six ligands. Otherwise, it is a charge.

| Text | Read as | Other reading | Warning | To get the other reading |
|---|---|---|---|---|
| `Fe(NO)2+` | Fe(NO)₂⁺ | Fe(NO)²⁺ | No | `[Fe(NO)]2+` |
| `Fe(SCN)2+` | Fe(SCN)₂⁺ | Fe(SCN)²⁺ | No | `[Fe(SCN)]2+` |
| `Co(en)2Cl2+` | Co(en)₂Cl₂⁺ | Co(en)₂Cl²⁺ | No | `[Co(en)2Cl]2+` |
| `Cu(NH3)2+` | Cu(NH₃)₂⁺ (copper(I)) | Cu(NH₃)²⁺ (copper(II)) | No | `[Cu(NH3)]2+` |

#### Anions with a metal

The digit is read as a number of atoms, unless the metal already has six ligands, as in `Fe(CN)5NO2-`.

| Text | Read as | Other reading | Warning | To get the other reading |
|---|---|---|---|---|
| `Ni(CN)3NO2-` | Ni(CN)₃NO₂⁻ | Ni(CN)₃NO²⁻ (nitrosyl) | No | `[Ni(CN)3NO]2-` |

#### Ions without a metal

The digit is read as a number of atoms.

| Text | Read as | Other reading | Warning | To get the other reading |
|---|---|---|---|---|
| `SeI3+` | SeI₃⁺ | SeI³⁺ | No | `[SeI]3+` |
| `CS2Se2-` | CS₂Se₂⁻ | CS₂Se²⁻ | No | `[CS2Se]2-` |
| `C20H22+` | C₂₀H₂₂⁺ | C₂₀H₂²⁺ | Yes | `[C20H2]2+` |

#### Not defined

After OH, SCN, or a phosphine without parentheses on a metal, as in `AlOH2+`, `FeSCN2+`, and `AuPPh3+`, the result is not defined and may change. Use parentheses or square brackets: `Au(PPh3)+` and `[AuPPh3]+` are clear. Write `Al(OH)2+` for Al(OH)₂⁺ and `[AlOH]2+` for [AlOH]²⁺.

## Chemical name

| Part | Condition | Formatting |
|---|---|---|
| Prefix (see the list below) | A whole word before a hyphen | Italic |
| *cis*-*trans*, *syn*-*anti*, *endo*-*exo*, in either order | Both words, with a hyphen or an en dash between them | Italic |
| E, Z, EZ, ZE, R, S, RS, SR | A whole word, also after a position such as 2, 8a, or 3a1 | Italic |
| D, L, DL | A whole word before a hyphen, also after digits, as in 1D-*myo* | Small capitals |
| Element symbol, such as N, O, S, or H | A whole word, also after a position, as in 1H | Italic |
| N before a number | One or two digits, and then a hyphen or a comma with the next N, as in N2,N2-dimethyl. Not for nitrogen gas, as in N2-purged | Italic |
| Letters of a fused ring | In square brackets, with positions allowed, as in [d] and [1,2-a]. Two or more letters have to follow each other in the alphabet, as in [cd]. Not in [a]D, which is an optical rotation | Italic |

Chemical formula uses only the first four of these.

Prefixes:

- Position and branching: o, m, p, ortho, meta, para, peri, ipso, vic, gem, sym, n, i, s, t, sec, tert
- Stereochemistry: cis, trans, cisoid, transoid, c, r, syn, anti, endo, exo, meso, racemi, rac, rel, ent, ambo, d, l, dl, erythro, threo, gauche, sn, aci, allo, myo, scyllo, chiro
- Coordination compounds and boranes: fac, mer, catena, closo, nido, arachno
- Copolymers, only between hyphens: co
- Sugars, only after D- or L-: gluco, manno, galacto, gulo, altro, ido, talo, ribo, arabino, xylo, lyxo, glycero

Two of these are also parts of ordinary words. So *mer* is not italic after a hyphen, as in k-mer-based, and *meta* is not italic in meta-analysis, meta-regression, meta-hybrid, and meta-inflammation.

<!-- examples: chemName -->
| Text | Result | Note |
|---|---|---|
| `tert-butyldimethylsilane` | <i>tert</i>-butyldimethylsilane | A prefix |
| `cis–trans isomers` | <i>cis</i>–<i>trans</i> isomers | A pair |
| `(2E,4Z)-hexa-2,4-diene` | (2<i>E</i>,4<i>Z</i>)-hexa-2,4-diene | Stereodescriptors after positions |
| `N-methyl-D-glucamine` | <i>N</i>-methyl-<small>D</small>-glucamine | An element symbol, and D |
| `N1-benzyl-N2,N2-dimethylethane-1,2-diamine` | <i>N</i>1-benzyl-<i>N</i>2,<i>N</i>2-dimethylethane-1,2-diamine | N with a number |
| `poly(styrene-co-4-vinylpyridine)` | poly(styrene-<i>co</i>-4-vinylpyridine) | A copolymer |
| `1H-indole` | 1<i>H</i>-indole | Indicated hydrogen |
| `D-gluco-hexose` | <small>D</small>-<i>gluco</i>-hexose | A prefix of a sugar |
| `xylo-oligosaccharide` | xylo-oligosaccharide | Not after D or L |
| `benzo[d]thiazole` | benzo[<i>d</i>]thiazole | A letter of a fused ring |
| `iron(III) chloride` | iron(III) chloride | A Roman numeral is not an element symbol |

## Journal reference

Three styles are tried in this order.

| Style | Pattern | Italic | Bold |
|---|---|---|---|
| ACS | Name Year, Volume(Number), Pages | Name, volume | Year |
| Nature | Name Volume(Number), Pages (Year) | Name | Volume |
| IEEE | Name, vol. Volume, no. Number, pp. Pages, Month Year, or Name, to be published | Name | |

The number of the issue and the month may be missing.

1. If the whole selection is one reference, it is formatted in the first style that fits. The period at the end may be missing.
2. Otherwise, every reference within the text that ends with a period is formatted, in all three styles.

The name is a run of words with spaces, `&`, and periods. Four parts need care:

- A comma is a part of the name only before words such as Int. Ed., Part, Sect., and Ser., or a single capital letter and a number, as in Sens. Actuators, B 2012. Otherwise, the name starts after the comma, because an author comes before it. The list of words is in the source files.
- A colon is a part of the name after an abbreviation of at least three letters, after the letter of a section, and before Proc. and Struct., as in J. Phys.: Condens. Matter and J. Photochem. Photobiol. B: Biol. It is also a part of Tetrahedron: Asymmetry. Otherwise, the name starts after the colon.
- A dash is a part of the name only before Eur. J., A European, Asian J., An Asian, and the sections of Am. J. Physiol., such as Lung.
- A place in round brackets, as in (Tokyo), is a part of the name.

Pages are numbers that may have letters before or within them, or a capital letter after them, as in L428-L437, 133ra56, 18A301, and 797S-811S, or a unit, as in Unit 5.20.

<!-- examples: citation -->
| Text | Result | Note |
|---|---|---|
| `J. Am. Chem. Soc. 2017, 123(1), 1-10.` | <i>J. Am. Chem. Soc.</i> <b>2017</b>, <i>123</i>(1), 1-10. | ACS |
| `Nature 171, 737-738 (1953).` | <i>Nature</i> <b>171</b>, 737-738 (1953). | Nature |
| `Phys. Rev., vol. 134, pp. A635-A646, Dec. 1965.` | <i>Phys. Rev.</i>, vol. 134, pp. A635-A646, Dec. 1965. | IEEE |
| `Angew. Chem., Int. Ed. 2018, 57, 2423.` | <i>Angew. Chem., Int. Ed.</i> <b>2018</b>, <i>57</i>, 2423. | A comma in the name |
| `Acta Crystallogr., Sect. D: Biol. Crystallogr. 2012, 68, 1278-1289.` | <i>Acta Crystallogr., Sect. D: Biol. Crystallogr.</i> <b>2012</b>, <i>68</i>, 1278-1289. | A colon in the name |
| `J. Photochem. Photobiol. B: Biol. 2010, 99, 1-9.` | <i>J. Photochem. Photobiol. B: Biol.</i> <b>2010</b>, <i>99</i>, 1-9. | The letter of a section after an abbreviation |
| `Smith, J.: J. Am. Chem. Soc. 2001, 123, 1.` | Smith, J.: <i>J. Am. Chem. Soc.</i> <b>2001</b>, <i>123</i>, 1. | A colon after an author |
| `J. Smith, J. Am. Chem. Soc. 2001, 123, 1.` | J. Smith, <i>J. Am. Chem. Soc.</i> <b>2001</b>, <i>123</i>, 1. | A comma after an author |

## Optical rotation

The rules start at [a] or [α] with D after it. Other wavelengths, as in [α]589, are not formatted.

| Part | Condition | Formatting |
|---|---|---|
| a | In [a] before D | Replaced with α |
| D | Directly after the bracket, or after the temperature | Subscript |
| Temperature, with two digits, and with or without a decimal and °C | Before or directly after D. After D and a space, only if a sign or `=` follows, because it could be the value | Superscript |
| c | At the start of the conditions or after a comma, before a number. The conditions are in round brackets after the value, or after a comma | Italic |
| Digits of the solvent | In the same conditions, after a letter or a bracket | Subscript |

If the conditions have no concentration, as in (Table S2), nothing in them is formatted.

<!-- examples: opticalRotation -->
| Text | Result | Note |
|---|---|---|
| `[a]D20 -25.5° (c 1.5, CHCl3)` | [α]<sub>D</sub><sup>20</sup> -25.5° (<i>c</i> 1.5, CHCl<sub>3</sub>) | Temperature after D |
| `[α]25D = +14.6, c = 2.0, in MeOH` | [α]<sup>25</sup><sub>D</sub> = +14.6, <i>c</i> = 2.0, in MeOH | Temperature before D, conditions after a comma |
| `[α]D 26 −54.3 (c 0.7, CH3OH)` | [α]<sub>D</sub> <sup>26</sup> −54.3 (<i>c</i> 0.7, CH<sub>3</sub>OH) | 26 is a temperature, because a sign follows |
| `[α]D 25.4° (c 1, H2O)` | [α]<sub>D</sub> 25.4° (<i>c</i> 1, H<sub>2</sub>O) | 25.4 is the value |
| `[α]D20 +5 (Table S2)` | [α]<sub>D</sub><sup>20</sup> +5 (Table S2) | No concentration |

## Style as characters

Converts between formatting and Unicode characters, such as ₃, ⁺, and ʟ.

1. If the text has at least one Unicode subscript, superscript, or small capital, all of these become plain characters with formatting.
2. Otherwise, every character with such formatting becomes the Unicode character, if there is one.

Latin and Greek letters without a Unicode character, such as the subscript D, stay formatted. The newest characters, such as the superscript S of 2025, are used although most fonts do not have them yet. The lists are in `scripts.ts` and `StyleByCharQuery.cs`.

Characters with two UTF-16 code units are included, in both directions, only when the setting for them is on. These are the superscripts q, ψ, and ω, and the mathematical characters for bold and italic, such as 𝑡 and 𝐑. The italic ℎ, which has one code unit, belongs to this setting too.

The other commands can also give Unicode characters instead of formatting, with another setting. The setting for two code units also applies to their superscripts. The rules in this document stay the same.

## NMR

Converts a list of peaks between a table and running text. It is available only in Word. *J* is italic in the running text if the selected format says so. All other text is plain, and comments keep their formatting.

If one peak cannot be read, nothing is changed. A peak is read only if every part of it is understood, because one that is read wrongly could lose data. A comment must not contain another integration, a coupling constant, or the start of the next peak.

Coupling constants are read in two ways:

- Only values, as in `J = 7.3, 2.3 Hz`. The table has the values. J1 and J2 are read as the first and the second value. A semicolon or "and" may separate the values.
- With the names of atoms or the number of bonds, as in `J7,6 = 3.6 Hz`, `3JH,H = 7.9 Hz`, and `Jtrans = 16.1 Hz`, or with `J < 1.0 Hz` or `J1 = J2 = 7.7 Hz`. All of it is copied with its formatting into the table and back, so that nothing is lost. The number of bonds becomes a superscript and the names after *J* become a subscript, as in <sup>3</sup>*J*<sub>H,H</sub> and *J*<sub>trans</sub>. Names in parentheses, as in <sup>1</sup>*J*(C,F), are not changed. *J* becomes italic if the selected format has an italic *J*. The number in *J1* and *J2* is then italic too, and not a subscript.

### Spectra that are read

Select the list of peaks, from δ or the first shift to the last peak. A period at the end may be selected too. Any of these styles becomes a table. The running text that is made from the table has the style of the selected format.

The examples are parts of spectra in published articles, which are available under a CC BY license. The characters are unchanged, but subscripts, superscripts, and italics are left out. δ may be before the first shift or not.

<!-- nmr: read -->
| Running text | Style | Article |
|---|---|---|
| `7.15 (1H, d, J = 9 Hz, H5), 3.83 (3H, s, OCH3)` | Integration first | [10.3390/molecules26237364](https://doi.org/10.3390/molecules26237364) |
| `7.34 (d, J = 8.4 Hz, 2H, ArH), 6.90 (s, 1H, CH)` | Multiplicity first, integration after the coupling constants | [10.3762/bjoc.18.99](https://doi.org/10.3762/bjoc.18.99) |
| `9.88 (d, 4H, J = 4.5 Hz, β-H), 9.09 (s, 4H, β-H)` | Integration between the multiplicity and the coupling constants | [10.1038/s42004-023-00822-8](https://doi.org/10.1038/s42004-023-00822-8) |
| `3.12 (s, 3H; OCH3), 5.44 (s, 2H; NCH2Ph)` | A comment after a semicolon | [10.1039/d5sc04352b](https://doi.org/10.1039/d5sc04352b) |
| `8.71 (d, 1H, H3′, J = 1.5 Hz), 8.54 (s, 1H, H2)` | Coupling constants after the comment | [10.3390/molecules29225360](https://doi.org/10.3390/molecules29225360) |
| `8.32 (brs, 1H), 7.70–7.66 (m, 4H)` | A range of shifts | [10.1038/s42004-025-01486-2](https://doi.org/10.1038/s42004-025-01486-2) |
| `1.83 to 1.90 (m, 2H), 2.58 (s, 3H)` | A range with "to" | [10.3390/ijms22126261](https://doi.org/10.3390/ijms22126261) |
| `4.27 (dd, J = 9.8, 2.8 Hz, 1H), 3.65 (s, 3H)` | Hz once, after the last value | [10.1021/acs.joc.3c00905](https://doi.org/10.1021/acs.joc.3c00905) |
| `7.30 (dd, J = 7.8 Hz, 1.1 Hz, 1 H), 4.85 (s, 2 H)` | Hz after each value | [10.1021/acs.inorgchem.5c03839](https://doi.org/10.1021/acs.inorgchem.5c03839) |
| `2.34 (1H, dd, J = 12.8 and 4.7 Hz), 2.25 (1H, m)` | "and" between values | [10.1021/acs.jnatprod.0c00334](https://doi.org/10.1021/acs.jnatprod.0c00334) |
| `7.11 (dd, J1 = 8.5 Hz, J2 = 2.7 Hz, 1H), 4.80 (s, 2 H)` | Numbered values | [10.1038/s41467-020-16595-w](https://doi.org/10.1038/s41467-020-16595-w) |
| `4.53 (q, 3J = 7.1 Hz, 2 H), 2.30 (m, 2 H)` | Number of bonds | [10.3390/molecules29153505](https://doi.org/10.3390/molecules29153505) |
| `3.47 (t, 3JH,H = 6.3 Hz, 2H; CH2Br), 2.34 (br s, 1H; OH)` | Number of bonds and the coupled nuclei | [10.1039/d5sc06977g](https://doi.org/10.1039/d5sc06977g) |
| `6.81 (d, Jtrans = 16.0 Hz, 1H), 6.80 (s, 2H)` | Coupling constants with names | [10.1021/acs.inorgchem.1c03957](https://doi.org/10.1021/acs.inorgchem.1c03957) |
| `7.16 (dd, 1H, J7,6 = 5.3 Hz, J7,8 = 3.8 Hz, H-7), 7.38 (dt, 1H, J6,7 = 3.5 Hz, J < 1.0 Hz, H-6)` | Coupling constants with atom numbers, and an upper limit | [10.3390/ijms24043834](https://doi.org/10.3390/ijms24043834) |
| `7.77–7.94 (m, 7H), 7.62 (dd, J1 = J2 = 7.7 Hz, 1H)` | Equal values | [10.3390/md20030185](https://doi.org/10.3390/md20030185) |
| `7.42 (br s, 1H), 7.40 (s, 2H)` | Broad signals. Also brs, as above | [10.1021/acs.joc.5c01306](https://doi.org/10.1021/acs.joc.5c01306) |
| `9.05 (br. s., 1H), 8.77 (s, 1H)` | Broad signals with periods | [10.3390/md20030185](https://doi.org/10.3390/md20030185) |
| `6.20 (br, 2H), 4.10 (br, 4H)` | Broad signals without a multiplicity | [10.1021/acs.inorgchem.2c03331](https://doi.org/10.1021/acs.inorgchem.2c03331) |
| `6.3 (m, 2H), 4.64 (hept, J = 6.8 Hz, 1H)` | Other multiplicities, such as hept, sept, and quint | [10.1021/acs.jmedchem.3c00973](https://doi.org/10.1021/acs.jmedchem.3c00973) |
| `4.97 (app t, J = 4.6 Hz, 1H), 4.89 (s, 2H)` | Apparent multiplicities | [10.3390/ijms24065134](https://doi.org/10.3390/ijms24065134) |
| `δ 169.7, 81.3, 48.2, 27.9, 13.5` | <sup>13</sup>C, only shifts | [10.1021/acsomega.3c08869](https://doi.org/10.1021/acsomega.3c08869) |
| `102.5 (C-3), 98.7 (C-6), 55.4 (OCH3)` | <sup>13</sup>C with assignments | [10.1021/acsomega.4c04627](https://doi.org/10.1021/acsomega.4c04627) |
| `147.7, 138.2 (2C), 125.7` | <sup>13</sup>C with the number of carbon atoms | [10.1021/acs.inorgchem.5c03839](https://doi.org/10.1021/acs.inorgchem.5c03839) |
| `167.3 (s, C=O), 164.3 (d, 1JCF = 255.1 Hz, C-F, C6H4F)` | <sup>13</sup>C with multiplicities, without integrations | [10.3762/bjoc.16.98](https://doi.org/10.3762/bjoc.16.98) |
| `−121.25 (bs, 4F, CF2), −121.43 (bs, 2F, CF2)` | Another nucleus, such as <sup>19</sup>F. Shifts may be negative | [10.1021/acs.inorgchem.3c00079](https://doi.org/10.1021/acs.inorgchem.3c00079) |

These are not read. Change the selection or the text as described.

<!-- nmr: not read -->
| Running text | What to do | Article |
|---|---|---|
| `1H NMR (700 MHz, D2O) δ 6.80 (s, 1H), 6.68 (s, 1H)` | Select from δ or from the first shift | [10.1021/acs.joc.3c00675](https://doi.org/10.1021/acs.joc.3c00675) |
| `δ = 7.1 (m, 8H), 3.60 (s, 2H)` | Select from the first shift, without "=" or ":" | [10.1021/acs.joc.5c01754](https://doi.org/10.1021/acs.joc.5c01754) |
| `3.72 (3H, s), 2.35 (6H, s) ppm` | Do not select "ppm" | [10.1021/acs.joc.5c01754](https://doi.org/10.1021/acs.joc.5c01754) |
| `108.6 (C5); 108.0 (C2)` | Separate the peaks with commas | [10.3390/molecules26237364](https://doi.org/10.3390/molecules26237364) |
| `22.4 (CH2) and 13.9 (CH3)` | Use a comma instead of "and" | [10.3390/molecules29153505](https://doi.org/10.3390/molecules29153505) |
| `5.80 [m, 3H; CHmeta py (2H, 10a; 1H, ½ 10b)]` | Use ( ) instead of [ ], and leave the other integrations (2H and 1H) out of the comment | [10.1039/d5sc06977g](https://doi.org/10.1039/d5sc06977g) |
| `7.30 (1H, J = 7.6 Hz)` | Write the multiplicity before the coupling constant | [10.3390/md20040265](https://doi.org/10.3390/md20040265) |
| `7.26 (1H, d, 7.3 Hz)` | Write "J =" before the value | Made-up example |

## Where the rules are

| Rules | C# (`ChemFormatter.Lib`) | TypeScript (`src/core`) |
|---|---|---|
| Normalization | `Utility.cs` | `normalize.ts` |
| Formulas, charges, names | `CommandFactory.cs`, `ChemFormulaQuery.cs`, `IonFormulaQuery.cs`, `ChemNameQuery.cs` | `analyzers.ts` |
| Charge or number of atoms, with the lists of ligands and oxidation states | `SingleChargeIons.cs` | `ions.ts` |
| Warnings | `AmbiguousIon.cs` | `ambiguity.ts` |
| Journal references | `JournalReferenceQuery.cs` | `analyzers.ts` |
| Optical rotation | `AlphaDQuery.cs` | `analyzers.ts` |
| Style as characters | `StyleByCharQuery.cs` | `analyzers.ts`, `scripts.ts` |
| NMR | `NMRSpectrumQuery.cs` | `nmr.ts` |

To change a rule, first add an example to `ChemFormatter.LibTests/Formatting.tsv`, or to `Ions.tsv` for an ion. The tests of both versions read these files. Then change both versions and this document.
