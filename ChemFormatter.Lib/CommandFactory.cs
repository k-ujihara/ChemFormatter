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

using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;

namespace ChemFormatter
{
    public static class CommandFactory
    {
        static readonly Regex ReRDigit = new Regex(@"[A-Za-z](?<subdigit>\d+(" + Utility.Range + @"\d+)?)", RegexOptions.Compiled);
        // After CnHm, a number after a hyphen is a position, not the end of a range, as in C6H3-3,5-(CF3)2.
        static Regex ReSubscript { get; } = new Regex(@"(?:[\)\}\]A-Za-z\u2160-\u2167]|" + DecoratedCp + ")(?<subdigit>(?:" + Decimal + @"|\d+)((?<!C\d*H\d+)" + Utility.Range + "(?:" + Decimal + @"|\d+))?)", RegexOptions.Compiled);
        // 0.7 in La0.7Sr0.3MnO3 is one number, but 4.5 in CuSO4.5H2O is not, because a molecule of a hydrate or the like follows.
        const string Decimal = @"(?:0\.[0-9]+|[0-9]+\.[0-9]+(?!\(?(?:[HD](?![a-z])|C[0-9]*H|CF3|Me|Et|NH3|THF|thf|DMF|dmf|DMSO|dmso|TFA|py)))(?![0-9]|\.[0-9])";
        // Numbers with variables, as in YBa2Cu3O7-x and Li1-xCoO2, general formulas such as CnH2n+2, and repeats such as (CH2)n. The n in [M]n+ is a charge, and (ESI)m/z is not a repeat.
        static Regex ReVariable { get; } = new Regex(@"(?<=[)\]}A-Za-z])(?:(?:0\.[0-9]+|[0-9]+\.[0-9]+(?!\(?(?:[HD](?![a-z])|C[0-9]*H|CF3|Me|Et|NH3|THF|thf|DMF|dmf|DMSO|dmso|TFA|py)))(?![0-9]|\.[0-9])|[0-9]+)(?:(?:\+|[\-\u2010\u2013\u2212])(?:[0-9](?:\.[0-9]+)?)?[xyz\u03b4](?![a-z]))+(?:/[0-9])?"
            + @"|(?<=(?<![A-Za-z])C)[0-9]?[nm](?=[HF][0-9]?[nm])|(?<=(?<![A-Za-z])C[0-9]?[nm][HF])[0-9]?[nm](?:(?:\+|[\-\u2010\u2013\u2212])[0-9]+)?(?![a-z])"
            + @"|(?<=[A-Za-z][0-9]*(?:[)\]}][0-9]*)*[)\]}])[0-9]?[nm](?:(?:\+|[\-\u2010\u2013\u2212])[0-9]+)?(?![a-z0-9]|/z|[ML](?![A-Za-z])|\+|[\-\u2010\u2013\u2212](?![A-Z(\[]))"
            + @"|(?<=[A-Za-z0-9)\]](?:@E@)|[)\]]|[0-9)\]]T)x(?![a-z0-9])|(?<=(?<![A-Za-z])(?:@E@))x(?=[A-Z(\[])".Replace("@E@", Elements), RegexOptions.Compiled);
        // y and z are read only together with x, as in CoxMnyO2. Dy is an element, and Hz is a unit.
        static Regex ReOtherVariable { get; } = new Regex(@"(?<=[A-Za-z0-9)\]](?:@E@)|[)\]])(?:(?<!D)y|(?<!H)z)(?![a-z0-9])".Replace("@E@", Elements), RegexOptions.Compiled);
        // Directly after an atom or a bracket, (S) and (R) are an atom and a group, as in P(O)(S) and C(R)3, unless a name follows. So they are in bonds such as C=S and C–S.
        static Regex ReNotStereo { get; } = new Regex(@"(?<=[A-Za-z0-9)\]]\()[RS](?=\)(?!" + Utility.Hyphen + @"))|(?<=[=\u2261#]|(?:(?:" + Elements + @")[0-9]*|[)\]])" + Utility.Range + @")[RS](?![A-Za-z0-9])|(?<![A-Za-z0-9])[RS](?=[=\u2261#]|" + Utility.Range + "(?:" + Elements + ")(?![A-Za-z0-9]))", RegexOptions.Compiled);
        static Regex ReOxidationState { get; } = new Regex(SingleChargeIons.OxidationState, RegexOptions.Compiled);
        // Names of ligands in which the numbers are not numbers of atoms, such as N4Py with four N atoms and ED3A with three acetate groups. H3ED3A has three H atoms, and PY5Me2 two Me groups.
        const string NamesWithNumbers = "N4Py N3Py N3PyQ N3PyI N3PyBzim N2Py2Qn N2Py2B N2Py2I N2Py2Bzim N2Py2Pz 2PyN2Q PY5 ED3A";
        static Regex ReNameWithNumbers { get; } = new Regex(@"(?<![A-Za-z0-9)\]}])(?:H[2-9]?)?(?<name>" + NamesWithNumbers.Replace(' ', '|') + @")(?=Me2(?![A-Za-z])|(?![A-Za-z]|[0-9](?!\+|" + Utility.Minus + ")))", RegexOptions.Compiled);
        // Cp* and Cp'.
        internal const string DecoratedCp = @"Cp[*'\u2032\u2033]+";
        // Ar with F as a superscript is a fluorinated aryl group, as in BArF4 and B(ArF)4. In BArF24, 24 is the number of fluorine atoms. ArF alone is argon fluoride.
        static Regex ReFluorinatedAryl { get; } = new Regex(@"(?:(?<=B)Ar(?<f>F)(?=[2-4](?![0-9]))|(?<=\()Ar(?<f>F)(?=\)))", RegexOptions.Compiled);
        // The number of atoms that are bound, as in (η5-C5H5).
        static Regex ReHapticity { get; } = new Regex(@"[\u03b7\u03ba](?<number>[1-9][0-9]?)(?=" + Utility.Hyphen + ")", RegexOptions.Compiled);
        // In square brackets, a sign before a letter or a digit is not a charge, as in [M-H]-.
        const string SignInBrackets = @"(?:\+|" + Utility.Minus + @")[A-Za-z0-9][^\[\]]*\]";
        // In a molecular formula such as C17H17N2O3+, the last number is a number of atoms. Two digits such as 62 in C4H4O62-
        // are left to the rule for charges, and so are metals, as in C10H10Fe2+.
        const string MolecularIon = @"(?<![A-Za-z0-9)\]}])C\d*H\d*(?:[A-Z][a-z]?\d*)*(?<=(?:[HBCNOFPSI]|Si|Cl|Br|Se)(?:[2-9]|1\d|[2-9][4-7]))(?=\+|" + Utility.Minus + ")";
        // A charge has one digit from 2 to 7, but can be larger after a square bracket, as in [W4O16]8-, and in large oxoanions such as Nb6O198-.
        // A number from 12 to 17 is a number of atoms, as in C2B7H12-, because 1 is not written. The hyphen in cis-[CrCl2(NH3)4]+ is not a charge.
        const string Charge = @"(?:(?<![0-9]\.[0-9]*)(?:(?<=\])(?:1[0-9]?|[2-9])|(?<=O[0-9]{2})8(?=" + Utility.Minus + @")|(?<!(?<![0-9])1)[2-7]))?";
        const string NotAfterPrefix = @"(?<!(?<![A-Za-z])(?:[Cc]is|[Tt]rans|[Ff]ac|[Mm]er|[Rr]ac|[Mm]eso|[Ss]yn|[Aa]nti|[Cc]loso|[Nn]ido|[Aa]rachno)(?=" + Utility.Minus + @"[A-Z\[(]))(?<![\u03b7\u03ba\u03bc\u00b5][0-9]{0,2}(?=" + Utility.Minus + "))";
        // The hyphens around positions, as in C6H3-3,5-(CF3)2 and 1,2-Me2, are not charges, and neither is that of a range such as 1.5-2.5.
        const string NotAroundPosition = @"(?<![0-9]\.[0-9]+(?=" + Utility.Minus + @"[0-9]))(?<!C[0-9]*H[0-9]+(?=" + Utility.Minus + @"[0-9]))(?<!(?:,|H[0-9]+" + Utility.Minus + @")[0-9]{1,2}(?=" + Utility.Minus + @"[A-Z(]))";
        static Regex ReIon { get; } = new Regex("(?:" + MolecularIon + "|" + DecoratedCp + @"|[\)\}\]A-Za-z0-9])" + NotAfterPrefix + "(?<superscript>(?!" + Charge + SignInBrackets + ")" + Charge + NotAroundPosition + "(?!" + SingleChargeIons.HyphenInLigand + @")(?:\+|" + Utility.Minus + "))", RegexOptions.Compiled);
        // The two digits in C20H22+ are a number of atoms, but in C12H82+ they are C12H8 and 2+, because 82 atoms are too many.
        static Regex ReHydrocarbonIon { get; } = new Regex(@"(?<![A-Za-z0-9)\]}])C(?<c>[0-9]*)H(?<h>[2-9][23])(?=\+|" + Utility.Minus + ")", RegexOptions.Compiled);
        // The mass number of H, as in [2H3], [1-3H], and (2-2H). A position comes before the H of (2H)-one and [2H-pyran], so these are not read.
        static Regex ReHydrogenMass { get; } = new Regex(@"(?<=(?<!['\u2032][\-\u2010])\[(?:[^\[\]]*(?:[\-\u2010]|[A-Z][a-z]?[0-9]*,))?)[23](?=H[0-9]{0,2}(?:\]|,(?![0-9]+[a-z]?H(?![0-9]))))|(?<=\((?:[0-9]+['\u2032]?,)*[0-9]+['\u2032]?[\-\u2010])[23](?=H[0-9]{0,2}\))|(?<=\()[23](?=H[2-9][0-9]?\))|(?<![A-Za-z0-9.])[23](?=H[\-\u2010](?:label|enrich))", RegexOptions.Compiled);
        // Numbers of deuterium atoms, as in DMSO-d6, d6-DMSO, and [D6]DMSO, and descriptors of planes and axes, as in (Rp), (Sa), and (R,SFe). The number of d electrons of a metal, as in d8-metal, is not read.
        // Lists of descriptors with a space after a comma, as in (R, Sp), and with C, P, and Os, as in (RC,SFe). These three are read only together with one of the others or if a hyphen follows the bracket, as in (SP)-phosphine, because RC, SP, and SOs are also abbreviations, as in reversed phase (RP). RS and SN are not read. Without brackets, p, a, and ax are read before words such as isomer, as in the Rp isomer.
        const string StereoSubscript = "ax|a|p|Fe|Ru|Rh|Ir|Co|Re|Mn|Mo|Si";
        const string StereoSubscriptInList = "C|P|Os";
        const string LocantOfStereo = "(?:[0-9]+[a-z]?[0-9]*)?";
        const string StereoItem = LocantOfStereo + "(?:[EZ]|[RS](?:" + StereoSubscript + "|" + StereoSubscriptInList + ")?)";
        const string StereoItemWithSubscript = LocantOfStereo + "[RS](?:" + StereoSubscript + ")";
        static readonly Regex[] ResWithSubscript = new[]
        {
            @"(?<=(?:[a-z]{3}|[A-Z]{2}|[0-9)\]])[\-\u2010])(?<d>d)(?<n>[1-9][0-9]?)(?![A-Za-z0-9])",
            @"(?<![A-Za-z0-9\-\u2010])(?<d>d)(?<n>[1-9][0-9]?)(?=[\-\u2010](?:DMSO|DMF|THF|MeOH|EtOH|MeCN|acetone|acetonitrile|benzene|chloroform|dichloromethane|ethanol|methanol|pyridine|toluene))",
            @"\[D(?<n>[1-9][0-9]?)\]",
            @"(?<![A-Za-z0-9])(?<d>[RS])(?<n>ax|a|p)(?=[ \-\u2010](?:(?:stereo)?isomer|enantiomer|diastereo(?:iso)?mer|epimer|configur))",
            @"(?<=[(\[,](?:[0-9]+[a-z]?[0-9]*)?)(?<d>[RS])(?<n>" + StereoSubscript + @")(?=[,)\]])",
            @"(?<=[(\[](?:" + StereoItem + ", ?)*" + StereoItem + ", " + LocantOfStereo + @")(?<d>[RS])(?<n>" + StereoSubscript + @")(?=[,)\]])",
            @"(?<=[(\[](?:" + StereoItem + ", ?)*" + StereoItemWithSubscript + ", ?(?:" + StereoItem + ", ?)*" + LocantOfStereo + ")(?<d>[RS])(?<n>" + StereoSubscriptInList + ")(?=(?:, ?" + StereoItem + @")*[)\]])",
            @"(?<=[(\[](?:" + StereoItem + ", ?)*" + LocantOfStereo + ")(?<d>[RS])(?<n>" + StereoSubscriptInList + ")(?=(?:, ?" + StereoItem + ")*, ?" + StereoItemWithSubscript + "(?:, ?" + StereoItem + @")*[)\]])",
            @"(?<=[(\[](?:" + StereoItem + ", ?)*" + LocantOfStereo + ")(?<d>[RS])(?<n>" + StereoSubscriptInList + ")(?=(?:, ?" + StereoItem + @")*[)\]]" + Utility.Hyphen + ")",
        }.Select(n => new Regex(n, RegexOptions.Compiled)).ToArray();
        // One deuterium atom, as in chloroform-d and ethen-1-d.
        static Regex ReOneDeuterium { get; } = new Regex(@"(?<=(?:[a-z][\-\u2010](?:[0-9]+,)*[0-9]+|chloroform|[a-z]{2}ol)[\-\u2010])d(?![A-Za-z0-9\-\u2010\u2019\u2032'])", RegexOptions.Compiled);
        // Other descriptors of axes, as in (aR), and M, P, r, and s, as in (M)-helicene and (1r,4r)-4-methyl. (6r) without a hyphen after it is often the number of a compound.
        static Regex ReOtherStereo { get; } = new Regex(@"(?<=[(,][ap])[RS](?=[,)])|(?<=\((?:(?:(?:[0-9]+[a-z]?[0-9]*)?(?:[EZMP]|[RS](?:ax|a|p|Fe)?)|[0-9]+[a-z]?[0-9]*[rs])\*?,)*(?:(?:[0-9]+[a-z]?[0-9]*)?(?=[MP])|[0-9]+[a-z]?[0-9]*(?=[rs])))[MPrs](?=\*?(?:,(?:(?:[0-9]+[a-z]?[0-9]*)?(?:[EZMP]|[RS](?:ax|a|p|Fe)?)|[0-9]+[a-z]?[0-9]*[rs])\*?)*\)[\-\u2010])", RegexOptions.Compiled);
        // The number of bonds, as in 1λ4-thiadiazole.
        static Regex ReBondingNumber { get; } = new Regex(@"(?<=\u03bb)[2-8](?=[\-\u2010][A-Za-z(\[]|,[0-9]+[a-z]?\u03bb)", RegexOptions.Compiled);
        // Copolymers, as in PS-b-PMMA and poly(styrene-block-butadiene).
        static Regex ReCopolymer { get; } = new Regex(@"(?<=[\-\u2010])(?:block|graft|alt|ran|stat|b|g)(?=[\-\u2010](?:P[A-Z(]|[Pp]oly(?!mer)))|(?<=(?<![A-Za-z])(?:P|[Pp]oly)[(\[](?:[^()]|\([^()]*\))*[\-\u2010])(?:block|graft|alt|ran|stat|b|g)(?=[\-\u2010](?!(?:D|L|DL)[\-\u2010]))", RegexOptions.Compiled);
        static Regex ReTripleBond { get; } = new Regex(@"\#", RegexOptions.Compiled);
        const string DefaultItalicPrefixes = "syn|anti|meso|racemi|cis|trans|rel|l|d|dl|i|endo|exo|sec|tert|n|s|t|o|m|p|vic|gem|cisoid|transoid|r|t|c|ent|gauche|erythro|threo|rac|ambo|allo|myo|scyllo|chiro|sn|aci|sym|ortho|para|peri|ipso|fac|nido|closo|arachno|catena";
        // These are also parts of ordinary words, such as k-mer-based and meta-analysis. The co of a copolymer is between hyphens. The prefixes of sugars follow D or L, as in D-gluco-hexose.
        const string ItalicPrefixesInContext = "(?<=" + Utility.Hyphen + ")co|epi(?!" + Utility.Hyphen + "(?:fluoresc|illumin|detect|genetic|scop))|(?<!" + Utility.Hyphen + ")mer|meta(?!" + Utility.Hyphen + @"(?:analy|regress|hybrid|inflamm))|(?<=\b[0-9]*(?:D|L|DL)" + Utility.Hyphen + ")(?:gluco|manno|galacto|gulo|altro|ido|talo|ribo|arabino|xylo|lyxo|glycero)";
        // Both words of cis-trans are italic, although no hyphen follows the second. An en dash is also used between them.
        static readonly string Pairs = string.Join("|", Pair("cis", "trans"), Pair("trans", "cis"), Pair("syn", "anti"), Pair("anti", "syn"), Pair("endo", "exo"), Pair("exo", "endo"));
        static string Pair(string a, string b) => a + "(?=" + Utility.Range + b + @"\b)|(?<=\b" + a + Utility.Range + ")" + b + @"\b";
        static readonly Regex ReItalicPrefix = new Regex(@"\b(?<prefix>(?:" + DefaultItalicPrefixes + "|" + ItalicPrefixesInContext + ")(?=" + Utility.Hyphen + ")|" + Pairs + ")", RegexOptions.Compiled);
        const string StereoPrefixes = "E|Z|EZ|ZE|R|S|RS|SR";
        // A position of a fused ring has a letter, as in 8aR and 3a1R.
        // Without a position, these letters have other meanings too: E in E. coli and vitamin E, Z in Z-Ala-OH and Lys(Z) for a protecting group, R in R = Me for a group, and S for a sulfur atom.
        // So they are read only in brackets with other descriptors, near words about isomers, in pairs such as E/Z and R and S, in pro-R, and before a hyphen and a name, as in R-BINAP and Z-stilbene but not in R-OH.
        static readonly string DescriptorWithoutPosition = string.Join("|", new[]
        {
            @"(?<=[(\[](?:(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?(?:[EZMP\u0394\u039b]|[RS](?:ax|a|p|[A-Z][a-z]?)?|[rs])\*?[,/] ?)*(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?)(?:RS|SR|[RS])(?=\*?(?:[,/] ?(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?(?:[EZMP\u0394\u039b]|[RS](?:ax|a|p|[A-Z][a-z]?)?|[rs])\*?)*[)\]])",
            @"(?<=(?<![A-Za-z])[(\[](?:(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?(?:[EZMP\u0394\u039b]|[RS](?:ax|a|p|[A-Z][a-z]?)?|[rs])\*?[,/] ?)*(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?)(?:EZ|ZE|[EZ])(?=(?:[,/] ?(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]* ?)?(?:[EZMP\u0394\u039b]|[RS](?:ax|a|p|[A-Z][a-z]?)?|[rs])\*?)*[)\]])",
            @"(?:RS|SR|[RS])(?=\*?(?:[,/](?:RS|SR|[RS])\*?)*[ \-\u2010](?:(?:stereo)?isomer|enantiomer|diastereo(?:iso)?mer|epimer|configur))",
            @"(?:EZ|ZE|[EZ])(?=(?:[,/](?:EZ|ZE|[EZ]))*[ \-\u2010](?:(?:stereo)?isomer|diastereo(?:iso)?mer|configur|geomet|alkene|olefin|double|enol|oxime|imine|hydrazone))",
            @"(?<=(?:(?:stereo)?isomer|enantiomer|diastereo(?:iso)?mer|epimer|configur)[a-z]* (?:(?:is|was|as|of|to be) )?(?:(?:EZ|ZE|RS|SR|[EZRS])[,/])*)(?:EZ|ZE|RS|SR|[EZRS])",
            @"(?<=(?:assigned|determined|established) (?:as|to be) )(?:EZ|ZE|RS|SR|[EZRS])",
            @"(?:RS|SR|[RS])(?=(?: ?[/\u2192\u2194\u21c4] ?| and | or )(?:RS|SR|[RS])(?![A-Za-z0-9]))",
            @"(?<=(?<![A-Za-z0-9])(?:RS|SR|[RS])(?: ?[/\u2192\u2194\u21c4] ?| and | or ))(?:RS|SR|[RS])",
            @"(?:EZ|ZE|[EZ])(?=(?: ?[/\u2192\u2194\u21c4\-\u2010\u2013] ?| and | or )(?:EZ|ZE|[EZ])(?![A-Za-z0-9]))",
            @"(?<=(?<![A-Za-z0-9])(?:EZ|ZE|[EZ])(?: ?[/\u2192\u2194\u21c4\-\u2010\u2013] ?| and | or ))(?:EZ|ZE|[EZ])",
            @"(?<=pro[\-\u2010])[RS]",
            @"(?<![A-Z0-9)\]][\-\u2010])(?:RS|SR|[RS])(?=(?:,(?:RS|SR|[RS]))*[\-\u2010](?!(?:(?:[HBCNOFPSXR]|Si|Cl|Br|Me|Et|Ph)(?![A-Za-z0-9])|(?:OH|NH|CN|SH|PH|CO|NO|CH|CF|SO|PO|B|O|N|S)(?:[0-9(]|(?![A-Za-z0-9]))|COOH|CHO(?![A-Za-z0-9])|group|substitu|factor)))",
            @"(?<![A-Z0-9)\]][\-\u2010])(?:EZ|ZE|[EZ])(?=(?:,(?:EZ|ZE|[EZ]))*[\-\u2010](?:[0-9(]|(?!protect|group|score|stack|value|ring|factor|(?:iso|nor|homo)?(?:alanin|arginin|asparagin|aspart|cystein|glutam|glycin|histidin|leucin|lysin|methionin|phenylalanin|prolin|serin|threonin|tryptophan|tyrosin|valin|amino))[a-z\u03b1-\u03c9]))",
        });
        static readonly Regex ReStereoPrefix = new Regex(@"\b(?:[0-9]+[a-z]?[0-9]*['\u2032\u2019]*(?<prefix>" + StereoPrefixes + @")\b|(?<prefix>" + DescriptorWithoutPosition + @")\b)", RegexOptions.Compiled);
        const string SmallPrefix = "D|L|DL";
        static readonly Regex ReSmallPrefix = new Regex(@"\b[0-9]*(?<prefix>" + SmallPrefix + ")(?=(?:,(?:" + SmallPrefix + "))*" + Utility.Hyphen + ")", RegexOptions.Compiled);
        internal const string Elements = "H|He|Li|Be|B|C|N|O|F|Ne|Na|Mg|Al|Si|P|S|Cl|Ar|K|Ca|Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Ga|Ge|As|Se|Br|Kr|Rb|Sr|Y|Zr|Nb|Mo|Tc|Ru|Rh|Pd|Ag|Cd|In|Sn|Sb|Te|I|Xe|Cs|Ba|La|Ce|Pr|Nd|Pm|Sm|Eu|Gd|Tb|Dy|Ho|Er|Tm|Yb|Lu|Hf|Ta|W|Re|Os|Ir|Pt|Au|Hg|Tl|Pb|Bi|Po|At|Rn|Fr|Ra|Ac|Th|Pa|U|Np|Pu|Am|Cm|Bk|Cf|Es|Fm|Md|No|Lr";
        // A nitrogen atom with a number, as in N1-benzyl-N2,N2-dimethylethane-1,2-diamine. N2-flow and N2-purged are about the gas. O4 and O6 are positions in nucleic acids, as in O6-methylguanine, but O4-H4 and N1-Pd1 are bonds and O6-coordinated has six atoms. O2 and O3 are read only before the name of a group, as in O2-methylcytosine, because they are also gases, as in O2-saturated.
        const string GroupAfterO = Utility.Hyphen + "(?:(?:iso|(?:sec|tert|[nst])" + Utility.Hyphen + ")?(?:[Mm]ethyl|[Ee]thyl|[Pp]ropyl|[Bb]utyl|[Pp]entyl|[Hh]exyl|[Aa]llyl|[Bb]enzyl|[Bb]enzoyl|[Aa]cetyl|[Pp]ivaloyl|[Pp]henyl|[Tt]osyl|[Tt]rityl|[Ss]ilyl|[Aa]lkyl|[Aa]ryl|[Aa]cyl)|(?:Me|Et|Bn|Bz|Ac|Ph|Piv|Ts)(?![a-z]))";
        const string NumberedN = @"N(?![0-9]{1,2}['\u2032]*" + Utility.Hyphen + "(?:atom|label|enrich|(?:" + Elements + @")[0-9]+\b|[HBCNOFPSI]\b))(?!2" + Utility.Hyphen + @"(?:adsor|atm|fill|fix|flow|flush|free|gas|purg|saturat|sparg))(?=[0-9]{1,2}['\u2032]*(?:,N[0-9]|" + Utility.Hyphen + @"[A-Za-z0-9(\[]))|O(?=[46]['\u2032]*" + Utility.Hyphen + @"(?!coordinat|donor)[a-z(\[]|[2346]['\u2032]*" + GroupAfterO + ")";
        // An element symbol is italic only if it is a position: before a hyphen, as in N-methyl and N,N'-dimethyl, H after a number, as in 1H-indole, and in parentheses, as in (glycinato-N,O) and (O,N)-chelate. So metals, halogens, and elements alone are not italic. C-H is a bond, and As-prepared is an ordinary word.
        const string Atom = "(?:H|B|C|N|O|Si|P|S|Ge|As(?!" + Utility.Hyphen + "(?:cast|deposit|fabricat|grown|isolat|made|obtain|prepar|purchas|receiv|spun|synth))|Se|Sb|Te|(?<![0-9]['\u2032\u2019]*" + Utility.Hyphen + ")Bi(?!" + Utility.Hyphen + "[0-9]))";
        const string MorePositions = @"(?:\(sp[23]?\))?['\u00b4\u2032-\u2034\u2019]*(?:,(?:" + Atom + @"?(?:\(sp[23]?\)|[0-9]*[a-z]?)|[0-9]+[a-z]?['\u00b4\u2032-\u2034\u2019]*[NO]|[\u03b1-\u03c9])['\u00b4\u2032-\u2034\u2019]*|, [NOPS]['\u00b4\u2032-\u2034\u2019]*)*";
        const string Position = Atom + @"\b(?=" + MorePositions + Utility.Hyphen + @"(?!(?:H|B|C|N|O|F|Si|P|S|Cl|Br|I)\b))|(?<=[a-z]" + Utility.Hyphen + "(?:" + Atom + @"['\u00b4\u2032-\u2034\u2019]*,)*)" + Atom + @"\b(?=" + MorePositions + @"\))|(?<=\()" + Atom + "(?=(?:," + Atom + @")+\)" + Utility.Hyphen + @")|(?<=\((?:" + Atom + ",)+)" + Atom + "(?=(?:," + Atom + @")*\)" + Utility.Hyphen + ")";
        // A number can be before the symbol too, as in 1'H and 5N,6O-oxomethylidene. Bi in 1,1'-Bi-2-naphthol is the prefix bi.
        static readonly Regex ReElementsPrefix = new Regex(@"\b(?:[0-9]+[a-z]?[0-9]*['\u00b4\u2032-\u2034\u2019]*(?<element>H\b|[NO]\b(?=" + MorePositions + Utility.Hyphen + @"(?!contain|coordinat|donor|dop|enrich|label)[a-z(\[]))|(?<element>" + Position + "|" + NumberedN + "))", RegexOptions.Compiled);
        // The letters of a fused ring, as in benzo[d]thiazole and [1,2-a:3,4-b']. More than one letter is a run, as in [cd] and [ghi]. [a]D is an optical rotation.
        const string Fusion = "(?:(?:[0-9]+['′″]*,)*[0-9]+['′″]*" + Utility.Hyphen + ")?(?<letters>[a-z]+)['′″]*";
        static Regex ReFusion { get; } = new Regex(@"\[" + Fusion + "(?:[,:;]" + Fusion + @")*\](?! ?(?:[0-9]{2}(?:\.[0-9])? ?)?D)", RegexOptions.Compiled);
        // Both isotopes of bromine and of chlorine are common, so mass spectra have formulas such as CuBr79Br. Directly after Br or Cl, these numbers are mass numbers.
        static Regex ReMassNumber { get; } = new Regex(@"(?<=Br|Cl)(?<mass>(?:79|81)(?=Br)|(?:35|37)(?=Cl))", RegexOptions.Compiled);
        // Mass numbers of other elements. 12C and 16O are left out, because 12CO2 and 16O2 have coefficients.
        const string Isotopes = "B 10 11,C 11 13 14,N 14 15,O 17 18,F 18 19,Na 23,Al 27,Si 29 30,P 31 32 33,S 32 33 34 35,Cl 35 37,Fe 54 56 57,Co 57 59 60,Ni 58 60 61,Cu 63 64 65,Zn 64 66 67 68,Ga 67 68 69 71,Ge 70 72 73 74 76,As 75,Se 74 75 76 77 78 80 82,Br 79 81,Rb 85 87,Y 89 90,Zr 89 90,Mo 92 94 95 96 97 98 100,Tc 99 99m,Ru 96 98 99 100 101 102 104,Rh 103,Pd 102 104 105 106 108 110,Ag 107 109,Cd 110 111 112 113 114 116,In 111 113 115,Sn 112 114 115 116 117 118 119 120 122 124,Sb 121 123,Te 120 122 123 124 125 126 128 130,I 123 124 125 127 131,Xe 129 131,Cs 133 137,Lu 177,W 180 182 183 184 186,Re 185 186 187 188,Os 186 187 188 189 190 192,Ir 191 192 193,Pt 192 194 195 196 198,Au 197 198,Hg 196 198 199 200 201 202 204,Tl 203 205,Pb 204 206 207 208,Bi 209 213,At 211,Ra 223 226,Ac 225,Th 227 232,U 233 235 238,Pu 238 239 240";
        // In formulas without carbon, the mass number can follow the number of these atoms or groups, as in H218O. Large numbers of other atoms are common in clusters.
        const string CountedBeforeMass = "H D N O F P S Si B Cl Br I Se Li Na K Me Et Pr Bu Ph Ar Cy ) ]";
        static readonly Dictionary<string, string[]> MassNumbers = Isotopes.Split(',').Select(n => n.Split(' ')).ToDictionary(n => n[0], n => n.Skip(1).ToArray());
        static Regex ReFirstMassNumber { get; } = new Regex(@"(?<![A-Za-z0-9)\]}]|[0-9][.,])(?<mass>[1-9][0-9]{1,2}m?)(?=(?<element>[A-Z][a-z]?))", RegexOptions.Compiled);
        // A number in a chemical equation is a coefficient, as in 2 C6H6 + 15 O2.
        static Regex ReBeforeCoefficient { get; } = new Regex(@"[+\u2192\u21cc] ?\z", RegexOptions.Compiled);
        static Regex ReAfterCoefficient { get; } = new Regex(@"^[A-Za-z0-9()\[\]]* [+\u2192\u21cc]", RegexOptions.Compiled);
        // 1H can also be an integration or a locant, and 7Li can have a coefficient, so they are read only in the names of NMR methods, as in 13C{1H} NMR.
        static Regex ReNmrMassNumber { get; } = new Regex(@"(?<![A-Za-z0-9.])(?<mass>[123](?=H)|[67](?=Li))(?=[A-Z][a-z]?(?:\}|(?:[- ,/\u2010\u2013]|, | and )(?:NMR|[0-9]{2}[CNPF](?![A-Za-z0-9]))))", RegexOptions.Compiled);
        static Regex ReLaterMassNumber { get; } = new Regex(@"(?<atom>[A-Z][a-z]?|[)\]])(?<digits>[1-9][0-9]{1,5})(?=(?<element>[A-Z][a-z]?))", RegexOptions.Compiled);
        static Regex ReCarbonBefore { get; } = new Regex(@"(?<![A-Za-z])C(?<c>[0-9]*)(?:[A-Z][a-z]?[0-9]*)*\z", RegexOptions.Compiled);

        public static void AddChemFormulaPrefixCommands(List<PCommand> commands, string text)
        {
            var prefixes = new List<PCommand>();
            AddPrefixCommands(prefixes, text);
            var atoms = new HashSet<int>(ReNotStereo.Matches(text).Cast<Match>().Select(m => m.Index));
            commands.AddRange(prefixes.Where(c => !(c is ItalicCommand italic && italic.Length == 1 && atoms.Contains(italic.Start))));
        }

        static void AddPrefixCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReItalicPrefix.Matches(text))
            {
                var g = match.Groups["prefix"];
                commands.Add(new ItalicCommand(g.Index, g.Length));
            }
            foreach (Match match in ReStereoPrefix.Matches(text))
            {
                var g = match.Groups["prefix"];
                commands.Add(new ItalicCommand(g.Index, g.Length));
            }
            foreach (Match match in ReSmallPrefix.Matches(text))
            {
                var g = match.Groups["prefix"];
                commands.Add(new SmallCapitalCommand(g.Index, g.Length));
            }
        }

        public static void AddChemNamePrefixCommands(List<PCommand> commands, string text)
        {
            var isotopes = FindIsotopesInName(text);
            var withSubscripts = ResWithSubscript.SelectMany(n => n.Matches(text).Cast<Match>()).ToList();
            var prefixes = new List<PCommand>();
            AddPrefixCommands(prefixes, text);
            foreach (Match match in ReElementsPrefix.Matches(text))
            {
                var g = match.Groups["element"];
                prefixes.Add(new ItalicCommand(g.Index, g.Length));
                // The number of a position is a superscript, as in N1-benzyl and O6-methylguanine.
                var digits = Regex.Match(text.Substring(g.Index + g.Length), "^[0-9]+");
                if (digits.Success)
                    commands.Add(new SuperscriptCommand(g.Index + g.Length, digits.Length));
            }
            // C in 13C is not italic, and Ra in (Ra) is not radium.
            bool IsIsotope(int index) => isotopes.OfType<SuperscriptCommand>().Any(n => n.Start + n.Length == index);
            bool IsSubscript(int index) => withSubscripts.Any(n => n.Groups["n"].Index <= index && index < n.Groups["n"].Index + n.Groups["n"].Length);
            commands.AddRange(prefixes.Where(n => !(n is RangeCommand range && (IsIsotope(range.Start) || IsSubscript(range.Start + range.Length - 1)))));
            foreach (Match match in ReFusion.Matches(text))
            {
                var letters = match.Groups["letters"].Captures.Cast<Capture>().ToArray();
                if (letters.All(n => IsRun(n.Value)))
                    commands.AddRange(letters.Select(n => new ItalicCommand(n.Index, n.Length)));
            }
            commands.AddRange(ReOtherStereo.Matches(text).Cast<Match>().Concat(ReCopolymer.Matches(text).Cast<Match>()).Concat(ReOneDeuterium.Matches(text).Cast<Match>()).Select(n => new ItalicCommand(n.Index, n.Length)));
            commands.AddRange(ReBondingNumber.Matches(text).Cast<Match>().Select(n => new SuperscriptCommand(n.Index, n.Length)));
            commands.AddRange(isotopes);
            foreach (var match in withSubscripts)
            {
                var letter = match.Groups["d"];
                if (letter.Success)
                    commands.Add(new ItalicCommand(letter.Index, letter.Length));
                commands.Add(new SubscriptCommand(match.Groups["n"].Index, match.Groups["n"].Length));
            }
        }

        /// <summary>Finds mass numbers, and the numbers of atoms after them, as in [13C6].</summary>
        static List<PCommand> FindIsotopesInName(string text)
        {
            var found = new List<PCommand>();
            AddMassNumberCommands(found, text);
            // 32S in (30S,32S,35R) is a stereodescriptor, but 35S in [35S] is an isotope.
            bool IsStereo(RangeCommand n) => Regex.IsMatch(text.Substring(n.Start + n.Length), "^S(?![a-z])") && !Regex.IsMatch(text.Substring(0, n.Start), @"\[(?:[0-9,]+[\-\u2010])?$");
            var masses = found.OfType<RangeCommand>().Where(n => !IsStereo(n)).Concat(ReHydrogenMass.Matches(text).Cast<Match>().Select(n => new SuperscriptCommand(n.Index, n.Length))).ToList();
            // Another isotope can follow after a comma, as in [13C6,15N2]. The list grows in the loop, so a third one is found too.
            for (int i = 0; i < masses.Count; i++)
            {
                var end = masses[i].Start + masses[i].Length;
                var match = Regex.Match(text.Substring(end), "^[A-Z][a-z]?(?:[0-9]{1,2})?,(?<mass>[1-9][0-9]{1,2}m?)(?<element>[A-Z][a-z]?)");
                if (!match.Success || !MassNumbers.TryGetValue(match.Groups["element"].Value, out var numbers) || !numbers.Contains(match.Groups["mass"].Value))
                    continue;
                var next = end + match.Groups["mass"].Index;
                // 35S is a stereodescriptor outside square brackets.
                if (!masses.Any(n => n.Start == next) && (match.Groups["element"].Value != "S" || Regex.IsMatch(text.Substring(0, next), @"\[[^\[\]]*$")))
                    masses.Add(new SuperscriptCommand(next, match.Groups["mass"].Length));
            }
            var commands = new List<PCommand>();
            foreach (var mass in masses)
            {
                commands.Add(mass);
                var end = mass.Start + mass.Length;
                var match = Regex.Match(text.Substring(end), "^(?<element>[A-Z][a-z]?)(?<count>[0-9]{1,2})(?![0-9])");
                if (match.Success)
                    commands.Add(new SubscriptCommand(end + match.Groups["count"].Index, match.Groups["count"].Length));
            }
            return commands;
        }

        static bool IsRun(string letters) => Enumerable.Range(1, letters.Length - 1).All(i => letters[i] == letters[i - 1] + 1);

        public static void AddRDigitCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReRDigit.Matches(text))
            {
                var g = match.Groups["subdigit"];
                commands.Add(new ChangeScriptCommand(g.Index, g.Length));
            }
        }

        /// <summary>Finds parts such as 7-x and 2n+2.</summary>
        static List<Match> FindVariables(string text)
        {
            var parts = ReVariable.Matches(text).Cast<Match>().ToList();
            if (parts.Any(n => n.Value.Contains("x")))
                parts.AddRange(ReOtherVariable.Matches(text).Cast<Match>());
            return parts;
        }

        public static void AddSubscriptCommands(List<PCommand> commands, string text)
        {
            var names = ReNameWithNumbers.Matches(text).Cast<Match>().Select(m => m.Groups["name"]).ToArray();
            var variables = FindVariables(text);
            foreach (Match match in ReSubscript.Matches(text))
            {
                var g = match.Groups["subdigit"];
                if (names.Any(n => n.Index <= g.Index && g.Index < n.Index + n.Length) || variables.Any(n => n.Index <= g.Index && g.Index < n.Index + n.Length))
                    continue;
                commands.Add(new SubscriptCommand(g.Index, g.Length));
            }
            foreach (var part in variables)
                commands.Add(new SubscriptCommand(part.Index, part.Length));
            foreach (var part in variables)
                for (int i = part.Index; i < part.Index + part.Length; i++)
                    if ("xyznm\u03b4".IndexOf(text[i]) >= 0)
                        commands.Add(new ItalicCommand(i, 1));
        }

        public static void AddOxidationStateCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReOxidationState.Matches(text))
                commands.Add(new SuperscriptCommand(match.Index, match.Length));
        }

        public static void AddHapticityCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReHapticity.Matches(text))
            {
                var g = match.Groups["number"];
                commands.Add(new SuperscriptCommand(g.Index, g.Length));
            }
        }

        public static void AddFluorinatedArylCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReFluorinatedAryl.Matches(text))
            {
                var g = match.Groups["f"];
                commands.Add(new SuperscriptCommand(g.Index, g.Length));
            }
        }

        public static void AddMassNumberCommands(List<PCommand> commands, string text)
        {
            // After an atom with a mass number, as in 78Se80Se, the next number is a mass number too if it can be one.
            bool IsLabeled(int index) => commands.OfType<SuperscriptCommand>().Any(n => n.Start + n.Length == index);
            foreach (Match match in ReMassNumber.Matches(text))
            {
                var g = match.Groups["mass"];
                commands.Add(new SuperscriptCommand(g.Index, g.Length));
            }
            foreach (Match match in ReNmrMassNumber.Matches(text))
            {
                var g = match.Groups["mass"];
                commands.Add(new SuperscriptCommand(g.Index, g.Length));
            }
            foreach (Match match in ReFirstMassNumber.Matches(text))
            {
                var g = match.Groups["mass"];
                if (MassNumbers.TryGetValue(match.Groups["element"].Value, out var masses) && masses.Contains(g.Value)
                 && !ReBeforeCoefficient.IsMatch(text.Substring(0, g.Index)) && !ReAfterCoefficient.IsMatch(text.Substring(g.Index)))
                    commands.Add(new SuperscriptCommand(g.Index, g.Length));
            }
            foreach (Match match in ReLaterMassNumber.Matches(text))
            {
                var atom = match.Groups["atom"].Value;
                var digits = match.Groups["digits"].Value;
                var isLabeled = IsLabeled(match.Index);
                if (atom == "C" && !isLabeled || !MassNumbers.TryGetValue(match.Groups["element"].Value, out var masses))
                    continue;
                var mass = masses.FirstOrDefault(n => digits.EndsWith(n, System.StringComparison.Ordinal) && digits.Length <= n.Length + 3);
                if (mass == null)
                    continue;
                var start = System.Math.Max(0, match.Index - 100);
                if (isLabeled && digits == mass || atom != "C" && !IsNumberOfAtoms(atom, digits, digits.Length > mass.Length, text.Substring(start, match.Index + atom.Length - start)))
                    commands.Add(new SuperscriptCommand(match.Index + match.Length - mass.Length, mass.Length));
            }
        }

        /// <summary>The digits are one number of atoms if the carbon atoms allow so many, as in C80H132S2 and C700H1100N190O234S6.</summary>
        static bool IsNumberOfAtoms(string atom, string digits, bool hasCount, string before)
        {
            var match = ReCarbonBefore.Match(before);
            var c = match.Groups["c"].Value;
            var carbons = c.Length == 0 ? 1 : double.Parse(c, CultureInfo.InvariantCulture);
            var number = int.Parse(digits, CultureInfo.InvariantCulture);
            // Without a count, as in C5H5N18O, the number has to be much too large. Hydrogen is left out, because boranes and hydrates have many atoms.
            if (!hasCount)
                return !match.Success || atom == "H" || number <= 3 * carbons + 3;
            return !match.Success ? !CountedBeforeMass.Split(' ').Contains(atom) : number <= (atom == "H" ? 3 : 1) * carbons + 3;
        }

        /// <summary>Finds hydrocarbon ions such as C20H22+ that have no more hydrogen atoms than possible. The sign is not a part of the match.</summary>
        internal static IEnumerable<Match> FindHydrocarbonIons(string text)
            => ReHydrocarbonIon.Matches(text).Cast<Match>().Where(match =>
            {
                var c = match.Groups["c"].Value;
                var carbons = c.Length == 0 ? 1 : double.Parse(c, CultureInfo.InvariantCulture);
                return int.Parse(match.Groups["h"].Value, CultureInfo.InvariantCulture) <= 2 * carbons + 3;
            });

        public static void AddIonCommands(List<PCommand> commands, string text)
        {
            var signs = new HashSet<int>(FindHydrocarbonIons(text).Select(n => n.Index + n.Length));
            var variables = FindVariables(text);
            foreach (Match match in ReIon.Matches(text))
            {
                var g = match.Groups["superscript"];
                if (variables.Any(n => n.Index < g.Index + g.Length && g.Index + g.Length <= n.Index + n.Length))
                    continue;
                var sign = g.Index + g.Length - 1;
                var isAtoms = g.Length > 1 && (signs.Contains(sign) || SingleChargeIons.EndsWithAtoms(text.Substring(System.Math.Max(0, sign - 100), System.Math.Min(sign, 100)), text[sign] != '+'));
                commands.Add(isAtoms ? new SuperscriptCommand(sign, 1) : new SuperscriptCommand(g.Index, g.Length));
            }
        }

        public static void AddTripleBondCommands(List<PCommand> commands, string text)
        {
            foreach (Match match in ReTripleBond.Matches(text))
            {
                commands.Add(new ReplaceStringCommand(match.Index, match.Length, "≡"));
            }
        }
    }
}
