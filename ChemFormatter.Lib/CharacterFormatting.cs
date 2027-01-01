using System;
using System.Collections.Generic;
using System.Linq;

namespace ChemFormatter
{
    /// <summary>
    /// Uses Unicode characters such as ₃ instead of formatting as subscript, superscript, or small capitals.
    /// The same rules are in ChemFormatter.WebAddIn/src/core/unicode.ts.
    /// </summary>
    public static class CharacterFormatting
    {
        /// <summary>
        /// When a character is missing in Unicode, such as the subscript D, the command stays as it is.
        /// So it does when the character has two chars, such as the superscript q, unless the setting for them is on.
        /// </summary>
        public static Func<string, IEnumerable<PCommand>> WithCharacters(Func<string, IEnumerable<PCommand>> makeCommand)
            => WithCharacters(makeCommand, UserSettings.Default.UseSurrogatePairs);

        public static Func<string, IEnumerable<PCommand>> WithCharacters(Func<string, IEnumerable<PCommand>> makeCommand, bool withSurrogatePairs)
            => text => MakeCommand(text, makeCommand, withSurrogatePairs);

        /// <summary>The text after the commands, without the formatting that characters cannot express.</summary>
        public static string Format(string text, Func<string, IEnumerable<PCommand>> makeCommand, bool withSurrogatePairs = false)
        {
            foreach (var command in MakeCommand(text, makeCommand, withSurrogatePairs))
            {
                if (command is CharacterCommand character)
                    text = Replace(text, character, character.Character);
                else if (command is ReplaceStringCommand replace)
                    text = Replace(text, replace, replace.Replacement);
            }
            return text;
        }

        static string Replace(string text, RangeCommand range, string replacement)
            => text.Substring(0, range.Start) + replacement + text.Substring(range.Start + range.Length);

        /// <summary>A char of the plain text, and where it is in the original text.</summary>
        class PlainChar
        {
            public char Char;
            public string Original;
            public int Start;
        }

        /// <summary>A character such as the superscript q has two chars in the original text.</summary>
        static List<PlainChar> ToPlain(string text, bool withSurrogatePairs)
        {
            var list = new List<PlainChar>();
            int start = 0;
            foreach (var c in StyleByCharQuery.SplitCharacters(text))
            {
                if (StyleByCharQuery.SmallCapitalRevTable.TryGetValue(c, out char plain)
                 || StyleByCharQuery.SubscriptRevTable.TryGetValue(c, out plain)
                 || StyleByCharQuery.SuperscriptRevTable.TryGetValue(c, out plain) && (withSurrogatePairs || c.Length == 1))
                    list.Add(new PlainChar { Char = plain, Original = c, Start = start });
                else
                    list.AddRange(c.Select((n, i) => new PlainChar { Char = n, Original = n.ToString(), Start = start + i }));
                start += c.Length;
            }
            return list;
        }

        static IEnumerable<PCommand> MakeCommand(string text, Func<string, IEnumerable<PCommand>> makeCommand, bool withSurrogatePairs)
        {
            // Text that was formatted before is analyzed as if it were plain, so that it can be formatted again.
            var plain = ToPlain(text, withSurrogatePairs);
            int startOf(int index) => index < plain.Count ? plain[index].Start : text.Length;
            var commands = new List<PCommand>();
            // Commands can overlap, and the last one counts.
            var chars = new SortedDictionary<int, string>();

            foreach (var command in makeCommand(new string(plain.Select(n => n.Char).ToArray())))
            {
                var range = command as RangeCommand;
                var chosen = range == null ? null : plain.Skip(range.Start).Take(range.Length).ToList();
                var first = range?.Start ?? 0;
                if (range != null)
                {
                    range.Start = startOf(first);
                    range.Length = startOf(first + chosen.Count) - range.Start;
                }
                var convert = GetConverter(command, chosen?.FirstOrDefault()?.Original, withSurrogatePairs);
                if (convert == null)
                {
                    commands.Add(command);
                    continue;
                }
                var converted = chosen.Select(n => convert(n.Char)).ToArray();
                var isMissing = converted.Contains(null);
                if (isMissing)
                    commands.Add(command);
                for (int i = 0; i < converted.Length; i++)
                {
                    if (isMissing)
                        chars.Remove(first + i);
                    else
                        chars[first + i] = converted[i];
                }
            }
            // From the end, because a character can have two chars, which moves the text after it.
            commands.AddRange(chars.Reverse().Where(n => n.Value != plain[n.Key].Original).Select(n => new CharacterCommand(plain[n.Key].Start, plain[n.Key].Original.Length, n.Value)));
            return commands;
        }

        /// <summary>Null for other commands. The converter returns null when Unicode has no such character.</summary>
        static Func<char, string> GetConverter(PCommand command, string current, bool withSurrogatePairs)
        {
            string toSuperscript(char c) => StyleByCharQuery.TryGetSuperscript(ToHyphenMinus(c), withSurrogatePairs, out var superscript) ? superscript : null;
            switch (command)
            {
                case SmallCapitalCommand _:
                    return c => StyleByCharQuery.ToSmallCapitals(c.ToString());
                case SubscriptCommand _:
                    return ToSubscript;
                case SuperscriptCommand _:
                    return toSuperscript;
                case ChangeScriptCommand _:
                    if (StyleByCharQuery.SubscriptRevTable.ContainsKey(current))
                        return toSuperscript;
                    if (StyleByCharQuery.SuperscriptRevTable.ContainsKey(current))
                        return c => c.ToString();
                    return ToSubscript;
                default:
                    return null;
            }
        }

        static string ToSubscript(char c) => StyleByCharQuery.SubscriptConversionTable.TryGetValue(ToHyphenMinus(c), out var subscript) ? subscript : null;
        static char ToHyphenMinus(char c) => Utility.ToHyphenMinus(c.ToString())[0];
    }
}
