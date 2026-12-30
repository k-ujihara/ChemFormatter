# Creates the ribbon icons in static\icons from the images of the VSTO add-ins. Run it when an image changes.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$resources = Join-Path $PSScriptRoot '..\..\ChemFormatter.Lib\Resources'
$output = Join-Path $PSScriptRoot '..\static\icons'
$names = 'RDigitChanger', 'ChemFormula', 'IonFormula', 'ChemName', 'Journal', 'alphaD', 'StyleAsChar', 'NMRSpectrum'
foreach ($name in $names) {
    $source = [System.Drawing.Image]::FromFile((Resolve-Path (Join-Path $resources "$name.png")))
    foreach ($size in 16, 32, 64, 80) {
        $icon = New-Object System.Drawing.Bitmap $size, $size
        $graphics = [System.Drawing.Graphics]::FromImage($icon)
        $graphics.InterpolationMode = 'HighQualityBicubic'
        $graphics.PixelOffsetMode = 'HighQuality'
        $graphics.DrawImage($source, 0, 0, $size, $size)
        $icon.Save((Join-Path (Resolve-Path $output) "$name-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
        $graphics.Dispose(); $icon.Dispose()
    }
    $source.Dispose()
}
