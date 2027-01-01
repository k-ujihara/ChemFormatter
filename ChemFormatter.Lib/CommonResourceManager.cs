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

using ChemFormatter.Properties;
using System.Globalization;

namespace ChemFormatter
{
    public static class CommonResourceManager
    {
        public const string RDigitChangerImage = "RDigitChanger.png";
        public const string ChemFormulaImage = "ChemFormula.png";
        public const string IonFormulaImage = "IonFormula.png";
        public const string ChemNameImage = "ChemName.png";
        public const string JournalReferenceImage = "Journal.png";
        public const string NMRSpecImage = "NMRSpectrum.png";
        public const string AlphaDImage = "alphaD.png";
        public const string StyleAsCharImage = "StyleAsChar.png";
        public const string NMRFormat_IPJC = "NMR_IPJC.png";
        public const string NMRFormat_PJIC = "NMR_PJIC.png";
        public const string NMRFormat_PlainIPJC = "NMR_PlainIPJC.png";
        public const string NMRFormat_PlainPJIC = "NMR_PlainPJIC.png";

        internal static System.IO.Stream GetImageStream(string name)
            => typeof(CommonResourceManager).Assembly.GetManifestResourceStream($"{nameof(ChemFormatter)}.Resources.{name}");

        public static System.Drawing.Image GetImage(string name)
        {
            using (var stream = GetImageStream(name))
            {
                if (stream == null)
                {
                    System.Diagnostics.Trace.TraceError($"Missing resource: {name}");
                    return null;
                }
                return System.Drawing.Image.FromStream(stream);
            }
        }

        public static string TextAbout => Resources.TextAbout;
        public static string TextAboutClose => Resources.TextAboutClose;
        public static string TextAboutLicense => Resources.TextAboutLicense;
        public static string TextAboutTitle => Resources.TextAboutTitle;
        public static string TextAboutVersion => Resources.TextAboutVersion;
        public static string TextSubDigitsChange { get { return Resources.TextSubDigitsChange; } }
        public static string TextChemFormula => Resources.TextChemFormula;
        public static string TextChemName => Resources.TextChemName;
        public static string TextIonFormula => Resources.TextIonFormula;
        public static string TextCitation => Resources.TextCitation;
        public static string TextNMRSpec => Resources.TextNMRSpec;
        public static string TextNMRFormat => Resources.TextNMRFormat;
        public static string TextOK => Resources.TextOK;
        public static string TextOpticalRotation => Resources.TextOpticalRotation;
        public static string TextProgressCancel => Resources.TextProgressCancel;
        public static string TextProgressCancelling => Resources.TextProgressCancelling;
        public static string TextProgressFormatting => Resources.TextProgressFormatting;
        public static string TextProgressLoading => Resources.TextProgressLoading;
        public static string TextSettings => Resources.TextSettings;
        public static string TextSettingsUseSurrogatePairs => Resources.TextSettingsUseSurrogatePairs;
        public static string TextSettingsUseSurrogatePairsNote => Resources.TextSettingsUseSurrogatePairsNote;
        public static string TextSettingsIgnoreIsotopes => Resources.TextSettingsIgnoreIsotopes;
        public static string TextSettingsIgnoreIsotopesNote => Resources.TextSettingsIgnoreIsotopesNote;
        public static string TextSettingsShowWarnings => Resources.TextSettingsShowWarnings;
        public static string TextSettingsShowWarningsNote => Resources.TextSettingsShowWarningsNote;
        public static string TextSettingsTitle => Resources.TextSettingsTitle;
        public static string TextSettingsUseSansSerif => Resources.TextSettingsUseSansSerif;
        public static string TextSettingsUseSansSerifNote => Resources.TextSettingsUseSansSerifNote;
        public static string TextSettingsUseUnicode => Resources.TextSettingsUseUnicode;
        public static string TextSettingsUseUnicodeNote => Resources.TextSettingsUseUnicodeNote;
        public static string TextStyleAsChar => Resources.TextStyleAsChar;
        public static string TextWarningDash => Resources.TextWarningDash;
        public static string TextWarningIon => Resources.TextWarningIon;
        public static string TextWarningMore => Resources.TextWarningMore;

        public static CultureInfo Culture
        {
            get => Resources.Culture;
            set => Resources.Culture = value;
        }
    }
}
