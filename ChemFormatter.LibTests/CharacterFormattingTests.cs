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

        [TestMethod()]
        public void CharactersCanHaveTwoChars()
        {
            // Superscripts for q and ω, and the rest in italics
            PCommand[] make(string text) => new PCommand[] { new SuperscriptCommand(1, 1), new ItalicCommand(2, 1), new SuperscriptCommand(3, 1), new ItalicCommand(4, 1) };
            Assert.AreEqual("a𐞥b𝿴c", CharacterFormatting.Format("aqbωc", make, true));
            // Without the setting, they stay formatted and are not read.
            Assert.AreEqual("aqbωc", CharacterFormatting.Format("aqbωc", make));
            Assert.AreEqual("1+1,2+1,3+1,4+1", Positions(CharacterFormatting.WithCharacters(make, false)("aqbωc").ToArray()));
            // The last ones are from the end, so the positions stay valid.
            Assert.AreEqual("2+1,4+1,3+1,1+1", Positions(CharacterFormatting.WithCharacters(make, true)("aqbωc").ToArray()));
            // Formatted again, the positions are those in the text with longer characters.
            Assert.AreEqual("3+1,6+1", Positions(CharacterFormatting.WithCharacters(make, true)("a𐞥b𝿴c").ToArray()));
            // Other characters with two chars, such as emoji, are left alone.
            Assert.AreEqual("😀CH₃", CharacterFormatting.Format("😀CH3", ChemFormulaQuery.MakeCommand));
            // From two chars to one
            Assert.AreEqual("aq", CharacterFormatting.Format("a𐞥", n => new PCommand[] { new ChangeScriptCommand(1, 1) }, true));
        }

        static string Positions(PCommand[] commands) => string.Join(",", commands.Cast<RangeCommand>().Select(n => n.Start + "+" + n.Length));

        static PCommand[] Commands(string text, Func<string, IEnumerable<PCommand>> makeCommand)
            => CharacterFormatting.WithCharacters(makeCommand, false)(text).ToArray();
    }
}
