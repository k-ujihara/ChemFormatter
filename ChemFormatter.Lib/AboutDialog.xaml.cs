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
using System.Diagnostics;
using System.Windows;
using System.Windows.Documents;
using System.Windows.Media.Imaging;

namespace ChemFormatter
{
    internal partial class AboutDialog : Window
    {
        public AboutDialog()
        {
            InitializeComponent();

            Title = CommonResourceManager.TextAboutTitle;
            VersionText.Text = About.VersionText;
            CopyrightText.Text = About.CopyrightText;
            LicenseText.Text = CommonResourceManager.TextAboutLicense;
            WebLink.Inlines.Add(new Run(About.Url));
            CloseButton.Content = CommonResourceManager.TextAboutClose;

            using (var stream = CommonResourceManager.GetImageStream(CommonResourceManager.ChemFormulaImage))
            {
                LogoImage.Source = BitmapFrame.Create(stream, BitmapCreateOptions.None, BitmapCacheOption.OnLoad);
            }
        }

        private void OnWebLinkClick(object sender, RoutedEventArgs e)
        {
            try
            {
                Process.Start(About.Url);
            }
            catch (Exception ex)
            {
                // No browser is available. The address can still be read in the dialog.
                Trace.TraceError($"Failed to open {About.Url}: {ex.Message}");
            }
        }
    }
}
