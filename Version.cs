using System.Reflection;

[assembly: AssemblyVersion(ChemFormatter.ProductInfo.Version)]
[assembly: AssemblyFileVersion(ChemFormatter.ProductInfo.Version)]

namespace ChemFormatter
{
    internal static class ProductInfo
    {
        // The only place where the version is written.
        // Installer\Directory.Build.props reads this line, so keep the "major.minor.patch" form.
        public const string Version = "4.1.1";
    }
}
