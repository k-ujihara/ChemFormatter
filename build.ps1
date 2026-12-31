<#
.SYNOPSIS
  Builds the add-ins, runs the tests and creates the installers in .\artifacts.
.PARAMETER CertificateThumbprint
  Code-signing certificate (CurrentUser\My) for the VSTO manifests.
  A self-signed certificate is created and used when omitted.
#>
param(
    [string]$CertificateThumbprint,
    [switch]$SkipTests
)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Invoke-Tool([string]$File, [string[]]$Arguments) {
    & $File @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$File failed with exit code $LASTEXITCODE." }
}

# In terminals of VS Code, the C# Dev Kit extension adds its own targets to every build with these variables.
# They make the build of the VSTO projects fail.
foreach ($name in 'CustomAfterMicrosoftCommonTargets', 'CustomAfterMicrosoftCommonCrossTargetingTargets') {
    if ([Environment]::GetEnvironmentVariable($name) -like '*ms-dotnettools.csdevkit*') { Remove-Item "Env:$name" }
}

# The VSTO build tasks come with Visual Studio, not with the .NET SDK.
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$msbuild = & $vswhere -latest -version '[17.0,)' -requires Microsoft.VisualStudio.Component.TeamOffice `
    -find 'MSBuild\Current\Bin\amd64\MSBuild.exe' | Select-Object -First 1
if (-not $msbuild) { throw 'Visual Studio 2022 or later with the "Office/SharePoint development" workload is required.' }

$properties = @('-p:Configuration=Release', '-p:RegisterAddIn=false')
if ($CertificateThumbprint) { $properties += "-p:ManifestCertificateThumbprint=$CertificateThumbprint" }

Invoke-Tool $msbuild (@('ChemFormatter.sln', '-restore', '-m', '-v:minimal', '-nologo') + $properties)
if (-not $SkipTests) {
    Invoke-Tool dotnet @('test', 'ChemFormatter.LibTests', '-c', 'Release', '--no-build')
}
Invoke-Tool dotnet @('build', 'Installer\ChemFormatter.Setup', '-c', 'Release', '-v', 'minimal', '--nologo')

# The file names contain the version from Version.cs.
$version = Invoke-Tool dotnet @('msbuild', 'Installer\ChemFormatter.Setup', '-getProperty:ProductVersion')
$artifacts = New-Item -ItemType Directory -Force artifacts
$installers = Copy-Item "Installer\ChemFormatter.Setup\bin\x64\Release\ChemFormatterSetup-$version.exe",
                        "Installer\ChemFormatter.Msi\bin\x64\Release\ChemFormatter-$version.msi" $artifacts -Force -PassThru
# LF line endings, so that sha256sum -c can read the file.
$sums = $installers | Get-FileHash -Algorithm SHA256 |
    ForEach-Object { "{0}  {1}`n" -f $_.Hash.ToLower(), (Split-Path $_.Path -Leaf) }
[System.IO.File]::WriteAllText((Join-Path $artifacts SHA256SUMS.txt), -join $sums)
$installers + (Get-Item (Join-Path $artifacts SHA256SUMS.txt))
