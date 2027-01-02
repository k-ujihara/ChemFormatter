namespace ChemFormatter
{
    /// <summary>
    /// Shows the settings dialog. It hides the WPF window from the add-in projects, like <see cref="About"/>.
    /// </summary>
    public static class SettingsWindow
    {
        public static void Show() => About.ShowDialog(new SettingsDialog(UserSettings.Default));
    }
}
