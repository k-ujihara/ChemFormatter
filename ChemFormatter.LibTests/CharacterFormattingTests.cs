using Microsoft.VisualStudio.TestTools.UnitTesting;
using System;
using System.Collections.Generic;
using System.Linq;

namespace ChemFormatter.Tests
{
    [TestClass()]
    public class CharacterFormattingTests
    {
        [TestMethod()]
        public void UsesCharacters()
        {
            Assert.AreEqual("CH₃OH, HC≡CH", CharacterFormatting.Format("CH3OH, HC#CH", ChemFormulaQuery.MakeCommand));
            Assert.AreEqual("SO₄²⁻", CharacterFormatting.Format("SO42-", IonFormulaQuery.MakeCommand));
            Assert.AreEqual("ᴅʟ-Ala", CharacterFormatting.Format("DL-Ala", ChemNameQuery.MakeCommand));
            Assert.AreEqual("[α]D²⁰ +25.5", CharacterFormatting.Format("[a]D20 +25.5", AlphaDQuery.MakeCommand));
        }

        [TestMethod()]
        public void MissingCharactersAreFormatted()
        {
            var commands = Commands("[a]D20 +25.5", AlphaDQuery.MakeCommand);
            Assert.AreEqual(3, commands.OfType<SubscriptCommand>().Single().Start);
            Assert.IsFalse(commands.OfType<SuperscriptCommand>().Any());
            Assert.AreEqual(2, commands.OfType<CharacterCommand>().Count());
        }

        [TestMethod()]
        public void ItalicStaysAsFormatting()
        {
            Assert.IsTrue(Commands("t-BuOH", ChemFormulaQuery.MakeCommand).Single() is ItalicCommand);
        }

        [TestMethod()]
        public void FormattedTextNeedsNoChange()
        {
            Assert.AreEqual(0, Commands("CH₃OH", ChemFormulaQuery.MakeCommand).Length);
            Assert.AreEqual(0, Commands("SO₄²⁻", IonFormulaQuery.MakeCommand).Length);
        }

        [TestMethod()]
        public void SubDigitsCycle()
        {
            var text = "R1-3";
            foreach (var expected in new[] { "R₁₋₃", "R¹⁻³", "R1-3" })
            {
                text = CharacterFormatting.Format(text, RDigitQuery.MakeCommand);
                Assert.AreEqual(expected, text);
            }
        }

        static PCommand[] Commands(string text, Func<string, IEnumerable<PCommand>> makeCommand)
            => CharacterFormatting.WithCharacters(makeCommand)(text).ToArray();
    }
}
