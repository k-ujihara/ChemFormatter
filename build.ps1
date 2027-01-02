<#
.SYNOPSIS
  Builds the add-ins, runs the tests and creates the installers and the archive of the Google add-on in .\artifacts.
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

# The archive of the Google add-on: the files to paste into Apps Script, and how to do that.
$archive = Join-Path $artifacts "ChemFormatter-GoogleAddOn-$version.zip"
$staging = Join-Path ([System.IO.Path]::GetTempPath()) "ChemFormatter-$([guid]::NewGuid())"
Push-Location ChemFormatter.GoogleAddOn
try {
    Invoke-Tool npm.cmd @('ci', '--no-fund', '--no-audit')
    # The tests also build it.
    Invoke-Tool npm.cmd $(if ($SkipTests) { @('run', 'build') } else { @('test') })
    Invoke-Tool node @('scripts/export.mjs', $staging)
    Copy-Item INSTALL.md $staging
    Copy-Item ..\LICENSE (Join-Path $staging LICENSE.txt)
    # Not Compress-Archive: in Windows PowerShell, it writes paths with backslashes, which other systems cannot extract.
    if (Test-Path $archive) { Remove-Item $archive }
    Invoke-Tool "$env:SystemRoot\System32\tar.exe" @('-a', '-c', '-f', $archive, '-C', $staging, 'docs', 'sheets', 'slides', 'INSTALL.md', 'LICENSE.txt')
}
finally {
    Pop-Location
    if (Test-Path $staging) { Remove-Item $staging -Recurse -Force }
}
$files = @($installers) + (Get-Item $archive)

# LF line endings, so that sha256sum -c can read the file.
$sums = $files | Get-FileHash -Algorithm SHA256 |
    ForEach-Object { "{0}  {1}`n" -f $_.Hash.ToLower(), (Split-Path $_.Path -Leaf) }
[System.IO.File]::WriteAllText((Join-Path $artifacts SHA256SUMS.txt), -join $sums)
$files + (Get-Item (Join-Path $artifacts SHA256SUMS.txt))
