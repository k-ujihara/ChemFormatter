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
        public void SettingIsShared()
        {
            new UserSettings(KeyName).ShowWarnings = true;
            Assert.IsTrue(new UserSettings(KeyName).ShowWarnings);
            new UserSettings(KeyName).ShowWarnings = false;
            Assert.IsFalse(new UserSettings(KeyName).ShowWarnings);
        }
    }
}
