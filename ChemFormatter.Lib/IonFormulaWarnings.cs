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
        readonly List<AmbiguousIon> found = new List<AmbiguousIon>();

        public IonFormulaWarnings() : this(UserSettings.Default.ShowWarnings) { }

        public IonFormulaWarnings(bool enabled)
        {
            this.enabled = enabled;
        }

        public IEnumerable<PCommand> MakeCommand(string text)
        {
            if (enabled)
                found.AddRange(AmbiguousIon.Find(text));
            return IonFormulaQuery.MakeCommand(text);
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
