using Microsoft.VisualStudio.TestTools.UnitTesting;
using System;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;

namespace ChemFormatter.Tests
{
    [TestClass()]
    public class NMRSpectrumQueryTests
    {
        static void TestLine(Func<string, Match> f, string text, string shift, string integration, string pattern, string couplings, int commentLength)
        {
            var m = f(text);
            Assert.IsTrue(m.Success);
            var info = NMRSpectrumQuery.CreatePeakInfo(m, 0);
            Assert.AreEqual(shift, info.ChemicalShift);
            Assert.AreEqual(integration, info.Integration);
            Assert.AreEqual(pattern, info.Pattern);
            if (couplings == null)
                Assert.IsNull(info.JValues);
            else
                Assert.AreEqual(couplings, string.Join(", ", info.JValues));
            Assert.AreEqual(commentLength, info.CommentRange == null ? 0 : info.CommentRange.Length);
        }

        static void TestTab(string text, string shift, string integration, string pattern, string couplings, int commentLength)
        {
            TestLine(NMRSpectrumQuery.MatchTabSeparatedSpec, text, shift, integration, pattern, couplings, commentLength);
        }

        static void TestList(string text, string shift, string integration, string pattern, string couplings, int commentLength)
        {
            TestLine(NMRSpectrumQuery.MatchNMRSpec, text, shift, integration, pattern, couplings, commentLength);
        }

        [TestMethod()]
        public void MakeCommandTest()
        {
            TestTab("1.23\t\t\t", "1.23", null, null, null, 0);
            TestTab("1.23\t1H\ts", "1.23", "1H", "s", null, 0);
            TestTab("1.23\t1H\ts\t", "1.23", "1H", "s", null, 0);
            TestTab("1.23\t1H\ts\t\t", "1.23", "1H", "s", null, 0);
            // ACS style
            TestTab("1.23", "1.23", null, null, null, 0);
            TestTab("1.23\t1H", "1.23", "1H", null, null, 0);
            TestTab("1.23\ts", "1.23", null, "s", null, 0);
            TestTab("1.23\t1H\ts", "1.23", "1H", "s", null, 0);
            TestTab("1.23\t1H\tbr s", "1.23", "1H", "br s", null, 0);
            TestTab("1.23\t1H\td\t1.3", "1.23", "1H", "d", "1.3", 0);
            TestTab("1.23\t1H\tdd\t4.5, 1.3", "1.23", "1H", "dd", "4.5, 1.3", 0);
            TestTab("1.23\t1H\tdd\t4.5, 1.3\tCH", "1.23", "1H", "dd", "4.5, 1.3", 2);
            TestTab("1.23-1.55\t1H\tm\t\tCH", "1.23-1.55", "1H", "m", null, 2);
            TestTab("1.23\t1H\ts\tCH", "1.23", "1H", "s", null, 2);

            // Science style
            TestTab("1.23\ts\t1H", "1.23", "1H", "s", null, 0);
            TestTab("1.23\tbr s\t1H", "1.23", "1H", "br s", null, 0);
            TestTab("1.23\td\t1.3\t1H", "1.23", "1H", "d", "1.3", 0);
            TestTab("1.23\tdd\t4.5, 1.3\t1H", "1.23", "1H", "dd", "4.5, 1.3", 0);
            TestTab("1.23\tdd\t4.5, 1.3\t1H\tCH", "1.23", "1H", "dd", "4.5, 1.3", 2);
            TestTab("1.23-1.55\tm\t\t1H\tCH", "1.23-1.55", "1H", "m", null, 2);
            TestTab("1.23\ts\t1H\tCH", "1.23", "1H", "s", null, 2);
        }

        [TestMethod()]
        public void MakeRCommandTest()
        {
            TestList("1.00", "1.00", null, null, null, 0);
            TestList("1.00 (comment)", "1.00", null, null, null, 7);
            TestList("1.00 (1H)", "1.00", "1H", null, null, 0);
            TestList("1.00 (1H, s)", "1.00", "1H", "s", null, 0);
            TestList("1.00 (1H, d, J = 1.0)", "1.00", "1H", "d", "1.0", 0);
            TestList("1.00 (1H, d, J = 7.3, 1.0)", "1.00", "1H", "d", "7.3, 1.0", 0);
            TestList("1.00 (1H, d, J = 7.3, 1.0 Hz)", "1.00", "1H", "d", "7.3, 1.0", 0);
            TestList("1.00 (1H, comment)", "1.00", "1H", null, null, 7);
            TestList("1.00 (1H, s, comment)", "1.00", "1H", "s", null, 7);
            TestList("1.00 (1H, d, J = 1.0, comment)", "1.00", "1H", "d", "1.0", 7);
            TestList("1.00 (1H, d, J = 7.3, 1.0, comment)", "1.00", "1H", "d", "7.3, 1.0", 7);
        }

        [TestMethod()]
        public void MakeRCommandTest2()
        {
            TestList("1.00 (s, 1H)", "1.00", "1H", "s", null, 0);
            TestList("1.00 (d, J = 1.0, 1H)", "1.00", "1H", "d", "1.0", 0);
            TestList("1.00 (d, J = 7.3, 1.0, 1H)", "1.00", "1H", "d", "7.3, 1.0", 0);
            TestList("1.00 (d, J = 7.3, 1.0 Hz, 1H)", "1.00", "1H", "d", "7.3, 1.0", 0);
            TestList("1.00 (s, 1H, comment)", "1.00", "1H", "s", null, 7);
            TestList("1.00 (d, J = 1.0, 1H, comment)", "1.00", "1H", "d", "1.0", 7);
            TestList("1.00 (d, J = 7.3, 1.0, 1H, comment)", "1.00", "1H", "d", "7.3, 1.0", 7);
        }

        [TestMethod()]
        public void MinusSignsAndDashes()
        {
            TestList(Utility.Normalize("7.12\u20137.17 (m, 2H)"), "7.12-7.17", "2H", "m", null, 0);
            TestList(Utility.Normalize("\u22120.05 (s, 9H)"), "-0.05", "9H", "s", null, 0);
            Assert.IsFalse(NMRSpectrumQuery.MatchNMRSpec(Utility.Normalize("\u20130.05 (s, 9H)")).Success);
            Assert.IsFalse(NMRSpectrumQuery.MatchNMRSpec(Utility.Normalize("7.12\u22127.17 (m, 2H)")).Success);
        }

        /// <summary>NmrPeaks.tsv has a peak and what is read from it in each line. The web add-in reads the same file in its tests.</summary>
        [TestMethod()]
        public void ReadsPeaksAsInFile()
        {
            var lines = File.ReadAllLines(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "NmrPeaks.tsv"));
            var wrong = lines.Select(n => n.Split(new[] { '\t' }, 2).Select(FormattingTests.Unescape).ToArray()).Where(n => Read(n[0]) != n[1]).Select(n => n[0] + ": " + Read(n[0]));
            Assert.AreEqual("", string.Join("\n", wrong));
        }

        /// <summary>The examples follow a comment that says whether they are read. The web add-in checks them too.</summary>
        [TestMethod()]
        public void ReadsSpectraAsInDocument()
        {
            var kind = "";
            var count = 0;
            foreach (var line in File.ReadAllLines(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "FORMATTING_RULES.md")))
            {
                var comment = Regex.Match(line, "^<!-- nmr: (.+) -->$");
                if (comment.Success)
                    kind = comment.Groups[1].Value;
                else if (line.StartsWith("#", StringComparison.Ordinal))
                    kind = "";
                var example = Regex.Match(line, @"^\| `(.+?)` \|");
                if (kind == "" || !example.Success)
                    continue;
                var text = example.Groups[1].Value;
                Assert.AreEqual(kind == "read", new NMRSpectrumQuery().MakeTabCommandFromSpec(Utility.Normalize(text)) != null, text);
                count++;
            }
            Assert.IsTrue(count > 20);
        }

        [TestMethod()]
        public void CopiesCouplingConstantsWithNames()
        {
            foreach (var text in new[] { "1.2 (1H, s), 1.9 (3H, d, J1,2 = 7.3 Hz, CH)", "1.2\t1H\ts\t\t\r1.9\t3H\td\tJ1,2 = 7.3 Hz\tCH" })
            {
                var copied = new NMRSpectrumQuery().MakeCommand(text).OfType<CopyAndPasteCommand>().Select(n => text.Substring(n.Start, n.Length));
                CollectionAssert.AreEqual(new[] { "J1,2 = 7.3 Hz", "CH" }, copied.ToArray());
            }
        }

        [TestMethod()]
        public void FormatsCouplingConstantsWithNames()
        {
            foreach (var text in new[] { "7.6 (1H, dd, J1 = J2 = 7.7 Hz), 7.3 (1H, dt, 3J6,7 = 3.5 Hz, J < 1.0 Hz, CH)", "7.6\t1H\tdd\tJ1 = J2 = 7.7 Hz\t\r7.3\t1H\tdt\t3J6,7 = 3.5 Hz, J < 1.0 Hz\tCH" })
            {
                string formats(NMRFormat format) => string.Join(" ", new NMRSpectrumQuery { Format = format }.MakeCommand(text).OfType<CopyAndPasteCommand>()
                    .SelectMany(n => n.Formats.Select(i => (i is ItalicCommand ? "i:" : i is SubscriptCommand ? "sub:" : "sup:") + text.Substring(n.Start + i.Start, i.Length))));
                Assert.AreEqual("i:J1 i:J2 sup:3 i:J sub:6,7 i:J", formats(NMRFormat.IPJC));
                Assert.AreEqual("i:J1 i:J2 sup:3 i:J sub:6,7 i:J", formats(NMRFormat.PJIC));
                Assert.AreEqual("sup:3 sub:6,7", formats(NMRFormat.PlainIPJC));
                Assert.AreEqual("sup:3 sub:6,7", formats(NMRFormat.PlainPJIC));
            }
        }

        /// <summary>The web add-in has the same examples in its tests.</summary>
        [TestMethod()]
        [DataRow("Jtrans = 16.1 Hz", "i:J sub:trans")]
        [DataRow("3J3,1\u2032 = 6.8, 3J3,4 = 3.1 Hz", "sup:3 i:J sub:3,1\u2032 sup:3 i:J sub:3,4")]
        [DataRow("3 J 1,2=3 J 1',2'=8.1 Hz", "sup:3 i:J sub:1,2 sup:3 i:J sub:1',2'")]
        [DataRow("3J = 7.9 Hz", "sup:3 i:J")]
        [DataRow("1JC\u2013F = 245.1 Hz", "sup:1 i:J sub:C\u2013F")]
        [DataRow("1J(C,F) = 245.1 Hz", "sup:1 i:J")]
        [DataRow("J22a, 22b = 9.0 Hz", "i:J sub:22a, 22b")]
        public void FormatsPartsOfNames(string label, string expected)
        {
            var text = "6.9 (1H, d, " + label + ", CH)";
            var copy = new NMRSpectrumQuery().MakeCommand(text).OfType<CopyAndPasteCommand>().First();
            Assert.AreEqual(expected, string.Join(" ", copy.Formats.Select(i => (i is ItalicCommand ? "i:" : i is SubscriptCommand ? "sub:" : "sup:") + text.Substring(copy.Start + i.Start, i.Length))));
        }

        static string Read(string peak)
        {
            var text = Utility.Normalize(peak);
            var match = text.Contains("\t") ? NMRSpectrumQuery.MatchTabSeparatedSpec(text) : NMRSpectrumQuery.MatchNMRSpec(text);
            if (!match.Success)
                return "not read";
            var info = NMRSpectrumQuery.CreatePeakInfo(match, 0);
            return string.Join("\t", info.ChemicalShift, info.Integration, info.Pattern, info.LabeledJRange != null ? text.Substring(info.LabeledJRange.Start, info.LabeledJRange.Length) : info.JValues == null ? "" : string.Join(", ", info.JValues),
                info.CommentRange == null ? "" : text.Substring(info.CommentRange.Start, info.CommentRange.Length));
        }

        [TestMethod()]
        public void MakeCommandsTest()
        {
            var o = new NMRSpectrumQuery();
            var cmds = o.MakeCommand("1.45 (s, 1H), 1.55 (d, J = 1.3 Hz, 3H), 1.95 (dd, J = 7.3, 2.3 Hz, 1.4H, CH3), 2.2-3.2 (m, 15H)");
            Assert.AreNotEqual(0, cmds.Count());
        }
    }
}
