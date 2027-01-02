using Microsoft.Win32;
using System;
using System.Diagnostics;

namespace ChemFormatter
{
    /// <summary>
    /// Settings of the user on this computer, in the registry under HKEY_CURRENT_USER. Word, Excel, and PowerPoint share them.
    /// </summary>
    public class UserSettings
    {
        public static UserSettings Default { get; } = new UserSettings(@"Software\ChemFormatter");

        readonly string keyName;

        public UserSettings(string keyName)
        {
            this.keyName = keyName;
        }

        /// <summary>Whether to show ambiguous ions in a dialog. The default is false.</summary>
        public bool ShowWarnings
        {
            get => GetFlag(nameof(ShowWarnings));
            set => SetFlag(nameof(ShowWarnings), value);
        }

        /// <summary>
        /// Whether to use Unicode characters instead of formatting for subscripts, superscripts, and small capitals. The default is false.
        /// </summary>
        public bool UseUnicodeCharacters
        {
            get => GetFlag(nameof(UseUnicodeCharacters));
            set => SetFlag(nameof(UseUnicodeCharacters), value);
        }

        /// <summary>Whether to use Unicode characters with two UTF-16 code units: bold and italic characters with Style as char, and superscripts such as q. The default is false.</summary>
        public bool UseSurrogatePairs
        {
            get => GetFlag(nameof(UseSurrogatePairs));
            set => SetFlag(nameof(UseSurrogatePairs), value);
        }

        /// <summary>Whether Style as char uses sans-serif characters for bold and italic. The default is false.</summary>
        public bool UseSansSerif
        {
            get => GetFlag(nameof(UseSansSerif));
            set => SetFlag(nameof(UseSansSerif), value);
        }

        /// <summary>Whether Chemical Formula and Ion Formula do not read mass numbers, so that 13CO2 is 13 molecules of CO2. The default is false.</summary>
        public bool IgnoreIsotopes
        {
            get => GetFlag(nameof(IgnoreIsotopes));
            set => SetFlag(nameof(IgnoreIsotopes), value);
        }

        bool GetFlag(string name)
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(keyName))
                    return key?.GetValue(name) is int value && value != 0;
            }
            catch (Exception e)
            {
                Trace.TraceError($"Failed to read {name}: {e.Message}");
                return false;
            }
        }

        void SetFlag(string name, bool value)
        {
            using (var key = Registry.CurrentUser.CreateSubKey(keyName))
                key.SetValue(name, value ? 1 : 0, RegistryValueKind.DWord);
        }
    }
}
