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
        // After CnHm, a number after a hyphen is a position, not the end of a range, as in C6H3-3,5-(CF3)2.
        static Regex ReSubscript { get; } = new Regex(@"(?:[\)\}\]A-Za-z]|" + DecoratedCp + @")(?<subdigit>\d+((?<!C\d*H\d+)" + Utility.Range + @"\d+)?)", RegexOptions.Compiled);
        // Names of ligands in which the numbers are not numbers of atoms, such as N4Py with four N atoms and ED3A with three acetate groups. H3ED3A has three H atoms, and PY5Me2 two Me groups.
        const string NamesWithNumbers = "N4Py N3Py N3PyQ N3PyI N3PyBzim N2Py2Qn N2Py2B N2Py2I N2Py2Bzim N2Py2Pz 2PyN2Q PY5 ED3A";
        static Regex ReNameWithNumbers { get; } = new Regex(@"(?<![A-Za-z0-9)\]}])(?:H[2-9]?)?(?<name>" + NamesWithNumbers.Replace(' ', '|') + @")(?=Me2(?![A-Za-z])|(?![A-Za-z]|[0-9](?!\+|" + Utility.Minus + ")))", RegexOptions.Compiled);
        // Cp* and Cp'.
        internal const string DecoratedCp = @"Cp[*'\u2032\u2033]+";
        // Ar with F as a superscript is a fluorinated aryl group, as in BArF4 and B(ArF)4. In BArF24, 24 is the number of fluorine atoms. ArF alone is argon fluoride.
        static Regex ReFluorinatedAryl { get; } = new Regex(@"(?:(?<=B)Ar(?<f>F)(?=[2-4](?![0-9]))|(?<=\()Ar(?<f>F)(?=\)))", RegexOptions.Compiled);
        // The number of atoms that are bound, as in (η5-C5H5).
        static Regex ReHapticity { get; } = new Regex(@"[\u03b7\u03ba](?<number>[1-9][0-9]?)(?=" + Utility.Hyphen + ")", RegexOptions.Compiled);
        // In square brackets, a sign before a letter or a digit is not a charge, as in [M-H]-.
        const string SignInBrackets = @"(?:\+|" + Utility.Minus + @")[A-Za-z0-9][^\[\]]*\]";
        // In a molecular formula such as C17H17N2O3+, the last number is a number of atoms. Two digits such as 62 in C4H4O62-
        // are left to the rule for charges, and so are metals, as in C10H10Fe2+.
        const string MolecularIon = @"(?<![A-Za-z0-9)\]}])C\d*H\d*(?:[A-Z][a-z]?\d*)*(?<=(?:[HBCNOFPSI]|Si|Cl|Br|Se)(?:[2-9]|1\d|[2-9][4-7]))(?=\+|" + Utility.Minus + ")";
        // A charge has one digit from 2 to 7, but can be larger after a square bracket, as in [W4O16]8-, and in large oxoanions such as Nb6O198-.
        // A number from 12 to 17 is a number of atoms, as in C2B7H12-, because 1 is not written. The hyphen in cis-[CrCl2(NH3)4]+ is not a charge.
        const string Charge = @"(?:(?<=\])(?:1[0-9]?|[2-9])|(?<=O[0-9]{2})8(?=" + Utility.Minus + @")|(?<!(?<![0-9])1)[2-7])?";
        const string NotAfterPrefix = @"(?<!(?<![A-Za-z])(?:[Cc]is|[Tt]rans|[Ff]ac|[Mm]er|[Rr]ac|[Mm]eso|[Ss]yn|[Aa]nti|[Cc]loso|[Nn]ido|[Aa]rachno)(?=" + Utility.Minus + @"[A-Z\[(]))(?<![\u03b7\u03ba\u03bc\u00b5][0-9]{0,2}(?=" + Utility.Minus + "))";
        // The hyphens around positions, as in C6H3-3,5-(CF3)2 and 1,2-Me2, are not charges.
        const string NotAroundPosition = @"(?<!C[0-9]*H[0-9]+(?=" + Utility.Minus + @"[0-9]))(?<!(?:,|H[0-9]+" + Utility.Minus + @")[0-9]{1,2}(?=" + Utility.Minus + @"[A-Z(]))";
        static Regex ReIon { get; } = new Regex("(?:" + MolecularIon + "|" + DecoratedCp + @"|[\)\}\]A-Za-z0-9])" + NotAfterPrefix + "(?<superscript>(?!" + Charge + SignInBrackets + ")" + Charge + NotAroundPosition + "(?!" + SingleChargeIons.HyphenInLigand + @")(?:\+|" + Utility.Minus + "))", RegexOptions.Compiled);
        // The two digits in C20H22+ are a number of atoms, but in C12H82+ they are C12H8 and 2+, because 82 atoms are too many.
        static Regex ReHydrocarbonIon { get; } = new Regex(@"(?<![A-Za-z0-9)\]}])C(?<c>[0-9]*)H(?<h>[2-9][23])(?=\+|" + Utility.Minus + ")", RegexOptions.Compiled);
        static Regex ReTripleBond { get; } = new Regex(@"\#", RegexOptions.Compiled);
        const string DefaultItalicPrefixes = "syn|anti|meso|racemi|cis|trans|rel|l|d|dl|i|endo|exo|sec|tert|n|s|t|o|m|p|vic|gem|cisoid|transoid|r|t|c|ent|gauche|erythro|threo|rac|ambo|allo|myo|scyllo|chiro|sn|aci|sym|ortho|para|peri|ipso|fac|nido|closo|arachno|catena";
        // These are also parts of ordinary words, such as k-mer-based and meta-analysis. The co of a copolymer is between hyphens. The prefixes of sugars follow D or L, as in D-gluco-hexose.
        const string ItalicPrefixesInContext = "(?<=" + Utility.Hyphen + ")co|(?<!" + Utility.Hyphen + ")mer|meta(?!" + Utility.Hyphen + @"(?:analy|regress|hybrid|inflamm))|(?<=\b[0-9]*(?:D|L|DL)" + Utility.Hyphen + ")(?:gluco|manno|galacto|gulo|altro|ido|talo|ribo|arabino|xylo|lyxo|glycero)";
        // Both words of cis-trans are italic, although no hyphen follows the second. An en dash is also used between them.
        static readonly string Pairs = string.Join("|", Pair("cis", "trans"), Pair("trans", "cis"), Pair("syn", "anti"), Pair("anti", "syn"), Pair("endo", "exo"), Pair("exo", "endo"));
        static string Pair(string a, string b) => a + "(?=" + Utility.Range + b + @"\b)|(?<=\b" + a + Utility.Range + ")" + b + @"\b";
        static Regex ReItalicPrefix = new Regex(@"\b(?<prefix>(?:" + DefaultItalicPrefixes + "|" + ItalicPrefixesInContext + ")(?=" + Utility.Hyphen + ")|" + Pairs + ")", RegexOptions.Compiled);
        const string StereoPrefixes = "E|Z|EZ|ZE|R|S|RS|SR";
        // A locant of a fused ring has a letter, as in 8aR and 3a1R.
        const string Locant = @"(?:\d+[a-z]?\d*)?";
        static Regex ReStereoPrefix = new Regex(@"\b" + Locant + "(?<prefix>" + StereoPrefixes + @")\b", RegexOptions.Compiled);
        const string SmallPrefix = "D|L|DL";
        static Regex ReSmallPrefix = new Regex(@"\b[0-9]*(?<prefix>" + SmallPrefix + ")" + Utility.Hyphen, RegexOptions.Compiled);
        const string Elements = "H|He|Li|Be|B|C|N|O|F|Ne|Na|Mg|Al|Si|P|S|Cl|Ar|K|Ca|Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Ga|Ge|As|Se|Br|Kr|Rb|Sr|Y|Zr|Nb|Mo|Tc|Ru|Rh|Pd|Ag|Cd|In|Sn|Sb|Te|I|Xe|Cs|Ba|La|Ce|Pr|Nd|Pm|Sm|Eu|Gd|Tb|Dy|Ho|Er|Tm|Yb|Lu|Hf|Ta|W|Re|Os|Ir|Pt|Au|Hg|Tl|Pb|Bi|Po|At|Rn|Fr|Ra|Ac|Th|Pa|U|Np|Pu|Am|Cm|Bk|Cf|Es|Fm|Md|No|Lr";
        // A nitrogen atom with a number, as in N1-benzyl-N2,N2-dimethylethane-1,2-diamine. N2-flow and N2-purged are about the gas.
        const string NumberedN = @"N(?!2" + Utility.Hyphen + @"(?:adsor|atm|fill|fix|flow|flush|free|gas|purg|saturat|sparg))(?=[0-9]{1,2}['\u2032]*(?:,N[0-9]|" + Utility.Hyphen + @"[A-Za-z0-9(\[]))";
        static Regex ReElementsPrefix = new Regex(@"\b(?:" + Locant + "(?<element>" + Elements + @")\b|(?<element>" + NumberedN + "))", RegexOptions.Compiled);
        // The letters of a fused ring, as in benzo[d]thiazole and [1,2-a:3,4-b']. More than one letter is a run, as in [cd] and [ghi]. [a]D is an optical rotation.
        const string Fusion = "(?:(?:[0-9]+['′″]*,)*[0-9]+['′″]*" + Utility.Hyphen + ")?(?<letters>[a-z]+)['′″]*";
        static Regex ReFusion { get; } = new Regex(@"\[" + Fusion + "(?:[,:;]" + Fusion + @")*\](?! ?(?:[0-9]{2}(?:\.[0-9])? ?)?D)", RegexOptions.Compiled);
        // Mass numbers of bromine and chlorine. 1179 in C18H1179Br is 11 and 79, but 35 in C20H35Cl is a number of atoms.
        static Regex ReMassNumber { get; } = new Regex(@"(?:(?<![A-Za-z0-9)\]}])|(?<=[A-Za-z)\]}][1-9][0-9]{0,2}|Br|Cl))(?<mass>(?:79|81)(?=Br)|(?:35|37)(?=Cl))", RegexOptions.Compiled);
        // Mass numbers of other elements. 12C and 16O are left out, because 12CO2 and 16O2 have coefficients.
        const string Isotopes = "B 10 11,C 11 13 14,N 14 15,O 17 18,F 18 19,Na 23,Al 27,Si 29 30,P 31 32 33,S 32 33 34 35,Fe 54 56 57,Co 57 59 60,Ni 58 60 61,Cu 63 64 65,Zn 64 66 67 68,Ga 67 68 69 71,Ge 70 72 73 74 76,As 75,Se 74 75 76 77 78 80 82,Rb 85 87,Y 89 90,Zr 89 90,Mo 92 94 95 96 97 98 100,Tc 99 99m,Ru 96 98 99 100 101 102 104,Rh 103,Pd 102 104 105 106 108 110,Ag 107 109,Cd 110 111 112 113 114 116,In 111 113 115,Sn 112 114 115 116 117 118 119 120 122 124,Sb 121 123,Te 120 122 123 124 125 126 128 130,I 123 124 125 127 131,Xe 129 131,Cs 133 137,Lu 177,W 180 182 183 184 186,Re 185 186 187 188,Os 186 187 188 189 190 192,Ir 191 192 193,Pt 192 194 195 196 198,Au 197 198,Hg 196 198 199 200 201 202 204,Tl 203 205,Pb 204 206 207 208,Bi 209 213,At 211,Ra 223 226,Ac 225,Th 227 232,U 233 235 238,Pu 238 239 240";
        // In formulas without carbon, the mass number can follow the number of these atoms or groups, as in H218O. Large numbers of other atoms are common in clusters.
        const string CountedBeforeMass = "H D N O F P S Si B Cl Br I Se Li Na K Me Et Pr Bu Ph Ar Cy ) ]";
        static readonly Dictionary<string, string[]> MassNumbers = Isotopes.Split(',').Select(n => n.Split(' ')).ToDictionary(n => n[0], n => n.Skip(1).ToArray());
        static Regex ReFirstMassNumber { get; } = new Regex(@"(?<![A-Za-z0-9)\]}]|[0-9][.,])(?<mass>[1-9][0-9]{1,2}m?)(?=(?<element>[A-Z][a-z]?))", RegexOptions.Compiled);
        // A number in a chemical equation is a coefficient, as in 2 C6H6 + 15 O2.
        static Regex ReBeforeCoefficient { get; } = new Regex(@"[+\u2192\u21cc] ?\z", RegexOptions.Compiled);
        static Regex ReAfterCoefficient { get; } = new Regex(@"^[A-Za-z0-9()\[\]]* [+\u2192\u21cc]", RegexOptions.Compiled);
        // 1H can also be an integration or a locant, and 7Li can have a coefficient, so they are read only in the names of NMR methods, as in 13C{1H} NMR.
        static Regex ReNmrMassNumber { get; } = new Regex(@"(?<![A-Za-z0-9.])(?<mass>[123](?=H)|[67](?=Li))(?=[A-Z][a-z]?(?:\}|(?:[- ,/\u2010\u2013]|, | and )(?:NMR|[0-9]{2}[CNPF](?![A-Za-z0-9]))))", RegexOptions.Compiled);
        static Regex ReLaterMassNumber { get; } = new Regex(@"(?<atom>[A-Z][a-z]?|[)\]])(?<digits>[1-9][0-9]{1,5})(?=(?<element>[A-Z][a-z]?))", RegexOptions.Compiled);
        static Regex ReCarbonBefore { get; } = new Regex(@"(?<![A-Za-z])C(?<c>[0-9]*)(?:[A-Z][a-z]?[0-9]*)*\z", RegexOptions.Compiled);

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
            foreach (Match match in ReFusion.Matches(text))
            {
                var letters = match.Groups["letters"].Captures.Cast<Capture>().ToArray();
                if (letters.All(n => IsRun(n.Value)))
                    commands.AddRange(letters.Select(n => new ItalicCommand(n.Index, n.Length)));
            }
        }

        static bool IsRun(string letters) => Enumerable.Range(1, letters.Length - 1).All(i => letters[i] == letters[i - 1] + 1);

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
            var names = ReNameWithNumbers.Matches(text).Cast<Match>().Select(m => m.Groups["name"]).ToArray();
            foreach (Match match in ReSubscript.Matches(text))
            {
                var g = match.Groups["subdigit"];
                if (names.Any(n => n.Index <= g.Index && g.Index < n.Index + n.Length))
                    continue;
                commands.Add(new SubscriptCommand(g.Index, g.Length));
            }
        }

        public static void AddHapticityCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReHapticity.Matches(text))
            {
                var g = match.Groups["number"];
                commands.Add(new SuperscriptCommand(g.Index, g.Length));
            }
        }

        public static void AddFluorinatedArylCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReFluorinatedAryl.Matches(text))
            {
                var g = match.Groups["f"];
                commands.Add(new SuperscriptCommand(g.Index, g.Length));
            }
        }

        public static void AddMassNumberCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReMassNumber.Matches(text))
            {
                var g = match.Groups["mass"];
                commands.Add(new SuperscriptCommand(g.Index, g.Length));
            }
            foreach (Match match in ReNmrMassNumber.Matches(text))
            {
                var g = match.Groups["mass"];
                commands.Add(new SuperscriptCommand(g.Index, g.Length));
            }
            foreach (Match match in ReFirstMassNumber.Matches(text))
            {
                var g = match.Groups["mass"];
                if (MassNumbers.TryGetValue(match.Groups["element"].Value, out var masses) && masses.Contains(g.Value)
                 && !ReBeforeCoefficient.IsMatch(text.Substring(0, g.Index)) && !ReAfterCoefficient.IsMatch(text.Substring(g.Index)))
                    commands.Add(new SuperscriptCommand(g.Index, g.Length));
            }
            foreach (Match match in ReLaterMassNumber.Matches(text))
            {
                var atom = match.Groups["atom"].Value;
                var digits = match.Groups["digits"].Value;
                if (atom == "C" || !MassNumbers.TryGetValue(match.Groups["element"].Value, out var masses))
                    continue;
                var mass = masses.FirstOrDefault(n => digits.EndsWith(n, System.StringComparison.Ordinal) && digits.Length <= n.Length + 3);
                if (mass == null)
                    continue;
                var start = System.Math.Max(0, match.Index - 100);
                if (!IsNumberOfAtoms(atom, digits, digits.Length > mass.Length, text.Substring(start, match.Index + atom.Length - start)))
                    commands.Add(new SuperscriptCommand(match.Index + match.Length - mass.Length, mass.Length));
            }
        }

        /// <summary>The digits are one number of atoms if the carbon atoms allow so many, as in C80H132S2 and C700H1100N190O234S6.</summary>
        static bool IsNumberOfAtoms(string atom, string digits, bool hasCount, string before)
        {
            var match = ReCarbonBefore.Match(before);
            var c = match.Groups["c"].Value;
            var carbons = c.Length == 0 ? 1 : double.Parse(c, CultureInfo.InvariantCulture);
            var number = int.Parse(digits, CultureInfo.InvariantCulture);
            // Without a count, as in C5H5N18O, the number has to be much too large. Hydrogen is left out, because boranes and hydrates have many atoms.
            if (!hasCount)
                return !match.Success || atom == "H" || number <= 3 * carbons + 3;
            return !match.Success ? !CountedBeforeMass.Split(' ').Contains(atom) : number <= (atom == "H" ? 3 : 1) * carbons + 3;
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
