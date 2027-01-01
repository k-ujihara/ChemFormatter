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

using System.Text;

namespace ChemFormatter
{
    public static class Utility
    {
        /// <summary>
        /// The hyphen-minus (U+002D) is typed for all of these, so the rules read it as any of them. These are for normalized text.
        /// The en dash is only for ranges of numbers. In names it means something else, as in L–L and d–f.
        /// </summary>
        internal const string Hyphen = @"[\-\u2010]";
        internal const string Range = @"[\-\u2010\u2013]";
        internal const string Minus = @"[\-\u2212]";

        /// <summary>For text to write.</summary>
        internal static string ToHyphenMinus(string text) => text.Replace('\u2010', '-').Replace('\u2013', '-').Replace('\u2212', '-');

        public static string Normalize(string str)
        {
            var sb = new StringBuilder();
            var n = str.Length;
            for (int i = 0; i < n; i++)
            {
                var c = Normalize(str[i]);
                sb.Append(c);
            }
            return sb.ToString();
        }

        public static char Normalize(char c)
        {
            // It should be re-written for Mac version.
            const int StartBasicLatin = 0x20;
            const int StartZenkaku = 0xFF00;
            const int EndZenkaku = 0xFF5F;
            // const int StartHanKana = 0xFF61;
            // const int EndHanKana = 0xFF9F;
            int i = (int)c;
            switch (i)
            {
                // The hyphen (U+2010), the en dash (U+2013), and the minus sign (U+2212) have different meanings, so they stay as they are.
                case 0x2011: // non-breaking hyphen
                    return '\u2010';
                case 0x2019: //Zenkaku "'"
                    return '\'';
                case 0x3000: // ZenkakuSpace
                    return ' ';
                case 0xE5F8: // private use character for the em dash in ACS journals
                    return '\u2014';
                case 0xE5FB: // private use character for the double bond in ACS journals
                    return '=';
                case 0x1D05: // Small capitals made by an earlier run, as in ᴅ-glucose, are read as D and L.
                    return 'D';
                case 0x029F:
                    return 'L';
                case 0xFFE0: // cent
                    return '¢';
                case 0xFFE1: // pond
                    return '£';
                case 0xFFE2: // not
                    return '¬';
                case 0xFFE3: // overline
                    return '¯';
                case 0xFFE4: // HARETSUSEN
                    return '¦';
                case 0xFFE5: // Japanese Yen
                    return '¥';
                case 0xFFE8: // TATESEN
                    return '|';
                default:
                    if (0xFE50 <= i && i <= 0xFE6F)
                    {
                        const string t = ",、.・;:?!-(){}[]#"
                                       + "&*+-<>=あ\\$%@ああああ";
                        var cc = t[i - 0xFE50];
                        if (cc != 'あ')
                            return cc;
                    }
                    if (StartZenkaku <= i && i <= EndZenkaku)
                        return (char)(i - StartZenkaku + StartBasicLatin);
                    if (0xFFE9 <= i && i <= 0xFFEC) // ARROWS
                        return (char)(i - 0xFFE9 + 0x2190);
                    return c;
            }
        }
    }
}
