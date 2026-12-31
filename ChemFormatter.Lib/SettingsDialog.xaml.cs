using System;
using System.Windows;

namespace ChemFormatter
{
    internal partial class SettingsDialog : Window
    {
        readonly UserSettings settings;

        public SettingsDialog(UserSettings settings)
        {
            InitializeComponent();
            this.settings = settings;

            Title = CommonResourceManager.TextSettingsTitle;
            UseUnicodeText.Text = CommonResourceManager.TextSettingsUseUnicode;
            UseUnicodeNote.Text = CommonResourceManager.TextSettingsUseUnicodeNote;
            ShowWarningsText.Text = CommonResourceManager.TextSettingsShowWarnings;
            ShowWarningsNote.Text = CommonResourceManager.TextSettingsShowWarningsNote;
            OKButton.Content = CommonResourceManager.TextOK;
            CancelButton.Content = CommonResourceManager.TextProgressCancel;
            UseUnicodeBox.IsChecked = settings.UseUnicodeCharacters;
            ShowWarningsBox.IsChecked = settings.ShowWarnings;
        }

        private void OnOKClick(object sender, RoutedEventArgs e)
        {
            try
            {
                settings.UseUnicodeCharacters = UseUnicodeBox.IsChecked == true;
                settings.ShowWarnings = ShowWarningsBox.IsChecked == true;
            }
            catch (Exception ex)
            {
                // The dialog stays open, so that the user knows that nothing was saved.
                MessageBox.Show(this, ex.Message, Title, MessageBoxButton.OK, MessageBoxImage.Error);
                return;
            }
            DialogResult = true;
        }
    }
}
