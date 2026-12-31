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
    /// <para>Cations with a metal and 2 or 3 stay ambiguous: chromium is +3 both in [CrCl]2+ and in [CrCl2]+. They are read as a charge.</para>
    /// The same rules and lists are in ChemFormatter.WebAddIn/src/core/ions.ts. Tests check that the lists are equal, and that
    /// both read the ions in ChemFormatter.LibTests/Ions.tsv correctly.
    /// </summary>
    static class SingleChargeIons
    {
        // Ions with a single charge that the valences do not decide.
        const string Anions = "N3 Br3 I3 I5 I7 Sb3F16 CB11H12 BArF24";
        const string Cations = "N2 H3 N5 Ag(NH3)2 Cu(NH3)2 Ag(py)2 Ag(PPh3)2 Au(PPh3)2 AuPPh3 AuPMe3 AuPEt3 Ag(CO)2 Au(CO)2 Cu(CO)2 Cu(CO)3 Ag(C2H4)3 FeCp2 CoCp2 NiCp2 Fe(C5H5)2 Co(C5H5)2 NbO2 NpO2 PuO2 AmO2 SnMe3 SnBu3 SnPh3 PbMe3";
        // Ions with a charge that the rules would read as a number of atoms, such as [Fe(CN)5NO]2-.
        const string ChargedAnions = "Fe(CN)5NO2 Ru(CN)5NO2 Os(CN)5NO2";

        const string NonmetalsAndGroups = "H D B C N O F Si P S Cl Ge As Se Br Sb Te I Xe Kr X R Me Et Pr Bu Ph Ar Cy Cp Bn Bz Ac Tf Ts Ms Tol Mes Boc Cbz Fmoc nBu iBu sBu tBu nPr iPr";
        const string Metals = "Li Be Na Mg Al K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Cs Ba La Ce Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Th Pa U Np Pu Am";
        const string Ligands = "en py bpy phen acac";
        // The highest oxidation states.
        const string Highest = "B3 Si4 Ge4 P5 As5 S6 Se6 Te6 V5 Nb5 Ta5 Cr6 Mo6 W6 Mn7 Tc7 Re7";

        static readonly HashSet<string> AnionSet = SetOf(Anions);
        static readonly HashSet<string> CationSet = SetOf(Cations);
        static readonly HashSet<string> ChargedAnionSet = SetOf(ChargedAnions);
        static readonly HashSet<string> NonmetalSet = SetOf(NonmetalsAndGroups);
        static readonly HashSet<string> MetalSet = SetOf(Metals);
        static readonly HashSet<string> KnownSet = SetOf(NonmetalsAndGroups + " " + Metals + " " + Ligands);
        static readonly Dictionary<string, int> HighestState = Highest.Split(' ').ToDictionary(s => s.Substring(0, s.Length - 1), s => s[s.Length - 1] - '0');
        static readonly Dictionary<string, int> LigandState = new Dictionary<string, int> { { "O", -2 }, { "F", -1 }, { "Cl", -1 }, { "Br", -1 }, { "I", -1 }, { "H", 1 } };

        static readonly Regex ReToken = new Regex(@"\G(?:(?<unit>Tol|Mes|Boc|Cbz|Fmoc|[nist](?:Bu|Pr)|(?<=\()(?:en|py|bpy|phen|acac)(?=\))|N(?=i(?:Bu|Pr))|D(?=[0-9O)])|(?!D(?![a-z]))[A-Z][a-z]?)|(?<bracket>[()]))(?<n>[0-9]*)", RegexOptions.Compiled);
        static readonly Regex ReRun = new Regex(@"[A-Za-z0-9()]*\z", RegexOptions.Compiled);
        static readonly Regex ReOneDigit = new Regex(@"(?<![0-9])[2-9]\z", RegexOptions.Compiled);

        static HashSet<string> SetOf(string list) => new HashSet<string>(list.Split(' '));

        sealed class Formula
        {
            public Dictionary<string, double> Counts;
            public string First;
            /// <summary>null after a parenthesis.</summary>
            public string Last;

            // Pr is praseodymium at the start of a formula, and propyl elsewhere.
            public bool IsMetal(string unit) => MetalSet.Contains(unit) || unit == "Pr" && First == "Pr" || !NonmetalSet.Contains(unit);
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
            return stack.Count == 1 && first != null ? new Formula { Counts = stack.Pop(), First = first, Last = last } : null;
        }

        /// <summary>In PO3F2-, phosphorus would be +7 as PO3F2 with -, but is +5 as PO3F with 2-.</summary>
        static bool NeedsCharge(Formula formula, int digit)
        {
            var centers = formula.Counts.Keys.Where(unit => !LigandState.ContainsKey(unit)).ToArray();
            if (centers.Length != 1 || !HighestState.TryGetValue(centers[0], out int highest)
                || formula.Last == null || !LigandState.TryGetValue(formula.Last, out int lastState))
                return false;
            var total = formula.Counts.Sum(pair => pair.Value * (LigandState.TryGetValue(pair.Key, out int state) ? state : highest));
            return total < -1 && total - lastState * (digit - 1) == -digit;
        }

        /// <summary>
        /// Returns true if the last digit of the text, which is followed by a sign, belongs to a number of atoms.
        /// If the text starts with something unknown, as in 2NO3 and XylCO2, only the end is read.
        /// </summary>
        public static bool EndsWithAtoms(string text, bool isAnion)
        {
            var run = ReRun.Match(text.Substring(System.Math.Max(0, text.Length - 100))).Value;
            for (int start = 0; start < run.Length; start++)
            {
                var before = run.Substring(0, start);
                // After a capital letter, it may be the end of an abbreviation, such as CO2 in DABCO2+.
                if (start > 0 && !(IsCapital(run[start]) && !IsCapital(run[start - 1])) && !(run[start] == '(' && before.All(c => '0' <= c && c <= '9')))
                    continue;
                var end = run.Substring(start);
                var formula = Parse(end);
                if (formula == null)
                    continue;
                if ((isAnion ? AnionSet : CationSet).Contains(end))
                    return true;
                if (!ReOneDigit.IsMatch(end) || formula.Counts.Count < 2 || formula.Last != null && formula.IsMetal(formula.Last))
                    return false;
                var digit = end[end.Length - 1] - '0';
                if (isAnion)
                    return !ChargedAnionSet.Contains(end) && !NeedsCharge(formula, digit);
                return digit >= 4 || !before.Contains(")") && !formula.Counts.Keys.Any(formula.IsMetal);
            }
            return false;
        }

        static bool IsCapital(char c) => 'A' <= c && c <= 'Z';
    }
}
