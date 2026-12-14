$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$brainDir = 'C:\Users\user\.gemini\antigravity\brain\147d060e-d420-4896-98a7-d00229943c64'
$root = Join-Path $PSScriptRoot '..\art\fusivel\png-v1'
$quadros = Join-Path $root 'quadros'
New-Item -ItemType Directory -Path $quadros -Force | Out-Null

Add-Type -ReferencedAssemblies 'System.Drawing' -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class SpriteCut {
  public static Bitmap LoadArgb(string path) {
    using (var src = new Bitmap(path)) {
      var bmp = new Bitmap(src.Width, src.Height, PixelFormat.Format32bppArgb);
      using (var g = Graphics.FromImage(bmp)) {
        g.DrawImage(src, new Rectangle(0, 0, src.Width, src.Height), new Rectangle(0, 0, src.Width, src.Height), GraphicsUnit.Pixel);
      }
      return bmp;
    }
  }

  public static Bitmap LoadCrop(string path, Rectangle rect) {
    using (var src = new Bitmap(path)) {
      var bmp = new Bitmap(rect.Width, rect.Height, PixelFormat.Format32bppArgb);
      using (var g = Graphics.FromImage(bmp)) {
        g.DrawImage(src, new Rectangle(0, 0, rect.Width, rect.Height), rect, GraphicsUnit.Pixel);
      }
      return bmp;
    }
  }

  private static bool IsBgColor(byte r, byte g, byte b, int minVal, int maxChroma) {
    int maxC = Math.Max(r, Math.Max(g, b));
    int minC = Math.Min(r, Math.Min(g, b));
    return minC >= minVal && (maxC - minC) <= maxChroma;
  }

  public static void RemoveWhiteBackground(Bitmap bmp) {
    int w = bmp.Width, h = bmp.Height;
    var rect = new Rectangle(0, 0, w, h);
    var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    int bytes = Math.Abs(data.Stride) * h;
    byte[] buf = new byte[bytes];
    Marshal.Copy(data.Scan0, buf, 0, bytes);

    bool[] visited = new bool[w * h];
    var q = new Queue<int>(w * 4);

    Action<int, int> enqueue = (x, y) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      int idx = y * w + x;
      if (visited[idx]) return;
      int p = y * data.Stride + x * 4;
      if (IsBgColor(buf[p + 2], buf[p + 1], buf[p], 228, 28)) {
        visited[idx] = true;
        q.Enqueue(idx);
      }
    };

    for (int x = 0; x < w; x++) { enqueue(x, 0); enqueue(x, h - 1); }
    for (int y = 0; y < h; y++) { enqueue(0, y); enqueue(w - 1, y); }

    while (q.Count > 0) {
      int cur = q.Dequeue();
      int cx = cur % w, cy = cur / w;
      int p = cy * data.Stride + cx * 4;
      buf[p + 3] = 0;
      enqueue(cx - 1, cy);
      enqueue(cx + 1, cy);
      enqueue(cx, cy - 1);
      enqueue(cx, cy + 1);
    }

    // Also clear enclosed pure neutral white pockets (gaps between arms, wires, legs, tail)
    // without touching Fusível's pale-yellow eyes/teeth (which have higher R/G vs B chroma).
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        int idx = y * w + x;
        if (visited[idx]) continue;
        int p = y * data.Stride + x * 4;
        if (IsBgColor(buf[p + 2], buf[p + 1], buf[p], 236, 14)) {
          visited[idx] = true;
          buf[p + 3] = 0;
        }
      }
    }

    for (int y = 1; y < h - 1; y++) {
      for (int x = 1; x < w - 1; x++) {
        int idx = y * w + x;
        if (visited[idx]) continue;
        int p = y * data.Stride + x * 4;
        byte r = buf[p + 2], g = buf[p + 1], b = buf[p];
        if (!IsBgColor(r, g, b, 175, 34)) continue;
        if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
          int lum = (r + g + b) / 3;
          int alpha = Math.Max(0, Math.Min(255, (242 - lum) * 3));
          buf[p + 3] = (byte)alpha;
        }
      }
    }

    Marshal.Copy(buf, 0, data.Scan0, bytes);
    bmp.UnlockBits(data);
  }

  public static void RemoveConceptBgAndShadow(Bitmap bmp) {
    int w = bmp.Width, h = bmp.Height;
    var rect = new Rectangle(0, 0, w, h);
    var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    int bytes = Math.Abs(data.Stride) * h;
    byte[] buf = new byte[bytes];
    Marshal.Copy(data.Scan0, buf, 0, bytes);

    byte bgB = buf[0], bgG = buf[1], bgR = buf[2];
    bool[] visited = new bool[w * h];
    var q = new Queue<int>(w * 4);

    // Flood-fill both the dark olive backdrop (#2d342c) and the flat floor shadow (#1e231c)
    Func<int, bool> isBgOrShadow = (p) => {
      byte r = buf[p + 2], g = buf[p + 1], b = buf[p];
      int dr = r - bgR, dg = g - bgG, db = b - bgB;
      if ((dr * dr + dg * dg + db * db) <= 26 * 26) return true;
      // Floor shadow under feet is darker olive-charcoal around (28..42, 33..47, 25..39)
      if (r >= 22 && r <= 44 && g >= 27 && g <= 49 && b >= 20 && b <= 42 && g >= r && g >= b) return true;
      return false;
    };

    Action<int, int> enqueue = (x, y) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      int idx = y * w + x;
      if (visited[idx]) return;
      int p = y * data.Stride + x * 4;
      if (isBgOrShadow(p)) { visited[idx] = true; q.Enqueue(idx); }
    };

    for (int x = 0; x < w; x++) { enqueue(x, 0); enqueue(x, h - 1); }
    for (int y = 0; y < h; y++) { enqueue(0, y); enqueue(w - 1, y); }

    while (q.Count > 0) {
      int cur = q.Dequeue();
      int cx = cur % w, cy = cur / w;
      int p = cy * data.Stride + cx * 4;
      buf[p + 3] = 0;
      enqueue(cx - 1, cy);
      enqueue(cx + 1, cy);
      enqueue(cx, cy - 1);
      enqueue(cx, cy + 1);
    }

    Marshal.Copy(buf, 0, data.Scan0, bytes);
    bmp.UnlockBits(data);
  }

  public static Bitmap[] SplitSheetWithGutters(string path, int cols, int rows) {
    using (var sheet = LoadArgb(path)) {
      RemoveWhiteBackground(sheet);
      int w = sheet.Width, h = sheet.Height;
      var rect = new Rectangle(0, 0, w, h);
      var data = sheet.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      int bytes = Math.Abs(data.Stride) * h;
      byte[] buf = new byte[bytes];
      Marshal.Copy(data.Scan0, buf, 0, bytes);
      sheet.UnlockBits(data);

      int[] rowSums = new int[h];
      for (int y = 0; y < h; y++) {
        int sum = 0;
        for (int x = 0; x < w; x++) if (buf[y * data.Stride + x * 4 + 3] > 24) sum++;
        rowSums[y] = sum;
      }
      var rowCuts = new List<int> { 0 };
      for (int r = 1; r < rows; r++) {
        int exp = (int)Math.Round(r * (double)h / rows);
        int win = (int)Math.Round((double)h / rows * 0.16);
        int best = exp, bestVal = int.MaxValue;
        for (int y = Math.Max(1, exp - win); y <= Math.Min(h - 2, exp + win); y++) {
          int s = rowSums[y - 1] + rowSums[y] + rowSums[y + 1];
          if (s < bestVal) { bestVal = s; best = y; }
        }
        rowCuts.Add(best);
      }
      rowCuts.Add(h);

      var cells = new Bitmap[cols * rows];
      for (int r = 0; r < rows; r++) {
        int y0 = rowCuts[r], y1 = rowCuts[r + 1];
        int[] colSums = new int[w];
        for (int x = 0; x < w; x++) {
          int sum = 0;
          for (int y = y0; y < y1; y++) if (buf[y * data.Stride + x * 4 + 3] > 24) sum++;
          colSums[x] = sum;
        }
        var colCuts = new List<int> { 0 };
        for (int c = 1; c < cols; c++) {
          int exp = (int)Math.Round(c * (double)w / cols);
          int win = (int)Math.Round((double)w / cols * 0.16);
          int best = exp, bestVal = int.MaxValue;
          for (int x = Math.Max(1, exp - win); x <= Math.Min(w - 2, exp + win); x++) {
            int s = colSums[x - 1] + colSums[x] + colSums[x + 1];
            if (s < bestVal) { bestVal = s; best = x; }
          }
          colCuts.Add(best);
        }
        colCuts.Add(w);

        for (int c = 0; c < cols; c++) {
          int x0 = colCuts[c], x1 = colCuts[c + 1];
          var cell = new Bitmap(x1 - x0, y1 - y0, PixelFormat.Format32bppArgb);
          using (var g = Graphics.FromImage(cell)) {
            g.DrawImage(sheet, new Rectangle(0, 0, cell.Width, cell.Height), new Rectangle(x0, y0, cell.Width, cell.Height), GraphicsUnit.Pixel);
          }
          CleanCellSpecks(cell);
          cells[r * cols + c] = cell;
        }
      }
      return cells;
    }
  }

  public static void CleanCellSpecks(Bitmap bmp) {
    int w = bmp.Width, h = bmp.Height;
    var rect = new Rectangle(0, 0, w, h);
    var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    int bytes = Math.Abs(data.Stride) * h;
    byte[] buf = new byte[bytes];
    Marshal.Copy(data.Scan0, buf, 0, bytes);

    int[] compId = new int[w * h];
    var areas = new List<int> { 0 };
    var minXs = new List<int> { 0 };
    var maxXs = new List<int> { 0 };
    var minYs = new List<int> { 0 };
    var maxYs = new List<int> { 0 };
    var q = new Queue<int>();

    for (int i = 0; i < w * h; i++) {
      int x = i % w, y = i / w;
      if (compId[i] != 0 || buf[y * data.Stride + x * 4 + 3] <= 16) continue;
      int id = areas.Count;
      int area = 0, minX = w, maxX = 0, minY = h, maxY = 0;
      compId[i] = id;
      q.Enqueue(i);
      while (q.Count > 0) {
        int cur = q.Dequeue();
        int cx = cur % w, cy = cur / w;
        area++;
        if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
        int[] nbrs = { cx > 0 ? cur - 1 : -1, cx < w - 1 ? cur + 1 : -1, cy > 0 ? cur - w : -1, cy < h - 1 ? cur + w : -1 };
        foreach (int n in nbrs) {
          if (n < 0 || compId[n] != 0) continue;
          int nx = n % w, ny = n / w;
          if (buf[ny * data.Stride + nx * 4 + 3] > 16) {
            compId[n] = id;
            q.Enqueue(n);
          }
        }
      }
      areas.Add(area); minXs.Add(minX); maxXs.Add(maxX); minYs.Add(minY); maxYs.Add(maxY);
    }

    if (areas.Count > 2) {
      int mainId = 1;
      for (int id = 2; id < areas.Count; id++) if (areas[id] > areas[mainId]) mainId = id;
      int gap = Math.Max(8, (int)(Math.Max(w, h) * 0.025));
      for (int id = 1; id < areas.Count; id++) {
        if (id == mainId) continue;
        bool touchesBorder = minXs[id] <= 2 || maxXs[id] >= w - 3 || minYs[id] <= 2 || maxYs[id] >= h - 3;
        bool nearMain = minXs[id] - gap <= maxXs[mainId] && maxXs[id] + gap >= minXs[mainId] &&
                        minYs[id] - gap <= maxYs[mainId] && maxYs[id] + gap >= minYs[mainId];
        bool smallFragment = areas[id] < areas[mainId] * 0.12;
        if (touchesBorder || !nearMain || (smallFragment && (minXs[id] < w * 0.06 || maxXs[id] > w * 0.94 || minYs[id] < h * 0.06 || maxYs[id] > h * 0.94))) {
          for (int i = 0; i < w * h; i++) {
            if (compId[i] == id) {
              int x = i % w, y = i / w;
              buf[y * data.Stride + x * 4 + 3] = 0;
            }
          }
        }
      }
    }

    Marshal.Copy(buf, 0, data.Scan0, bytes);
    bmp.UnlockBits(data);
  }

  public static Rectangle FindBounds(Bitmap bmp, int alphaThreshold = 20) {
    int w = bmp.Width, h = bmp.Height;
    var rect = new Rectangle(0, 0, w, h);
    var data = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    int bytes = Math.Abs(data.Stride) * h;
    byte[] buf = new byte[bytes];
    Marshal.Copy(data.Scan0, buf, 0, bytes);
    bmp.UnlockBits(data);

    int minX = w, minY = h, maxX = -1, maxY = -1;
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        byte a = buf[y * data.Stride + x * 4 + 3];
        if (a > alphaThreshold) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX) return new Rectangle(0, 0, w, h);
    return new Rectangle(minX, minY, maxX - minX + 1, maxY - minY + 1);
  }

  public static Bitmap Compose512(Bitmap src, Rectangle bounds, double scale, int groundY = 480) {
    int dw = Math.Min(480, Math.Max(1, (int)Math.Round(bounds.Width * scale)));
    int dh = Math.Min(465, Math.Max(1, (int)Math.Round(bounds.Height * scale)));
    if ((int)Math.Round(bounds.Width * scale) > 480 || (int)Math.Round(bounds.Height * scale) > 465) {
      double clampScale = Math.Min(480.0 / bounds.Width, 465.0 / bounds.Height);
      dw = Math.Max(1, (int)Math.Round(bounds.Width * clampScale));
      dh = Math.Max(1, (int)Math.Round(bounds.Height * clampScale));
    }
    int left = (512 - dw) / 2;
    int top = groundY - dh;
    var canvas = new Bitmap(512, 512, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(canvas)) {
      g.Clear(Color.Transparent);
      g.SmoothingMode = SmoothingMode.AntiAlias;
      g.InterpolationMode = InterpolationMode.HighQualityBicubic;
      g.PixelOffsetMode = PixelOffsetMode.HighQuality;
      g.DrawImage(src, new Rectangle(left, top, dw, dh), bounds, GraphicsUnit.Pixel);
    }
    return canvas;
  }
}
'@

$fDownMain = Join-Path $brainDir 'fusivel_prancha_down_1795007459277.jpg'
$fDownExtra = Join-Path $brainDir 'fusivel_complemento_down_1795007480440.jpg'
$fRightMain = Join-Path $brainDir 'fusivel_prancha_right_v1_1795007622991.jpg'
$fRightExtra = Join-Path $brainDir 'fusivel_complemento_right_v1_1795007644152.jpg'
$fLeftMain = Join-Path $brainDir 'prancha_left_1795007619285.jpg'
$fLeftExtra = Join-Path $brainDir 'complemento_left_1795007696248.jpg'
$fUpMain = Join-Path $brainDir 'prancha_up_1795007732753.jpg'
$fConceptB = Join-Path $brainDir 'concept_eletricista_b_1794975202624.jpg'

Copy-Item $fDownMain (Join-Path $root 'prancha-down.jpg') -Force
Copy-Item $fDownExtra (Join-Path $root 'complemento-down.jpg') -Force
Copy-Item $fRightMain (Join-Path $root 'prancha-right.jpg') -Force
Copy-Item $fRightExtra (Join-Path $root 'complemento-right.jpg') -Force
Copy-Item $fLeftMain (Join-Path $root 'prancha-left.jpg') -Force
Copy-Item $fLeftExtra (Join-Path $root 'complemento-left.jpg') -Force
Copy-Item $fUpMain (Join-Path $root 'prancha-up.jpg') -Force

$sDownMain = [SpriteCut]::SplitSheetWithGutters($fDownMain, 4, 2)
$sDownExtra = [SpriteCut]::SplitSheetWithGutters($fDownExtra, 4, 1)
$sRightMain = [SpriteCut]::SplitSheetWithGutters($fRightMain, 4, 2)
$sRightExtra = [SpriteCut]::SplitSheetWithGutters($fRightExtra, 4, 1)
$sLeftMain = [SpriteCut]::SplitSheetWithGutters($fLeftMain, 4, 2)
$sUpMain = [SpriteCut]::SplitSheetWithGutters($fUpMain, 4, 2)

function Wrap-Bmp($bmp, $scale = 0) {
  return @{ Bitmap = $bmp; Bounds = [SpriteCut]::FindBounds($bmp, 20); Scale = $scale }
}

function Sheet-Scale($cells, $targetH = 400.0) {
  $refH = ($cells[0..([Math]::Min(3, $cells.Count - 1))] | ForEach-Object { [SpriteCut]::FindBounds($_, 20).Height } | Measure-Object -Maximum).Maximum
  return $targetH / [Math]::Max(1, $refH)
}

$downMainScale = Sheet-Scale $sDownMain 400.0
$downExtraScale = Sheet-Scale $sDownExtra 400.0
$rightMainScale = Sheet-Scale $sRightMain 400.0
$rightExtraScale = Sheet-Scale $sRightExtra 400.0
$leftMainScale = Sheet-Scale $sLeftMain 400.0
$upMainScale = Sheet-Scale $sUpMain 400.0

$conceptMeta = [System.Drawing.Image]::FromFile($fConceptB)
$cw = $conceptMeta.Width; $ch = $conceptMeta.Height; $conceptMeta.Dispose()
$conceptLeftBmp = [SpriteCut]::LoadCrop($fConceptB, [System.Drawing.Rectangle]::new([int]($cw / 2), 0, $cw - [int]($cw / 2), $ch))
[SpriteCut]::RemoveConceptBgAndShadow($conceptLeftBmp)
[SpriteCut]::CleanCellSpecks($conceptLeftBmp)
$conceptLeftScale = 400.0 / [Math]::Max(1, [SpriteCut]::FindBounds($conceptLeftBmp, 20).Height)

$leftExtraMeta = [System.Drawing.Image]::FromFile($fLeftExtra)
$lew = $leftExtraMeta.Width; $leh = $leftExtraMeta.Height; $leftExtraMeta.Dispose()
$leftExtraRightBmp = [SpriteCut]::LoadCrop($fLeftExtra, [System.Drawing.Rectangle]::new([int]($lew * 0.48), 0, $lew - [int]($lew * 0.48), $leh))
[SpriteCut]::RemoveWhiteBackground($leftExtraRightBmp)
[SpriteCut]::CleanCellSpecks($leftExtraRightBmp)
$leftExtraScale = 415.0 / [Math]::Max(1, [SpriteCut]::FindBounds($leftExtraRightBmp, 20).Height)

$viewCells = @{
  down = @(
    (Wrap-Bmp $sDownMain[0] $downMainScale), (Wrap-Bmp $sDownMain[1] $downMainScale), (Wrap-Bmp $sDownMain[2] $downMainScale), (Wrap-Bmp $sDownMain[3] $downMainScale),
    (Wrap-Bmp $sDownMain[4] $downMainScale), (Wrap-Bmp $sDownMain[5] $downMainScale), (Wrap-Bmp $sDownMain[6] $downMainScale), (Wrap-Bmp $sDownMain[7] $downMainScale),
    (Wrap-Bmp $sDownExtra[0] $downExtraScale), (Wrap-Bmp $sDownExtra[1] $downExtraScale), (Wrap-Bmp $sDownExtra[2] $downExtraScale), (Wrap-Bmp $sRightExtra[3] $rightExtraScale)
  )
  right = @(
    (Wrap-Bmp $sRightMain[0] $rightMainScale), (Wrap-Bmp $sRightMain[1] $rightMainScale), (Wrap-Bmp $sRightMain[2] $rightMainScale), (Wrap-Bmp $sRightMain[3] $rightMainScale),
    (Wrap-Bmp $sRightMain[4] $rightMainScale), (Wrap-Bmp $sRightMain[5] $rightMainScale), (Wrap-Bmp $sRightMain[6] $rightMainScale), (Wrap-Bmp $sRightMain[7] $rightMainScale),
    (Wrap-Bmp $sRightExtra[0] $rightExtraScale), (Wrap-Bmp $sRightExtra[1] $rightExtraScale), (Wrap-Bmp $sRightExtra[2] $rightExtraScale), (Wrap-Bmp $sRightExtra[3] $rightExtraScale)
  )
  left = @(
    (Wrap-Bmp $conceptLeftBmp $conceptLeftScale), (Wrap-Bmp $sLeftMain[2] $leftMainScale), (Wrap-Bmp $sLeftMain[2] $leftMainScale), (Wrap-Bmp $sLeftMain[3] $leftMainScale),
    (Wrap-Bmp $sLeftMain[2] $leftMainScale), (Wrap-Bmp $leftExtraRightBmp $leftExtraScale), (Wrap-Bmp $sLeftMain[6] $leftMainScale), (Wrap-Bmp $sLeftMain[7] $leftMainScale),
    (Wrap-Bmp $sLeftMain[3] $leftMainScale), (Wrap-Bmp $sLeftMain[2] $leftMainScale), (Wrap-Bmp $leftExtraRightBmp $leftExtraScale), (Wrap-Bmp $sDownExtra[3] $downExtraScale)
  )
  up = @(
    (Wrap-Bmp $sUpMain[0] $upMainScale), (Wrap-Bmp $sUpMain[1] $upMainScale), (Wrap-Bmp $sUpMain[2] $upMainScale), (Wrap-Bmp $sUpMain[3] $upMainScale),
    (Wrap-Bmp $sUpMain[4] $upMainScale), (Wrap-Bmp $sUpMain[5] $upMainScale), (Wrap-Bmp $sUpMain[6] $upMainScale), (Wrap-Bmp $sUpMain[7] $upMainScale),
    (Wrap-Bmp $sUpMain[4] $upMainScale), (Wrap-Bmp $sUpMain[5] $upMainScale), (Wrap-Bmp $sUpMain[4] $upMainScale), (Wrap-Bmp $sUpMain[5] $upMainScale)
  )
}

foreach ($view in @('down', 'right', 'left', 'up')) {
  $cells = $viewCells[$view]
  for ($i = 0; $i -lt $cells.Count; $i++) {
    $c = $cells[$i]
    $out = [SpriteCut]::Compose512($c.Bitmap, $c.Bounds, $c.Scale, 480)
    $file = Join-Path $quadros ("$view-{0:d2}.png" -f $i)
    $out.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
    $out.Dispose()
  }
}

$manifest = @{
  character = 'Fusível Eletricista'
  format = 'PNG transparente, 512 × 512'
  views = @('down', 'right', 'left', 'up')
  posesPerView = 12
  frames = 48
  frameSize = 512
  groundY = 480
  poses = @('idle-a', 'idle-twitch', 'walk-a', 'walk-b', 'zap-windup', 'zap-release', 'hit', 'death', 'bite-windup', 'bite-lunge', 'buff-raise', 'bomb-throw')
  provisionalNotes = @(
    'down e right têm 12 quadros distintos baseados no concept Opção B aprovado.',
    'left usa quadros estritos à esquerda sem espelhamento; poses complementares de left e up reaproveitam quadros da própria vista enquanto a cota de geração de imagens (429) reinicia.'
  )
  generator = '.openai/build-fusivel-png.ps1'
} | ConvertTo-Json -Depth 4

[System.IO.File]::WriteAllText((Join-Path $root 'manifest.json'), $manifest, [System.Text.UTF8Encoding]::new($false))
Write-Host 'Exportados 48 quadros PNG transparentes de Fusível Eletricista (com calhas).'
