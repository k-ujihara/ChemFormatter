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
        // All Latin and Greek letters that Unicode has as subscripts and superscripts. Most fonts do not have the newest ones yet: the
        // superscript S (Unicode 17), the superscripts ψ and ω, and the subscripts w, y, and z (Unicode 18). The superscripts q, ψ, and ω have
        // two chars. The minus sign (U+2212) is before the hyphen-minus, so that the characters are changed back to the hyphen-minus.
        const string SubscriptSources = "aehijklmnoprstuvwxyzβγρφχ0123456789+−-=()";
        const string Subscripts = "ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥ₝ₓ₞₟ᵦᵧᵨᵩᵪ₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎";
        const string SuperscriptSources = "ABCDEFGHIJKLMNOPQRSTUVWabcdefghijklmnopqrstuvwxyzβγδθφχψω0123456789+−-=()";
        const string Superscripts = "ᴬᴮꟲᴰᴱꟳᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾꟴᴿ꟱ᵀᵁⱽᵂᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖ𐞥ʳˢᵗᵘᵛʷˣʸᶻᵝᵞᵟᶿᵠᵡ𝿳𝿴⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾";

        public static Dictionary<char, string> SubscriptConversionTable { get; } = Zip(SubscriptSources, Subscripts);
        public static Dictionary<char, string> SuperscriptConversionTable { get; } = Zip(SuperscriptSources, Superscripts);

        public static Dictionary<string, char> SubscriptRevTable { get; } = MakeRev(SubscriptConversionTable);
        public static Dictionary<string, char> SuperscriptRevTable { get; } = MakeRev(SuperscriptConversionTable);

        // Unicode has no small capital X.
        const string Capitals = "ABCDEFGHIJKLMNOPQRSTUVWYZΓΛΠΡΨΩ";
        const string SmallCapitals = "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡʏᴢᴦᴧᴨᴩᴪꭥ";

        /// <summary>From a capital to a small capital, such as L to ʟ.</summary>
        public static Dictionary<char, string> SmallCapitalConversionTable { get; } = Zip(Capitals, SmallCapitals);
        public static Dictionary<string, char> SmallCapitalRevTable { get; } = MakeRev(SmallCapitalConversionTable);

        /// <summary>Superscripts such as q have two chars, and are only found with withSurrogatePairs.</summary>
        public static bool TryGetSuperscript(char c, bool withSurrogatePairs, out string superscript)
            => SuperscriptConversionTable.TryGetValue(c, out superscript) && (withSurrogatePairs || superscript.Length == 1);

        /// <summary>Letters without a small capital stay as they are.</summary>
        public static string ToSmallCapitals(string text)
            => string.Concat(text.Select(c => SmallCapitalConversionTable.TryGetValue(char.ToUpperInvariant(c), out var small) ? small : c.ToString()));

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

        private static Dictionary<char, string> Zip(string from, string to)
            => from.Zip(SplitCharacters(to), (f, t) => new { f, t }).ToDictionary(n => n.f, n => n.t);

        /// <summary>Two chars that are one character stay together.</summary>
        public static IEnumerable<string> SplitCharacters(string text)
        {
            for (int i = 0; i < text.Length; i++)
            {
                var length = char.IsSurrogatePair(text, i) ? 2 : 1;
                yield return text.Substring(i, length);
                i += length - 1;
            }
        }

        private static Dictionary<string, char> MakeRev(Dictionary<char, string> map)
        {
            var newMap = new Dictionary<string, char>();
            foreach (var e in map)
                newMap[e.Value] = e.Key;
            return newMap;
        }

        static readonly HashSet<char> StylableChars = new HashSet<char>(SubscriptConversionTable.Keys.Concat(Capitals).Concat(Capitals.ToLowerInvariant()));
        // Small capitals are always characters, so they are not changed back, and do not decide the direction.
        static readonly HashSet<string> StyledChars = new HashSet<string>(SubscriptRevTable.Keys.Concat(SuperscriptRevTable.Keys));

        /// <summary>
        /// The commands are in order from the end of the text, because bold and italic characters are longer than the characters they replace, which moves the text after them.
        /// </summary>
        public static IEnumerable<PCommand> MakeCommand(string text) => MakeCommand(text, UserSettings.Default.UseSurrogatePairs, UserSettings.Default.UseSansSerif);

        public static IEnumerable<PCommand> MakeCommand(string text, bool withSurrogatePairs, bool sansSerif = false)
        {
            var commands = new List<PCommand>();
            int start = 0;
            foreach (var c in SplitCharacters(text))
            {
                if (IsStyled(c, withSurrogatePairs))
                    commands.Add(new UnstyleByCharCommand(start, c.Length));
                start += c.Length;
            }
            if (commands.Count == 0)
            {
                for (int i = 0; i < text.Length; i++)
                    if (StylableChars.Contains(text[i]) || TryGetSuperscript(text[i], withSurrogatePairs, out _) || withSurrogatePairs && MathSources.Contains(text[i]))
                        commands.Add(new StyleByCharCommand(i, 1, withSurrogatePairs, sansSerif));
            }
            commands.Reverse();
            return commands;
        }

        private static bool IsStyled(string c, bool withSurrogatePairs) => withSurrogatePairs && MathRevTable.ContainsKey(c) || (withSurrogatePairs || c.Length == 1) && StyledChars.Contains(c);
    }
}
