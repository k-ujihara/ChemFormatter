using Microsoft.VisualStudio.TestTools.UnitTesting;
using System.Linq;

namespace ChemFormatter.Tests
{
    [TestClass()]
    public class StyleByCharQueryTests
    {
        [TestMethod()]
        public void SmallCapitals()
        {
            Assert.AreEqual("ᴅʟ", StyleByCharQuery.ToSmallCapitals("DL"));
            Assert.AreEqual("ʟxꜰꞯ", StyleByCharQuery.ToSmallCapitals("lxFq"));
            Assert.AreEqual('L', StyleByCharQuery.SmallCapitalRevTable['ʟ']);
        }

        [TestMethod()]
        [DataRow("ʟ-Ala", 1)]
        [DataRow("ᴅʟ-Ala", 2)]
        [DataRow("CHCl₃", 1)]
        public void ConvertsBack(string text, int count)
        {
            var commands = StyleByCharQuery.MakeCommand(text, false).ToArray();
            Assert.AreEqual(count, commands.Length);
            Assert.IsTrue(commands.All(n => n is UnstyleByCharCommand));
        }

        [TestMethod()]
        public void MathCharacters()
        {
            Assert.AreEqual("𝐴𝑍𝑎𝑧ℎ𝛢𝛺𝛼𝜔", ToMath("AZazhΑΩαω", false, true));
            Assert.AreEqual("𝐀𝐙𝐚𝐳𝐡𝚨𝛀𝛂𝛚𝟎𝟗", ToMath("AZazhΑΩαω09", true, false));
            Assert.AreEqual("𝑨𝒁𝒂𝒛𝒉𝜜𝜴𝜶𝝎", ToMath("AZazhΑΩαω", true, true));
            Assert.AreEqual("𝘈𝘡𝘢𝘻𝘩𝛢𝛺𝛼𝜔", ToMath("AZazhΑΩαω", false, true, true));
            Assert.AreEqual("𝗔𝗭𝗮𝘇𝗵𝝖𝝮𝝰𝞈𝟬𝟵", ToMath("AZazhΑΩαω09", true, false, true));
            Assert.AreEqual("𝘼𝙕𝙖𝙯𝙝𝞐𝞨𝞪𝟂", ToMath("AZazhΑΩαω", true, true, true));
            Assert.AreEqual(577, StyleByCharQuery.MathRevTable.Count);
            Assert.AreEqual('t', StyleByCharQuery.MathRevTable["𝑡"].Plain);
            // The italic formatting stays, because there is only a bold digit.
            Assert.IsTrue(StyleByCharQuery.TryGetMathCharacter('1', true, true, false, out var digit) && digit.Text == "𝟏" && !digit.Italic);
            Assert.IsFalse(StyleByCharQuery.TryGetMathCharacter('1', false, true, false, out _));
            Assert.IsFalse(StyleByCharQuery.TryGetMathCharacter('a', false, false, false, out _));
        }

        static string ToMath(string text, bool bold, bool italic, bool sansSerif = false)
            => string.Concat(text.Select(n => StyleByCharQuery.TryGetMathCharacter(n, bold, italic, sansSerif, out var math) ? math.Text : "?"));

        [TestMethod()]
        public void CommandsAreFromTheEnd()
        {
            Assert.AreEqual("7+2,5+1,0+2", Positions("𝑡-Bu₃ 𝑁😀", true));
            Assert.AreEqual("5+1", Positions("𝑡-Bu₃ 𝑁😀", false));
        }

        static string Positions(string text, bool withBoldItalic)
            => string.Join(",", StyleByCharQuery.MakeCommand(text, withBoldItalic).Cast<UnstyleByCharCommand>().Select(n => n.Start + "+" + n.Length));

        [TestMethod()]
        public void ItalicsAreOnlyConvertedWithTheSetting()
        {
            Assert.IsTrue(((StyleByCharCommand)StyleByCharQuery.MakeCommand("t", true).Single()).WithBoldItalic);
            Assert.IsFalse(((StyleByCharCommand)StyleByCharQuery.MakeCommand("t", false).Single()).WithBoldItalic);
            Assert.AreEqual(0, StyleByCharQuery.MakeCommand("Ω", false).Count());
        }

        [TestMethod()]
        public void ConvertsSmallCapitals()
        {
            Assert.IsTrue(StyleByCharQuery.MakeCommand("d", false).Single() is StyleByCharCommand);
        }
    }
}
