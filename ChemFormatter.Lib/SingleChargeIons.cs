// MIT License
// 
// Copyright (c) 2018 Kazuya Ujihara
// 
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
// 
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
// 
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

using System.Linq;
using System.Text.RegularExpressions;

namespace ChemFormatter
{
    /// <summary>
    /// Ions with a single charge whose formula ends with a digit. Without these, the digit would be read as a
    /// part of the charge, as in Fe3+. An entry also applies at the end of a longer formula: CO2 covers CH3CO2-.
    /// For this reason H2 is not listed: FeOH2+ is [FeOH]2+.
    /// The same lists are in ChemFormatter.WebAddIn/src/core/ions.ts. A test of the web add-in checks that they are equal.
    /// </summary>
    static class SingleChargeIons
    {
        static readonly string[] Anions =
        {
            // Oxoanions
            "NO2 NO3 PO2 PO3 H2PO4 H2AsO4 SO2 SO3 HSO4 HSeO3 HSeO4 ClO2 ClO3 ClO4 BrO2 BrO3 BrO4 IO3 IO4 MnO4 TcO4 ReO4 HCrO4 VO3 NbO3 TaO3 BO2 AlO2 AsO2 BiO3",
            // Carbon and organic groups
            "HCO3 CO2 HC2O4 C2H3O2 CHO2 HO2 CH2 CH3 NH2 B(OH)4 Al(OH)4 B(CN)4 Ag(CN)2 Au(CN)2 Cu(CN)2 BPh4 B(C6H5)4 B(C6F5)4",
            // Hydrides and halides
            "BH4 AlH4 BF4 BCl4 BBr4 BI4 AlF4 AlCl4 AlBr4 AlI4 GaCl4 InCl4 FeCl4 AuCl4 AuBr4 PF6 AsF6 SbF6 SbCl6 NbF6 NbCl6 TaF6 TaCl6 PCl6 SnCl3 GeCl3 PbI3 CuCl2 CuBr2 CuI2 AgCl2 AuCl2 HF2 ICl2 ICl4 IBr2 BrF4",
            // Homonuclear
            "N3 Br3 I3 I5 I7",
        };

        static readonly string[] Cations =
        {
            // Ammonium and other onium ions
            "NH2 NH3 NH4 N2H5 PH4 AsH4 NMe2 NMe3 NMe4 NEt2 NEt3 NEt4 NPr4 NBu4 NR3 NR4 PMe4 PEt4 PBu4 PPh4 AsPh4 SMe2 SMe3 OMe2 OMe3 OEt3 N(CH3)4 N(C2H5)4 N(C4H9)4 P(C6H5)4 CH3OH2 C2H5OH2 ROH2",
            // Carbocations
            "CH2 CH3 CH5 CMe3 CHPh2 CPh3",
            // Others
            "NO2 N2 H3 NF4 PCl4 PBr4 Ag(NH3)2 Cu(NH3)2",
        };

        /// <summary>Matches a listed ion that is followed by its sign. The sign is not a part of the match.</summary>
        public static readonly string Pattern = "(?:" + ToPattern(Anions) + @")(?=" + Utility.Minus + ")|(?:" + ToPattern(Cations) + @")(?=\+)";

        static string ToPattern(string[] lines) => string.Join("|", string.Join(" ", lines).Split(' ').Select(Regex.Escape));
    }
}
