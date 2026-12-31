using Microsoft.VisualStudio.TestTools.UnitTesting;
using System.Linq;

namespace ChemFormatter.Tests
{
    [TestClass()]
    public class ChemNameQueryTests
    {
        [TestMethod()]
        public void MakeCommandTest()
        {
            Assert.AreEqual(0, ChemNameQuery.MakeCommand("(II)").Count());
        }

        [TestMethod()]
        [DataRow("t-butyl", 1)]
        [DataRow("t\u2010butyl", 1)]
        [DataRow("t\u2013butyl", 1)]
        [DataRow("t\u2212butyl", 0)]
        public void HyphensAfterPrefix(string text, int count)
        {
            Assert.AreEqual(count, ChemNameQuery.MakeCommand(Utility.Normalize(text)).Count());
        }
    }
}
