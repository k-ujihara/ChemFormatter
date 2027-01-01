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
using Excel = Microsoft.Office.Interop.Excel;
using Office = Microsoft.Office.Core;

namespace ChemFormatter.ExcelAddIn
{
    public class Applyer
    {
        private dynamic range;

        public dynamic Range
        {
            get => range;
            set
            {
                if (value is Excel.Range) goto L;
                if (value is Office.TextRange2) goto L;
                L:
                range = value;
            }
        }

        public void Apply(IEnumerable<PCommand> commands)
        {
            var save = KeepSelection();
            try
            {
                int pos = 0;
                foreach (var command in commands)
                {
                    switch (command)
                    {
                        case ChangeSelectionCommand cmd:
                            save.Start = save.Start + cmd.Start;
                            save.Length = cmd.Length;
                            break;
                        case TypeParagraphCommand cmd:
                            throw new ApplicationException();
                        case TypeBackspaceCommand cmd:
                            throw new ApplicationException();
                        case FontResetCommand cmd:
                            throw new ApplicationException();
                        case EnableItalicCommand cmd:
                            throw new ApplicationException();
                        case CopyAndPasteCommand cmd:
                            throw new ApplicationException();
                        case MoveToCommand cmd:
                            pos = cmd.Position;
                            break;
                        case TypeTextCommand cmd:
                            throw new ApplicationException();
                        case ReplaceStringCommand cmd:
                            Range.Characters[save.Start + cmd.Start, cmd.Length].Text = cmd.Replacement;
                            save.Length += (cmd.Replacement.Length - cmd.Length);
                            break;
                        case CharacterCommand cmd:
                            SelectAndAction(save.Start, cmd, (chars) =>
                            {
                                chars.Text = cmd.Character;
                                // Afterwards and for all chars, as with the bold and italic characters below.
                                var inserted = Range.Characters[save.Start + cmd.Start, cmd.Character.Length];
                                inserted.Font.Subscript = false;
                                inserted.Font.Superscript = false;
                            });
                            break;
                        case ItalicCommand cmd:
                            SelectAndAction(save.Start, cmd, (chars) => chars.Font.Italic = true);
                            break;
                        case BoldCommand cmd:
                            SelectAndAction(save.Start, cmd, (chars) => chars.Font.Bold = true);
                            break;
                        case SmallCapitalCommand cmd:
                            try
                            {
                                double size = Range.Font.Size;
                                SelectAndAction(save.Start, cmd, (chars) => chars.Font.Size = size * 0.8);
                            }
                            catch (Exception)
                            {
                            }
                            break;
                        case SubscriptCommand cmd:
                            SelectAndAction(save.Start, cmd, (chars) => chars.Font.Subscript = true);
                            break;
                        case SuperscriptCommand cmd:
                            SelectAndAction(save.Start, cmd, (chars) => chars.Font.Superscript = true);
                            break;
                        case ChangeScriptCommand cmd:
                            SelectAndAction(save.Start, cmd, (chars) =>
                            {
                                ScriptMode next = ScriptMode.Subscript;
                                try
                                {
                                    if (chars.Font.Subscript != false)
                                        next = ScriptMode.Superscript;
                                    else if (chars.Font.Superscript != false)
                                        next = ScriptMode.Normal;
                                    else
                                        next = ScriptMode.Subscript;
                                }
                                catch (Exception)
                                {
                                }

                                switch (next)
                                {
                                    case ScriptMode.Superscript:
                                        chars.Font.Superscript = true;
                                        break;
                                    case ScriptMode.Normal:
                                        chars.Font.Subscript = false;
                                        chars.Font.Superscript = false;
                                        break;
                                    case ScriptMode.Subscript:
                                    default:
                                        chars.Font.Subscript = true;
                                        break;
                                }
                            });
                            break;
                        case StyleByCharCommand cmd:
                            SelectAndAction(save.Start, cmd, (chars) =>
                            {
                                char oldChar = chars.Text[0];
                                if (chars.Font.Subscript != false)
                                {
                                    if (StyleByCharQuery.SubscriptConversionTable.TryGetValue(oldChar, out var subscript))
                                    {
                                        chars.Font.Superscript = false;
                                        chars.Font.Subscript = false;
                                        chars.Text = subscript;
                                    }
                                }
                                else if (chars.Font.Superscript != false)
                                {
                                    if (StyleByCharQuery.TryGetSuperscript(oldChar, cmd.WithSurrogatePairs, out var superscript))
                                    {
                                        chars.Text = superscript;
                                        // Afterwards and for all chars, as with the bold and italic characters below.
                                        var inserted = Range.Characters[save.Start + cmd.Start, superscript.Length];
                                        inserted.Font.Superscript = false;
                                        inserted.Font.Subscript = false;
                                    }
                                }
                                else if (cmd.WithSurrogatePairs && StyleByCharQuery.TryGetMathCharacter(oldChar, IsOn((object)chars.Font.Bold), IsOn((object)chars.Font.Italic), cmd.SansSerif, out var math))
                                {
                                    chars.Text = math.Text;
                                    // Afterwards and for both chars. Otherwise, the second one can stay bold.
                                    var inserted = Range.Characters[save.Start + cmd.Start, math.Text.Length];
                                    if (math.Bold)
                                        inserted.Font.Bold = false;
                                    if (math.Italic)
                                        inserted.Font.Italic = false;
                                }
                            });
                            break;
                        case UnstyleByCharCommand cmd:
                            SelectAndAction(save.Start, cmd, (chars) =>
                            {
                                if (StyleByCharQuery.MathRevTable.TryGetValue((string)chars.Text, out var math))
                                {
                                    if (math.Bold)
                                        chars.Font.Bold = true;
                                    if (math.Italic)
                                        chars.Font.Italic = true;
                                    chars.Text = math.Plain.ToString();
                                }
                                else if (StyleByCharQuery.SubscriptRevTable.TryGetValue((string)chars.Text, out char fromSubscript))
                                {
                                    chars.Font.Subscript = true;
                                    chars.Text = fromSubscript.ToString();
                                }
                                else if (StyleByCharQuery.SuperscriptRevTable.TryGetValue((string)chars.Text, out char fromSuperscript))
                                {
                                    chars.Font.Superscript = true;
                                    chars.Text = fromSuperscript.ToString();
                                }
                                else if (StyleByCharQuery.SmallCapitalRevTable.TryGetValue((string)chars.Text, out char capital))
                                {
                                    chars.Font.Size = chars.Font.Size * 0.8;
                                    chars.Text = capital.ToString();
                                }
                            });
                            break;
                    }
                }
            }
            finally
            {
                RestoreSelection(save);
            }
        }

        /// <summary>Cells have bool values, and shapes have MsoTriState.</summary>
        private static bool IsOn(object value) => value is bool isOn ? isOn : value is Office.MsoTriState || value is int ? Convert.ToInt32(value) == (int)Office.MsoTriState.msoTrue : false;

        private void SelectAndAction(int start, RangeCommand command, Action<dynamic> action)
        {
            var chars = Range.Characters[start + command.Start, command.Length];
            action(chars);
        }

        public Range KeepSelection()
        {
            string text = Range.Text;
            return new Range(1, text.Length);
        }

        public void RestoreSelection(Range selection)
        {
        }
    }
}
