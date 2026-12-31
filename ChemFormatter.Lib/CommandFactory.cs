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
    public static class CommandFactory
    {
        static Regex ReRDigit = new Regex(@"[A-Za-z](?<subdigit>\d+(" + Utility.Range + @"\d+)?)", RegexOptions.Compiled);
        static Regex ReSubscript { get; } = new Regex(@"[\)\}\]A-Za-z](?<subdigit>\d+(" + Utility.Range + @"\d+)?)", RegexOptions.Compiled);
        // In square brackets, a sign before a letter or a digit is not a charge, as in [M-H]-.
        const string SignInBrackets = @"(?:\+|" + Utility.Minus + @")[A-Za-z0-9][^\[\]]*\]";
        // In a molecular formula such as C17H17N2O3+, the last number is a number of atoms. Two digits such as 62 in C4H4O62-
        // are left to the rule for charges, and so are metals, as in C10H10Fe2+.
        const string MolecularIon = @"(?<![A-Za-z0-9)\]}])C\d*H\d*(?:[A-Z][a-z]?\d*)*(?<=(?:[HBCNOFPSI]|Si|Cl|Br|Se)(?:[2-9]|1\d|[2-9][4-7]))(?=\+|" + Utility.Minus + ")";
        static Regex ReIon { get; } = new Regex("(?:" + MolecularIon + @"|[\)\}\]A-Za-z0-9])(?<superscript>(?![2-7]?" + SignInBrackets + @")[2-7]?(?:\+|" + Utility.Minus + "))", RegexOptions.Compiled);
        // The two digits in C20H22+ are a number of atoms, but in C12H82+ they are C12H8 and 2+, because 82 atoms are too many.
        static Regex ReHydrocarbonIon { get; } = new Regex(@"(?<![A-Za-z0-9)\]}])C(?<c>[0-9]*)H(?<h>[2-9][23])(?=\+|" + Utility.Minus + ")", RegexOptions.Compiled);
        static Regex ReTripleBond { get; } = new Regex(@"\#", RegexOptions.Compiled);
        const string DefaultItalicPrefixes = "syn|anti|meso|racemi|cis|trans|rel|l|d|dl|i|endo|exo|sec|tert|n|s|t|o|m|p|vic|gem|cisoid|transoid|r|t|c|ent|gauche|erythro|threo|rac|ambo|allo|myo|scyllo|chiro|sn|aci|sym|ortho|para|peri|ipso|fac|nido|closo|arachno|catena";
        // These are also parts of ordinary words, such as k-mer-based and meta-analysis. The prefixes of sugars follow D or L, as in D-gluco-hexose.
        const string ItalicPrefixesInContext = "(?<!" + Utility.Hyphen + ")mer|meta(?!" + Utility.Hyphen + @"(?:analy|regress|hybrid|inflamm))|(?<=\b[0-9]*(?:D|L|DL)" + Utility.Hyphen + ")(?:gluco|manno|galacto|gulo|altro|ido|talo|ribo|arabino|xylo|lyxo|glycero)";
        // Both words of cis-trans are italic, although no hyphen follows the second. An en dash is also used between them.
        static readonly string Pairs = string.Join("|", Pair("cis", "trans"), Pair("trans", "cis"), Pair("syn", "anti"), Pair("anti", "syn"), Pair("endo", "exo"), Pair("exo", "endo"));
        static string Pair(string a, string b) => a + "(?=" + Utility.Range + b + @"\b)|(?<=\b" + a + Utility.Range + ")" + b + @"\b";
        static Regex ReItalicPrefix = new Regex(@"\b(?<prefix>(?:" + DefaultItalicPrefixes + "|" + ItalicPrefixesInContext + ")(?=" + Utility.Hyphen + ")|" + Pairs + ")", RegexOptions.Compiled);
        const string StereoPrefixes = "E|Z|EZ|ZE|R|S|RS|SR";
        static Regex ReStereoPrefix = new Regex(@"\b\d*(?<prefix>" + StereoPrefixes + @")\b", RegexOptions.Compiled);
        const string SmallPrefix = "D|L|DL";
        static Regex ReSmallPrefix = new Regex(@"\b[0-9]*(?<prefix>" + SmallPrefix + ")" + Utility.Hyphen, RegexOptions.Compiled);
        const string Elements = "H|He|Li|Be|B|C|N|O|F|Ne|Na|Mg|Al|Si|P|S|Cl|Ar|K|Ca|Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Ga|Ge|As|Se|Br|Kr|Rb|Sr|Y|Zr|Nb|Mo|Tc|Ru|Rh|Pd|Ag|Cd|In|Sn|Sb|Te|I|Xe|Cs|Ba|La|Ce|Pr|Nd|Pm|Sm|Eu|Gd|Tb|Dy|Ho|Er|Tm|Yb|Lu|Hf|Ta|W|Re|Os|Ir|Pt|Au|Hg|Tl|Pb|Bi|Po|At|Rn|Fr|Ra|Ac|Th|Pa|U|Np|Pu|Am|Cm|Bk|Cf|Es|Fm|Md|No|Lr";
        static Regex ReElementsPrefix = new Regex(@"\b\d*(?<element>" + Elements + @")\b", RegexOptions.Compiled);

        public static void AddChemFormulaPrefixCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReItalicPrefix.Matches(text))
            {
                var g = match.Groups["prefix"];
                commands.Add(new ItalicCommand(g.Index, g.Length));
            }
            foreach (Match match in ReStereoPrefix.Matches(text))
            {
                var g = match.Groups["prefix"];
                commands.Add(new ItalicCommand(g.Index, g.Length));
            }
            foreach (Match match in ReSmallPrefix.Matches(text))
            {
                var g = match.Groups["prefix"];
                commands.Add(new SmallCapitalCommand(g.Index, g.Length));
            }
        }

        public static void AddChemNamePrefixCommands(List<PCommand> commands, string text)
        {
            AddChemFormulaPrefixCommands(commands, text);
            foreach (Match match in ReElementsPrefix.Matches(text))
            {
                var g = match.Groups["element"];
                commands.Add(new ItalicCommand(g.Index, g.Length));
            }
        }

        public static void AddRDigitCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReRDigit.Matches(text))
            {
                var g = match.Groups["subdigit"];
                commands.Add(new ChangeScriptCommand(g.Index, g.Length));
            }
        }

        public static void AddSubscriptCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReSubscript.Matches(text))
            {
                var g = match.Groups["subdigit"];
                commands.Add(new SubscriptCommand(g.Index, g.Length));
            }
        }

        /// <summary>Finds hydrocarbon ions such as C20H22+ that have no more hydrogen atoms than possible. The sign is not a part of the match.</summary>
        internal static IEnumerable<Match> FindHydrocarbonIons(string text)
            => ReHydrocarbonIon.Matches(text).Cast<Match>().Where(match =>
            {
                var c = match.Groups["c"].Value;
                var carbons = c.Length == 0 ? 1 : double.Parse(c, CultureInfo.InvariantCulture);
                return int.Parse(match.Groups["h"].Value, CultureInfo.InvariantCulture) <= 2 * carbons + 3;
            });

        public static void AddIonCommands(List<PCommand> commands, string text)
        {
            var signs = new HashSet<int>(FindHydrocarbonIons(text).Select(n => n.Index + n.Length));
            foreach (Match match in ReIon.Matches(text))
            {
                var g = match.Groups["superscript"];
                var sign = g.Index + g.Length - 1;
                var isAtoms = g.Length > 1 && (signs.Contains(sign) || SingleChargeIons.EndsWithAtoms(text.Substring(System.Math.Max(0, sign - 100), System.Math.Min(sign, 100)), text[sign] != '+'));
                commands.Add(isAtoms ? new SuperscriptCommand(sign, 1) : new SuperscriptCommand(g.Index, g.Length));
            }
        }

        public static void AddTripleBondCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReTripleBond.Matches(text))
            {
                commands.Add(new ReplaceStringCommand(match.Index, match.Length, "≡"));
            }
        }
    }
}
