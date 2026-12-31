using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace ChemFormatter
{
    /// <summary>
    /// An ion whose plain text has two likely readings. The readings are in Unicode, such as N₃⁻.
    /// The same rules are in ChemFormatter.WebAddIn/src/core/ambiguity.ts.
    /// </summary>
    public class AmbiguousIon
    {
        public string Formula { get; private set; }
        public string Read { get; private set; }
        public string Other { get; private set; }
        /// <summary>The hyphen or dash that was not read as a minus sign, as in BF4–. Otherwise null.</summary>
        public string Dash { get; private set; }

        const string Nonmetal = "(?:Si|Cl|Br|Se|[HBCNOFPSI])";
        const string Part = @"[A-Z][a-z]?[0-9]*";
        const string Start = @"(?<![A-Za-z0-9)\]}])";
        const string Sign = @"(?:\+|" + Utility.Minus + ")";
        const string End = "(?![A-Za-z0-9(])";
        // One digit after a nonmetal, an organic group, or a parenthesis, such as CrCl2+, which is [CrCl]2+ or [CrCl2]+. SO42- has two digits and Fe3+ is a metal, so they are not matched.
        static readonly Regex ReOneDigit = new Regex(Start + "(?:" + Part + @"|\((?:" + Part + @"|\((?:" + Part + @")+\)[0-9]*)+\)[0-9]*)*(?<=(?:" + Nonmetal + @"|Me|Et|Bu|Ph|Cp|\))[2-7])" + Sign + End, RegexOptions.Compiled);
        static readonly Regex ReContinues = new Regex("^[A-Za-z0-9(]", RegexOptions.Compiled);
        // A hyphen or a dash where a charge would be. In CH2–CH3 it is a bond.
        static readonly Regex ReDash = new Regex("(?:" + Start + "(?:" + Part + @"|\((?:" + Part + @")+\)[0-9]*)+|\[[^\[\]\s]+(?: [+\-\u2212\u2010\u2013] [^\[\]\s]+)*\][0-9]?)[\u2010\u2013](?=[\s,.;:)\]]|$)", RegexOptions.Compiled);
        // Elements whose ions with one atom are common, such as S2-, so there is no need to ask.
        static readonly Regex ReCommon = new Regex(@"^(?:S|Se|P|C|B|Si)[0-9][+\-]$", RegexOptions.Compiled);

        /// <summary>
        /// Finds only ions for which a mistake is likely. No result does not mean that there is no other reading.
        /// </summary>
        /// <param name="text">Normalized text.</param>
        public static IEnumerable<AmbiguousIon> Find(string text)
        {
            foreach (Match match in ReDash.Matches(text))
            {
                var formula = match.Value;
                var body = formula.Substring(0, formula.Length - 1);
                yield return new AmbiguousIon { Formula = formula, Read = Format(formula), Other = Format(body + "-"), Dash = formula.Substring(body.Length) };
            }

            // C20H22+ is read as C20H22 with +, but could be C20H2 with 2+.
            var hydrocarbons = CommandFactory.FindHydrocarbonIons(text)
                .Select(n => new { n.Index, Length = n.Length + 1, IsHydrocarbon = true })
                .Where(n => !ReContinues.IsMatch(text.Substring(n.Index + n.Length)));
            var ions = ReOneDigit.Matches(text).Cast<Match>()
                .Select(n => new { n.Index, n.Length, IsHydrocarbon = false })
                .Concat(hydrocarbons)
                .OrderBy(n => n.Index);
            foreach (var ion in ions)
            {
                var formula = Utility.ToHyphenMinus(text.Substring(ion.Index, ion.Length));
                if (ReCommon.IsMatch(formula))
                    continue;
                var read = Format(formula);
                var atoms = FormatWithAtoms(formula);
                // When the digit is read as a number of atoms, the other reading is likely only for azide (nitride) and hydrocarbons.
                var other = read != atoms ? atoms : ion.IsHydrocarbon || formula == "N3-" ? FormatWithCharge(formula) : null;
                if (other != null)
                    yield return new AmbiguousIon { Formula = formula, Read = read, Other = other };
            }
        }

        /// <summary>Shows how Ion Formula formats the text.</summary>
        public static string Format(string formula)
        {
            var chars = formula.ToCharArray();
            foreach (var command in IonFormulaQuery.MakeCommand(formula).OfType<RangeCommand>())
            {
                var table = command is SubscriptCommand ? StyleByCharQuery.SubscriptConversionTable
                    : command is SuperscriptCommand ? StyleByCharQuery.SuperscriptConversionTable : null;
                if (table == null)
                    continue;
                for (int i = command.Start; i < command.Start + command.Length; i++)
                    chars[i] = Convert(formula[i], table);
            }
            return new string(chars);
        }

        /// <summary>Shows the formula with every digit as a number of atoms.</summary>
        static string FormatWithAtoms(string formula) => Format(formula, formula.Length - 1);

        /// <summary>Shows the formula with the last digit as a charge.</summary>
        static string FormatWithCharge(string formula) => Format(formula, formula.Length - 2);

        static string Format(string formula, int superscriptStart)
            => new string(formula.Select((c, i) =>
                i >= superscriptStart ? Convert(c, StyleByCharQuery.SuperscriptConversionTable)
                : '0' <= c && c <= '9' ? Convert(c, StyleByCharQuery.SubscriptConversionTable) : c).ToArray());

        static char Convert(char c, Dictionary<char, char> table)
            => table.TryGetValue(Utility.ToHyphenMinus(c.ToString())[0], out char converted) ? converted : c;

        const int MaxWarnings = 5;

        /// <summary>One line for each different ion.</summary>
        public static IEnumerable<string> Describe(IEnumerable<AmbiguousIon> ions)
        {
            var different = ions.GroupBy(n => n.Formula).Select(n => n.First()).ToList();
            foreach (var ion in different.Take(MaxWarnings))
                yield return ion.Dash != null
                    ? string.Format(CommonResourceManager.TextWarningDash, ion.Formula, ion.Dash)
                    : string.Format(CommonResourceManager.TextWarningIon, ion.Formula, ion.Read, ion.Other);
            if (different.Count > MaxWarnings)
                yield return string.Format(CommonResourceManager.TextWarningMore, different.Count - MaxWarnings);
        }
    }
}
