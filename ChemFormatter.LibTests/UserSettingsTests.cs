using Microsoft.VisualStudio.TestTools.UnitTesting;
using Microsoft.Win32;

namespace ChemFormatter.Tests
{
    [TestClass()]
    public class UserSettingsTests
    {
        const string KeyName = @"Software\ChemFormatter.Tests";

        [TestInitialize()]
        [TestCleanup()]
        public void DeleteKey() => Registry.CurrentUser.DeleteSubKeyTree(KeyName, false);

        [TestMethod()]
        public void WarningsAreOffByDefault()
        {
            Assert.IsFalse(new UserSettings(KeyName).ShowWarnings);
        }

        [TestMethod()]
        public void FormattingIsTheDefault()
        {
            var settings = new UserSettings(KeyName);
            Assert.IsFalse(settings.UseUnicodeCharacters);
            settings.UseUnicodeCharacters = true;
            Assert.IsTrue(new UserSettings(KeyName).UseUnicodeCharacters);
            Assert.IsFalse(settings.ShowWarnings);
            Assert.IsFalse(settings.UseSurrogatePairs);
            Assert.IsFalse(settings.UseSansSerif);
            Assert.IsFalse(settings.IgnoreIsotopes);
        }

        [TestMethod()]
        public void IsotopesCanBeIgnored()
        {
            new UserSettings(KeyName).IgnoreIsotopes = true;
            Assert.IsTrue(new UserSettings(KeyName).IgnoreIsotopes);
            Assert.IsFalse(new UserSettings(KeyName).ShowWarnings);
        }

        [TestMethod()]
        public void SettingIsShared()
        {
            new UserSettings(KeyName).ShowWarnings = true;
            Assert.IsTrue(new UserSettings(KeyName).ShowWarnings);
            new UserSettings(KeyName).ShowWarnings = false;
            Assert.IsFalse(new UserSettings(KeyName).ShowWarnings);
        }
    }
}
