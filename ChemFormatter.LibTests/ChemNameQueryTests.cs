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
        [DataRow("t\u2013butyl", 0)]
        [DataRow("L-Ala", 1)]
        [DataRow("cis-trans isomers", 2)]
        [DataRow("cis\u2010trans isomers", 2)]
        [DataRow("cis\u2013trans isomers", 2)]
        [DataRow("trans-cis-isomer", 2)]
        [DataRow("syn\u2013anti", 2)]
        [DataRow("endo-exo", 2)]
        [DataRow("cis\u2212trans", 0)]
        [DataRow("cis\u2013anti", 0)]
        [DataRow("cis\u2013transition", 0)]
        [DataRow("L\u2013L", 0)]
        [DataRow("8 d\u2013f", 0)]
        [DataRow("t\u2212butyl", 0)]
        public void HyphensAfterPrefix(string text, int count)
        {
            Assert.AreEqual(count, ChemNameQuery.MakeCommand(Utility.Normalize(text)).Count());
        }
    }
}
