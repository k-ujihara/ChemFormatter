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
using Office = Microsoft.Office.Core;
using PowerPoint = Microsoft.Office.Interop.PowerPoint;

namespace ChemFormatter.PowerPointAddIn
{
    public static class Applyer
    {
        public static void Apply(IEnumerable<PCommand> commands)
        {
            var save = KeepSelection();
            try
            {
                var app = Globals.ThisAddIn.Application;
                var aw = app.ActiveWindow;
                {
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
                                aw.Selection.TextRange.Characters(cmd.Position, 0).Select();
                                break;
                            case TypeTextCommand cmd:
                                aw.Selection.TextRange.Characters(aw.Selection.TextRange.Start, 0).Select();
                                aw.Selection.TextRange.Text = cmd.Text;
                                save.Length += cmd.Text.Length;
                                break;
                            case ReplaceStringCommand cmd:
                                SelectAndAction(save.Start, cmd, (range) =>
                                    {
                                        save.Length += (cmd.Replacement.Length - cmd.Length);
                                        range.Text = cmd.Replacement;
                                    });
                                break;
                            case CharacterCommand cmd:
                                SelectAndAction(save.Start, cmd, (range) =>
                                    {
                                        range.Font.Subscript = Office.MsoTriState.msoFalse;
                                        range.Font.Superscript = Office.MsoTriState.msoFalse;
                                        range.Text = cmd.Character.ToString();
                                    });
                                break;
                            case ItalicCommand cmd:
                                SelectAndAction(save.Start, cmd, (range) => range.Font.Italic = Office.MsoTriState.msoTrue);
                                break;
                            case BoldCommand cmd:
                                SelectAndAction(save.Start, cmd, (range) => range.Font.Bold = Office.MsoTriState.msoTrue);
                                break;
                            case SmallCapitalCommand cmd:
                                var normalFontSize = aw.Selection.TextRange.Characters(save.Start + cmd.Start + 1, 1).Font.Size;
                                SelectAndAction(save.Start, cmd, (range) =>
                                    {
                                        range.Font.Size = normalFontSize * 0.8f; 
                                    });
                                break;
                            case SubscriptCommand cmd:
                                SelectAndAction(save.Start, cmd, (range) => range.Font.Subscript = Office.MsoTriState.msoTrue);
                                break;
                            case SuperscriptCommand cmd:
                                SelectAndAction(save.Start, cmd, (range) => range.Font.Superscript = Office.MsoTriState.msoTrue);
                                break;
                            case ChangeScriptCommand cmd:
                                SelectAndAction(save.Start, cmd, (range) =>
                                {
                                    ScriptMode next;
                                    if (range.Font.Subscript == Office.MsoTriState.msoTrue)
                                        next = ScriptMode.Superscript;
                                    else if (range.Font.Superscript == Office.MsoTriState.msoTrue)
                                        next = ScriptMode.Normal;
                                    else
                                        next = ScriptMode.Subscript;

                                    switch (next)
                                    {
                                        case ScriptMode.Superscript:
                                            range.Font.Superscript = Office.MsoTriState.msoTrue;
                                            break;
                                        case ScriptMode.Normal:
                                            range.Font.Subscript = Office.MsoTriState.msoFalse;
                                            range.Font.Superscript = Office.MsoTriState.msoFalse;
                                            break;
                                        case ScriptMode.Subscript:
                                        default:
                                            range.Font.Subscript = Office.MsoTriState.msoTrue;
                                            break;
                                    }
                                });
                                break;
                            case StyleByCharCommand cmd:
                                SelectAndAction(save.Start, cmd, (chars) =>
                                {
                                    char oldChar = chars.Text[0];
                                    if (chars.Font.Subscript == Office.MsoTriState.msoTrue)
                                    {
                                        if (!StyleByCharQuery.SubscriptConversionTable.TryGetValue(oldChar, out char newChar))
                                            newChar = '\0';
                                        if (newChar != '\0')
                                        {
                                            chars.Font.Superscript = Office.MsoTriState.msoFalse;
                                            chars.Font.Subscript = Office.MsoTriState.msoFalse;
                                            chars.Text = new string(new char[] { newChar });
                                        }
                                    }
                                    else if (chars.Font.Superscript == Office.MsoTriState.msoTrue)
                                    {
                                        if (!StyleByCharQuery.SuperscriptConversionTable.TryGetValue(oldChar, out char newChar))
                                            newChar = '\0';
                                        if (newChar != '\0')
                                        {
                                            chars.Font.Superscript = Office.MsoTriState.msoFalse;
                                            chars.Font.Subscript = Office.MsoTriState.msoFalse;
                                            chars.Text = new string(new char[] { newChar });
                                        }
                                    }
                                    else if (cmd.WithBoldItalic && StyleByCharQuery.TryGetMathCharacter(oldChar, chars.Font.Bold == Office.MsoTriState.msoTrue, chars.Font.Italic == Office.MsoTriState.msoTrue, cmd.SansSerif, out var math))
                                    {
                                        if (math.Bold)
                                            chars.Font.Bold = Office.MsoTriState.msoFalse;
                                        if (math.Italic)
                                            chars.Font.Italic = Office.MsoTriState.msoFalse;
                                        chars.Text = math.Text;
                                        save.Length += math.Text.Length - 1;
                                    }
                                });
                                break;
                            case UnstyleByCharCommand cmd:
                                SelectAndAction(save.Start, cmd, (chars) =>
                                {
                                    char oldChar = chars.Text[0];
                                    if (StyleByCharQuery.MathRevTable.TryGetValue(chars.Text, out var math))
                                    {
                                        if (math.Bold)
                                            chars.Font.Bold = Office.MsoTriState.msoTrue;
                                        if (math.Italic)
                                            chars.Font.Italic = Office.MsoTriState.msoTrue;
                                        chars.Text = math.Plain.ToString();
                                        save.Length += 1 - cmd.Length;
                                    }
                                    else if (StyleByCharQuery.SubscriptRevTable.ContainsKey(oldChar))
                                    {
                                        char newChar = StyleByCharQuery.SubscriptRevTable[oldChar];
                                        chars.Font.Subscript = Office.MsoTriState.msoTrue;
                                        chars.Text = new string(new char[] { newChar });
                                    }
                                    else if (StyleByCharQuery.SuperscriptRevTable.ContainsKey(oldChar))
                                    {
                                        char newChar = StyleByCharQuery.SuperscriptRevTable[oldChar];
                                        chars.Font.Superscript = Office.MsoTriState.msoTrue;
                                        chars.Text = new string(new char[] { newChar });
                                    }
                                    else if (StyleByCharQuery.SmallCapitalRevTable.TryGetValue(oldChar, out char capital))
                                    {
                                        chars.Font.Size = chars.Font.Size * 0.8f;
                                        chars.Text = capital.ToString();
                                    }
                                });
                                break;
                        }
                    }
                }
            }
            finally
            {
                RestoreSelection(save);
            }
        }

        private static void SelectAndAction(int start, RangeCommand command, Action<PowerPoint.TextRange> action)
        {
            PowerPoint.TextFrame parent = Globals.ThisAddIn.Application.ActiveWindow.Selection.TextRange.Parent;
            var range = parent.TextRange.Characters(start + command.Start, command.Length);
            action(range);
        }

        public static Range KeepSelection()
        {
            var sel = Globals.ThisAddIn.Application.ActiveWindow.Selection;
            return new Range(sel.TextRange.Start, sel.TextRange.Length);
        }

        public static void RestoreSelection(Range selection)
        {
            PowerPoint.TextFrame parent = Globals.ThisAddIn.Application.ActiveWindow.Selection.TextRange.Parent;
            parent.TextRange.Characters(selection.Start, selection.Length).Select();
        }
    }
}
