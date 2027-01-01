# Formatting rules of ChemFormatter

This document describes the algorithm that decides which part of a text gets which formatting. For the structure of the code, see [ARCHITECTURE.md](ARCHITECTURE.md).

The user chooses the command that fits the text. ChemFormatter does not check whether the selected text is, for example, a chemical formula or a name.

| Command | Subscript | Superscript | Italic | Bold | Small capitals | Replacement |
|---|---|---|---|---|---|---|
| [Sub-digits](#sub-digits) | Digits | Digits | | | | |
| [Chemical formula](#chemical-formula) | Numbers of atoms | Mass numbers, oxidation states, hapticity, F of Ar<sup>F</sup> | Prefixes, stereodescriptors | | D, L | `#` to `≡` |
| [Ion formula](#ion-formula) | Numbers of atoms | Charges, and the same as above | | | | `#` to `≡` |
| [Chemical name](#chemical-name) | Numbers of isotopes, p and a of *R*<sub>p</sub> and *R*<sub>a</sub> | Mass numbers, bonding numbers after λ, numbers of N and O as positions | Prefixes, stereodescriptors, element symbols, letters of fused rings | | D, L | |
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
   | `ᴅ`, `ʟ` small capitals | `D`, `L` |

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
| Number | Directly after a letter, a Roman numeral from Ⅰ to Ⅷ, a closing bracket `)` `]` `}`, or Cp* or Cp'. Not in the names of the ligands N4Py, N3Py, N3PyQ, N3PyI, N3PyBzim, N2Py2Qn, N2Py2B, N2Py2I, N2Py2Bzim, N2Py2Pz, 2PyN2Q, PY5, and ED3A. 2 in N4PyMe2 and PY5Me2 is a subscript | Subscript |
| Decimal, such as 0.7 in La0.7Sr0.3MnO3 | In the same place. Not if a hydrate or the like follows, as in CuSO4.5H2O, unless the number starts with 0. These are molecules that start with H, D, C*n*H, CF3, Me, or Et, and NH3, thf, dmf, dmso, TFA, and py | Subscript |
| Number with variables, such as 7-x in YBa2Cu3O7-x | In the same place. The variables are x, y, z, and δ after `+` or a hyphen or a minus, as in 1-x-y and 3-x/2 | Subscript, and the variables also italic |
| x alone, as in LixCoO2 and NOx | After an element symbol or a bracket, if another part of the formula is before the symbol, or a capital letter or a bracket follows. Also after T of MXenes, as in Ti3C2Tx. y and z only if the text also has an x, as in CoxMnyO2 | Subscript and italic |
| n and m | In general formulas such as CnH2n+2 and CmHn, and after a bracket, as in (CH2)n. Not if `+` follows, because n in [M]n+ is a charge, and not in m/z | Subscript, and the letters also italic |
| Range, such as 1-6 | In the same place. After C*n*H*m*, only the first number, because the next one is a position, as in C6H4-4-Me | Subscript |
| Mass number, such as 13 before C, 78 before Se, and 79 before Br | At the start of a formula, directly after an atom that has a mass number itself, directly after Br or Cl if it is that of Br or Cl, or if the digits are too many for one number of atoms. See [Is a number a subscript or a superscript?](#is-a-number-a-subscript-or-a-superscript) The isotopes are listed in [Mass numbers](#mass-numbers) | Superscript |
| 1, 2, and 3 before H, 6 and 7 before Li | In names of NMR methods, as in 1H NMR and 13C{1H} | Superscript |
| Number after η or κ | A hyphen follows | Superscript |
| Roman numeral from II to VIII, except V, which is an oxidation state, as in FeIV | Directly after one of the [elements with oxidation states](#elements-with-oxidation-states), or, if no letter is before them, V, W, U, and M for any metal. After P only III, and after S only IV and VI. VII is not read after V, and VIII and II after V only before a round bracket or a multiple bond, as in VIII(acac)3, because these can be numbers. In FeII/III, the slash and the second numeral are included | Superscript |
| V as an oxidation state | In the same places except after U and M, if a round bracket or a multiple bond follows, as in FeV(O) and MnV=O. Otherwise it could be vanadium | Superscript |
| Roman numeral from Ⅰ to Ⅷ as one character (U+2160 to U+2167), as in FeⅣ | Directly after any element symbol, or Ln, or M if no letter is before it. These characters are only numerals, so Ⅰ and Ⅴ are read too, without the conditions above. In FeⅡ/Ⅲ, the slash and the second numeral are included | Superscript |
| F after Ar | In BArF2 to BArF4, and in (ArF). Not in BArF24, where 24 is the number of fluorine atoms, and not in ArF alone, which could be argon fluoride | Superscript |
| `#` | Always | Replaced with `≡` |
| Prefixes, stereodescriptors, D and L | See [Chemical name](#chemical-name) | Italic, small capitals |

A number at the start, as in 2H2O, is a coefficient and is not changed. Charges are not formatted. Use Ion formula for them.

The letter I is never read as an oxidation state, except after a slash, because CuI is usually copper iodide.

(S) and (R) directly after an atom or a bracket, as in P(O)(S) and C(R)3, are not stereodescriptors, unless a hyphen follows, as in RuCl2(S)-BINAP. So are S and R in bonds, as in C=S and C–S.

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
| `FeII(CN)5` | Fe<sup>II</sup>(CN)<sub>5</sub> | Oxidation state |
| `FeII/III(CN)6` | Fe<sup>II/III</sup>(CN)<sub>6</sub> | Two oxidation states |
| `CuⅠCl` | Cu<sup>Ⅰ</sup>Cl | Oxidation state as one character |
| `CuI2` | CuI<sub>2</sub> | Copper iodide, not an oxidation state |
| `La0.7Sr0.3MnO3` | La<sub>0.7</sub>Sr<sub>0.3</sub>MnO<sub>3</sub> | Decimals |
| `CuSO4.5H2O` | CuSO<sub>4</sub>.5H<sub>2</sub>O | Not a decimal, because H2O follows |
| `YBa2Cu3O7-x` | YBa<sub>2</sub>Cu<sub>3</sub>O<sub>7-<i>x</i></sub> | A number with a variable |
| `CnH2n+2` | C<sub><i>n</i></sub>H<sub>2<i>n</i>+2</sub> | A general formula |
| `(CH2)nCH3` | (CH<sub>2</sub>)<sub><i>n</i></sub>CH<sub>3</sub> | A repeat |
| `P(O)(S)` | P(O)(S) | S is an atom, not a stereodescriptor |

### Is a number a subscript or a superscript?

A number in a formula is a number of atoms (subscript), a mass number (superscript), or a coefficient (not changed). The steps are:

1. **Find numbers of atoms.** Every number directly after a letter, a Roman numeral from Ⅰ to Ⅷ, a closing bracket, or Cp* or Cp' becomes a subscript, except in the names of ligands such as N4Py. A decimal, a range, or a number with variables is taken as a whole, as in the table above. A number in any other place is a coefficient or a position, and is not changed.
2. **Find mass numbers.** If an element symbol follows the number, the flowchart below decides whether all of the number or its end is a mass number. This part becomes a superscript instead of a subscript.
3. **Find the other superscripts.** Oxidation states, numbers after η and κ, and F of Ar<sup>F</sup> are found with the conditions in the table above. They do not depend on steps 1 and 2. In FeIII2, III is an oxidation state, and 2 is a number of atoms after it.

```mermaid
flowchart TD
    S["Number directly before an element symbol"] --> F{"Directly after a letter<br/>or a closing bracket?"}
    F -->|No| G{"All of it a mass number of the element,<br/>and not in a chemical equation?"}
    G -->|Yes| M["Mass number:<br/>superscript"]
    G -->|No| U["Coefficient:<br/>not changed"]
    F -->|Yes| E{"Does it end with a mass number<br/>of the element?"}
    E -->|No| A["Number of atoms:<br/>subscript"]
    E -->|Yes| L{"All of it a mass number, directly after<br/>an atom with a mass number?<br/>Or that of Br or Cl, directly after Br or Cl?"}
    L -->|Yes| M
    L -->|No| T{"Too many for one number of atoms?"}
    T -->|Yes| B["The end is the mass number (superscript),<br/>any digits before it a number of atoms (subscript)"]
    T -->|No| A
```

H and Li are not in this flowchart. Their mass numbers are read only in the names of NMR methods. A number directly after C is never too many, as in C13N.

Br and Cl have one rule of their own, because of mass spectrometry. Both natural isotopes of these elements are common: <sup>79</sup>Br and <sup>81</sup>Br in a ratio of about 1:1, and <sup>35</sup>Cl and <sup>37</sup>Cl of about 3:1. The mass spectrum therefore has a separate peak for each, and the formula names the isotope, as in C<sub>18</sub>H<sub>11</sub><sup>79</sup>Br. If a molecule has two such atoms, the mass number of the second often directly follows the first, as in CuBr79Br. So 79 and 81 before Br, and 35 and 37 before Cl, are always mass numbers directly after Br or Cl. In all other places, Br and Cl are treated like the other elements.

Whether a number is too many depends on the number of C atoms before it. Only atoms and numbers may be between this C and the number, and no brackets.

| C before the number | Digits left before the mass number, as in H1278Se | No digits left, as in O34S |
|---|---|---|
| Yes | Too many if the whole number is more than C + 3, or after H, more than 3 × C + 3 | Too many if it is more than 3 × C + 3. Never after H |
| No | Too many after the symbols in [Mass numbers in formulas without C](#mass-numbers-in-formulas-without-c). Never after others | Never |

For example, C10H1278SeO has 10 C, so the limit for H is 33. 1278 is more, so it is read as 12 and ⁷⁸Se.

<!-- examples: chemFormula -->
| Text | Result | Reason |
|---|---|---|
| `CuBr79Br` | CuBr<sup>79</sup>Br | 79 is directly after Br |
| `C134H137Cl8O30` | C<sub>134</sub>H<sub>137</sub>Cl<sub>8</sub>O<sub>30</sub> | 137 is possible with 134 C, so 37 is not a mass number |
| `C10H12O3` | C<sub>10</sub>H<sub>12</sub>O<sub>3</sub> | No element follows with one of these mass numbers |
| `CH313CO2H` | CH<sub>3</sub><sup>13</sup>CO<sub>2</sub>H | 313 is too many for one C: 3 and ¹³C |
| `C80H132S2` | C<sub>80</sub>H<sub>132</sub>S<sub>2</sub> | 132 is possible with 80 C |
| `C9H11NO34S` | C<sub>9</sub>H<sub>11</sub>NO<sup>34</sup>S | 34 atoms of O are too many for 9 C |
| `78Se80Se` | <sup>78</sup>Se<sup>80</sup>Se | 80 follows an atom with a mass number |
| `Ph3120SnCl` | Ph<sub>3</sub><sup>120</sup>SnCl | No C, and Ph is in the list |
| `Cu136S56` | Cu<sub>136</sub>S<sub>56</sub> | No C, and Cu is not in the list |
| `24MgO` | 24MgO | 24 is not in the list of Mg, so it is a coefficient |
| `FeIII2` | Fe<sup>III</sup><sub>2</sub> | The numeral is a superscript, and 2 a number of atoms |

#### Limits of numbers

These results are wrong if something else is meant. The last column shows what to write instead.

<!-- examples: chemFormula -->
| Text | Result | Reason, and what to write |
|---|---|---|
| `Re235Cl8` | Re<sub>235</sub>Cl<sub>8</sub> | Re<sub>2</sub><sup>35</sup>Cl<sub>8</sub> is meant. Without C, the number after a metal is never split. Write `Re2(35Cl)8` |
| `C5H5N18O` | C<sub>5</sub>H<sub>5</sub>N<sub>18</sub>O | 18 atoms of N are still possible with 5 C. Write `C5H5N(18O)` |
| `12CO2` | 12CO<sub>2</sub> | ¹²C is not in the list, so 12 is always a coefficient |
| `13CO2` | <sup>13</sup>CO<sub>2</sub> | Wrong if 13 molecules are meant. Write a space after the coefficient, as in `13 CO2`, or turn on [the setting that does not read isotopes](#the-setting-that-does-not-read-isotopes) |
| `CuI` | CuI | Unchanged also if copper(I) is meant. Use the character Ⅰ, as in `CuⅠ` |

#### The setting that does not read isotopes

Plain text does not show whether 13 in 13CO2 is the mass number of C or a number of molecules. By default it is the mass number. If the setting "Do not read isotopes in formulas" is on, step 2 above is skipped in Chemical formula and Ion formula, so no number is a mass number: a number at the start of a formula is a coefficient, and a number after a letter is a number of atoms. The other steps do not change.

Real isotopes are not read either, so use it only for text without isotopes:

<!-- examples: chemFormulaWithoutIsotopes -->
| Text | Result | Reason |
|---|---|---|
| `13CO2` | 13CO<sub>2</sub> | 13 molecules |
| `18H2O` | 18H<sub>2</sub>O | The same as without the setting, because 18 is not a mass number of H |
| `CuBr79Br` | CuBr<sub>79</sub>Br | 79 is read as a number of atoms, like other digits after a letter |
| `13C NMR` | 13C NMR | The names of NMR methods have isotopes too |

<!-- examples: ionFormulaWithoutIsotopes -->
| Text | Result | Reason |
|---|---|---|
| `23Na+` | 23Na<sup>+</sup> | 23 ions. The charge is read as usual |

The setting does not change Chemical name. There, a number before an element symbol is not a number of molecules, so 13 in [<sup>13</sup>C]glucose is still read as a mass number.

### Mass numbers

A number is read as a mass number only if it is in this table. H (1, 2, 3) and Li (6, 7) have their own conditions, which are given above.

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
| Cl | 35, 37 |
| Fe | 54, 56, 57 |
| Co | 57, 59, 60 |
| Ni | 58, 60, 61 |
| Cu | 63, 64, 65 |
| Zn | 64, 66, 67, 68 |
| Ga | 67, 68, 69, 71 |
| Ge | 70, 72, 73, 74, 76 |
| As | 75 |
| Se | 74, 75, 76, 77, 78, 80, 82 |
| Br | 79, 81 |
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

### Elements with oxidation states

Oxidation states as Roman numerals in letters, such as IV, are read after these symbols. The characters from Ⅰ to Ⅷ are read after every element. Ln is any lanthanide. V, W, U, M, P, and S have the conditions above.

Ti, Cr, Mn, Fe, Co, Ni, Cu, Zn, Ga, Ge, As, Se, Zr, Nb, Mo, Tc, Ru, Rh, Pd, Ag, Cd, In, Sn, Sb, Te, La, Ce, Pr, Nd, Sm, Eu, Gd, Tb, Dy, Ho, Er, Tm, Yb, Lu, Ln, Hf, Ta, Re, Os, Ir, Pt, Au, Hg, Tl, Pb, Bi, Th, Np, Pu, Am

## Ion formula

Numbers of atoms, mass numbers, oxidation states, hapticity, F of Ar<sup>F</sup>, and `#` are treated as in Chemical formula. Prefixes, stereodescriptors, D, and L are not formatted. In addition, charges become superscripts, in three steps.

### Step 1: Is the sign a charge?

`+` or a minus is a charge if it comes directly after a letter, a digit, a closing bracket, or Cp* or Cp'. So a `+` between spaces is not a charge. The exceptions are:

| Not a charge | Example |
|---|---|
| A sign inside square brackets that is directly before a letter or a digit | `[M-H]-`: only the last sign is a charge |
| A hyphen after *cis*, *trans*, *fac*, *mer*, *rac*, *meso*, *syn*, *anti*, *closo*, *nido*, or *arachno*, before a capital letter or a bracket | `cis-[PtCl2(NH3)2]` |
| A hyphen after η, κ, or μ, with or without a number | `(μ-Cl)`, `(η5-C5H5)` |
| A hyphen around positions | `C6H3-3,5-(CF3)2` |
| A hyphen of a range that starts with a decimal | `3.45-3.53` |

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

Then the formula before the sign is read, which includes letters, digits, and round brackets. Hapticity (`η5-`), positions (`-3,5-`), and oxidation states (`IV` in FeIV) are left out, and Cp* is read as Cp. If the whole text is not a formula of known elements, groups, and ligands, only its end is read, starting at a later capital letter. If nothing can be read, as in the abbreviation EDTA4-, the digit is a charge.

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

Select only the name of a compound. Other words can also be changed, as described in [Text that is not a name](#text-that-is-not-a-name).

| Part | Condition | Formatting |
|---|---|---|
| Prefix (see the list below) | A whole word before a hyphen | Italic |
| *cis*-*trans*, *syn*-*anti*, *endo*-*exo*, in either order | Both words, with a hyphen or an en dash between them | Italic |
| E, Z, EZ, ZE, R, S, RS, SR | A whole word after a position such as 2, 8a, or 3a1. Without a position, only if the text around it shows that it is a stereodescriptor, as described in [When are E, Z, R, and S stereodescriptors?](#when-are-e-z-r-and-s-stereodescriptors) | Italic |
| D, L, DL | A whole word before a hyphen, also after digits, as in 1D-*myo*, and in a list with commas, as in L,L-dipeptide | The Unicode small capitals ᴅ and ʟ, not formatting. The results below show them as <small>D</small> and <small>L</small> |
| H, B, C, N, O, Si, P, S, Ge, As, Se, Sb, Te, Bi | Only as a position: before a hyphen, as in N-methyl and N,N-dimethyl, H after a number, as in 1H, and in parentheses, as in (glycinato-N,O) and (O,N)-chelate. See [Which element symbols are italic?](#which-element-symbols-are-italic) | Italic |
| N before a number | One or two digits, and then a hyphen or a comma with the next N, as in N2,N2-dimethyl. Not for nitrogen gas, as in N2-purged, bonds, as in N1-Pd1, and the isotope, as in N15-labeled | N italic, number superscript |
| O4 and O6 | Before a hyphen and a small letter or a bracket, as in O6-methylguanine. Also before a group with a capital letter, as in O6-Benzyl and O6-Me. Not before coordinat or donor | O italic, number superscript |
| O2 and O3 | Before a hyphen and the name of a group, as in O2-methylcytosine. O2-saturated is oxygen gas | O italic, number superscript |
| Letters of a fused ring | In square brackets, with positions allowed, as in [d] and [1,2-a]. Two or more letters have to follow each other in the alphabet, as in [cd]. Not in [a]D, which is an optical rotation | Italic |
| Mass number of an element other than hydrogen | As in [Chemical formula](#chemical-formula). That of S only in square brackets, as in [35S], because 35S in (32S,35R) is a stereodescriptor | Superscript |
| Mass number of H: 2 or 3 | In square brackets, as in [2H3] and [1-3H], in parentheses with a position or a number of atoms, as in (2-2H) and (2H3), and before -labeled and -enriched. Not for indicated hydrogen, as in 2(3H)-one and 2H,6H- | Superscript |
| Number of atoms of an isotope | After these, as in [13C6]. Also in DMSO-d6, d6-DMSO (before names of common solvents), and [D6]DMSO | Subscript, and d italic |
| d for one deuterium atom | At the end, after a position, chloroform, or a name ending in ol, as in ethen-1-d and chloroform-d | Italic |
| Rp, Sp, Ra, Sa, Rax, Sax, RFe, SFe | In brackets, alone or in a list. Without brackets, p, a, and ax are read before words such as isomer, as in Rp isomer. For other elements, see [Subscripts of stereodescriptors](#subscripts-of-stereodescriptors) | R and S italic, the rest subscript |
| aR, aS, pR, pS | In parentheses, alone or in a list | R and S italic |
| M, and r and s after a position | In parentheses with only stereodescriptors, before a hyphen, as in (M)-helicene and (1r,4r)-4-methyl. Not in "compound (6r)" | Italic |
| Bonding number, 2 to 8 | After λ, before a hyphen or the next λ, as in 1λ4-thiadiazole | Superscript |
| block, graft, alt, ran, stat, b, g | Between hyphens, before P and a capital letter or a bracket, or before poly, as in PS-b-PMMA, and in the parentheses of poly( ) | Italic |

Chemical formula uses only the first four of these.

Prefixes:

- Position and branching: o, m, p, ortho, meta, para, peri, ipso, vic, gem, sym, n, i, s, t, sec, tert
- Stereochemistry: cis, trans, cisoid, transoid, c, r, syn, anti, endo, exo, meso, racemi, rac, rel, ent, ambo, d, l, dl, erythro, threo, gauche, sn, aci, allo, myo, scyllo, chiro, epi
- Coordination compounds and boranes: fac, mer, catena, closo, nido, arachno
- Copolymers, only between hyphens: co
- Sugars, only after D- or L-: gluco, manno, galacto, gulo, altro, ido, talo, ribo, arabino, xylo, lyxo, glycero

Three of these are also parts of ordinary words. So *mer* is not italic after a hyphen, as in k-mer-based, and *meta* is not italic in meta-analysis, meta-regression, meta-hybrid, and meta-inflammation. *epi* is not italic in words such as epi-fluorescence, epi-illumination, and epi-genetic.

These are examples of names that are supported. For others, see [Text that has to be corrected first](#text-that-has-to-be-corrected-first), [Formulas in names](#formulas-in-names), and [Names that are not supported](#names-that-are-not-supported).

<!-- examples: chemName -->
| Text | Result | Note |
|---|---|---|
| `tert-butyldimethylsilane` | <i>tert</i>-butyldimethylsilane | A prefix |
| `cis–trans isomers` | <i>cis</i>–<i>trans</i> isomers | A pair |
| `(2E,4Z)-hexa-2,4-diene` | (2<i>E</i>,4<i>Z</i>)-hexa-2,4-diene | Stereodescriptors after positions |
| `N-methyl-D-glucamine` | <i>N</i>-methyl-<small>D</small>-glucamine | An element symbol, and D |
| `N1-benzyl-N2,N2-dimethylethane-1,2-diamine` | <i>N</i><sup>1</sup>-benzyl-<i>N</i><sup>2</sup>,<i>N</i><sup>2</sup>-dimethylethane-1,2-diamine | N with a number |
| `O2-methylcytosine` | <i>O</i><sup>2</sup>-methylcytosine | The oxygen atom at position 2, which has the methyl group |
| `O6-Benzylguanine` | <i>O</i><sup>6</sup>-Benzylguanine | A group may also start with a capital letter |
| `poly(styrene-co-4-vinylpyridine)` | poly(styrene-<i>co</i>-4-vinylpyridine) | A copolymer |
| `1H-indole` | 1<i>H</i>-indole | Indicated hydrogen |
| `D-gluco-hexose` | <small>D</small>-<i>gluco</i>-hexose | A prefix of a sugar |
| `benzo[d]thiazole` | benzo[<i>d</i>]thiazole | A letter of a fused ring |
| `[1-13C]glucose` | [1-<sup>13</sup>C]glucose | An isotope |
| `(2,2-2H2)acetic acid` | (2,2-<sup>2</sup>H<sub>2</sub>)acetic acid | Deuterium with a number of atoms |
| `2(3H)-furanone` | 2(3<i>H</i>)-furanone | Indicated hydrogen, not tritium |
| `DMSO-d6` | DMSO-<i>d</i><sub>6</sub> | Deuterium atoms |
| `(R,Sp)-Josiphos` | (<i>R</i>,<i>S</i><sub>p</sub>)-Josiphos | A descriptor of a plane |
| `(1r,4r)-4-methylcyclohexan-1-ol` | (1<i>r</i>,4<i>r</i>)-4-methylcyclohexan-1-ol | Lowercase descriptors |
| `1H-1λ4-thiine` | 1<i>H</i>-1λ<sup>4</sup>-thiine | A bonding number |
| `PS-b-PMMA` | PS-<i>b</i>-PMMA | A block copolymer |
| `4-epi-passifetilactone` | 4-<i>epi</i>-passifetilactone | An epimer |
| `L,L-dipeptide` | <small>L</small>,<small>L</small>-dipeptide | D and L in a list with commas |

### Which letters are italic?

The text is divided into words at every character that is not a letter, a digit, or an underscore, such as a hyphen, a comma, or a bracket. In `2-methyl-N-phenylaniline`, the words are 2, methyl, N, and phenylaniline. Only whole words are compared with the lists, so N in NMR is not italic. Capital and small letters are different: *n* is the prefix of a straight chain, and *N* the nitrogen atom.

Each word is then checked as in this flowchart. A position at the start of the word, such as 3a in 3aR or 1 in 1H, is skipped for stereodescriptors, H, and D and L, and does not become italic.

```mermaid
flowchart TD
    S["Word"] --> E{"Stereodescriptor with a position<br/>or shown by the text around it,<br/>element symbol as a position,<br/>or N or O with a number?"}
    E -->|Yes| X{"One of the exceptions<br/>in the table below?"}
    X -->|No| I["Italic"]
    X -->|Yes| N["Not italic"]
    E -->|No| D{"D, L, or DL before a hyphen?"}
    D -->|Yes| C["Small capitals"]
    D -->|No| P{"One of a pair such as cis-trans?"}
    P -->|Yes| I
    P -->|No| Q{"In the list of prefixes,<br/>and directly before a hyphen?"}
    Q -->|No| N
    Q -->|Yes| K{"Condition of co, mer, meta, epi,<br/>or the prefixes of sugars met?<br/>Other prefixes have none"}
    K -->|Yes| I
    K -->|No| N
```

#### When are E, Z, R, and S stereodescriptors?

These letters have other meanings too. R is also any group, S a sulfur atom, Z the protecting group benzyloxycarbonyl (Cbz), and E a part of names such as vitamin E. So a letter alone is not enough. ChemFormatter looks for a sign that it is a stereodescriptor, in this order:

1. **A position before it.** In 2*E*, 8a*R*, and 7′*S*, the letter is always a stereodescriptor.
2. **Brackets.** The letter is in parentheses or square brackets, alone or with other stereodescriptors, as in (*R*) and (*S*,*E*). E and Z are not read if the bracket directly follows a letter, as in Lys(Z).
3. **A word about isomers.** A word that starts with isomer, stereoisomer, enantiomer, diastereomer, epimer, or configur is directly before or after it, as in the *S* isomer and configuration *R*. For E and Z, also before words such as alkene, olefin, geometry, and oxime. R and S are read too in assigned as *S* and configuration is *R*.
4. **A pair.** R and S, or E and Z, are connected by a slash, an arrow, *and*, or *or*, as in *E*/*Z* and *R* and *S*. For E and Z, a hyphen or an en dash is possible too.
5. **pro-.** In pro-*R* and pro-*S*.
6. **A hyphen and a name.** As in *R*-BINAP and *Z*-stilbene. R and S are not read before an element or a small group such as OH, NH2, and CN, because this is a bond, as in R-OH. E and Z are read only before a small letter, a digit, or a parenthesis, and not before the name of an amino acid or a word such as protected and group.

If none of these applies, the letter is not changed. So a letter that is selected alone is not changed either.

```mermaid
flowchart TD
    S["E, Z, R, or S as a word"] --> A{"After a position,<br/>as in 2E?"}
    A -->|Yes| I["Italic"]
    A -->|No| B{"In brackets, alone or with<br/>other stereodescriptors?"}
    B -->|Yes| L{"E or Z, and a letter<br/>directly before the bracket,<br/>as in Lys(Z)?"}
    L -->|No| I
    L -->|Yes| N["Not changed"]
    B -->|No| C{"Near a word about isomers,<br/>in a pair such as E/Z,<br/>or after pro-?"}
    C -->|Yes| I
    C -->|No| D{"Before a hyphen and a name,<br/>and not a bond as in R-OH<br/>or a protecting group as in Z-Ala?"}
    D -->|Yes| I
    D -->|No| N
```

These are read as stereodescriptors:

<!-- examples: chemName -->
| Text | Result | Reason |
|---|---|---|
| `(Z)-but-2-ene` | (<i>Z</i>)-but-2-ene | In brackets |
| `R-BINAP` | <i>R</i>-BINAP | Before a hyphen and a name |
| `Z-stilbene` | <i>Z</i>-stilbene | The same |
| `the S isomer` | the <i>S</i> isomer | Before a word about isomers |
| `absolute configuration R` | absolute configuration <i>R</i> | After such a word |
| `R and S` | <i>R</i> and <i>S</i> | A pair |
| `E/Z = 98:2` | <i>E</i>/<i>Z</i> = 98:2 | A pair |
| `pro-R hydrogen` | pro-<i>R</i> hydrogen | After pro- |

These are not stereodescriptors:

<!-- examples: chemName -->
| Text | Result | Reason |
|---|---|---|
| `Z-Ala-OH` | Z-Ala-OH | Z is the protecting group benzyloxycarbonyl (Cbz). Amino acids start with a capital letter here |
| `H-Lys(Z)-OH` | <i>H</i>-Lys(Z)-OH | The same. The bracket follows a letter |
| `Z-protected amine` | Z-protected amine | The same. protect follows |
| `R = Me` | R = Me | R is a group |
| `R-OH` | R-OH | R before a bond to an element or a small group |
| `the S atom` | the S atom | S is a sulfur atom |
| `C-S bond` | C-S bond | The same |
| `vitamin E` | vitamin E | E is a letter of the name, as in cytochalasin E |
| `E. coli` | E. coli | E is an abbreviation. The name of a species should be italic as a whole, but this is not part of Chemical name |

#### Which element symbols are italic?

An element symbol in a name is italic only if it shows a position, which is the atom that has a group or a hydrogen atom, as in *N*-methyl and 1*H*-indole. An element itself is not italic, as in Pd and Cu. So two things are checked.

**The element.** Only H, B, C, N, O, Si, P, S, Ge, As, Se, Sb, Te, and Bi are read, because groups are attached to these atoms in names. Other metals and the halogens are never italic.

**The text around it.** One of these has to apply:

| Form | Example |
|---|---|
| A hyphen follows, also after more positions and commas | *N*-methyl, *N*,*N*-dimethyl, *N*,*O*-dimethyl, *N*,2-dimethyl |
| H with a number before it, also with a prime | 1*H*-indole, 2(3*H*)-furanone, 2'(1'*H*)-one |
| N or O with a number before it and a hyphen after it, also after more positions and commas | 5*N*,6*O*-oxomethylidene, 6'*N*-acetyl |
| At the end of a name in parentheses, after a hyphen | (glycinato-*N*,*O*) |
| Two or more in parentheses, with a hyphen after them | (*O*,*N*)-chelate |

An element before a hyphen and another element is a bond, as in C-H and N-O, and is not italic. As before a hyphen is not italic in words such as As-prepared and As-grown, which are ordinary words at the start of a sentence.

N and O after a number are read only before a small letter or a bracket, and not before words that start with contain, coordinat, donor, dop, enrich, or label. So 5N-HCl, which is a concentration, and 2N-donor, which is a number of atoms, are not changed. In `15N-labeled`, 15 is a mass number, and N is not italic.

S and P can also be stereodescriptors, as in (*S*)-binap and (*P*)-helicene. They have their own conditions in the table above.

#### Why N and O with a number have their own rule

The rule above reads only whole words. N in `N-methyl` is a word, but in `N1-benzyl` the word is N1, so N is not found. Names of compounds with several nitrogen atoms need such numbers to show which atom has the group, as in *N*<sup>1</sup>-benzyl-*N*<sup>2</sup>,*N*<sup>2</sup>-dimethylethane-1,2-diamine. So N before a number has a rule of its own.

Other elements have no such rule, because a number after them usually means something else: H2 is a gas, S1 is an excited state, and C3 is a carbon atom, which is not italic. The only other is O from O2 to O4 and O6, which are positions in nucleic acids, as in *O*<sup>6</sup>-methylguanine and *O*<sup>4</sup>-ethylthymidine. O4 and O6 are read before a hyphen and a small letter, a bracket, or a group with a capital letter.

O2 and O3 need more care. In *O*<sup>2</sup>-methylcytosine, O2 is the oxygen atom at position 2, but in O2-saturated it is oxygen gas, and O3 can be ozone. So they are read only if one of these groups follows the hyphen: methyl, ethyl, propyl, butyl, pentyl, hexyl, allyl, benzyl, benzoyl, acetyl, pivaloyl, phenyl, tosyl, trityl, silyl, alkyl, aryl, and acyl, also after iso, sec-, tert-, n-, s-, or t-. The names may start with a capital letter, and the abbreviations Me, Et, Bn, Bz, Ac, Ph, Piv, and Ts are read too.

The number after N or O becomes a superscript. It is a position, and not a number of atoms as in the gases N<sub>2</sub> and O<sub>2</sub>.

#### Parts that are not italic on purpose

These parts look like an element symbol or a prefix, but mean something else. So they do not become italic as an element symbol or a prefix.

<!-- examples: chemName -->
| Text | Result | When the exception is used |
|---|---|---|
| `As shown` | As shown | No hyphen follows. This is an English word, like In, No, and He |
| `Pd-catalyzed` | Pd-catalyzed | Pd is a metal, and not a position |
| `C-H activation` | C-H activation | C-H is a bond |
| `4-F-phenyl` | 4-F-phenyl | F is a substituent, and not a position |
| `1,1'-Bi-2-naphthol` | 1,1'-Bi-2-naphthol | Bi after a number and a hyphen, or before a hyphen and a number. It is the prefix bi with a capital letter, and not bismuth |
| `[13C]glucose` | [<sup>13</sup>C]glucose | An element directly after its mass number. C is the labeled atom, and not a position as in *C*-glycoside |
| `[99mTc]Tc-sestamibi` | [<sup>99m</sup>Tc]Tc-sestamibi | Tc is a metal. In names of radiopharmaceuticals, it is repeated after the bracket as a part of the name |
| `[U-13C6]glucose` | [U-<sup>13</sup>C<sub>6</sub>]glucose | U is not in the list of elements. Here it means that all positions are labeled |
| `(Ra)-BINAP` | (<i>R</i><sub>a</sub>)-BINAP | Ra in parentheses, alone or in a list. It is the stereodescriptor of an axis, and not radium. Only R is italic |
| `copper(I) iodide` | copper(I) iodide | I is not in the list of elements. Here it is an oxidation state |
| `vanadium(V) oxide` | vanadium(V) oxide | The same. V is an oxidation state |
| `iron(III) chloride` | iron(III) chloride | A Roman numeral of two or more letters is not an element symbol |
| `N2-purged` | N2-purged | N2 before a word about a gas: a word that starts with adsor, atm, fill, fix, flow, flush, free, gas, purg, saturat, or sparg. It is nitrogen gas, and not a position |
| `O2-saturated` | O2-saturated | O2 or O3 that is not before the name of a group. It is oxygen gas or ozone, and not a position |
| `O6-coordinated` | O6-coordinated | O4 or O6 before coordinat or donor, or before a capital letter, as in O4-H4. It is a number of donor atoms, or an atom of a crystal structure |
| `N1-Pd1` | N1-Pd1 | N before a hyphen and an element with a number. It is a bond in a crystal structure. N1-H and N1-atom are not read either |
| `N15-labeled` | N15-labeled | N before labeled or enriched. It is the isotope ¹⁵N |
| `k-mer-based` | k-mer-based | mer after a hyphen. A k-mer is a short sequence, and *mer* of *mer*-tris is at the start |
| `meta-analysis` | meta-analysis | meta before analy, regress, hybrid, or inflamm. These are ordinary words, unlike *meta*-xylene |
| `epi-fluorescence` | epi-fluorescence | epi before fluoresc, illumin, detect, genetic, or scop. These are ordinary words, unlike 4-*epi*-gedunin |
| `co-catalyst` | co-catalyst | co that is not between two hyphens. It is the English prefix, unlike *co* of a copolymer in styrene-*co*-butadiene |
| `xylo-oligosaccharide` | xylo-oligosaccharide | A prefix of a sugar that is not after D- or L-. It is a part of an ordinary word, unlike D-*xylo*-hexose |
| `glucose [sic]` | glucose [sic] | s, i, and c are not neighbors in the alphabet, so this is a word in brackets and not a fused ring |

#### Other italic parts

After all words, the letters of fused rings in square brackets are found, as in benzo[*d*]thiazole. Each letter is a side of the ring, named *a*, *b*, *c*, and so on around it. A ring that is fused at two or more sides has neighboring sides, so the letters are neighbors in the alphabet, as in benzo[*cd*]indole. Other letters in brackets, as in [sic], are ordinary words and not italic. Then the other italic parts in the table above are found with their conditions: *d* of deuterium, the remaining stereodescriptors, and the connectives of copolymers.

Chemical formula uses the same flowchart without element symbols. S and R that are an atom or a group, as in P(O)(S), are left out, as described [there](#chemical-formula).

<!-- examples: chemName -->
| Text | Result | Reason |
|---|---|---|
| `2-methyl-N-phenylaniline` | 2-methyl-<i>N</i>-phenylaniline | N is a word, but methyl and phenylaniline are not in a list |
| `(3aR,8aS)-tetrahydro` | (3a<i>R</i>,8a<i>S</i>)-tetrahydro | The positions 3a and 8a are skipped |
| `di-tert-butyl` | di-<i>tert</i>-butyl | A prefix within a name |
| `n-butyl N-butyl` | <i>n</i>-butyl <i>N</i>-butyl | Capital and small letters are different |
| `benzo[cd]indole` | benzo[<i>cd</i>]indole | c and d are neighbors in the alphabet, so they are sides of a fused ring |

### Which characters are subscripts or superscripts?

Most numbers in a name are positions, as in butane-1,4-diol, so they are not changed. This is the main difference from Chemical formula, which makes every number after a letter a subscript. In a name, only these are changed:

| Formatting | Part | Where |
|---|---|---|
| Subscript | Number of atoms of an isotope, one or two digits | Directly after an isotope that was read, as 6 in [<sup>13</sup>C<sub>6</sub>] |
| Subscript | Number of deuterium atoms, one or two digits | After *d* at the end of a name, as in toluene-*d*<sub>8</sub>: a hyphen is before *d*, and three small letters, two capital letters, a digit, or a closing bracket before the hyphen. After *d* at the start, only before a hyphen and DMSO, DMF, THF, MeOH, EtOH, MeCN, acetone, acetonitrile, benzene, chloroform, dichloromethane, ethanol, methanol, pyridine, or toluene. After D in square brackets, as in [D<sub>6</sub>] |
| Subscript | p, a, ax, or an element of a stereodescriptor | After R or S in brackets, alone or in a list, as in (*R*<sub>p</sub>) and (2*R*,*S*<sub>Fe</sub>). Also without brackets before words such as isomer, as in *R*<sub>p</sub> isomer. The elements are in [Subscripts of stereodescriptors](#subscripts-of-stereodescriptors) |
| Superscript | Mass number | Before an element symbol, with the conditions in the table at the start of [Chemical name](#chemical-name). Also after an isotope and a comma, as in [<sup>13</sup>C<sub>6</sub>,<sup>15</sup>N<sub>2</sub>]. After a number and a comma without an isotope before them, a number is a position |
| Superscript | Bonding number, 2 to 8 | After λ, before a hyphen or the next λ |
| Superscript | Number of a position after N or O | If the N or O became italic with its number, as in *N*<sup>1</sup>-benzyl and *O*<sup>6</sup>-methylguanine. See [Why N and O with a number have their own rule](#why-n-and-o-with-a-number-have-their-own-rule) |

#### How the places for subscripts are found

A letter before a number is not enough to make it a subscript, because P450 and C2 look the same as C6 in [<sup>13</sup>C<sub>6</sub>]. So ChemFormatter looks for a mark that shows what the number means: an isotope, *d* or D for deuterium, or R or S for a stereodescriptor. The steps are:

1. **Find the isotopes.** A number before an element symbol is a mass number if it meets the conditions in the table above. It becomes a superscript. If a comma and another mass number follow the isotope, this is an isotope too, and so on.
2. **Look directly after each isotope.** If one or two digits follow the element symbol, they are the number of atoms and become a subscript. If nothing follows, as in [<sup>13</sup>C], there is no subscript.
3. **Find *d* with one or two digits.** The text around it decides whether it is deuterium. At the end of a name, a hyphen and a name or a position have to be before it, and no letter or digit after it. At the start, a hyphen and a common solvent have to follow. The digits become a subscript and *d* italic. D with digits is read only if nothing else is in the square brackets.
4. **Find R and S with p, a, ax, or an element.** These are the letters in names such as (*R*,*S*<sub>p</sub>)-Josiphos. An opening bracket or a comma has to be before them, with or without a position between, and a comma or a closing bracket after them. The letters after R or S become a subscript. [The next section](#subscripts-of-stereodescriptors) describes this step.
5. **Leave all other numbers unchanged.**

This flowchart shows steps 1 to 3 and 5 for a number, with the other superscripts:

```mermaid
flowchart TD
    S["Number in a name"] --> M{"Before an element symbol,<br/>and a mass number?"}
    M -->|Yes| P["Superscript"]
    M -->|No| L{"Bonding number after λ,<br/>or a position after N or O,<br/>as in N1-benzyl?"}
    L -->|Yes| P
    L -->|No| I{"Directly after the symbol of an isotope,<br/>with one or two digits?"}
    I -->|Yes| B["Subscript"]
    I -->|No| D{"Directly after d or D,<br/>with one or two digits?"}
    D -->|No| U["Not changed"]
    D -->|Yes| E{"d at the end of a name,<br/>d before a common solvent,<br/>or D alone in square brackets?"}
    E -->|Yes| B
    E -->|No| U
```

For example, `[U-13C6,15N2]lysine-d4` is read as follows:

| Part | Step | Decision |
|---|---|---|
| `13` | 1 | A mass number of C: superscript |
| `15` | 1 | After the isotope 13C6 and a comma, and a mass number of N: superscript |
| `6` | 2 | Directly after the isotope <sup>13</sup>C: subscript |
| `2` | 2 | Directly after the isotope <sup>15</sup>N: subscript |
| `4` | 3 | After d, with a hyphen and a name before it: subscript |

<!-- examples: chemName -->
| Text | Result | Reason |
|---|---|---|
| `[13C6]glucose` | [<sup>13</sup>C<sub>6</sub>]glucose | 6 is the number of ¹³C atoms, directly after an isotope |
| `[U-13C6,15N2]lysine` | [U-<sup>13</sup>C<sub>6</sub>,<sup>15</sup>N<sub>2</sub>]lysine | 15 follows an isotope that was read and a comma |
| `[U-13C6,15N2]lysine-d4` | [U-<sup>13</sup>C<sub>6</sub>,<sup>15</sup>N<sub>2</sub>]lysine-<i>d</i><sub>4</sub> | The example above |
| `[3,3-2H2]leucine` | [3,3-<sup>2</sup>H<sub>2</sub>]leucine | 3,3 are positions, the first 2 is the mass number, and the last 2 the number of atoms |
| `toluene-d8` | toluene-<i>d</i><sub>8</sub> | d and a number at the end of a name |
| `d6-DMSO` | <i>d</i><sub>6</sub>-DMSO | d and a number before a common solvent |
| `[D6]DMSO` | [D<sub>6</sub>]DMSO | D and a number alone in square brackets |
| `1λ6,3λ4-dithiine` | 1λ<sup>6</sup>,3λ<sup>4</sup>-dithiine | Bonding numbers after λ. 1 and 3 are positions |

#### Subscripts of stereodescriptors

Here letters, and not numbers, become a subscript. They show what the *R* or *S* describes:

| Letters | Meaning | Example |
|---|---|---|
| p | Chirality of a plane, as in substituted ferrocenes | (*S*<sub>p</sub>) |
| a, ax | Chirality of an axis, as in biaryls | (*R*<sub>a</sub>), (*R*<sub>ax</sub>) |
| Fe, Ru, Rh, Ir, Co, Re, Mn, Mo, Si | This atom is the stereocenter | (*S*<sub>Fe</sub>), (*R*<sub>Ru</sub>) |
| C, P, Os | This atom is the stereocenter. Read only if a hyphen follows the brackets, or if the same brackets also have a stereodescriptor from the first three rows | (*R*<sub>C</sub>,*S*<sub>Fe</sub>) |

Most stereocenters are carbon atoms, and then no letter is needed, as in (*R*) and (2*R*,3*S*). Letters are added when a name has another kind of chirality too. This is common for ferrocenes, which can have chirality of a plane or a stereocenter at iron besides carbon stereocenters, for biaryls, which have chirality of an axis, and for complexes with a stereocenter at the metal.

Only the letters and elements in this table are read. C, P, and Os have a condition. SC, RC, SP, and RP in parentheses can also be abbreviations in a sentence: subcutaneous (SC), reaction center (RC), single point (SP), and reversed phase (RP). They are read as stereodescriptors in two cases, if nothing but stereodescriptors is in the brackets:

- A hyphen follows the brackets, as in `(SP)-phosphine oxide`. An abbreviation is usually followed by a space, as in `reversed phase (RP) column`.
- The same brackets also have a stereodescriptor from the first three rows of the table, such as *S*<sub>Fe</sub> or *S*<sub>p</sub>.

| Text | Is C or P read? | Reason |
|---|---|---|
| `(RC,SFe)` | Yes | `SFe` is in the same brackets |
| `(SP,Rp)` | Yes | `Rp` is in the same brackets |
| `(RC)-x`, `(SC,RC)-x` | Yes | A hyphen follows the brackets |
| `(RC)` | No | Nothing else is in the brackets, and no hyphen follows |
| `(SC,RC)` | No | Both have C, so neither helps to decide, and no hyphen follows |
| `(RC,S)` | No | `S` without a letter does not help to decide, and no hyphen follows |

Sulfur and nitrogen stereocenters are not read at all: *RS* is also the descriptor of a racemate, and SN is also an abbreviation. Cr is not read, because SCr is serum creatinine. Make these letters subscripts by hand. The small p in (*R*<sub>p</sub>) is read in any name, also if it means phosphorus.

Sp and Ra alone could also be an abbreviation or the element radium, so the characters on both sides are checked:

```mermaid
flowchart TD
    S["R or S, with letters from the table after it"] --> A{"Directly after an opening parenthesis,<br/>an opening square bracket, or a comma?<br/>A position such as 2 or 3a may be between"}
    A -->|No| W{"p, a, or ax after R or S,<br/>and a word such as isomer,<br/>enantiomer, or configuration next?"}
    W -->|No| N["No subscript"]
    W -->|Yes| Y
    A -->|Yes| B{"Directly before a comma,<br/>a closing parenthesis,<br/>or a closing square bracket?"}
    B -->|No| N
    B -->|Yes| C{"C, P, or Os after R or S?"}
    C -->|No| Y
    C -->|Yes| L{"Only stereodescriptors in the brackets,<br/>and a hyphen after the brackets<br/>or one from the first three rows<br/>of the table among them?"}
    L -->|No| N
    L -->|Yes| Y["R or S italic,<br/>and the letters after it a subscript"]
```

One space may follow a comma, as in `(R, Sp)`, if only stereodescriptors are before it in the brackets. So in `(Ba, Ra)SO4`, the a of radium does not become a subscript, because Ba is not a stereodescriptor.

For example, `(2R,SFe)-ferrocene` is read as follows:

| Part | Before it | After it | Decision |
|---|---|---|---|
| `2R` | `(` | `,` | No letters after R. R becomes italic, and the position 2 is unchanged |
| `SFe` | `,` | `)` | S becomes italic, and Fe a subscript |

In `(R,Sp)-Josiphos`, `Sp` is also between a comma and a closing parenthesis, so p becomes a subscript. In `Rp-ferrocene`, nothing is before R, so p is unchanged.

In a sentence, isomers are also named without brackets, as in the *R*<sub>p</sub> isomer. So p, a, and ax are also read without brackets, if a hyphen or a space and one of these words follow: isomer, stereoisomer, enantiomer, diastereomer, diastereoisomer, epimer, and words that start with configur, such as configuration and configured.

<!-- examples: chemName -->
| Text | Result | Reason |
|---|---|---|
| `(R,Sp)-Josiphos` | (<i>R</i>,<i>S</i><sub>p</sub>)-Josiphos | p of a stereodescriptor in parentheses |
| `(2R,SFe)-ferrocene` | (2<i>R</i>,<i>S</i><sub>Fe</sub>)-ferrocene | Fe of a stereodescriptor in parentheses |
| `(Sp)-ferrocene` | (<i>S</i><sub>p</sub>)-ferrocene | Alone in parentheses |
| `(1R,2Sp)-ferrocene` | (1<i>R</i>,2<i>S</i><sub>p</sub>)-ferrocene | The position 2 is skipped |
| `(Rax)-BINOL` | (<i>R</i><sub>ax</sub>)-BINOL | ax is another way to write a, the chirality of an axis |
| `(R, Sp)-Josiphos` | (<i>R</i>, <i>S</i><sub>p</sub>)-Josiphos | A space after the comma |
| `(RC,SFe)-ferrocene` | (<i>R</i><sub>C</sub>,<i>S</i><sub>Fe</sub>)-ferrocene | `RC` is read, because `SFe` is in the same brackets |
| `(RRu,SC)-complex` | (<i>R</i><sub>Ru</sub>,<i>S</i><sub>C</sub>)-complex | A stereocenter at ruthenium. `SC` is read, because `RRu` is in the same brackets |
| `(SP,SFe)-ferrocene` | (<i>S</i><sub>P</sub>,<i>S</i><sub>Fe</sub>)-ferrocene | `SP` is read, because `SFe` is in the same brackets |
| `(SC,RC)-ferrocene` | (<i>S</i><sub>C</sub>,<i>R</i><sub>C</sub>)-ferrocene | C is read, because a hyphen follows the bracket |
| `(SP)-phosphine oxide` | (<i>S</i><sub>P</sub>)-phosphine oxide | P is read, because a hyphen follows the bracket |
| `Rp-isomer` | <i>R</i><sub>p</sub>-isomer | Without brackets, before isomer |
| `the Sa enantiomer` | the <i>S</i><sub>a</sub> enantiomer | The same, with a space |

#### Numbers that are not changed on purpose

These numbers look like a subscript or a superscript, but mean something else.

<!-- examples: chemName -->
| Text | Result | Reason |
|---|---|---|
| `d8-metal` | d8-metal | Not read. d8 is an electron configuration, and metal is not a solvent |
| `(32S,35R)-diol` | (32<i>S</i>,35<i>R</i>)-diol | 32 is not read as a mass number, because S is a stereodescriptor here |
| `2(3H)-furanone` | 2(3<i>H</i>)-furanone | 3 is not read as a mass number. 3H is a hydrogen atom at position 3 |
| `cytochrome P450` | cytochrome P450 | Not read. A number after a letter is not a number of atoms in a name |

### Text that has to be corrected first

In these examples, the text itself is not written in the usual way. Correct the text, and then use Chemical name.

<!-- examples: chemName -->
| Text | Result | What is wrong | Correct text | Result of the correct text |
|---|---|---|---|---|
| `tert butyl` | tert butyl | A hyphen is missing after the prefix | `tert-butyl` | <i>tert</i>-butyl |
| `Tert-butyl` | Tert-butyl | The prefix starts with a capital letter. At the start of a sentence, the name after it does, as in `tert-Butyl` | `tert-butyl` | <i>tert</i>-butyl |
| `p–tolyl` | p–tolyl | An en dash is used instead of a hyphen | `p-tolyl` | <i>p</i>-tolyl |
| `DMSO-D6` | DMSO-D6 | The number of deuterium atoms is written with a small d | `DMSO-d6` | DMSO-<i>d</i><sub>6</sub> |

### Formulas in names

These texts are correct, but another command formats them.

<!-- examples: chemName -->
| Text | Result of Chemical name | Correct | What to do |
|---|---|---|---|
| `13CO2` | <sup>13</sup>CO2 | <sup>13</sup>CO<sub>2</sub> | This is a formula, and not a name. Select `13CO2` and use Chemical formula |
| `tris(C6F5)borane` | tris(C6F5)borane | tris(C<sub>6</sub>F<sub>5</sub>)borane | A formula within a name. Select only `C6F5` and use Chemical formula |

### Names that are not supported

The text in these examples is correct, but ChemFormatter cannot format it correctly, because it looks only at the characters. Correct the formatting by hand. For words that are not names of compounds, see [Text that is not a name](#text-that-is-not-a-name).

<!-- examples: chemName -->
| Text | Result of ChemFormatter | Correct | Reason, and what to do |
|---|---|---|---|
| `tricyclo[3.3.1.13,7]decane` | tricyclo[3.3.1.13,7]decane | tricyclo[3.3.1.1<sup>3,7</sup>]decane | A name of three or more bridged rings. See below |
| `O2-(2-nitrobenzyl)uridine` | O2-(2-nitrobenzyl)uridine | <i>O</i><sup>2</sup>-(2-nitrobenzyl)uridine | O is the oxygen atom at position 2. After O2, only names of groups without a bracket are read |
| `(RPd)-complex` | (RPd)-complex | (<i>R</i><sub>Pd</sub>)-complex | Pd is not in the list of metals |
| `(RS)-2-methylpropane-2-sulfinamide` | (<i>RS</i>)-2-methylpropane-2-sulfinamide | (<i>R</i><sub>S</sub>)-2-methylpropane-2-sulfinamide | A sulfur stereocenter. *RS* is also the descriptor of a racemate, so both letters become italic |
| `vitamin B12` | vitamin B12 | vitamin B<sub>12</sub> | It looks like the number in P450, which is not a subscript |

Names of bridged rings with three or more rings are not supported. In these names, the positions of a secondary bridge are superscripts after its number of atoms, as in tricyclo[3.3.1.1<sup>3,7</sup>]decane (adamantane). In plain text, this is `tricyclo[3.3.1.13,7]decane`, in which the number of atoms and the first position look like one number. ChemFormatter leaves it unchanged, and the user has to make the positions superscripts. Names of two rings, such as bicyclo[2.2.1]heptane, have no superscripts.

### Text that is not a name

Chemical name is for names of compounds. ChemFormatter does not check whether the selected text is a name. It applies the same rules to any text, so the result may not be what you intend if the selection contains other words.

Some common words are left unchanged on purpose, such as epi-fluorescence, meta-analysis, N2-purged, and As shown. This cannot cover all words. These are examples of changes that are not intended:

<!-- examples: chemName -->
| Text | Result | Correct | Reason |
|---|---|---|---|
| `C-reactive protein` | <i>C</i>-reactive protein | C-reactive protein | C looks like a position, as in *C*-glycoside |
| `N2-stream` | <i>N</i><sup>2</sup>-stream | N<sub>2</sub>-stream | N2 looks like a position, as in *N*<sup>2</sup>-acetyl |
| `epi-layer` | <i>epi</i>-layer | epi-layer | epi looks like the prefix of an epimer |
| `n-type semiconductor` | <i>n</i>-type semiconductor | n-type semiconductor | n looks like the prefix of a straight chain, as in *n*-butyl |

Select only the name of the compound. If the result is not what you intended, undo it or correct the formatting by hand.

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

The name is a run of words with spaces, `&`, `/`, and periods. Four parts need care:

- A comma is a part of the name only before words such as Int. Ed., Part, Sect., and Ser., or a single capital letter and a number, as in Sens. Actuators, B 2012. Otherwise, the name starts after the comma, because an author comes before it. The list of words is in the source files.
- A colon is a part of the name after an abbreviation of at least three letters, after the letter of a section, and before Proc. and Struct., as in J. Phys.: Condens. Matter and J. Photochem. Photobiol. B: Biol. It is also a part of Tetrahedron: Asymmetry and Curr. Drug Targets: Inflammation Allergy. Otherwise, the name starts after the colon.
- A dash is a part of the name only before Eur. J., A European, Asian J., An Asian, and the sections of Am. J. Physiol., such as Lung, and after Biochim. Biophys. Acta (BBA).
- A place in round brackets, as in (Tokyo), is a part of the name.

Pages are numbers that may have letters before or within them, or a capital letter after them, as in L428-L437, 133ra56, 18A301, and 797S-811S, or a unit, as in Unit 5.20. The number of an e-page may follow, as in 419-427 e414. Numbers of articles such as ENEURO.0100-17.2017 and funk-0009-2016 are read too.

<!-- examples: citation -->
| Text | Result | Note |
|---|---|---|
| `J. Am. Chem. Soc. 2017, 123(1), 1-10.` | <i>J. Am. Chem. Soc.</i> <b>2017</b>, <i>123</i>(1), 1-10. | ACS |
| `Nature 171, 737-738 (1953).` | <i>Nature</i> <b>171</b>, 737-738 (1953). | Nature |
| `Phys. Rev., vol. 134, pp. A635-A646, Dec. 1965.` | <i>Phys. Rev.</i>, vol. 134, pp. A635-A646, Dec. 1965. | IEEE |
| `Angew. Chem., Int. Ed. 2018, 57, 2423.` | <i>Angew. Chem., Int. Ed.</i> <b>2018</b>, <i>57</i>, 2423. | A comma in the name |
| `Acta Crystallogr., Sect. D: Biol. Crystallogr. 2012, 68, 1278-1289.` | <i>Acta Crystallogr., Sect. D: Biol. Crystallogr.</i> <b>2012</b>, <i>68</i>, 1278-1289. | A colon in the name |
| `Cell Metab. 2018, 27, 419-427 e414.` | <i>Cell Metab.</i> <b>2018</b>, <i>27</i>, 419-427 e414. | Pages with the number of an e-page |
| `eNeuro 2017, 4, ENEURO.0100-17.2017.` | <i>eNeuro</i> <b>2017</b>, <i>4</i>, ENEURO.0100-17.2017. | An article number instead of pages |
| `J. Photochem. Photobiol. B: Biol. 2010, 99, 1-9.` | <i>J. Photochem. Photobiol. B: Biol.</i> <b>2010</b>, <i>99</i>, 1-9. | The letter of a section after an abbreviation |
| `Smith, J.: J. Am. Chem. Soc. 2001, 123, 1.` | Smith, J.: <i>J. Am. Chem. Soc.</i> <b>2001</b>, <i>123</i>, 1. | A colon after an author |
| `J. Smith, J. Am. Chem. Soc. 2001, 123, 1.` | J. Smith, <i>J. Am. Chem. Soc.</i> <b>2001</b>, <i>123</i>, 1. | A comma after an author |

## Optical rotation

The rules start at [a] or [α] with D after it. Other wavelengths, as in [α]589, are not formatted.

| Part | Condition | Formatting |
|---|---|---|
| a | In [a] before D | Replaced with α |
| D | Directly after the bracket, or after the temperature | Subscript |
| Temperature, with two digits, and with or without a decimal and °C | Before or directly after D. After D and a space, only if a sign, `=`, `:`, or `~` follows, because it could be the value | Superscript |
| c | At the start of the conditions or after a comma, before a number, with or without a period as in `c. 0.5`. The conditions are in round brackets after the value, or after a comma | Italic |
| Digits of the solvent | In the same conditions, after a letter or a bracket | Subscript |

Between D and the value, `=`, `:`, `~`, "was", and "of" are allowed.

If the conditions have no concentration, they are read only if they are solvents, as in (CHCl3) and (in CH3OH/H2O). The solvents with digits are CHCl3, CDCl3, CH2Cl2, CCl4, CH3OH, CD3OD, C2H5OH, CF3CH2OH, CH3CN, CD3CN, H2O, D2O, C6H6, C5H5N, CS2, CH3NO2. Nothing is formatted in other conditions, as in (Table S2).

<!-- examples: opticalRotation -->
| Text | Result | Note |
|---|---|---|
| `[a]D20 -25.5° (c 1.5, CHCl3)` | [α]<sub>D</sub><sup>20</sup> -25.5° (<i>c</i> 1.5, CHCl<sub>3</sub>) | Temperature after D |
| `[α]25D = +14.6, c = 2.0, in MeOH` | [α]<sup>25</sup><sub>D</sub> = +14.6, <i>c</i> = 2.0, in MeOH | Temperature before D, conditions after a comma |
| `[α]D 26 −54.3 (c 0.7, CH3OH)` | [α]<sub>D</sub> <sup>26</sup> −54.3 (<i>c</i> 0.7, CH<sub>3</sub>OH) | 26 is a temperature, because a sign follows |
| `[α]D 25.4° (c 1, H2O)` | [α]<sub>D</sub> 25.4° (<i>c</i> 1, H<sub>2</sub>O) | 25.4 is the value |
| `[α]25D ~0 (c. 0.32, CHCl3)` | [α]<sup>25</sup><sub>D</sub> ~0 (<i>c</i>. 0.32, CHCl<sub>3</sub>) | `~` before the value, and a period after c |
| `[α]D 25 −38.8° (CHCl3)` | [α]<sub>D</sub> <sup>25</sup> −38.8° (CHCl<sub>3</sub>) | Only a solvent |
| `[α]D20 +5 (Table S2)` | [α]<sub>D</sub><sup>20</sup> +5 (Table S2) | No concentration |

## Style as characters

Converts between formatting and Unicode characters, such as ₃ and ⁺.

1. If the text has at least one Unicode subscript or superscript, all of these become plain characters with formatting.
2. Otherwise, every character with such formatting becomes the Unicode character, if there is one. In Word, this includes lowercase letters formatted as small capitals.

Unicode small capitals, such as ʟ, are not changed back to formatting.

Latin and Greek letters without a Unicode character, such as the subscript D, stay formatted. The newest characters, such as the superscript S of 2025, are used although most fonts do not have them yet. The lists are in `scripts.ts` and `StyleByCharQuery.cs`.

Characters with two UTF-16 code units are included, in both directions, only when the setting for them is on. These are the superscripts q, ψ, and ω, and the mathematical characters for bold and italic, such as 𝑡 and 𝐑. The italic ℎ, which has one code unit, belongs to this setting too.

The other commands can also give Unicode characters instead of formatting, with another setting. The setting for two code units also applies to their superscripts. The rules in this document stay the same.

## NMR

Converts a list of peaks between a table and running text. It is available only in Word. *J* is italic in the running text if the selected format says so. "ppm" directly after a shift is left out of the table. All other text is plain, and comments keep their formatting.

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
| `3.89 (s, br, 1H; CH(CH3)2), 3.84 (s, br, 1H; CH(CH3)2)` | Broad signals with br after the multiplicity | [10.1039/d5sc07729j](https://doi.org/10.1039/d5sc07729j) |
| `6.20 (br, 2H), 4.10 (br, 4H)` | Broad signals without a multiplicity | [10.1021/acs.inorgchem.2c03331](https://doi.org/10.1021/acs.inorgchem.2c03331) |
| `6.3 (m, 2H), 4.64 (hept, J = 6.8 Hz, 1H)` | Other multiplicities, such as hept, sept, and quint | [10.1021/acs.jmedchem.3c00973](https://doi.org/10.1021/acs.jmedchem.3c00973) |
| `1.76 (2H, qu, J = 7.4 Hz, –CO–CH2–CH2–), 2.55 (2H, t, J = 7.5 Hz, –CO–CH2–)` | Short names of multiplicities: qi, qu, qn, st, and sxt | [10.1038/s42004-024-01138-x](https://doi.org/10.1038/s42004-024-01138-x) |
| `3.52 (2H, c, J = 6.4 Hz, 2H-6′), 2.82 (1H, dd, J = 12.0, 4.0 Hz, H-18)` | Spanish and Portuguese names: c (quartet), and ls and sl (broad singlet) | [10.1021/acs.jnatprod.2c00880](https://doi.org/10.1021/acs.jnatprod.2c00880) |
| `4.97 (app t, J = 4.6 Hz, 1H), 4.89 (s, 2H)` | Apparent multiplicities | [10.3390/ijms24065134](https://doi.org/10.3390/ijms24065134) |
| `1.74 (s, 18H, tBu3-terpy CH3), 1.35 ppm (s, 36H, tBu3-terpy CH3)` | ppm after a shift. It is left out of the table | [10.1038/s42004-022-00775-4](https://doi.org/10.1038/s42004-022-00775-4) |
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
