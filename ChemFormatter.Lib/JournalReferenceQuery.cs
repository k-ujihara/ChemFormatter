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
using System.Text.RegularExpressions;

namespace ChemFormatter
{
    public static class JournalReferenceQuery
    {
        // A comma is a part of the name only before these. Otherwise it follows an author, as in J. Smith, J. Am. Chem. Soc.
        const string AfterComma = @"Int\.? Ed\b|Part |Sect\b|Ser\b|Sci\.? (?:Ser|Ed)\b|Gen\.? Subj\b|Div\b|Perkin |Dalton |Faraday |Chem\.? Commun\b|Trends |[A-Z] [0-9]|[A-E]:|Funct\b|Genet\b|Cryst\.? Eng\b|Sulfur\b|(?:and )?Silicon\b|Surfactants\b|Deterg|Seifen?\b|Anstrichm|Nucleotides\b|Nanotubes\b|Carbon Nanostruct";
        // A colon is a part of the name after an abbreviation or the letter of a section, as in J. Phys.: Condens. Matter and J. Photochem. Photobiol. B: Biol. Initials and et al. are shorter.
        const string Colon = @"(?:(?<=[A-Za-z]{3}\.|(?:Sect\.?|Part|Ser\.?|,) [A-Z]|[a-z]{3}\. [A-E]): ?(?=[A-Z])|(?<=Sect\.? [A-Z]): ?(?=[a-z])|: (?=Proc\b|Struct\b)|(?<=Drug Targets): (?=[A-Z])|(?<=Tetrahedron): (?=Asymmetry\b))";
        const string AfterDash = @"[Ee]ur\.? J\b|A European |Asian J\b|An Asian |(?:Lung|Cell|Heart|Renal|Endocrinol|Gastrointest|Regul)\b";
        const string Word = @"\w+(?:(?:\.?" + Utility.Hyphen + @"|'|\.?/|\.(?=[A-Z]\.))\w+)*\.?";
        const string Place = @"\([A-Z][A-Za-z]*(?:,? [A-Z][A-Za-z]*)*\)";
        const string RepName = "(?<name>" + Word + "(?: (?:& )?" + Word + @"| ?[\-\u2010\u2013\u2014] ?(?=" + AfterDash + ")" + Word + @"|(?<=\(BBA\)) ?[\-\u2010\u2013\u2014] ?" + Word + "|, (?=" + AfterComma + ")" + Word + @"|(?<=Biophys\.? Acta), (?=[A-Z])" + Word + "|" + Colon + Word + "| " + Place + ")*)";
        const string RepYear = @"(?<year>\d\d\d\d)";
        const string RepMonth = @"(?<month>(January|February|March|April|May|June|July|August|September|October|November|December|Jan.|Feb.|Mar.|Apr.|May.|Jun.|Jul.|Aug.|Sept.|Oct.|Nov.|Dec.))";
        const string RepVolume = @"(?<volume>(ED" + Utility.Hyphen + @")?[A-Z]?\d+(" + Utility.Range + @"\d+)?)";
        const string RepNo = @"(?<no>\d+)";
        // Also 133ra56, 18A301, 797S-811S, 419-427 e414, Unit 5.20, ENEURO.0100-17.2017, and funk-0009-2016.
        const string RepPages = @"(?<pages>Unit \d+(\.\d+)*|[A-Z]{3,}\.\d+" + Utility.Hyphen + @"\d+\.\d{4}|[A-Za-z]{2,8}" + Utility.Hyphen + @"\d{4}" + Utility.Hyphen + @"\d{4}|[A-Za-z]{0,4}\d+([A-Za-z]{1,2}\d+|[A-Z](?!\w))?(" + Utility.Range + @"[A-Za-z]{0,4}\d+([A-Z](?!\w))?)?([ .]e\d+)?)";

        // <i>J. Am. Chem. Soc.</i> <b>2001</b>, <i>123</i>, 4567-4569.
        const string RepACSStyle = RepName + " " + RepYear + @"\, " + RepVolume + @"(\(" + RepNo + @"\))?" + @"\, " + RepPages;
        static Regex ReACSStyle { get; } = new Regex("^" + RepACSStyle + @"\.?\s*$", RegexOptions.Compiled);
        static Regex ReACSStyleP { get; } = new Regex(@"\b" + RepACSStyle + @"\.", RegexOptions.Compiled);

        // <i>J. Am. Chem. Soc.</i> <b>123</b>, 4567-4569, (2001).
        const string RepNatureStyle = RepName + " " + RepVolume + @"(\(" + RepNo + @"\))?" + @"\, " + RepPages + @" \(" + RepYear + @"\)";
        static Regex ReNatureStyle { get; } = new Regex("^" + RepNatureStyle + @"\.?\s*$", RegexOptions.Compiled);
        static Regex ReNatureStyleP { get; } = new Regex(@"\b" + RepNatureStyle + @"\.", RegexOptions.Compiled);

        // IEEE: http://libguides.murdoch.edu.au/IEEE/journal
        // <i>IEEE Transactions on Image Processing</i>, vol. 19, no. 9, pp. 2265-77, 2010.
        const string RepIEEEStyle = RepName + @"\, " + "(" + @"[Vv]ol\. " + RepVolume + @"\, " + @"([Nn]o\. " + RepNo + @"\, )?" + @"pp\. " + RepPages + @"\, " + @"(" + RepMonth + @" )?" + RepYear + "|to be published)";
        static Regex ReIEEEStyle { get; } = new Regex("^" + RepIEEEStyle + @"\.?\s*$", RegexOptions.Compiled);
        static Regex ReIEEEStyleP { get; } = new Regex(@"\b" + RepIEEEStyle + @"\.", RegexOptions.Compiled);

        public static IEnumerable<PCommand> MakeCommand(string text)
        {
            var commands = new List<PCommand>();

            void ProcessACSStyle(Match match)
            {
                Group g;
                g = match.Groups["name"];
                commands.Add(new ItalicCommand(g.Index, g.Length));
                g = match.Groups["year"];
                commands.Add(new BoldCommand(g.Index, g.Length));
                g = match.Groups["volume"];
                commands.Add(new ItalicCommand(g.Index, g.Length));
            };

            void ProcessNatureStyle(Match match)
            {
                Group g;
                g = match.Groups["name"];
                commands.Add(new ItalicCommand(g.Index, g.Length));
                g = match.Groups["volume"];
                commands.Add(new BoldCommand(g.Index, g.Length));
            };

            void ProcessIEEEStyle(Match match)
            {
                Group g;
                g = match.Groups["name"];
                commands.Add(new ItalicCommand(g.Index, g.Length));
            };

            {
                Match match;
                match = ReACSStyle.Match(text);
                if (match.Success)
                {
                    ProcessACSStyle(match);
                    goto L_Exit;
                }
                match = ReNatureStyle.Match(text);
                if (match.Success)
                {
                    ProcessNatureStyle(match);
                    goto L_Exit;
                }
                match = ReIEEEStyle.Match(text);
                if (match.Success)
                {
                    ProcessIEEEStyle(match);
                    goto L_Exit;
                }
            }

            foreach (Match match in ReACSStyleP.Matches(text))
                ProcessACSStyle(match);

            foreach (Match match in ReNatureStyleP.Matches(text))
                ProcessNatureStyle(match);

            foreach (Match match in ReIEEEStyleP.Matches(text))
                ProcessIEEEStyle(match);

            L_Exit:
            return commands;
        }
    }
}
