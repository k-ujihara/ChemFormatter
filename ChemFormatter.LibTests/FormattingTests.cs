using Microsoft.VisualStudio.TestTools.UnitTesting;
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;

namespace ChemFormatter.Tests
{
    /// <summary>
    /// Formatting.tsv has a feature, a text, and the correct result in each line. The web add-in reads the same file in its tests,
    /// so both versions give the same results. Dashes, hyphens, and minus signs other than - are written as \u2212 and so on.
    /// </summary>
    [TestClass()]
    public class FormattingTests
    {
        static readonly Dictionary<string, Func<string, IEnumerable<PCommand>>> Features = new Dictionary<string, Func<string, IEnumerable<PCommand>>>
        {
            { "chemFormula", ChemFormulaQuery.MakeCommand },
            { "ionFormula", IonFormulaQuery.MakeCommand },
            { "chemFormulaWithoutIsotopes", text => ChemFormulaQuery.MakeCommand(text, true) },
            { "ionFormulaWithoutIsotopes", text => IonFormulaQuery.MakeCommand(text, true) },
            { "chemName", ChemNameQuery.MakeCommand },
            { "citation", JournalReferenceQuery.MakeCommand },
            { "opticalRotation", AlphaDQuery.MakeCommand },
        };

        [TestMethod()]
        public void FormatsAsInFile()
        {
            var lines = File.ReadAllLines(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Formatting.tsv"));
            var cases = lines.Select(n => Unescape(n).Split('\t')).ToArray();
            CollectionAssert.AreEquivalent(Features.Keys, cases.Select(n => n[0]).Distinct().ToArray());
            var wrong = cases.Where(n => Render(n[0], n[1]) != n[2]).Select(n => n[0] + " " + Render(n[0], n[1]));
            Assert.AreEqual("", string.Join("\n", wrong));
        }

        internal static string Unescape(string text)
            => Regex.Replace(text, @"\\u([0-9a-f]{4})", n => ((char)Convert.ToInt32(n.Groups[1].Value, 16)).ToString());

        /// <summary>Later commands override earlier ones, as in the applications.</summary>
        static string Render(string feature, string text)
        {
            var chars = text.ToCharArray();
            var tags = new string[text.Length];
            var scripts = new string[text.Length];
            foreach (var command in Features[feature](Utility.Normalize(text)).OfType<RangeCommand>())
                for (int i = command.Start; i < command.Start + command.Length; i++)
                    if (command is ReplaceStringCommand replace)
                        chars[i] = replace.Replacement[i - command.Start];
                    else if (command is SubscriptCommand || command is SuperscriptCommand)
                        scripts[i] = TagOf(command);
                    else
                        tags[i] = TagOf(command);
            // A character can have both, as x in O7-x.
            string Wrap(string s, string tag) => tag == null ? s : $"<{tag}>{s}</{tag}>";
            var html = string.Concat(chars.Select((c, i) => Wrap(Wrap(c.ToString(), tags[i]), scripts[i])));
            return Regex.Replace(Regex.Replace(html, @"</(su[bp])><\1>", ""), @"</(\w+)><\1>", "");
        }

        static string TagOf(RangeCommand command)
        {
            switch (command)
            {
                case SubscriptCommand _: return "sub";
                case SuperscriptCommand _: return "sup";
                case ItalicCommand _: return "i";
                case BoldCommand _: return "b";
                case SmallCapitalCommand _: return "small";
                default: throw new NotSupportedException(command.GetType().Name);
            }
        }
    }
}
