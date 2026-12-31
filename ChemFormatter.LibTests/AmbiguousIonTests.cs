using Microsoft.VisualStudio.TestTools.UnitTesting;
using System.Globalization;
using System.Linq;

namespace ChemFormatter.Tests
{
    [TestClass()]
    public class AmbiguousIonTests
    {
        // The same cases are in ChemFormatter.WebAddIn/tests/ambiguity.test.ts.
        [TestMethod()]
        [DataRow("N3-", "N₃⁻ or N³⁻")]
        [DataRow("O2-", "O²⁻ or O₂⁻")]
        [DataRow("O2+", "O²⁺ or O₂⁺")]
        [DataRow("C20H22+", "C₂₀H₂²⁺ or C₂₀H₂₂⁺")]
        [DataRow("XeF5+", "XeF⁵⁺ or XeF₅⁺")]
        [DataRow("VO2+", "VO²⁺ or VO₂⁺")]
        [DataRow("UO2\u2212", "UO²⁻ or UO₂⁻")]
        [DataRow("NaN3, N3- and O2-.", "N₃⁻ or N³⁻, O²⁻ or O₂⁻")]
        [DataRow("BF4\u2013", "BF₄\u2013 or BF₄⁻")]
        [DataRow("OTf\u2013, Cl\u2010", "OTf\u2013 or OTf⁻, Cl\u2010 or Cl⁻")]
        [DataRow("SO42\u2013", "SO₄₂\u2013 or SO₄²⁻")]
        [DataRow("[M \u2212 H]\u2013", "[M \u2212 H]\u2013 or [M \u2212 H]⁻")]
        [DataRow("[Fe(CN)6]3\u2013", "[Fe(CN)₆]₃\u2013 or [Fe(CN)₆]³⁻")]
        public void FindsAmbiguousIons(string text, string expected) => Assert.AreEqual(expected, Show(text));

        [TestMethod()]
        public void DoesNotWarnAboutOtherText()
        {
            foreach (var text in new[]
            {
                "CH2\u2013CH3", "C\u2013H", "t\u2010Bu", "4567\u20134569", "2.1\u20132.3 (m, 2H)", "Smith\u2013", "\u2013", "Fe3+", "Ca2+", "S2-", "SO42-", "PO43-",
                "C4H4O62-", "C6H62+", "NO3-", "NH4+", "I3-", "PF6-", "CH3CO2-", "Cl-", "H3O+", "C17H17N2O3+", "C10H12+", "C12H8N2+", "[Fe(CN)6]3-",
                "[M+2H]2+", "CH3-CH2-CH3", "C2-C3", "H2-D2", "N3-methyl", "sp3-hybridized", "", "C99999999999H22+",
            })
                Assert.AreEqual("", Show(text), text);
        }

        [TestMethod()]
        public void CollectsOnlyWhenEnabled()
        {
            foreach (var enabled in new[] { true, false })
            {
                var warnings = new IonFormulaWarnings(enabled);
                Assert.AreEqual(IonFormulaQuery.MakeCommand("N3- N3-").Count(), warnings.MakeCommand("N3- N3-").Count());
                warnings.MakeCommand("Fe3+");
                Assert.AreEqual(enabled ? 1 : 0, warnings.Message.Split('\n').Count(n => n != ""));
            }
        }

        [TestMethod()]
        public void DescribesNotTooMany()
        {
            var keep = CommonResourceManager.Culture;
            try
            {
                CommonResourceManager.Culture = new CultureInfo("en");
                var lines = AmbiguousIon.Describe(AmbiguousIon.Find("N3- O2- O2+ VO2+ UO2+ XeF5+ TiO2+")).ToArray();
                Assert.AreEqual(6, lines.Length);
                Assert.AreEqual("N3- was read as N₃⁻. It could also be N³⁻.", lines[0]);
                Assert.AreEqual("Ambiguous ions not shown: 2.", lines[5]);
            }
            finally
            {
                CommonResourceManager.Culture = keep;
            }
        }

        static string Show(string text)
            => string.Join(", ", AmbiguousIon.Find(Utility.Normalize(text)).Select(n => $"{n.Read} or {n.Other}"));
    }
}
