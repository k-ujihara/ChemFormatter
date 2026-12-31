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
        /// </summary>
        public static Func<string, IEnumerable<PCommand>> WithCharacters(Func<string, IEnumerable<PCommand>> makeCommand)
            => text => MakeCommand(text, makeCommand);

        /// <summary>The text after the commands, without the formatting that characters cannot express.</summary>
        public static string Format(string text, Func<string, IEnumerable<PCommand>> makeCommand)
        {
            var chars = text.ToCharArray();
            foreach (var command in MakeCommand(text, makeCommand))
            {
                if (command is CharacterCommand character)
                    chars[character.Start] = character.Character;
                else if (command is ReplaceStringCommand replace)
                    replace.Replacement.CopyTo(0, chars, replace.Start, replace.Length);
            }
            return new string(chars);
        }

        static IEnumerable<PCommand> MakeCommand(string text, Func<string, IEnumerable<PCommand>> makeCommand)
        {
            // Text that was formatted before is analyzed as if it were plain, so that it can be formatted again.
            var plain = new string(text.Select(Unstyle).ToArray());
            var commands = new List<PCommand>();
            // Commands can overlap, and the last one counts.
            var chars = new SortedDictionary<int, char>();

            foreach (var command in makeCommand(plain))
            {
                var convert = GetConverter(command, text);
                if (convert == null)
                {
                    commands.Add(command);
                    continue;
                }
                var range = (RangeCommand)command;
                var converted = plain.Substring(range.Start, range.Length).Select(convert).ToArray();
                var isMissing = converted.Contains(null);
                if (isMissing)
                    commands.Add(command);
                for (int i = 0; i < converted.Length; i++)
                {
                    if (isMissing)
                        chars.Remove(range.Start + i);
                    else
                        chars[range.Start + i] = converted[i].Value;
                }
            }
            commands.AddRange(chars.Where(n => n.Value != text[n.Key]).Select(n => new CharacterCommand(n.Key, n.Value)));
            return commands;
        }

        static char Unstyle(char c)
            => StyleByCharQuery.SmallCapitalRevTable.TryGetValue(c, out char plain)
            || StyleByCharQuery.SubscriptRevTable.TryGetValue(c, out plain)
            || StyleByCharQuery.SuperscriptRevTable.TryGetValue(c, out plain) ? plain : c;

        /// <summary>Null for other commands. The converter returns null when Unicode has no such character.</summary>
        static Func<char, char?> GetConverter(PCommand command, string text)
        {
            switch (command)
            {
                case SmallCapitalCommand _:
                    return c => StyleByCharQuery.ToSmallCapitals(c.ToString())[0];
                case SubscriptCommand _:
                    return ToSubscript;
                case SuperscriptCommand _:
                    return ToSuperscript;
                case ChangeScriptCommand cmd:
                    var current = text[cmd.Start];
                    if (StyleByCharQuery.SubscriptRevTable.ContainsKey(current))
                        return ToSuperscript;
                    if (StyleByCharQuery.SuperscriptRevTable.ContainsKey(current))
                        return c => c;
                    return ToSubscript;
                default:
                    return null;
            }
        }

        static char? ToSubscript(char c) => Find(StyleByCharQuery.SubscriptConversionTable, c);
        static char? ToSuperscript(char c) => Find(StyleByCharQuery.SuperscriptConversionTable, c);

        static char? Find(Dictionary<char, char> table, char c)
            => table.TryGetValue(Utility.ToHyphenMinus(c.ToString())[0], out char converted) ? converted : (char?)null;
    }
}
