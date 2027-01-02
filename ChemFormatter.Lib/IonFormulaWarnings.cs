using System.Collections.Generic;
using System.Linq;
using System.Windows;

namespace ChemFormatter
{
    /// <summary>
    /// Formats ions like <see cref="IonFormulaQuery"/>, and collects the ambiguous ones for a message after everything is formatted.
    /// Does nothing more than <see cref="IonFormulaQuery"/> unless the user turned warnings on.
    /// </summary>
    public class IonFormulaWarnings
    {
        readonly bool enabled;
        readonly bool ignoreIsotopes;
        readonly List<AmbiguousIon> found = new List<AmbiguousIon>();

        public IonFormulaWarnings() : this(UserSettings.Default.ShowWarnings, UserSettings.Default.IgnoreIsotopes) { }

        public IonFormulaWarnings(bool enabled, bool ignoreIsotopes = false)
        {
            this.enabled = enabled;
            this.ignoreIsotopes = ignoreIsotopes;
        }

        public IEnumerable<PCommand> MakeCommand(string text)
        {
            if (enabled)
                found.AddRange(AmbiguousIon.Find(text, ignoreIsotopes));
            return IonFormulaQuery.MakeCommand(text, ignoreIsotopes);
        }

        /// <summary>What to tell the user. Empty when there is nothing to check.</summary>
        public string Message => string.Join("\n", AmbiguousIon.Describe(found));

        public void Show()
        {
            if (found.Any())
                MessageBox.Show(Message, "ChemFormatter", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }
}
