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

using Microsoft.Office.Core;
using Parago.Windows;
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using Excel = Microsoft.Office.Interop.Excel;
using Office = Microsoft.Office.Core;

namespace ChemFormatter.ExcelAddIn
{
    public partial class ThisAddIn
    {
        protected override IRibbonExtensibility CreateRibbonExtensibilityObject()
        {
            // This is taken from the following.
            // https://stackoverflow.com/questions/8523812/localize-vsto-addin-according-to-the-language-of-the-office-product
            var app = this.GetHostItem<Excel.Application>(typeof(Excel.Application), "Application");
            var lcid = app.LanguageSettings.LanguageID[MsoAppLanguageID.msoLanguageIDUI];
            CommonResourceManager.Culture = new CultureInfo(lcid);

            return base.CreateRibbonExtensibilityObject();
        }

        private void FormatThem(object range, Func<string, IEnumerable<PCommand>> commandMaker, bool normalize)
        {
            var result = ProgressDialog.Execute(null, CommonResourceManager.TextProgressFormatting, () => _FormatThem(range, commandMaker, normalize), ProgressDialogSettings.WithSubLabelAndCancel);
        }

        private void _FormatThem(object _range, Func<string, IEnumerable<PCommand>> commandMaker, bool normalize)
        {
            dynamic range = (dynamic)_range;
            switch (range)
            {
                case Excel.Range cells:
                    switch (cells.Count)
                    {
                        case 0:
                            return;
                        case 1:
                            FormatIt(cells, commandMaker, normalize);
                            break;
                        default:
                            foreach (Excel.Range cell in cells)
                            {
                                _FormatThem(cell, commandMaker, normalize);
                            }
                            break;
                    }
                    break;
                case Office.TextRange2 textRange:
                    FormatIt(textRange, commandMaker, normalize);
                    break;
                case Excel.Shape shape:
                    _FormatThem(shape.TextFrame2.TextRange, commandMaker, normalize);
                    break;
                case Excel.ShapeRange shapeRange:
                    for (int i = 1; i <= shapeRange.Count; i++)
                        _FormatThem(shapeRange.Item(i), commandMaker, normalize);
                    break;
                case Excel.ChartArea chartArea:
                    Debug.Assert(chartArea.Parent is Excel.Chart);
                    _FormatThem(chartArea.Parent, commandMaker, normalize);
                    break;
                case Excel.Chart chart:
                    _FormatThem(chart.ChartTitle, commandMaker, normalize);
                    break;
                case Excel.ChartTitle chartTitle:
                    _FormatThem(chartTitle.Format.TextFrame2.TextRange, commandMaker, normalize);
                    break;
                default:
                    try
                    {
                        dynamic o = Globals.ThisAddIn.Application.Selection;
                        Excel.ShapeRange shapeRange = o.ShapeRange;
                        _FormatThem(shapeRange, commandMaker, normalize);
                    }
                    catch (Exception)
                    {
                    }
                    break;
            }
            ProgressDialog.Current.ReportWithCancellationCheck("");
        }

        private static void FormatIt(dynamic range, Func<string, IEnumerable<PCommand>> commandMaker, bool normalize)
        {
            // Without normalization, the command is Style as char, which converts between characters and formatting.
            var useCharacters = normalize && UserSettings.Default.UseUnicodeCharacters;
            // The text of formulas and numbers cannot be changed. An error would also stop the formatting of the other cells.
            if ((useCharacters || !normalize) && range is Excel.Range cell && (cell.HasFormula || !(cell.Value2 is string)))
                return;

            string text = range.Text;
            if (normalize)
                text = Utility.Normalize(text);
            if (useCharacters)
                commandMaker = CharacterFormatting.WithCharacters(commandMaker);
            var commands = commandMaker(text);
            var applyer = new Applyer() { Range = range };
            applyer.Apply(commands);
        }

        internal void Fire(Func<string, IEnumerable<PCommand>> makeCommand, bool normalize = true)
        {
            dynamic keep = null;
            try
            {
                keep = Globals.ThisAddIn.Application.Selection;
                FormatThem(keep, makeCommand, normalize);
            }
            catch (Exception)
            {
            }
            finally
            {
                if (keep != null)
                    keep.Select();
            }
        }

        internal void ButtonRDigitChanger_Click(object sender, Microsoft.Office.Tools.Ribbon.RibbonControlEventArgs e)
        {
            Fire(RDigitQuery.MakeCommand);
        }

        internal void ButtonChemFormular_Click(object sender, Microsoft.Office.Tools.Ribbon.RibbonControlEventArgs e)
        {
            var ignoreIsotopes = UserSettings.Default.IgnoreIsotopes;
            Fire(text => ChemFormulaQuery.MakeCommand(text, ignoreIsotopes));
        }

        internal void ButtonIonFormular_Click(object sender, Microsoft.Office.Tools.Ribbon.RibbonControlEventArgs e)
        {
            var warnings = new IonFormulaWarnings();
            Fire(warnings.MakeCommand);
            warnings.Show();
        }

        internal void ButtonChemName_Click(object sender, Microsoft.Office.Tools.Ribbon.RibbonControlEventArgs e)
        {
            Fire(ChemNameQuery.MakeCommand);
        }

        internal void ButtonStyleCitation_Click(object sender, Microsoft.Office.Tools.Ribbon.RibbonControlEventArgs e)
        {
            Fire(JournalReferenceQuery.MakeCommand);
        }

        public void ButtonAlphaD_Click(object sender, Microsoft.Office.Tools.Ribbon.RibbonControlEventArgs e)
        {
            Fire(AlphaDQuery.MakeCommand);
        }

        internal void ButtonStyleAsChar_Click(object sender, Microsoft.Office.Tools.Ribbon.RibbonControlEventArgs e)
        {
            Fire(StyleByCharQuery.MakeCommand, normalize: false);
        }

        private void ThisAddIn_Startup(object sender, System.EventArgs e)
        {
        }

        private void ThisAddIn_Shutdown(object sender, System.EventArgs e)
        {
        }

        #region VSTO generated code

        /// <summary>
        /// Required method for Designer support - do not modify
        /// the contents of this method with the code editor.
        /// </summary>
        private void InternalStartup()
        {
            this.Startup += new System.EventHandler(ThisAddIn_Startup);
            this.Shutdown += new System.EventHandler(ThisAddIn_Shutdown);
        }
        
        #endregion
    }
}
