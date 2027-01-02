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

using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;

namespace ChemFormatter
{
    public class NMRSpectrumQuery
    {
        public static NMRFormat DefaultFormat = NMRFormat.IPJC;
        
        const string RepShift = @"(?<shift>(?:\+|" + Utility.Minus + @")?\d+(?:\.\d*)?(?:(?: ?" + Utility.Range + @" ?| to )(?:\+|" + Utility.Minus + @")?\d+(?:\.\d*)?)?)";
        // 1.35 ppm (s, 3H). The unit is left out of the table.
        const string RepTextShift = RepShift + "(?: ?ppm)?";
        const string Rep3H = @"(?<integration>\d+(?:\.\d+)? ?(?!Hz)[A-Z][a-z]?)";
        // qi, qu, st, and sxt are short for quintet or sextet. c, ls, and sl are Spanish or Portuguese: cuarteto and broad singlet.
        const string RepPattern = @"(?<pattern>(?:(?:br\.?|app?\.?|broad),? |br?\.?)?(?:m|s|h|c|oct|[dtqp]{1,5}|d[hm]|ds|qn|qi|qu|quint?|quintet|st|sxt|sext|sextet|sept?|septet|hept|heptet|heptuplet|ls|sl)\.?(?:,? ?br\.?|,? broad)?|br\.?)";
        const string RepJvalue = @"(?<JValue>\d+(?:\.\d+)?)(?:\s*Hz)?";
        const string RepJvalues = RepJvalue + @"(?:\s*\,\s*" + RepJvalue + ")*";
        const string Separator = @"(?:\s*[,;]\s*(?:and )?| and )";
        // A name such as J7,6, 3J3,4, 2JHF, or Jtrans.
        const string Atoms = @"[A-Za-z0-9*'\u2032\u2033]{1,8}";
        const string Label = @"(?:[1-9] ?)?J(?: ?\(?" + Atoms + @"(?:(?:, ?|[\-\u2010\u2013/])" + Atoms + @")*\)?)?";
        const string UnnamedJvalue = @"\d+(?:\.\d+)?(?:\s*Hz)?";
        const string LabeledJ = "(?:" + Label + " ?= ?)*" + Label + " ?[=<] ?" + UnnamedJvalue + "(?:" + Separator + UnnamedJvalue + ")*";
        const string RepLabeled = "(?<labeled>" + LabeledJ + "(?:" + Separator + LabeledJ + ")*)";
        // J1 and J2 are read as the first and the second value. Others, such as 3J, say more than their order.
        const string RepTextJvalues = "(?:J[1-9]? ?= ?" + RepJvalue + "(?:" + Separator + "(?:J[1-9]? ?= ?)?" + RepJvalue + ")*|" + RepLabeled + ")";
        const string RepTableComment = @"(?<comment>[^\t\r\n]*)";
        // Data that were not read must not be hidden in the comment: coupling constants, integrations, lone numbers, and the next
        // peak, which follows a closing parenthesis.
        const string RepNotRead = "(?!.*(?:" + Label + @" ?[=<]|\d ?Hz))(?!(?:.*[,;])? ?\d+(?:\.\d+)?(?: ?H)?(?:[,;]|\)?$))";
        const string RepShortComment = "(?<comment>" + RepNotRead + @"\S*)";
        const string RepComment = "(?<comment>" + RepNotRead + @"(?:[^()\r\n]|\((?:[^()\r\n]|\([^()\r\n]*\))*\))*)";
        // A comment before the coupling constants, as in 6.97 (d, 1H, H-7, J7,6 = 3.6 Hz).
        const string OtherData = Label + @" ?[=<]|\d ?Hz";
        const string NumberInList = @"\d+(?:\.\d+)?(?: ?H)?[,;]";
        const string RepCommentBeforeJ = "(?<comment>(?! ?" + NumberInList + ")(?:(?!" + OtherData + "|[,;] ?" + NumberInList + @")(?:[^()\r\n]|\((?:(?!" + OtherData + @")[^()\r\n]|\([^()\r\n]*\))*\)))+?)";

        /// <summary>
        /// Regular expression for '1.23\td\t7.3\t1H\tC<i>H</i><sub>3</sub>.'
        /// </summary>
        public static Regex ReTabSpecSIPJ = new Regex("^" + RepShift + @"(\t(?:" + Rep3H + ")?)?(?:\t(?:" + RepPattern + @")?)?(?:\t(?:" + RepJvalues + "|" + RepLabeled + @")?)?(?:\t" + RepTableComment + ")?$", RegexOptions.Compiled);

        /// <summary>
        /// Regular expression for '1.23\t1H\td\t7.3\tC<i>H</i><sub>3</sub>.'
        /// </summary>
        public static Regex ReTabSpecSPJI = new Regex("^" + RepShift + "(\t(" + RepPattern + ")?)?(\t(" + RepJvalues + "|" + RepLabeled + @")?)?(\t(" + Rep3H + ")?)?(\t" + RepTableComment + ")?$", RegexOptions.Compiled);

        /// <summary>
        /// Regular expression for '14.6 (<i>C</i>H<sub>3</sub>).' A single letter is a comment, because it is often the name of an atom.
        /// </summary>
        public static Regex ReRsSC = new Regex("^" + RepTextShift + @" \(" + RepShortComment + @"\)$", RegexOptions.Compiled);

        /// <summary>
        /// Regular expression for '1.23 (1H, d, <i>J</i> = 7.3 Hz).'
        /// </summary>
        public static Regex ReRsSIPJC = new Regex("^" + RepTextShift + @"( \(" + Rep3H + "(, ?" + RepPattern + "(, ?" + RepTextJvalues + ")?)?([,;] ?" + RepComment + @")?\))?$", RegexOptions.Compiled);

        /// <summary>
        /// Regular expression for '1.23 (d, <i>J</i> = 7.3 Hz, 1H).'
        /// </summary>
        public static Regex ReRsSPJIC = new Regex("^" + RepTextShift + @" \((" + RepPattern + "(, ?" + RepTextJvalues + ")?, ?)?" + Rep3H + "([,;] ?" + RepComment + @")?\)$", RegexOptions.Compiled);

        /// <summary>
        /// Regular expression for '1.23 (d, 1H, <i>J</i> = 7.3 Hz).'
        /// </summary>
        public static Regex ReRsSPIJC = new Regex("^" + RepTextShift + @" \(" + RepPattern + ", ?" + Rep3H + ", ?" + RepTextJvalues + "([,;] ?" + RepComment + @")?\)$", RegexOptions.Compiled);

        /// <summary>
        /// Regular expression for '14.6 (d, <i>J</i> = 7.3 Hz).'
        /// </summary>
        public static Regex ReRsSPJC = new Regex("^" + RepTextShift + @" \(" + RepPattern + ", ?" + RepTextJvalues + "([,;] ?" + RepComment + @")?\)$", RegexOptions.Compiled);

        /// <summary>
        /// Regular expression for '14.6 (d, CH).'
        /// </summary>
        public static Regex ReRsSPC = new Regex("^" + RepTextShift + @" \(" + RepPattern + "[,;] ?" + RepComment + @"\)$", RegexOptions.Compiled);

        /// <summary>
        /// Regular expression for '1.23 (1H, d, CH, <i>J</i> = 7.3 Hz).'
        /// </summary>
        public static Regex ReRsSIPCJ = new Regex("^" + RepTextShift + @" \((?:" + Rep3H + ", ?)?" + RepPattern + "[,;] ?" + RepCommentBeforeJ + "[,;] ?" + RepTextJvalues + @"\)$", RegexOptions.Compiled);

        /// <summary>
        /// Regular expression for '1.23 (d, 1H, CH, <i>J</i> = 7.3 Hz).'
        /// </summary>
        public static Regex ReRsSPICJ = new Regex("^" + RepTextShift + @" \(" + RepPattern + ", ?" + Rep3H + "[,;] ?" + RepCommentBeforeJ + "[,;] ?" + RepTextJvalues + @"\)$", RegexOptions.Compiled);

        /// <summary>In the order to try.</summary>
        static readonly Regex[] TextRegexes = { ReRsSIPJC, ReRsSPJIC, ReRsSPIJC, ReRsSC, ReRsSPJC, ReRsSPC, ReRsSIPCJ, ReRsSPICJ };

        public NMRSpectrumQuery()
        {
        }

        public NMRFormat Format { get; set; } = DefaultFormat;

        public List<PCommand> MakeSpecCommandFromTab(string tabText)
        {
            var commands = new List<PCommand>();

            int removeStart = 0;
            UnselectDelta(ref removeStart, ref tabText);
            if (tabText.StartsWith("\r"))
            {
                tabText = tabText.Substring(1);
                removeStart += 1;
            }
            {
                var trim = tabText.TrimEnd();
                if (trim.EndsWith("\r."))
                    tabText = trim.Substring(0, trim.Length - 1);
            }
            commands.Add(new ChangeSelectionCommand(removeStart, tabText.Length));

            commands.Add(new MoveToCommand(tabText.Length));
            commands.Add(new FontResetCommand());

            bool isFirst = true;
            foreach (var lineInfo in new LineReader(tabText))
            {
                if (isFirst)
                    isFirst = false;
                else
                    commands.Add(new TypeTextCommand(", "));

                Match match;
                match = MatchTabSeparatedSpec(lineInfo.Text);
                if (!match.Success)
                    return null;
                PeakInfo info = CreatePeakInfo(match, lineInfo.Index);

                commands.Add(new TypeTextCommand(info.ChemicalShift));
                AddSpecIPJC(commands, info);
            }
            commands.Add(new ReplaceStringCommand(0, tabText.Length, ""));
            commands.Add(new MoveToCommand(0));
            commands.Add(new TypeBackspaceCommand());

            return commands;
        }

        internal void AddSpecIPJC(List<PCommand> commands, PeakInfo info)
        {
            bool isFirst = true;
            if (info.Integration != null || info.Pattern != null || info.JValues != null || info.LabeledJRange != null || info.CommentRange != null)
            {
                commands.Add(new TypeTextCommand(" ("));

                foreach (var action in Format.ActionsToSpec)
                    isFirst = action(commands, info, isFirst);

                if (info.CommentRange != null)
                {
                    if (isFirst)
                        isFirst = false;
                    else
                        commands.Add(new TypeTextCommand(", "));
                    commands.Add(new CopyAndPasteCommand(info.CommentRange.Start, info.CommentRange.Length));
                    commands.Add(new FontResetCommand());
                }
                commands.Add(new TypeTextCommand(")"));
            }
        }

        internal static bool AddSpecI(List<PCommand> commands, PeakInfo info, bool isFirst)
        {
            if (info.Integration != null)
            {
                if (isFirst)
                    isFirst = false;
                else
                    commands.Add(new TypeTextCommand(", "));
                commands.Add(new TypeTextCommand(info.Integration));
            }

            return isFirst;
        }

        internal static bool AddSpecPJ_I(List<PCommand> commands, PeakInfo info, bool isFirst)
            => AddSpecPJ(commands, info, isFirst, true);

        internal static bool AddSpecPJ_N(List<PCommand> commands, PeakInfo info, bool isFirst)
            => AddSpecPJ(commands, info, isFirst, false);

        internal static bool AddSpecPJ(List<PCommand> commands, PeakInfo info, bool isFirst, bool italic)
        {
            if (info.Pattern != null)
            {
                if (isFirst)
                    isFirst = false;
                else
                    commands.Add(new TypeTextCommand(", "));
                commands.Add(new TypeTextCommand(info.Pattern));
            }
            if (info.JValues != null)
            {
                if (isFirst)
                    isFirst = false;
                else
                    commands.Add(new TypeTextCommand(", "));
                if (italic)
                    commands.Add(new EnableItalicCommand());
                commands.Add(new TypeTextCommand("J"));
                if (italic)
                    commands.Add(new FontResetCommand());
                commands.Add(new TypeTextCommand($" = {string.Join(", ", info.JValues)} Hz"));
            }
            if (info.LabeledJRange != null)
            {
                if (isFirst)
                    isFirst = false;
                else
                    commands.Add(new TypeTextCommand(", "));
                commands.Add(new CopyAndPasteCommand(info.LabeledJRange.Start, info.LabeledJRange.Length, info.LabeledJFormats.Where(n => italic || !(n is ItalicCommand)).ToList()));
                commands.Add(new FontResetCommand());
            }

            return isFirst;
        }

        public List<PCommand> MakeTabCommandFromSpec(string specText)
        {
            var commands = new List<PCommand>();

            int removeStart = 0;
            UnselectDelta(ref removeStart, ref specText);
            specText = specText.TrimEnd();
            if (specText.EndsWith("."))
                specText = specText.Substring(0, specText.Length - 1);

            commands.Add(new ChangeSelectionCommand(removeStart, specText.Length));
            commands.Add(new MoveToCommand(specText.Length));

            foreach (var lineInfo in new ListReader(specText))
            {
                Match match;
                match = MatchNMRSpec(lineInfo.Text);
                if (!match.Success)
                    return null;
                PeakInfo info = CreatePeakInfo(match, lineInfo.Index);
                AddTabIPJC(commands, info);
            }
            commands.Add(new TypeParagraphCommand());
            commands.Add(new ReplaceStringCommand(0, specText.Length, ""));

            return commands;
        }

        internal void AddTabIPJC(List<PCommand> commands, PeakInfo info)
        {
            commands.Add(new TypeParagraphCommand());
            commands.Add(new FontResetCommand());
            commands.Add(new TypeTextCommand(info.ChemicalShift));
            foreach (var action in Format.ActionsToTab)
                action(commands, info);
            commands.Add(new TypeTextCommand("\t"));
            if (info.CommentRange != null)
                commands.Add(new CopyAndPasteCommand(info.CommentRange.Start, info.CommentRange.Length));
        }

        internal static void AddTabI(List<PCommand> commands, PeakInfo info)
        {
            commands.Add(new TypeTextCommand("\t"));
            if (info.Integration != null)
                commands.Add(new TypeTextCommand(info.Integration));
        }

        internal static void AddTabPJ_I(List<PCommand> commands, PeakInfo info)
            => AddTabPJ(commands, info, true);

        internal static void AddTabPJ_N(List<PCommand> commands, PeakInfo info)
            => AddTabPJ(commands, info, false);

        internal static void AddTabPJ(List<PCommand> commands, PeakInfo info, bool italic)
        {
            commands.Add(new TypeTextCommand("\t"));
            if (info.Pattern != null)
                commands.Add(new TypeTextCommand(info.Pattern));
            commands.Add(new TypeTextCommand("\t"));
            if (info.JValues != null)
                commands.Add(new TypeTextCommand(string.Join(", ", info.JValues)));
            if (info.LabeledJRange != null)
            {
                commands.Add(new CopyAndPasteCommand(info.LabeledJRange.Start, info.LabeledJRange.Length, info.LabeledJFormats.Where(n => italic || !(n is ItalicCommand)).ToList()));
                commands.Add(new FontResetCommand());
            }
        }

        private static void UnselectDelta(ref int removeStart, ref string text)
        {
            {
                var trim = text.TrimStart();
                removeStart += (text.Length - trim.Length);
                text = trim;
            }
            if (text.StartsWith("δ"))
            {
                text = text.Substring(1);
                removeStart++;
            }
            {
                var trim = text.TrimStart();
                removeStart += (text.Length - trim.Length);
                text = trim;
            }
        }

        public IEnumerable<PCommand> MakeCommand(string text)
        {
            List<PCommand> commands;

            commands = MakeSpecCommandFromTab(text);
            if (commands != null)
                return commands;

            commands = MakeTabCommandFromSpec(text);
            if (commands != null)
                return commands;

            return Array.Empty<PCommand>();
        }

        public static Match MatchNMRSpec(string text)
        {
            var match = Match.Empty;
            foreach (var regex in TextRegexes)
            {
                match = regex.Match(text);
                if (match.Success)
                    break;
            }
            return match;
        }

        public static Match MatchTabSeparatedSpec(string text)
        {
            Match match;
            match = ReTabSpecSIPJ.Match(text);
            if (match.Success && match.Groups["integration"].Success)
                goto L_Return;
            match = ReTabSpecSPJI.Match(text);
            if (match.Success && match.Groups["integration"].Success)
                goto L_Return;
            match = ReTabSpecSIPJ.Match(text);
            if (match.Success)
                goto L_Return;
            match = ReTabSpecSPJI.Match(text);
            L_Return:
            return match;
        }

        /// <summary>The number of bonds, J, and the names of atoms, as in 3J6,7. The number in J1 and J2 belongs to the symbol. Names in parentheses are not formatted.</summary>
        private static readonly Regex ReLabelParts = new Regex(@"(?<![A-Za-z0-9.])(?:(?<bonds>[1-9]) ?)?(?<symbol>J(?:[1-9](?= ?[=<]))?)(?: ?(?<atoms>" + Atoms + @"(?:(?:, ?|[\-\u2010\u2013/])" + Atoms + ")*)(?= ?[=<]))?", RegexOptions.Compiled);

        private static List<RangeCommand> MakeLabelFormats(string labeled)
        {
            var formats = new List<RangeCommand>();
            foreach (Match m in ReLabelParts.Matches(labeled))
            {
                if (m.Groups["bonds"].Success)
                    formats.Add(new SuperscriptCommand(m.Groups["bonds"].Index, m.Groups["bonds"].Length));
                formats.Add(new ItalicCommand(m.Groups["symbol"].Index, m.Groups["symbol"].Length));
                if (m.Groups["atoms"].Success)
                    formats.Add(new SubscriptCommand(m.Groups["atoms"].Index, m.Groups["atoms"].Length));
            }
            return formats;
        }

        public static PeakInfo CreatePeakInfo(Match match, int rangeShift)
        {
            PeakInfo info = new PeakInfo
            {
                ChemicalShift = Utility.ToHyphenMinus(match.Groups["shift"].Value)
            };

            {
                var g = match.Groups["integration"];
                if (g.Success)
                {
                    var s = g.Value.Trim();
                    if (s.Length > 0)
                        info.Integration = g.Value;
                }
            }
            {
                var g = match.Groups["pattern"];
                if (g.Success)
                {
                    var s = g.Value.Trim();
                    if (s.Length > 0)
                        info.Pattern = g.Value;
                }
            }
            {
                var jinfo = new List<string>();
                foreach (Capture c in match.Groups["JValue"].Captures)
                {
                    jinfo.Add(c.Value);
                }
                info.JValues = jinfo.Count == 0 ? null : jinfo;
            }
            {
                var g = match.Groups["labeled"];
                if (g.Success)
                {
                    info.LabeledJRange = new Range(g.Index + rangeShift, g.Length);
                    info.LabeledJFormats = MakeLabelFormats(g.Value);
                }
            }
            {
                var g = match.Groups["comment"];
                if (g.Captures.Count > 0)
                {
                    var s = g.Value.Trim();
                    if (s.Length > 0)
                        info.CommentRange = new Range(g.Index + rangeShift, g.Length);
                }
            }

            return info;
        }
    }

    public class PeakInfo
    {
        public string ChemicalShift { get; set; }
        public string Integration { get; set; }
        public string Pattern { get; set; }
        public IList<string> JValues { get; set; }
        /// <summary>Coupling constants that name atoms or the number of bonds, as in 3J3,4 = 7.9 Hz. They are kept as they are, with the formatting.</summary>
        public Range LabeledJRange { get; set; }
        /// <summary>Formatting for the parts of LabeledJRange. The positions are in that range.</summary>
        public IReadOnlyList<RangeCommand> LabeledJFormats { get; set; }
        public Range CommentRange { get; set; }

        public override string ToString()
        {
            var sb = new StringBuilder();
            sb.Append(ChemicalShift).Append(" (").Append(Integration);
            if (Pattern != null)
                sb.Append(", ").Append(Pattern);
            if (JValues != null)
                sb.Append(", J = ").Append(string.Join(", ", JValues)).Append("Hz");
            if (LabeledJRange != null)
                sb.Append(", J ").Append($"from {LabeledJRange.Start} to {LabeledJRange.Start + LabeledJRange.Length}");
            if (CommentRange != null)
                sb.Append(", ").Append($"from {CommentRange.Start} to {CommentRange.Start + CommentRange.Length}");
            sb.Append(")");
            return sb.ToString();
        }
    }
}
