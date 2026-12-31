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
            var commands = StyleByCharQuery.MakeCommand(text).ToArray();
            Assert.AreEqual(count, commands.Length);
            Assert.IsTrue(commands.All(n => n is UnstyleByCharCommand));
        }

        [TestMethod()]
        public void ConvertsSmallCapitals()
        {
            Assert.IsTrue(StyleByCharQuery.MakeCommand("d").Single() is StyleByCharCommand);
        }
    }
}
