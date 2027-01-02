// MIT License
// 
// Copyright (c) 2018 Kazuya Ujihara
// 
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
// 
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
// 
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;

namespace ChemFormatter
{
    /// <summary>
    /// Decides whether the digit before a sign is a number of atoms, as in NO3-, or a charge, as in Fe3+.
    /// <para>The charge that the digit would give is compared with the usual valences:</para>
    /// <para>Anions: in ZnCl3-, a charge of 3- would need zinc with -2. With two or more elements, the digit is a number of atoms.</para>
    /// <para>Cations: molecular ions with a charge of 4+ or more, or small ones without a metal and with 2+ or 3+, are very rare.</para>
    /// <para>Cations with a metal and 2 or 3 stay ambiguous: chromium is +3 both in [CrCl]2+ and in [CrCl2]+. One metal with two or three halogens, (OH) or alkyl groups is read as [CrCl2]+, and the others as a charge.</para>
    /// The same rules and lists are in ChemFormatter.WebAddIn/src/core/ions.ts. Tests check that the lists are equal, and that
    /// both read the ions in ChemFormatter.LibTests/Ions.tsv correctly.
    /// </summary>
    static class SingleChargeIons
    {
        // Ions with a single charge that the valences do not decide.
        const string Anions = "N3 Br3 I3 I5 I7 Cl3 O3";
        const string Cations = "N2 H3 N5 O2 Cl2 Br2 I2 Cl3 Br3 I3";

        const string NonmetalsAndGroups = "H D B C N O F Si P S Cl Ge As Se Br Sb Te I At Xe Kr X R Me Et Pr Bu Ph Ar Cy Cp Bn Bz Ac Tf Ts Ms Tol Mes Boc Cbz Fmoc nBu iBu sBu tBu nPr iPr";
        const string Metals = "Li Be Na Mg Al K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Cs Ba La Ce Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Th Pa U Np Pu Am Cm Bk Cf Es Fr Ra Po";
        // Metals that seldom have more than six ligands.
        const string SixCoordinate = "Ti V Cr Mn Fe Co Ni Mo Tc Ru Rh W Re Os Ir Pt";
        const string Ligands = "en py bpy phen acac";
        // The highest oxidation states, such as 6 for Fe. The order does not matter, but is by group of the periodic table:
        // nonmetals and metalloids, groups 1 and 2, metals of groups 13 to 16, group 3, lanthanides, groups 4 to 12, and actinides.
        // Pr is not here, because it can also be propyl.
        const string Highest = "B3 Si4 Ge4 P5 As5 S6 Se6 Te6 Li1 Na1 K1 Rb1 Cs1 Fr1 Be2 Mg2 Ca2 Sr2 Ba2 Ra2 Al3 Ga3 In3 Tl3 Sn4 Pb4 Bi5 Po6 Sc3 Y3 La3 Ce4 Nd4 Pm3 Sm3 Eu3 Gd3 Tb4 Dy4 Ho3 Er3 Tm3 Yb3 Lu3 Ti4 Zr4 Hf4 V5 Nb5 Ta5 Cr6 Mo6 W6 Mn7 Tc7 Re7 Fe6 Ru8 Os8 Co4 Rh6 Ir9 Ni4 Pd4 Pt6 Cu3 Ag3 Au5 Zn2 Cd2 Hg2 Th4 Pa5 U6 Np7 Pu7 Am6 Cm4 Bk4 Cf4 Es3";
        // Oxides of metals with a charge of 2+, although the metal could have a higher oxidation state, such as vanadyl and ferryl.
        const string OxoDications = "VO2 FeO2 RuO2 OsO2";

        // Electrons for the 18-electron rule, with neutral ligands.
        const string ValenceElectrons = "Ti:4 V:5 Cr:6 Mn:7 Fe:8 Co:9 Ni:10 Cu:11 Zn:12 Zr:4 Nb:5 Mo:6 Tc:7 Ru:8 Rh:9 Pd:10 Ag:11 Cd:12 Hf:4 Ta:5 W:6 Re:7 Os:8 Ir:9 Pt:10 Au:11 Hg:12";
        const string SoftLigands = "(CO):2 (CS):2 (PH3):2 (PF3):2 (PMe3):2 (PEt3):2 (PBu3):2 (PtBu3):2 (PiPr3):2 (PCy3):2 (PPh3):2 (PMe2Ph):2 (PMePh2):2 (P(OMe)3):2 (P(OEt)3):2 (P(OPh)3):2 (AsPh3):2 (C2H4):2 (CNMe):2 (MeNC):2 (CNtBu):2 (tBuNC):2 (CNPh):2 (IMes):2 (IPr):2 (dppm):4 (dppe):4 (dppp):4 (dppb):4 (dppf):4 (dmpe):4 (depe):4 (dcpe):4 (cod):4 (COD):4 (nbd):4 (C6H6):6 (C6Me6):6 (triphos):6 (CO2):2 (PR3):2 (PTol3):2 (C3H6):2 (C8H14):2 (coe):2 (C4H6):4 (C8H12):4 (dmpm):4 (C6H5Me):6 (C6H5CH3):6 (C6H3Me3):6 (C10H14):6 (cymene):6 (np3):8";
        const string HardLigands = "(NH3):2 (H2O):2 (OH2):2 (py):2 (MeCN):2 (NCMe):2 (CH3CN):2 (NCCH3):2 (PhCN):2 (thf):2 (THF):2 (dmso):2 (DMSO):2 (dmf):2 (DMF):2 (Et2O):2 (MeOH):2 (NMe3):2 (NEt3):2 (en):4 (pn):4 (bpy):4 (bipy):4 (phen):4 (dmbpy):4 (tmeda):4 (TMEDA):4 (dme):4 (dien):6 (terpy):6 (tpy):6 (tacn):6 (trien):8 (tren):8 (cyclam):8 (cyclen):8 (pz):2 (pyz):2 (C5H5N):2 (NC5H5):2 (trpy):6 (TACN):6 (Me3tacn):6 (Me3TACN):6 (TMC):8 (tepa):10 (tetren):10 (Me7-tetren):10 (TPMA):8 (tpma):8 (TPA):8 (tpa):8 (TMPA):8 (6-Me3-TPA):8 (BPQA):8 (BPMEN):8 (mep):8 (N4Py):10 (N4PyMe2):10 (N4Py-OMe2):10 (N4Py-Cl2):10 (N4Py-NO2):10 (N4Py-NMe2):10 (N3Py-Qn):10 (N3PyQ):10 (N3PyI):10 (N3PyBzim):10 (N2Py2Qn):10 (N2Py2B):10 (N2Py2I):10 (N2Py2Bzim):10 (N2Py2Pz):10 (2PyN2Q):10 (Bn-TPEN):10 (Me-TPEN):10 (Me-TPPN):10 (TPEN):12 (MePy2TACN):10 (PY5):10 (PY5Me2):10 (PaPy3H):10 (PaPy2QH):10 (H-dpaq):10";
        // Each of these raises the oxidation state by one.
        const string AnionicLigands = "(CN):1 (NC):1 (NCS):1 (SCN):1 (NCO):1 (OCN):1 (N3):1 (OH):1 (NO2):1 (ONO):1 (NO3):1 (OAc):1 (OTf):1 (CH3):1 (C6H5):1 (NO):3 (acac):3 (hfac):3 (ppy):3 (pic):3 (C3H5):3 (allyl):3 (C2H5):1 (CH2Ph):1 Cl:1 Br:1 Me:1 Et:1 Pr:1 Bu:1 Ph:1 Ar:1 Bn:1 Cy:1 Tol:1 Mes:1 (Ph):1 (Ar):1 F:1 I:1 H:1 R:1 (CH3COO):1 (CH3CO2):1 (O2CMe):1 (CF3SO3):1 (ONO2):1 (gly):3 (dmgH):3 (Hdmg):3 (dbm):3 (tfac):3 (Tp):5 Tp:5 (C7H7):7 (PaPy3):9 (PaPy2Q):9 (dpaq):9";
        // Each of these raises the oxidation state by two.
        const string DianionicLigands = "(O):2 (S):2 (SO3):2 (SO4):2 (CO3):2 (ox):2 (C2O4):2 (mnt):2 (bdt):2 (cat):2 (ida):4 (IDA):4 (salen):6 (por):6 (TPP):6 (tpp):6 (OEP):6 (oep):6 (Pc):6 (pc):6";
        // Ligands that take one place, although they give as many electrons as those with two.
        const string OnePlace = "(NO) (O) (S) (SO3) (SO4)";

        static readonly HashSet<string> OxoDicationSet = SetOf(OxoDications);
        static readonly HashSet<string> AnionSet = SetOf(Anions);
        static readonly HashSet<string> CationSet = SetOf(Cations);
        static readonly HashSet<string> NonmetalSet = SetOf(NonmetalsAndGroups);
        static readonly HashSet<string> MetalSet = SetOf(Metals);
        static readonly HashSet<string> KnownSet = SetOf(NonmetalsAndGroups + " " + Metals + " " + Ligands);
        static readonly Dictionary<string, int> HighestState = Highest.Split(' ').ToDictionary(s => s.Substring(0, s.Length - 1), s => s[s.Length - 1] - '0');
        static readonly Dictionary<string, int> LigandState = new Dictionary<string, int> { { "O", -2 }, { "F", -1 }, { "Cl", -1 }, { "Br", -1 }, { "I", -1 }, { "H", 1 } };

        static readonly Dictionary<string, int> LastLigandState = new Dictionary<string, int> { { "S", -2 }, { "Se", -2 }, { "N", -3 } };

        static readonly Regex ReToken = new Regex(@"\G(?:(?<unit>Tol|Mes|Boc|Cbz|Fmoc|[nist](?:Bu|Pr)|(?<=\()(?:en|py|bpy|phen|acac)(?=\))|N(?=i(?:Bu|Pr))|D(?=[0-9O)])|(?!D(?![a-z]))[A-Z][a-z]?)|(?<bracket>[()]))(?<n>[0-9]*)", RegexOptions.Compiled);
        static readonly Regex ReRun = new Regex(@"[A-Za-z0-9()]*\z", RegexOptions.Compiled);
        static readonly Regex ReOneDigit = new Regex(@"(?<![0-9])[2-9]\z", RegexOptions.Compiled);

        static readonly Regex ReHalideOrHydroxide = new Regex("^(?:Pr|" + Metals.Replace(' ', '|') + @")(?:F|Cl|Br|I|\(OH\))[23]\z", RegexOptions.Compiled);

        static readonly Regex ReSixLigands = new Regex("^(?:" + SixCoordinate.Replace(' ', '|') + @")(?:(?:F|Cl|Br|I|\([^()]+\))(?<n>[2-5]?))+(?:NO|F|Cl|Br|I|\([^()]+\))[2-4]\z", RegexOptions.Compiled);

        static readonly Dictionary<string, int> MetalElectrons = ElectronsOf(ValenceElectrons);
        static readonly Dictionary<string, int> Soft = ElectronsOf(SoftLigands);
        static readonly Dictionary<string, int> Hard = ElectronsOf(HardLigands);
        static readonly Dictionary<string, int> Anionic = ElectronsOf(AnionicLigands);
        static readonly Dictionary<string, int> Dianionic = ElectronsOf(DianionicLigands);
        static readonly HashSet<string> OnePlaceSet = SetOf(OnePlace);
        static readonly HashSet<string> SixCoordinateSet = SetOf(SixCoordinate);
        static readonly Regex ReComplex = new Regex("^" + LigandPattern + "*(?<metal>" + Alternatives(MetalElectrons) + @")(?<oxo>O[23]?(?=\())?" + LigandPattern + @"+\z", RegexOptions.Compiled);

        // Cyclopentadienyl groups: Cp, MeCp, Ind, and a ring with any substituents, such as (C5H4Me) and (C5Me5). Cp* is read as Cp.
        const string Substituent = @"(?:SiMe3|CO2Me|CO2Et|CO2H|COOH|COMe|CHO|CF3|CH3|C2H5|PPh2|NH2|NMe2|[nist](?:Pr|Bu)|Me|Et|Pr|Bu|Ph|Ar|Bn|Cl|Br|F|I|R|H|\([^()]+\))";
        const string Cyclopentadienyl = @"(?:Me|Et)?Cp|Ind|\((?:(?:Me|Et|[nist]Pr|[nist]Bu)?Cp|Ind|Flu|C9H7|C13H9|C5(?:" + Substituent + @"[2-5]?)+)\)";
        static readonly Regex ReCyclopentadienyl = new Regex("^(?:" + Cyclopentadienyl + @")\z", RegexOptions.Compiled);
        static readonly Regex ReSubstituent = new Regex(Substituent + "(?<n>[2-5]?)", RegexOptions.Compiled);
        static readonly Regex ReHapticity = new Regex(@"[\u03b7\u03ba\u03bc\u00b5][0-9]*[\-\u2010]", RegexOptions.Compiled);
        static readonly Regex RePositions = new Regex(@"(?<=C[0-9]*H[0-9]+)[\-\u2010][0-9][0-9,]*[\-\u2010](?=[A-Z(])", RegexOptions.Compiled);
        static readonly Regex ReDecoratedCp = new Regex(CommandFactory.DecoratedCp, RegexOptions.Compiled);

        // Elements with oxidation states as Roman numerals, as in FeIV. V, W, U, M, P, and S have their own conditions. Ln is any lanthanide.
        const string ElementsWithNumerals = "Ti Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te La Ce Pr Nd Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Ln Hf Ta Re Os Ir Pt Au Hg Tl Pb Bi Th Np Pu Am";
        // The numeral after the symbol, and a second one as in FeII/III. I alone is iodine, as in CuI, and V alone is vanadium, unless a bracket or
        // a multiple bond follows, as in FeV(O). VIII could be a number, so it is vanadium(III) only in the same places.
        // The characters from U+2160 to U+2167 are only numerals, so they are read after every element.
        internal static readonly string OxidationState = @"(?:(?:(?<=(?:ELEMENTS|(?<![A-Za-z])[WUM]))(?:VIII|VII|VI|IV|III|II)|(?<=(?<![A-Za-z])V)(?:IV|(?:III|II)(?=[(=\u2261#]))|(?<=(?<![A-Za-z])P)III|(?<=(?<![A-Za-z])S)(?:IV|VI)|(?<=(?:ELEMENTS|(?<![A-Za-z])[VW]))V(?=[(=\u2261#]))(?![IVnr])(?:\/(?:VIII|VII|VI|IV|V|III|II|I)(?![A-Za-z]))?|(?<=(?:ANY|Ln|(?<![A-Za-z])M))[\u2160-\u2167](?:\/[\u2160-\u2167])?)".Replace("ANY", CommandFactory.Elements).Replace("ELEMENTS", ElementsWithNumerals.Replace(' ', '|'));
        static readonly Regex ReOxidationState = new Regex(OxidationState, RegexOptions.Compiled);
        // The hyphens in the names of ligands in the lists, such as Me7-tetren and N3Py-Qn. They are not charges.
        internal static readonly string HyphenInLigand = string.Join("|", HardLigands.Split(' ').Select(item => item.Substring(1, item.IndexOf(')') < 0 ? 0 : item.IndexOf(')') - 1))
            .SelectMany(name => Enumerable.Range(0, name.Length).Where(i => name[i] == '-').Select(i => new[] { name.Substring(0, i), name.Substring(i + 1) }.Select(part => part.Replace("-", @"[\-\u2010]")).ToArray()))
            .Select(parts => @"(?<=(?<![A-Za-z0-9)\]}])" + parts[0] + @")[\-\u2010](?=" + parts[1] + "(?![A-Za-z]))"));
        static readonly Regex ReHyphenInLigand = new Regex(HyphenInLigand, RegexOptions.Compiled);
        // N3PyQ' has the same places as N3PyQ.
        static readonly Regex RePrimeInLigand = new Regex(@"(?<=\((?:N3Py|2PyN2)Q)['\u2019\u2032](?=\))", RegexOptions.Compiled);

        static string LigandPattern => "(?:(?<ligand>" + Cyclopentadienyl + "|" + Alternatives(Soft) + "|" + Alternatives(Hard) + "|" + Alternatives(Anionic) + "|" + Alternatives(Dianionic) + ")(?<n>[2-9]?))";
        static string Alternatives(Dictionary<string, int> electrons) => string.Join("|", electrons.Keys.Select(Regex.Escape));
        static Dictionary<string, int> ElectronsOf(string list) => list.Replace("-", "").Split(' ').Select(s => s.Split(':')).ToDictionary(s => s[0], s => int.Parse(s[1], CultureInfo.InvariantCulture));
        // Halogens, H, (OH), alkyl and aryl groups, and cyclopentadienyl groups, which all raise the oxidation state by one. Ar is an aryl group here, but argon if it is alone, as in Ar2+.
        const string Monovalent = "(?:" + Cyclopentadienyl + @"|F|Cl|Br|I|H|[nist]?(?:Pr|Bu)|Me|Et|Ph|Ar|Bn|Cy|Tol|Mes|R|\((?:OH|CH3|C2H5|C3H7|C4H9|C6H5|[nist]?(?:Pr|Bu)|Me|Et|Ph|Ar|Bn|Cy|Tol|Mes|R)\))";
        static readonly Regex ReMetalWithMonovalent = new Regex("^(?:" + Monovalent + "[2-9]?)*(?:Pr|" + Metals.Replace(' ', '|') + ")(?:" + Monovalent + "[2-9]?)*" + Monovalent + @"[23]\z", RegexOptions.Compiled);
        static readonly Regex RePraseodymium = new Regex("^Pr(?!N|S|P(?![hr])|C(?!l)|B(?![ru])|OH)", RegexOptions.Compiled);
        static readonly Regex ReOxide = new Regex(@"^(?<metal>[A-Z][a-z]?)O(?<n>[23])\z", RegexOptions.Compiled);

        // BArF with the number of fluorine atoms on its four aryl groups, such as BArF20 and BArF24.
        static readonly Regex ReBarf = new Regex(@"B(?:Ar|AR)F(?<n>[0-9]{2})\z", RegexOptions.Compiled);
        static readonly Regex RePentafluorides = new Regex(@"^(?:P|As|Sb|Bi|Nb|Ta)(?<n>[0-9]{0,2})F(?<f>[0-9]{1,3})\z", RegexOptions.Compiled);

        static HashSet<string> SetOf(string list) => new HashSet<string>(list.Split(' '));

        sealed class Formula
        {
            public Dictionary<string, double> Counts;
            public string First;
            /// <summary>null after a parenthesis.</summary>
            public string Last;

            // Pr is praseodymium at the start of a formula, as in PrCl2+, and propyl elsewhere, as in SnPr3+, and before N, P, S, C, B and OH, as in PrNMe3+.
            public bool HasPraseodymium;
            public bool IsMetal(string unit) => MetalSet.Contains(unit) || unit == "Pr" && HasPraseodymium || !NonmetalSet.Contains(unit);
        }

        static void Add(Dictionary<string, double> counts, string unit, double count)
        {
            counts.TryGetValue(unit, out double current);
            counts[unit] = current + count;
        }

        /// <summary>Returns null if the text is not a formula, as with the abbreviation EDTA.</summary>
        static Formula Parse(string text)
        {
            var stack = new Stack<Dictionary<string, double>>();
            stack.Push(new Dictionary<string, double>());
            string first = null;
            string last = null;
            int index = 0;
            while (index < text.Length)
            {
                var match = ReToken.Match(text, index);
                if (!match.Success)
                    return null;
                index += match.Length;
                var n = match.Groups["n"].Value;
                var count = n.Length == 0 ? 1 : double.Parse(n, CultureInfo.InvariantCulture);
                var bracket = match.Groups["bracket"].Value;
                if (bracket == "(")
                {
                    if (n.Length > 0)
                        return null;
                    stack.Push(new Dictionary<string, double>());
                }
                else if (bracket == ")")
                {
                    var inner = stack.Pop();
                    if (stack.Count == 0)
                        return null;
                    foreach (var pair in inner)
                        Add(stack.Peek(), pair.Key, pair.Value * count);
                    last = null;
                }
                else
                {
                    var unit = match.Groups["unit"].Value;
                    if (!KnownSet.Contains(unit))
                        return null;
                    Add(stack.Peek(), unit, count);
                    first = first ?? unit;
                    last = unit;
                }
            }
            return stack.Count == 1 && first != null ? new Formula { Counts = stack.Pop(), First = first, Last = last, HasPraseodymium = RePraseodymium.IsMatch(text) } : null;
        }

        /// <summary>In PO3F2-, phosphorus would be +7 as PO3F2 with -, but is +5 as PO3F with 2-. The same is true for S, Se and N at the end, as in WO3S2-.</summary>
        static bool NeedsCharge(Formula formula, int digit)
        {
            if (formula.Last == null)
                return false;
            // N3 after a nonmetal is an azide, as in SO3N3-.
            var isLigand = LigandState.TryGetValue(formula.Last, out int lastState)
                || formula.Last != formula.First && (formula.Last != "N" || formula.IsMetal(formula.First)) && LastLigandState.TryGetValue(formula.Last, out lastState);
            var centers = formula.Counts.Keys.Where(unit => !LigandState.ContainsKey(unit) && unit != formula.Last).ToArray();
            if (!isLigand || centers.Length != 1 || !HighestState.TryGetValue(centers[0], out int highest))
                return false;
            var total = formula.Counts.Sum(pair => pair.Value * (pair.Key == formula.Last ? lastState : LigandState.TryGetValue(pair.Key, out int state) ? state : highest));
            return total < -1 && total - lastState * (digit - 1) == -digit;
        }

        /// <summary>Returns true for a metal with two or three halogens or (OH), such as CrCl2 and Fe(OH)2. With +, CrCl2+ could also be [CrCl]2+.</summary>
        public static bool IsHalideOrHydroxide(string text) => ReHalideOrHydroxide.IsMatch(text);

        class Complex
        {
            public string Metal;
            public int Electrons, Charges, Places;
            public bool HasSoft, HasHard, HasOxo, HasDianionic, HasCyclopentadienyl;
        }

        /// <summary>Reads a complex of one metal, with the last digit as a number of ligands. Returns null if a ligand is not known.</summary>
        static Complex ReadComplex(string text)
        {
            var match = ReComplex.Match(text);
            // Oxides without other ligands, such as V(O)2, have their own rule.
            if (!match.Success || match.Groups["ligand"].Captures.Cast<Capture>().All(c => c.Value == "(O)"))
                return null;
            // Both groups are captured once for each ligand.
            var ligands = match.Groups["ligand"].Captures.Cast<Capture>().Select(c => c.Value).ToList();
            var counts = match.Groups["n"].Captures.Cast<Capture>().Select(c => c.Length == 0 ? 1 : c.Value[0] - '0').ToList();
            if (match.Groups["oxo"].Success)
            {
                ligands.Add("(O)");
                counts.Add(match.Groups["oxo"].Length == 1 ? 1 : match.Groups["oxo"].Value[1] - '0');
            }
            var complex = new Complex { Metal = match.Groups["metal"].Value };
            complex.Electrons = MetalElectrons[complex.Metal];
            for (int i = 0; i < ligands.Count; i++)
            {
                var ligand = ligands[i];
                int donated, charge;
                if (ReCyclopentadienyl.IsMatch(ligand))
                {
                    // (C5H11) is not a ring.
                    if (ligand.StartsWith("(C5") && ReSubstituent.Matches(ligand.Substring(3, ligand.Length - 4)).Cast<Match>().Sum(r => r.Groups["n"].Length == 0 ? 1 : r.Groups["n"].Value[0] - '0') != 5)
                        return null;
                    donated = 5;
                    charge = 1;
                    complex.HasCyclopentadienyl = true;
                }
                else if (Anionic.TryGetValue(ligand, out donated))
                    charge = 1;
                else if (Dianionic.TryGetValue(ligand, out donated))
                {
                    charge = 2;
                    complex.HasDianionic = true;
                }
                else
                {
                    charge = 0;
                    if (Soft.TryGetValue(ligand, out donated))
                        complex.HasSoft = true;
                    else
                    {
                        donated = Hard[ligand];
                        complex.HasHard = true;
                    }
                }
                complex.HasOxo |= ligand == "(O)";
                complex.Electrons += donated * counts[i];
                complex.Charges += charge * counts[i];
                // With its charge, a ligand has two electrons for each place.
                complex.Places += (OnePlaceSet.Contains(ligand) ? 1 : (donated + charge) / 2) * counts[i];
            }
            return complex;
        }

        /// <summary>
        /// Decides whether the last digit of a complex cation of one metal is a number of ligands, as in [CpFe(CO)2]+ and [Co(en)2Cl2]+.
        /// It is, unless this would give more than 18 electrons, as with Ru(NH3)5(CO)2+, a seventh ligand in a complex with NH3 and the like,
        /// as with Cr(H2O)5Cl2+, or an unusual oxidation state: +1 without soft ligands, as with Ni(NH3)2+, except for Cu, Ag and Au, and
        /// other than +2 for Zn, Cd and Hg. With ligands such as oxalate, it must not be above the highest one, and with an oxo ligand, it is at least +4.
        /// Returns null if the text is not a complex with known ligands.
        /// </summary>
        static bool? IsComplexWithAtoms(string text)
        {
            var complex = ReadComplex(text);
            if (complex == null)
                return null;
            var group = MetalElectrons[complex.Metal];
            var state = complex.Charges + 1;
            if (group == 12)
                return state == 2;
            return complex.Electrons - 1 <= 18 && !(complex.HasHard && complex.Places > 6) && (state > 1 || complex.HasSoft || group == 11)
                && !(complex.HasDianionic && state > HighestState[complex.Metal]) && !(complex.HasOxo && state < 4);
        }

        /// <summary>
        /// Returns true for a complex anion in which the last digit is a charge, because the metal would have more than six places taken,
        /// as in Fe(CN)4(bpy)2-. Complexes with cyclopentadienyl groups are left out.
        /// </summary>
        static bool IsAnionWithoutPlace(Complex complex, int digit)
            => digit <= 4 && complex.Places > 6 && !complex.HasCyclopentadienyl && SixCoordinateSet.Contains(complex.Metal);

        /// <summary>
        /// Returns true for a metal with two or three oxygen atoms that has no more than its highest oxidation state as a cation with a single charge:
        /// +5 in [NbO2]+ and +7 in [MnO3]+. TiO2+ and MoO3+ would need more, so the digit is a charge. VO2+ (vanadyl) and a few others are exceptions.
        /// </summary>
        static bool IsOxoCation(string text)
        {
            var match = ReOxide.Match(text);
            return match.Success && !OxoDicationSet.Contains(text) && MetalSet.Contains(match.Groups["metal"].Value)
                && HighestState.TryGetValue(match.Groups["metal"].Value, out int highest) && 2 * (match.Groups["n"].Value[0] - '0') + 1 <= highest;
        }

        /// <summary>Returns true for n molecules of a pentafluoride with one fluoride ion, such as Sb2F11 and Sb5F26: F is 5n + 1.</summary>
        static bool IsPolyfluoroAnion(string text)
        {
            var match = RePentafluorides.Match(text);
            return match.Success && int.Parse("0" + match.Groups["f"].Value, CultureInfo.InvariantCulture) == 5 * (match.Groups["n"].Length == 0 ? 1 : int.Parse(match.Groups["n"].Value, CultureInfo.InvariantCulture)) + 1;
        }

        /// <summary>
        /// Returns true for an anion of one metal with six ligands, such as Fe(CN)5NO2 and TcCl5(OH)2, in which the last digit is a charge.
        /// There is no place for a seventh ligand.
        /// </summary>
        static bool IsChargedWithSixLigands(string text)
        {
            var match = ReSixLigands.Match(text);
            return match.Success && match.Groups["n"].Captures.Cast<Capture>().Sum(n => n.Length == 0 ? 1 : n.Value[0] - '0') == 5;
        }

        /// <summary>
        /// Returns true if the last digit of the text, which is followed by a sign, belongs to a number of atoms.
        /// If the text starts with something unknown, as in 2NO3 and XylCO2, only the end is read.
        /// </summary>
        public static bool EndsWithAtoms(string text, bool isAnion)
        {
            text = ReDecoratedCp.Replace(RePositions.Replace(ReHapticity.Replace(text.Substring(System.Math.Max(0, text.Length - 100)), ""), ""), "Cp");
            var run = ReRun.Match(RePrimeInLigand.Replace(ReOxidationState.Replace(ReHyphenInLigand.Replace(text, ""), ""), "")).Value;
            var barf = ReBarf.Match(run);
            if (isAnion && barf.Success && int.Parse(barf.Groups["n"].Value, CultureInfo.InvariantCulture) % 4 == 0)
                return true;
            for (int start = 0; start < run.Length; start++)
            {
                var before = run.Substring(0, start);
                // After a capital letter, it may be the end of an abbreviation, such as CO2 in DABCO2+.
                if (start > 0 && !(IsCapital(run[start]) && !IsCapital(run[start - 1])) && !(run[start] == '(' && before.All(c => '0' <= c && c <= '9')))
                    continue;
                var end = run.Substring(start);
                if (!isAnion && ReOneDigit.IsMatch(end) && before.All(c => '0' <= c && c <= '9'))
                {
                    if (ReMetalWithMonovalent.IsMatch(end))
                        return true;
                    var isAtoms = IsComplexWithAtoms(end);
                    if (isAtoms != null)
                        return isAtoms.Value || end[end.Length - 1] >= '4' || CationSet.Contains(end);
                }
                var formula = Parse(end);
                if (isAnion && ReOneDigit.IsMatch(end) && before.All(c => '0' <= c && c <= '9'))
                {
                    var complex = ReadComplex(end);
                    if (complex != null && IsAnionWithoutPlace(complex, end[end.Length - 1] - '0'))
                        return false;
                    // Ligands such as (thf) and (ox) are not formulas.
                    if (complex != null && formula == null)
                        return complex.Charges - 1 <= HighestState[complex.Metal];
                }
                if (formula == null)
                    continue;
                if ((isAnion ? AnionSet : CationSet).Contains(end) || isAnion && IsPolyfluoroAnion(end))
                    return true;
                if (!ReOneDigit.IsMatch(end) || formula.Counts.Count < 2 || formula.Last != null && formula.IsMetal(formula.Last))
                    return false;
                var digit = end[end.Length - 1] - '0';
                if (isAnion)
                    return !IsChargedWithSixLigands(end) && !NeedsCharge(formula, digit);
                return digit >= 4 || !before.Contains(")") && !formula.Counts.Keys.Any(formula.IsMetal)
                    || before.All(c => '0' <= c && c <= '9') && IsOxoCation(end);
            }
            return false;
        }

        static bool IsCapital(char c) => 'A' <= c && c <= 'Z';
    }
}
