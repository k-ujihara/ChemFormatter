# Creates the icons in static\icons from the images of the VSTO add-ins. Run it when an image changes.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$resources = Resolve-Path (Join-Path $PSScriptRoot '..\..\ChemFormatter.Lib\Resources')
$output = Resolve-Path (Join-Path $PSScriptRoot '..\static\icons')
$sizes = 16, 32, 64, 80

function Save-Icon([int]$Size, [string]$Name, [scriptblock]$Draw) {
    $icon = New-Object System.Drawing.Bitmap $Size, $Size
    $graphics = [System.Drawing.Graphics]::FromImage($icon)
    $graphics.InterpolationMode = 'HighQualityBicubic'
    $graphics.PixelOffsetMode = 'HighQuality'
    $graphics.SmoothingMode = 'AntiAlias'
    & $Draw $graphics $Size
    $icon.Save((Join-Path $output "$Name-$Size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $graphics.Dispose(); $icon.Dispose()
}

foreach ($name in 'RDigitChanger', 'ChemFormula', 'IonFormula', 'ChemName', 'Journal', 'alphaD', 'StyleAsChar', 'NMRSpectrum') {
    $source = [System.Drawing.Image]::FromFile((Join-Path $resources "$name.png"))
    foreach ($size in $sizes) {
        Save-Icon $size $name { param($graphics, $size) $graphics.DrawImage($source, 0, 0, $size, $size) }
    }
    $source.Dispose()
}

# The icon of the add-in itself: the chemical formula in white on the color of the installer,
# to tell it from the chemical formula button.
$source = [System.Drawing.Image]::FromFile((Join-Path $resources 'ChemFormula.png'))
$color = [System.Drawing.Color]::FromArgb(0, 98, 112)
$white = New-Object System.Drawing.Imaging.ColorMatrix
$white.Matrix00 = $white.Matrix11 = $white.Matrix22 = 0
$white.Matrix40 = $white.Matrix41 = $white.Matrix42 = 1
$attributes = New-Object System.Drawing.Imaging.ImageAttributes
$attributes.SetColorMatrix($white)
foreach ($size in $sizes) {
    Save-Icon $size 'ChemFormatter' {
        param($graphics, $size)
        $d = $size * 0.3
        $path = New-Object System.Drawing.Drawing2D.GraphicsPath
        $path.AddArc(0, 0, $d, $d, 180, 90)
        $path.AddArc($size - $d, 0, $d, $d, 270, 90)
        $path.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
        $path.AddArc(0, $size - $d, $d, $d, 90, 90)
        $path.CloseFigure()
        $brush = New-Object System.Drawing.SolidBrush $color
        $graphics.FillPath($brush, $path)
        $margin = [int][Math]::Round($size * 0.06)
        $target = New-Object System.Drawing.Rectangle $margin, $margin, ($size - 2 * $margin), ($size - 2 * $margin)
        $graphics.DrawImage($source, $target, 0, 0, $source.Width, $source.Height, 'Pixel', $attributes)
        $brush.Dispose(); $path.Dispose()
    }
}
$source.Dispose()
