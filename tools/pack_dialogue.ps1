# Pack the inventory sprite from the local 1920 x 1080 dialogue atlas, at native scale.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$sheet = [Drawing.Bitmap]::new((Join-Path $root 'input/神界原罪2系统复刻/神界原罪2对话框.png'))
try {
    if ($sheet.Width -ne 1920 -or $sheet.Height -ne 1080) { throw 'Expected 1920x1080 dialogue UI atlas' }
    $region = $sheet.Clone([Drawing.Rectangle]::new(308,1013,48,54),$sheet.PixelFormat)
    try {
        $region.Save((Join-Path $root 'assets/battle/dialogue-inventory.png'),[Drawing.Imaging.ImageFormat]::Png)
    } finally { $region.Dispose() }
} finally { $sheet.Dispose() }
