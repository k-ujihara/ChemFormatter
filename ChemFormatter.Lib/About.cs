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
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;

namespace ChemFormatter
{
    /// <summary>
    /// Shows the About dialog. It hides the WPF window from the add-in projects, which do not all reference WPF.
    /// </summary>
    public static class About
    {
        public const string Url = "https://github.com/k-ujihara/ChemFormatter";

        public static string VersionText
            => string.Format(CommonResourceManager.TextAboutVersion, ProductInfo.Version, Environment.Is64BitProcess ? 64 : 32);

        public static string CopyrightText
            => typeof(About).Assembly.GetCustomAttribute<AssemblyCopyrightAttribute>().Copyright;

        public static void Show() => ShowDialog(new AboutDialog());

        internal static void ShowDialog(Window dialog)
        {
            // The Office window whose ribbon was clicked.
            var owner = GetActiveWindow();
            if (owner == IntPtr.Zero)
                dialog.WindowStartupLocation = WindowStartupLocation.CenterScreen;
            else
                new WindowInteropHelper(dialog).Owner = owner;

            dialog.ShowDialog();
        }

        [DllImport("user32.dll")]
        private static extern IntPtr GetActiveWindow();
    }
}
