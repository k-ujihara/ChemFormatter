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
