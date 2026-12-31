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

namespace ChemFormatter
{
    /// <summary>
    /// Convert <sup>13</sup>CHCl<sub>3</sub> to ¹³CHCl₃
    /// </summary>
    public static class StyleByCharQuery
    {
        public static Dictionary<char, char> SubscriptConversionTable { get; } = new Dictionary<char, char>()
        {
            ['a'] = 'ₐ',
            ['e'] = 'ₑ',
            ['h'] = 'ₕ',
            ['i'] = 'ᵢ',
            ['j'] = 'ⱼ',
            ['k'] = 'ₖ',
            ['l'] = 'ₗ',
            ['m'] = 'ₘ',
            ['n'] = 'ₙ',
            ['o'] = 'ₒ',
            ['p'] = 'ₚ',
            ['s'] = 'ₛ',
            ['r'] = 'ᵣ',
            ['u'] = 'ᵤ',
            ['v'] = 'ᵥ',
            ['x'] = 'ₓ',
            ['0'] = '₀',
            ['1'] = '₁',
            ['2'] = '₂',
            ['3'] = '₃',
            ['4'] = '₄',
            ['5'] = '₅',
            ['6'] = '₆',
            ['7'] = '₇',
            ['8'] = '₈',
            ['9'] = '₉',
            ['+'] = '₊',
            ['-'] = '₋',
            ['='] = '₌',
            ['('] = '₍',
            [')'] = '₎',
        };

        public static Dictionary<char, char> SuperscriptConversionTable { get; } = new Dictionary<char, char>()
        {
            ['A'] = 'ᴬ',
            ['B'] = 'ᴮ',
            ['D'] = 'ᴰ',
            ['E'] = 'ᴱ',
            ['G'] = 'ᴳ',
            ['H'] = 'ᴴ',
            ['I'] = 'ᴵ',
            ['J'] = 'ᴶ',
            ['K'] = 'ᴷ',
            ['L'] = 'ᴸ',
            ['M'] = 'ᴹ',
            ['N'] = 'ᴺ',
            ['O'] = 'ᴼ',
            ['P'] = 'ᴾ',
            ['R'] = 'ᴿ',
            ['T'] = 'ᵀ',
            ['U'] = 'ᵁ',
            ['V'] = 'ⱽ',
            ['W'] = 'ᵂ',
            ['a'] = 'ᵃ',
            ['b'] = 'ᵇ',
            ['c'] = 'ᶜ',
            ['d'] = 'ᵈ',
            ['e'] = 'ᵉ',
            ['g'] = 'ᵍ',
            ['h'] = 'ʰ',
            ['i'] = 'ⁱ',
            ['j'] = 'ʲ',
            ['k'] = 'ᵏ',
            ['l'] = 'ˡ',
            ['m'] = 'ᵐ',
            ['n'] = 'ⁿ',
            ['o'] = 'ᵒ',
            ['p'] = 'ᵖ',
            ['r'] = 'ʳ',
            ['t'] = 'ᵗ',
            ['u'] = 'ᵘ',
            ['v'] = 'ᵛ',
            ['w'] = 'ʷ',
            ['x'] = 'ˣ',
            ['y'] = 'ʸ',
            ['z'] = 'ᶻ',
            ['0'] = '⁰',
            ['1'] = '¹',
            ['2'] = '²',
            ['3'] = '³',
            ['4'] = '⁴',
            ['5'] = '⁵',
            ['6'] = '⁶',
            ['7'] = '⁷',
            ['8'] = '⁸',
            ['9'] = '⁹',
            ['+'] = '⁺',
            ['-'] = '⁻',
            ['='] = '⁼',
            ['('] = '⁽',
            [')'] = '⁾',
        };

        public static Dictionary<char, char> SubscriptRevTable { get; } = MakeRev(SubscriptConversionTable);
        public static Dictionary<char, char> SuperscriptRevTable { get; } = MakeRev(SuperscriptConversionTable);

        // Unicode has no small capital X.
        const string Capitals = "ABCDEFGHIJKLMNOPQRSTUVWYZ";
        const string SmallCapitals = "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡʏᴢ";

        /// <summary>From a capital to a small capital, such as L to ʟ.</summary>
        public static Dictionary<char, char> SmallCapitalConversionTable { get; } = Capitals.Zip(SmallCapitals, (c, small) => new { c, small }).ToDictionary(n => n.c, n => n.small);
        public static Dictionary<char, char> SmallCapitalRevTable { get; } = MakeRev(SmallCapitalConversionTable);

        /// <summary>Letters without a small capital stay as they are.</summary>
        public static string ToSmallCapitals(string text)
            => new string(text.Select(c => SmallCapitalConversionTable.TryGetValue(char.ToUpperInvariant(c), out char small) ? small : c).ToArray());

        /// <summary>A mathematical character, and the formatting that it stands for.</summary>
        public class MathCharacter
        {
            public char Plain { get; internal set; }
            /// <summary>Two chars, except the serif italic h, which Unicode has elsewhere.</summary>
            public string Text { get; internal set; }
            public bool Bold { get; internal set; }
            public bool Italic { get; internal set; }
            public bool SansSerif { get; internal set; }
        }

        static readonly List<MathCharacter> MathCharacters = MakeMathCharacters();
        static readonly Dictionary<Tuple<char, bool, bool, bool>, MathCharacter> MathConversionTable = MathCharacters.ToDictionary(n => Tuple.Create(n.Plain, n.Bold, n.Italic, n.SansSerif));
        static readonly HashSet<char> MathSources = new HashSet<char>(MathCharacters.Select(n => n.Plain));
        public static Dictionary<string, MathCharacter> MathRevTable { get; } = MathCharacters.ToDictionary(n => n.Text);

        /// <summary>
        /// Finds the character for bold, italic, or both. A bold italic digit gives the bold one, so the italic formatting has to stay.
        /// Unicode has no sans-serif italic Greek letters, so those are serif.
        /// </summary>
        public static bool TryGetMathCharacter(char c, bool bold, bool italic, bool sansSerif, out MathCharacter math)
            => MathConversionTable.TryGetValue(Tuple.Create(c, bold, italic, sansSerif), out math)
            || (bold ? MathConversionTable.TryGetValue(Tuple.Create(c, true, false, sansSerif), out math)
                : MathConversionTable.TryGetValue(Tuple.Create(c, bold, italic, false), out math));

        private static List<MathCharacter> MakeMathCharacters()
        {
            var list = new List<MathCharacter>();
            void add(bool bold, bool italic, bool sansSerif, char first, int count, int start)
            {
                for (int i = 0; i < count; i++)
                {
                    var c = (char)(first + i);
                    // There is no letter between Ρ and Σ.
                    if (char.IsLetterOrDigit(c))
                        list.Add(new MathCharacter { Plain = c, Text = c == 'h' && !bold && !sansSerif ? "ℎ" : char.ConvertFromUtf32(start + i), Bold = bold, Italic = italic, SansSerif = sansSerif });
                }
            }
            add(true, false, false, 'A', 26, 0x1D400);
            add(true, false, false, 'a', 26, 0x1D41A);
            add(true, false, false, 'Α', 25, 0x1D6A8);
            add(true, false, false, 'α', 25, 0x1D6C2);
            // Digits have only a bold form.
            add(true, false, false, '0', 10, 0x1D7CE);
            add(false, true, false, 'A', 26, 0x1D434);
            add(false, true, false, 'a', 26, 0x1D44E);
            add(false, true, false, 'Α', 25, 0x1D6E2);
            add(false, true, false, 'α', 25, 0x1D6FC);
            add(true, true, false, 'A', 26, 0x1D468);
            add(true, true, false, 'a', 26, 0x1D482);
            add(true, true, false, 'Α', 25, 0x1D71C);
            add(true, true, false, 'α', 25, 0x1D736);
            add(true, false, true, 'A', 26, 0x1D5D4);
            add(true, false, true, 'a', 26, 0x1D5EE);
            add(true, false, true, 'Α', 25, 0x1D756);
            add(true, false, true, 'α', 25, 0x1D770);
            add(true, false, true, '0', 10, 0x1D7EC);
            add(false, true, true, 'A', 26, 0x1D608);
            add(false, true, true, 'a', 26, 0x1D622);
            add(true, true, true, 'A', 26, 0x1D63C);
            add(true, true, true, 'a', 26, 0x1D656);
            add(true, true, true, 'Α', 25, 0x1D790);
            add(true, true, true, 'α', 25, 0x1D7AA);
            return list;
        }

        private static Dictionary<char, char> MakeRev(Dictionary<char, char> map)
        {
            var newMap = new Dictionary<char, char>();
            foreach (var e in map)
                newMap[e.Value] = e.Key;
            return newMap;
        }

        public static SortedSet<char> StylableChars = MakeChars(SubscriptConversionTable.Keys, SuperscriptConversionTable.Keys, Capitals, Capitals.ToLowerInvariant());
        public static SortedSet<char> StyledChars = MakeChars(SubscriptConversionTable.Values, SuperscriptConversionTable.Values, SmallCapitals);

        private static SortedSet<char> MakeChars(params IEnumerable<char>[] lists)
        {
            var chars = new SortedSet<char>();
            foreach (var list in lists)
                chars.UnionWith(list);
            return chars;
        }

        /// <summary>
        /// The commands are in order from the end of the text, because bold and italic characters are longer than the characters they replace, which moves the text after them.
        /// </summary>
        public static IEnumerable<PCommand> MakeCommand(string text) => MakeCommand(text, UserSettings.Default.ConvertBoldItalic, UserSettings.Default.UseSansSerif);

        public static IEnumerable<PCommand> MakeCommand(string text, bool withBoldItalic, bool sansSerif = false)
        {
            var commands = new List<PCommand>();
            for (int i = 0; i < text.Length; i++)
            {
                var length = char.IsSurrogatePair(text, i) ? 2 : 1;
                if (IsStyled(text.Substring(i, length), withBoldItalic))
                    commands.Add(new UnstyleByCharCommand(i, length));
                i += length - 1;
            }
            if (commands.Count == 0)
            {
                for (int i = 0; i < text.Length; i++)
                    if (StylableChars.Contains(text[i]) || withBoldItalic && MathSources.Contains(text[i]))
                        commands.Add(new StyleByCharCommand(i, 1, withBoldItalic, sansSerif));
            }
            commands.Reverse();
            return commands;
        }

        private static bool IsStyled(string c, bool withBoldItalic) => withBoldItalic && MathRevTable.ContainsKey(c) || c.Length == 1 && StyledChars.Contains(c[0]);
    }
}
