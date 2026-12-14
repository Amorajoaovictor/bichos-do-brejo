Add-Type -AssemblyName System.Drawing

$artDir = Join-Path $PSScriptRoot '..\art\pernilongo\png-v1'
$output = Join-Path $PSScriptRoot '..\art\pernilongo\png-v1\quadros'
New-Item -ItemType Directory -Path $output -Force | Out-Null
$sheets = @{}
foreach ($kind in @('preta', 'voo', 'picada', 'dano', 'derrota', 'estouro')) {
  $sheets[$kind] = [System.Drawing.Bitmap]::FromFile((Join-Path $artDir "prancha-$kind.png"))
}
try {
  $cells = @(
    @{ Name = 'right'; X = 0; Y = 0 },
    @{ Name = 'left'; X = 1; Y = 0 },
    @{ Name = 'down'; X = 0; Y = 1 },
    @{ Name = 'up'; X = 1; Y = 1 }
  )
  foreach ($cell in $cells) {
    $side = if ($cell.Name -eq 'right') { 1 } elseif ($cell.Name -eq 'left') { -1 } else { 0 }
    $vertical = if ($cell.Name -eq 'down') { 1 } elseif ($cell.Name -eq 'up') { -1 } else { 0 }
    for ($frame = 0; $frame -lt 9; $frame++) {
      $bitmap = New-Object System.Drawing.Bitmap(512, 512, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
      try {
        $graphics.Clear([System.Drawing.Color]::Transparent)
        $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        if ($frame -eq 8) {
          $graphics.DrawImage($sheets['estouro'], (New-Object System.Drawing.Rectangle(0, 0, 512, 512)))
        } else {
          $kind = switch ($frame) {
            1 { 'voo' }
            2 { 'voo' }
            3 { 'voo' }
            5 { 'picada' }
            6 { 'dano' }
            7 { 'derrota' }
            default { 'preta' }
          }
          $sheet = $sheets[$kind]
          $graphics.TranslateTransform(256, 258)
          switch ($frame) {
            1 { $graphics.TranslateTransform(0, -5) }
            2 { $graphics.TranslateTransform(-10, -11); $graphics.RotateTransform(-3) }
            3 { $graphics.TranslateTransform(10, -3); $graphics.RotateTransform(3) }
            4 { $graphics.TranslateTransform([float](10 * $side), [float](-10 + 15 * $vertical)); $graphics.RotateTransform([float](-7 * $side)); $graphics.ScaleTransform(1.04, 0.96) }
            5 { $graphics.TranslateTransform([float](7 * $side), [float](8 * $vertical)) }
          }
          $graphics.TranslateTransform(-256, -258)
          $cellWidth = [int]($sheet.Width / 2)
          $cellHeight = [int]($sheet.Height / 2)
          $sourceRect = New-Object System.Drawing.Rectangle(($cell.X * $cellWidth), ($cell.Y * $cellHeight), $cellWidth, $cellHeight)
          $targetRect = New-Object System.Drawing.Rectangle(25, 25, 462, 462)
          $graphics.DrawImage($sheet, $targetRect, $sourceRect, [System.Drawing.GraphicsUnit]::Pixel)
        }
        $bitmap.Save((Join-Path $output "$($cell.Name)-$frame.png"), [System.Drawing.Imaging.ImageFormat]::Png)
      } finally { $graphics.Dispose(); $bitmap.Dispose() }
    }
  }
} finally { foreach ($sheet in $sheets.Values) { $sheet.Dispose() } }
