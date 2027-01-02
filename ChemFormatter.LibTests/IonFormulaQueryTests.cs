using Microsoft.VisualStudio.TestTools.UnitTesting;
using System.Linq;
using System.Text.RegularExpressions;

namespace ChemFormatter.Tests
{
    [TestClass()]
    public class IonFormulaQueryTests
    {
        [TestMethod()]
        [DataRow("NO3-", "NO<sub>3</sub><sup>-</sup>")]
        [DataRow("NH4+", "NH<sub>4</sub><sup>+</sup>")]
        [DataRow("HCO3-", "HCO<sub>3</sub><sup>-</sup>")]
        [DataRow("MnO4-", "MnO<sub>4</sub><sup>-</sup>")]
        [DataRow("HSO4-", "HSO<sub>4</sub><sup>-</sup>")]
        [DataRow("H2PO4-", "H<sub>2</sub>PO<sub>4</sub><sup>-</sup>")]
        [DataRow("ClO4-", "ClO<sub>4</sub><sup>-</sup>")]
        [DataRow("BF4-", "BF<sub>4</sub><sup>-</sup>")]
        [DataRow("PF6-", "PF<sub>6</sub><sup>-</sup>")]
        [DataRow("I3-", "I<sub>3</sub><sup>-</sup>")]
        [DataRow("N3-", "N<sub>3</sub><sup>-</sup>")]
        [DataRow("CH3CO2-", "CH<sub>3</sub>CO<sub>2</sub><sup>-</sup>")]
        [DataRow("CF3SO3-", "CF<sub>3</sub>SO<sub>3</sub><sup>-</sup>")]
        [DataRow("CH3NH3+", "CH<sub>3</sub>NH<sub>3</sub><sup>+</sup>")]
        [DataRow("NBu4+", "NBu<sub>4</sub><sup>+</sup>")]
        [DataRow("Ag(NH3)2+", "Ag(NH<sub>3</sub>)<sub>2</sub><sup>+</sup>")]
        [DataRow("B(OH)4-", "B(OH)<sub>4</sub><sup>-</sup>")]
        [DataRow("NH4+ + NO3- → NH4NO3", "NH<sub>4</sub><sup>+</sup> + NO<sub>3</sub><sup>-</sup> → NH<sub>4</sub>NO<sub>3</sub>")]
        [DataRow("Fe3+", "Fe<sup>3+</sup>")]
        [DataRow("Co2+", "Co<sup>2+</sup>")]
        [DataRow("O2-", "O<sup>2-</sup>")]
        [DataRow("SO42-", "SO<sub>4</sub><sup>2-</sup>")]
        [DataRow("CO32-", "CO<sub>3</sub><sup>2-</sup>")]
        [DataRow("SO32-", "SO<sub>3</sub><sup>2-</sup>")]
        [DataRow("PO43-", "PO<sub>4</sub><sup>3-</sup>")]
        [DataRow("HPO42-", "HPO<sub>4</sub><sup>2-</sup>")]
        [DataRow("MnO42-", "MnO<sub>4</sub><sup>2-</sup>")]
        [DataRow("Cr2O72-", "Cr<sub>2</sub>O<sub>7</sub><sup>2-</sup>")]
        [DataRow("Hg22+", "Hg<sub>2</sub><sup>2+</sup>")]
        [DataRow("H3O+", "H<sub>3</sub>O<sup>+</sup>")]
        [DataRow("[Fe(CN)6]3-", "[Fe(CN)<sub>6</sub>]<sup>3-</sup>")]
        [DataRow("VO2+", "VO<sup>2+</sup>")]
        [DataRow("FeCl2+", "FeCl<sub>2</sub><sup>+</sup>")]
        public void DigitBeforeSign(string text, string expected)
        {
            Assert.AreEqual(expected, Render(text));
        }

        [TestMethod()]
        [DataRow("[M-H]-", "[M-H]<sup>-</sup>")]
        [DataRow("[M+H]+", "[M+H]<sup>+</sup>")]
        [DataRow("[M + H]+", "[M + H]<sup>+</sup>")]
        [DataRow("[2M+Na]+", "[2M+Na]<sup>+</sup>")]
        [DataRow("[M+2H]2+", "[M+2H]<sup>2+</sup>")]
        [DataRow("[M-tBu+H]+", "[M-tBu+H]<sup>+</sup>")]
        [DataRow("[M+H-H2O]+", "[M+H-H<sub>2</sub>O]<sup>+</sup>")]
        [DataRow("[Ir(tBu3-terpy)(CO)]+", "[Ir(tBu<sub>3</sub>-terpy)(CO)]<sup>+</sup>")]
        [DataRow("[M-H]- and [M+Cl]-", "[M-H]<sup>-</sup> and [M+Cl]<sup>-</sup>")]
        [DataRow("[Na+]", "[Na<sup>+</sup>]")]
        [DataRow("[NH4+ Cl-]", "[NH<sub>4</sub><sup>+</sup> Cl<sup>-</sup>]")]
        [DataRow("Na+ [BF4]-", "Na<sup>+</sup> [BF<sub>4</sub>]<sup>-</sup>")]
        public void SignInBrackets(string text, string expected)
        {
            Assert.AreEqual(expected, Render(text));
        }

        [TestMethod()]
        [DataRow("C20H22+", "C<sub>20</sub>H<sub>22</sub><sup>+</sup>")]
        [DataRow("C10H22+", "C<sub>10</sub>H<sub>22</sub><sup>+</sup>")]
        [DataRow("C10H22\u2212", "C<sub>10</sub>H<sub>22</sub><sup>\u2212</sup>")]
        [DataRow("C2H42+", "C<sub>2</sub>H<sub>4</sub><sup>2+</sup>")]
        [DataRow("C6H62+", "C<sub>6</sub>H<sub>6</sub><sup>2+</sup>")]
        [DataRow("C12H82+", "C<sub>12</sub>H<sub>8</sub><sup>2+</sup>")]
        [DataRow("C8H82-", "C<sub>8</sub>H<sub>8</sub><sup>2-</sup>")]
        [DataRow("C14H102+", "C<sub>14</sub>H<sub>10</sub><sup>2+</sup>")]
        [DataRow("XeF3+", "XeF<sub>3</sub><sup>+</sup>")]
        [DataRow("XeF5+", "XeF<sub>5</sub><sup>+</sup>")]
        [DataRow("ClF2+", "ClF<sub>2</sub><sup>+</sup>")]
        [DataRow("ClF4+", "ClF<sub>4</sub><sup>+</sup>")]
        [DataRow("BrF2+", "BrF<sub>2</sub><sup>+</sup>")]
        [DataRow("BrF4+", "BrF<sub>4</sub><sup>+</sup>")]
        [DataRow("IF4+", "IF<sub>4</sub><sup>+</sup>")]
        [DataRow("IF6+", "IF<sub>6</sub><sup>+</sup>")]
        [DataRow("SF3+", "SF<sub>3</sub><sup>+</sup>")]
        [DataRow("CrCl2+", "CrCl<sub>2</sub><sup>+</sup>")]
        [DataRow("N(CN)2-", "N(CN)<sub>2</sub><sup>-</sup>")]
        [DataRow("NTf2-", "NTf<sub>2</sub><sup>-</sup>")]
        [DataRow("CF3BF3-", "CF<sub>3</sub>BF<sub>3</sub><sup>-</sup>")]
        [DataRow("Sb3F16-", "Sb<sub>3</sub>F<sub>16</sub><sup>-</sup>")]
        [DataRow("CB11H12-", "CB<sub>11</sub>H<sub>12</sub><sup>-</sup>")]
        [DataRow("Al(OC(CF3)3)4-", "Al(OC(CF<sub>3</sub>)<sub>3</sub>)<sub>4</sub><sup>-</sup>")]
        [DataRow("Mn(CO)5-", "Mn(CO)<sub>5</sub><sup>-</sup>")]
        [DataRow("CH3PPh3+", "CH<sub>3</sub>PPh<sub>3</sub><sup>+</sup>")]
        [DataRow("H3F2+", "H<sub>3</sub>F<sub>2</sub><sup>+</sup>")]
        [DataRow("CH3C(OH)2+", "CH<sub>3</sub>C(OH)<sub>2</sub><sup>+</sup>")]
        [DataRow("FeCp2+", "FeCp<sub>2</sub><sup>+</sup>")]
        [DataRow("Fe(OH)2+", "Fe(OH)<sub>2</sub><sup>+</sup>")]
        [DataRow("VO2+", "VO<sup>2+</sup>")]
        [DataRow("CrCl3+", "CrCl<sub>3</sub><sup>+</sup>")]
        [DataRow("C17H17N2O3+", "C<sub>17</sub>H<sub>17</sub>N<sub>2</sub>O<sub>3</sub><sup>+</sup>")]
        [DataRow("C24H26ClNaNO7+", "C<sub>24</sub>H<sub>26</sub>ClNaNO<sub>7</sub><sup>+</sup>")]
        [DataRow("C10H15+", "C<sub>10</sub>H<sub>15</sub><sup>+</sup>")]
        [DataRow("C10H12+", "C<sub>10</sub>H<sub>12</sub><sup>+</sup>")]
        [DataRow("C20H25O12-", "C<sub>20</sub>H<sub>25</sub>O<sub>12</sub><sup>-</sup>")]
        [DataRow("CHO2-", "CHO<sub>2</sub><sup>-</sup>")]
        [DataRow("C2H3O2-", "C<sub>2</sub>H<sub>3</sub>O<sub>2</sub><sup>-</sup>")]
        [DataRow("C8H8Br2+", "C<sub>8</sub>H<sub>8</sub>Br<sub>2</sub><sup>+</sup>")]
        [DataRow("C21H22N2O2Na+", "C<sub>21</sub>H<sub>22</sub>N<sub>2</sub>O<sub>2</sub>Na<sup>+</sup>")]
        [DataRow("C4H4O62-", "C<sub>4</sub>H<sub>4</sub>O<sub>6</sub><sup>2-</sup>")]
        [DataRow("C6H5O73-", "C<sub>6</sub>H<sub>5</sub>O<sub>7</sub><sup>3-</sup>")]
        [DataRow("C10H12N2O82-", "C<sub>10</sub>H<sub>12</sub>N<sub>2</sub>O<sub>8</sub><sup>2-</sup>")]
        [DataRow("C10H10Fe2+", "C<sub>10</sub>H<sub>10</sub>Fe<sup>2+</sup>")]
        [DataRow("C30H24N6Ru2+", "C<sub>30</sub>H<sub>24</sub>N<sub>6</sub>Ru<sup>2+</sup>")]
        [DataRow("Fe(C5H5)2+", "Fe(C<sub>5</sub>H<sub>5</sub>)<sub>2</sub><sup>+</sup>")]
        [DataRow("Mn(C5H5)2+", "Mn(C<sub>5</sub>H<sub>5</sub>)<sub>2</sub><sup>+</sup>")]
        [DataRow("Co2+", "Co<sup>2+</sup>")]
        [DataRow("Cd2+", "Cd<sup>2+</sup>")]
        [DataRow("Cr3+", "Cr<sup>3+</sup>")]
        [DataRow("Ce4+", "Ce<sup>4+</sup>")]
        [DataRow("HRMS calcd for C17H17N2O3+ 297.1", "HRMS calcd for C<sub>17</sub>H<sub>17</sub>N<sub>2</sub>O<sub>3</sub><sup>+</sup> 297.1")]
        public void MolecularIons(string text, string expected)
        {
            Assert.AreEqual(expected, Render(text));
        }

        [TestMethod()]
        [DataRow("NO3\u2212", "NO<sub>3</sub><sup>\u2212</sup>")]
        [DataRow("SO42\u2212", "SO<sub>4</sub><sup>2\u2212</sup>")]
        [DataRow("[M \u2212 H]\u2212", "[M \u2212 H]<sup>\u2212</sup>")]
        [DataRow("[M\u2212H]\u2212", "[M\u2212H]<sup>\u2212</sup>")]
        [DataRow("NO3\u2013", "NO<sub>3</sub>\u2013")]
        [DataRow("Cl\u2013", "Cl\u2013")]
        [DataRow("Cl\u2010", "Cl\u2010")]
        [DataRow("R1\u20133", "R<sub>1\u20133</sub>")]
        public void MinusSignsAndDashes(string text, string expected)
        {
            Assert.AreEqual(expected, Render(text));
        }

        /// <summary>Later commands override earlier ones, as in the applications.</summary>
        static string Render(string text)
        {
            var tags = new string[text.Length];
            foreach (var command in IonFormulaQuery.MakeCommand(Utility.Normalize(text)).OfType<RangeCommand>())
                for (int i = command.Start; i < command.Start + command.Length; i++)
                    tags[i] = command is SubscriptCommand ? "sub" : command is SuperscriptCommand ? "sup" : null;
            var html = string.Concat(text.Select((c, i) => tags[i] == null ? c.ToString() : $"<{tags[i]}>{c}</{tags[i]}>"));
            return Regex.Replace(html, @"</(\w+)><\1>", "");
        }
    }
}
