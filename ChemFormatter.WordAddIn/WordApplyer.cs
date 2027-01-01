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
using System.Globalization;
using Office = Microsoft.Office.Core;

namespace ChemFormatter.WordAddIn
{
    public static class WordApplyer
    {
        public static void Apply(IEnumerable<PCommand> commands)
        {
            var save = KeepSelection();
            try
            {
                var app = Globals.ThisAddIn.Application;
                using (var saver = new AutoCorrectSaver())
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
                                app.Selection.TypeParagraph();
                                save.Length += 1;
                                break;
                            case TypeBackspaceCommand cmd:
                                app.Selection.TypeBackspace();
                                if (app.Selection.Start < save.Start)
                                    save.Start--;
                                else
                                    save.Length--;
                                break;
                            case FontResetCommand cmd:
                                app.Selection.Font.Reset();
                                break;
                            case EnableItalicCommand cmd:
                                app.Selection.Font.Italic = (int)Office.MsoTriState.msoTrue;
                                break;
                            case CopyAndPasteCommand cmd:
                                var keepSelection = KeepSelection();
                                app.Selection.SetRange(save.Start + cmd.Start, save.Start + cmd.Start + cmd.Length);
                                app.Selection.Copy();
                                RestoreSelection(keepSelection);
                                app.Selection.Paste();
                                foreach (var format in cmd.Formats)
                                {
                                    var part = app.Selection.Range;
                                    var copyStart = part.End - cmd.Length;
                                    part.SetRange(copyStart + format.Start, copyStart + format.Start + format.Length);
                                    if (format is ItalicCommand)
                                        part.Font.Italic = (int)Office.MsoTriState.msoTrue;
                                    else if (format is SubscriptCommand)
                                        part.Font.Subscript = (int)Office.MsoTriState.msoTrue;
                                    else if (format is SuperscriptCommand)
                                        part.Font.Superscript = (int)Office.MsoTriState.msoTrue;
                                }
                                save.Length += cmd.Length;
                                break;
                            case MoveToCommand cmd:
                                app.Selection.SetRange(save.Start + cmd.Position, save.Start + cmd.Position);
                                break;
                            case TypeTextCommand cmd:
                                app.Selection.End = app.Selection.Start;
                                app.Selection.TypeText(cmd.Text);
                                save.Length += cmd.Text.Length;
                                break;
                            case ReplaceStringCommand cmd:
                                SelectAndAction(save.Start, cmd, () =>
                                    {
                                        save.Length += (cmd.Replacement.Length - cmd.Length);
                                        if (cmd.Replacement.Length == 0)
                                            app.Selection.Delete();
                                        else
                                            app.Selection.TypeText(cmd.Replacement);
                                    });
                                break;
                            case CharacterCommand cmd:
                                SelectAndAction(save.Start, cmd, () =>
                                    {
                                        app.Selection.Font.Subscript = (int)Office.MsoTriState.msoFalse;
                                        app.Selection.Font.Superscript = (int)Office.MsoTriState.msoFalse;
                                        ReplaceCharacter(cmd.Character);
                                        save.Length += cmd.Character.Length - cmd.Length;
                                    });
                                break;
                            case ItalicCommand cmd:
                                SelectAndAction(save.Start, cmd, () => app.Selection.Font.Italic = (int)Office.MsoTriState.msoTrue);
                                break;
                            case BoldCommand cmd:
                                SelectAndAction(save.Start, cmd, () => app.Selection.Font.Bold = (int)Office.MsoTriState.msoTrue);
                                break;
                            case SmallCapitalCommand cmd:
                                SelectAndAction(save.Start, cmd, () =>
                                    {
                                        app.Selection.Font.SmallCaps = (int)Office.MsoTriState.msoTrue;
                                        var lower = app.Selection.Text.ToLower(CultureInfo.InvariantCulture);
                                        app.Selection.TypeText(lower);
                                    });
                                break;
                            case SubscriptCommand cmd:
                                SelectAndAction(save.Start, cmd, () => app.Selection.Font.Subscript = (int)Office.MsoTriState.msoTrue);
                                break;
                            case SuperscriptCommand cmd:
                                SelectAndAction(save.Start, cmd, () => app.Selection.Font.Superscript = (int)Office.MsoTriState.msoTrue);
                                break;
                            case ChangeScriptCommand cmd:
                                SelectAndAction(save.Start, cmd, () =>
                                {
                                    ScriptMode next;
                                    if (app.Selection.Font.Subscript == (int)Office.MsoTriState.msoTrue)
                                        next = ScriptMode.Superscript;
                                    else if (app.Selection.Font.Superscript == (int)Office.MsoTriState.msoTrue)
                                        next = ScriptMode.Normal;
                                    else
                                        next = ScriptMode.Subscript;

                                    switch (next)
                                    {
                                        case ScriptMode.Superscript:
                                            app.Selection.Font.Superscript = (int)Office.MsoTriState.msoTrue;
                                            break;
                                        case ScriptMode.Normal:
                                            app.Selection.Font.Subscript = (int)Office.MsoTriState.msoFalse;
                                            app.Selection.Font.Superscript = (int)Office.MsoTriState.msoFalse;
                                            break;
                                        case ScriptMode.Subscript:
                                        default:
                                            app.Selection.Font.Subscript = (int)Office.MsoTriState.msoTrue;
                                            break;
                                    }
                                });
                                break;
                            case StyleByCharCommand cmd:
                                SelectAndAction(save.Start, cmd, () =>
                                {
                                    char oldChar = app.Selection.Text[0];
                                    if (app.Selection.Font.Subscript == (int)Office.MsoTriState.msoTrue)
                                    {
                                        if (StyleByCharQuery.SubscriptConversionTable.TryGetValue(oldChar, out var subscript))
                                        {
                                            app.Selection.Font.Subscript = (int)Office.MsoTriState.msoFalse;
                                            app.Selection.Text = subscript;
                                        }
                                    }
                                    else if (app.Selection.Font.Superscript == (int)Office.MsoTriState.msoTrue)
                                    {
                                        if (StyleByCharQuery.TryGetSuperscript(oldChar, cmd.WithSurrogatePairs, out var superscript))
                                        {
                                            app.Selection.Font.Superscript = (int)Office.MsoTriState.msoFalse;
                                            ReplaceCharacter(superscript);
                                            save.Length += superscript.Length - 1;
                                        }
                                    }
                                    // A capital looks like a normal capital also in small capitals, so only lowercase letters are converted.
                                    else if (app.Selection.Font.SmallCaps == (int)Office.MsoTriState.msoTrue && char.IsLower(oldChar))
                                    {
                                        var small = StyleByCharQuery.ToSmallCapitals(oldChar.ToString());
                                        if (small[0] != oldChar)
                                        {
                                            app.Selection.Font.SmallCaps = (int)Office.MsoTriState.msoFalse;
                                            app.Selection.Text = small;
                                        }
                                    }
                                    else if (cmd.WithSurrogatePairs && StyleByCharQuery.TryGetMathCharacter(oldChar, app.Selection.Font.Bold == (int)Office.MsoTriState.msoTrue, app.Selection.Font.Italic == (int)Office.MsoTriState.msoTrue, cmd.SansSerif, out var math))
                                    {
                                        if (math.Bold)
                                            app.Selection.Font.Bold = (int)Office.MsoTriState.msoFalse;
                                        if (math.Italic)
                                            app.Selection.Font.Italic = (int)Office.MsoTriState.msoFalse;
                                        ReplaceCharacter(math.Text);
                                        save.Length += math.Text.Length - 1;
                                    }
                                });
                                break;
                            case UnstyleByCharCommand cmd:
                                SelectAndAction(save.Start, cmd, () =>
                                {
                                    if (StyleByCharQuery.MathRevTable.TryGetValue(app.Selection.Text, out var math))
                                    {
                                        if (math.Bold)
                                            app.Selection.Font.Bold = (int)Office.MsoTriState.msoTrue;
                                        if (math.Italic)
                                            app.Selection.Font.Italic = (int)Office.MsoTriState.msoTrue;
                                        app.Selection.Text = math.Plain.ToString();
                                        save.Length += 1 - cmd.Length;
                                    }
                                    else if (StyleByCharQuery.SubscriptRevTable.TryGetValue(app.Selection.Text, out char fromSubscript))
                                    {
                                        app.Selection.Font.Subscript = (int)Office.MsoTriState.msoTrue;
                                        app.Selection.Text = fromSubscript.ToString();
                                    }
                                    else if (StyleByCharQuery.SuperscriptRevTable.TryGetValue(app.Selection.Text, out char fromSuperscript))
                                    {
                                        app.Selection.Font.Superscript = (int)Office.MsoTriState.msoTrue;
                                        app.Selection.Text = fromSuperscript.ToString();
                                        save.Length += 1 - cmd.Length;
                                    }
                                    else if (StyleByCharQuery.SmallCapitalRevTable.TryGetValue(app.Selection.Text, out char capital))
                                    {
                                        app.Selection.Font.SmallCaps = (int)Office.MsoTriState.msoTrue;
                                        app.Selection.Text = char.ToLowerInvariant(capital).ToString();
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

        /// <summary>Replaces the selected character.</summary>
        private static void ReplaceCharacter(string character)
        {
            var selection = Globals.ThisAddIn.Application.Selection;
            var nameAscii = selection.Font.NameAscii;
            var nameOther = selection.Font.NameOther;
            var start = selection.Start;
            selection.Text = character;
            if (character.Length == 1 && character != "ℎ")
                return;
            // Word changes the font to one such as Cambria Math, which would stay when the letter is changed back.
            selection.SetRange(start, start + character.Length);
            selection.Font.NameAscii = nameAscii;
            selection.Font.NameOther = nameOther;
        }

        private static void SelectAndAction(int start, RangeCommand command, System.Action action)
        {
            Globals.ThisAddIn.Application.Selection.SetRange(start + command.Start, start + command.Start + command.Length);
            action();
        }

        public static Range KeepSelection()
        {
            var sel = Globals.ThisAddIn.Application.Selection;
            var start = sel.Start;
            var end = sel.End;
            return new Range(start, end - start);
        }

        public static void RestoreSelection(Range selection)
        {
            Globals.ThisAddIn.Application.Selection.SetRange(selection.Start, selection.End);
        }
    }
}
