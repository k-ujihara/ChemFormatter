using ChemFormatter.Properties;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using System.Collections;
using System.Globalization;
using System.Linq;

namespace ChemFormatter.Tests
{
    [TestClass()]
    public class ResourcesTests
    {
        [TestMethod()]
        public void EveryTextIsTranslatedToJapanese()
        {
            var expected = GetNames(CultureInfo.InvariantCulture);

            Assert.AreNotEqual(0, expected.Length);
            CollectionAssert.AreEquivalent(expected, GetNames(new CultureInfo("ja")));
        }

        [TestMethod()]
        public void UntranslatedTextFallsBackToEnglish()
        {
            var italian = new CultureInfo("it");

            CollectionAssert.DoesNotContain(GetNames(italian), nameof(Resources.TextProgressCancel));
            Assert.AreEqual("Cancel", Resources.ResourceManager.GetString(nameof(Resources.TextProgressCancel), italian));
        }

        // tryParents is false, so that texts falling back to English are not counted.
        private static string[] GetNames(CultureInfo culture)
            => Resources.ResourceManager.GetResourceSet(culture, true, false)
                .Cast<DictionaryEntry>().Select(n => (string)n.Key).ToArray();
    }
}
