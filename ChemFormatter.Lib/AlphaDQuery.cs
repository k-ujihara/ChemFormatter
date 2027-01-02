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
    public static class AlphaDQuery
    {
        const string Temperature = @"[0-9]{2}(?:\.[0-9])?(?: ?°C)?";
        const string Sign = @"[+\-\u2010\u2212\u2013±]";

        // Signs such as = and ~ before the value.
        const string BeforeValue = @"[=:~\u223c\u2248]";

        /// <summary>
        /// [α]<sub>D</sub><sup>20</sup> +25.4° (<i>c</i> 1.23, CHCl<sub>3</sub>).
        /// The temperature is also written before D, or after a space if a value follows. The conditions are in parentheses,
        /// or after a comma, as in [α]25D = +14.6, c = 2.0, in MeOH.
        /// </summary>
        public static Regex ReAlphaD20 = new Regex(@"\[(?<a>a|α)\] ?(?:(?<temp>" + Temperature + ") ?(?<d>D)|(?<d>D)(?:(?<temp>" + Temperature + ")| (?<temp>" + Temperature + ")(?= ?(?:" + BeforeValue + "|" + Sign + @")))?)(?!\w)"
            + "(?:(?: ?(?:" + BeforeValue + @"|was |of )){0,2} ?(?:(?:\u2014|" + Sign + @") ?)?[0-9]+(?:\.[0-9]+)?(?: ?± ?[0-9]+(?:\.[0-9]+)?)? ?°?)?"
            + @"(?: ?\((?<conditions>[^()\[\]\r\n]*)\)|,? (?<conditions>c(?:\.? ?= ?|\. ?| )[0-9]+(?:\.[0-9]+)?(?:, (?:in )?[A-Za-z0-9/]+)?))?", RegexOptions.Compiled);
        static Regex ReConcentration { get; } = new Regex("(?<=^|[,;] )c(?=\\.? ?=? ?[0-9])", RegexOptions.Compiled);
        // Solvents with digits. Without a concentration, the conditions are read only if they are the names of solvents, as in (CHCl3) and (in CH3OH/H2O).
        const string SolventsWithDigits = "CHCl3 CDCl3 CH2Cl2 CCl4 CH3OH CD3OD C2H5OH CF3CH2OH CH3CN CD3CN H2O D2O C6H6 C5H5N CS2 CH3NO2";
        static readonly string Solvent = "(?:" + SolventsWithDigits.Replace(' ', '|') + "|[A-Za-z]+)";
        static Regex ReSolvents { get; } = new Regex("^(?:in )?" + Solvent + @"(?:[/:,\-\u2010\u2013 ]+" + Solvent + @")*\z", RegexOptions.Compiled);
        static Regex ReSolventDigits { get; } = new Regex("(?<=[A-Za-z)])(?<!(?:^|[,;] )c)[0-9]+", RegexOptions.Compiled);

        public static IEnumerable<PCommand> MakeCommand(string text)
        {
            var commands = new List<PCommand>();

            foreach (Match match in ReAlphaD20.Matches(text))
            {
                Group g;
                g = match.Groups["a"];
                if (g.Value != "α")
                    commands.Add(new ReplaceStringCommand(g.Index, g.Length, "α"));
                g = match.Groups["d"];
                commands.Add(new SubscriptCommand(g.Index, g.Length));
                g = match.Groups["temp"];
                if (g.Success)
                    commands.Add(new SuperscriptCommand(g.Index, g.Length));
                g = match.Groups["conditions"];
                // Without a concentration, the parentheses may contain anything, such as (Table S2).
                if (g.Success && (ReConcentration.IsMatch(g.Value) || ReSolvents.IsMatch(g.Value)))
                {
                    foreach (Match c in ReConcentration.Matches(g.Value))
                        commands.Add(new ItalicCommand(g.Index + c.Index, c.Length));
                    foreach (Match digits in ReSolventDigits.Matches(g.Value))
                        commands.Add(new SubscriptCommand(g.Index + digits.Index, digits.Length));
                }
            }

            return commands;
        }
    }
}
