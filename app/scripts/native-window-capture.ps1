# Captura SOLO una ventana de app.exe (nunca el resto de la pantalla del
# usuario) a un PNG. Sirve para lo que CDP no ve: diálogos nativos y la
# vista previa de impresión de WebView2.
#
# Usa PrintWindow (PW_RENDERFULLCONTENT): la ventana se dibuja a sí misma en
# el mapa de bits. Antes se copiaba la región de la pantalla, y si otra
# aplicación tapaba la ventana la captura recogía esa aplicación — un riesgo
# de privacidad real que ocurrió. Una ventana minimizada no se captura: el
# script falla en vez de guardar algo que no es la app.
#
# Uso: powershell -File scripts/native-window-capture.ps1 <archivo.png> [título]
#   título: parte del título de la ventana (p. ej. un diálogo nativo de la
#   app); sin él, la ventana visible más grande de app.exe.
param([Parameter(Mandatory = $true)][string]$Out, [string]$Title = "")

Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public struct WinRect { public int Left, Top, Right, Bottom; }
public static class WinCapture {
  public delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr p);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out WinRect r);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  public static List<IntPtr> Windows(uint pid) {
    var o = new List<IntPtr>();
    EnumWindows((h, p) => { uint q; GetWindowThreadProcessId(h, out q); if (q == pid) o.Add(h); return true; }, IntPtr.Zero);
    return o;
  }
  public static string Text(IntPtr h) { var sb = new StringBuilder(512); GetWindowText(h, sb, 512); return sb.ToString(); }
}
"@
$procIds = @(Get-Process app -ErrorAction Stop | ForEach-Object { [uint32]$_.Id })
$best = [IntPtr]::Zero
$bestArea = 0
$minimized = $false
foreach ($procId in $procIds) {
  foreach ($h in [WinCapture]::Windows($procId)) {
    if (-not [WinCapture]::IsWindowVisible($h)) { continue }
    if ($Title -and -not [WinCapture]::Text($h).Contains($Title)) { continue }
    if ([WinCapture]::IsIconic($h)) { $minimized = $true; continue }
    $r = New-Object WinRect
    [void][WinCapture]::GetWindowRect($h, [ref]$r)
    $area = ($r.Right - $r.Left) * ($r.Bottom - $r.Top)
    if ($area -gt $bestArea) { $best = $h; $bestArea = $area }
  }
}
if ($best -eq [IntPtr]::Zero -or $bestArea -lt 10000) {
  if ($minimized) { throw "La ventana de app.exe esta minimizada; no se captura nada." }
  throw "No se encontro una ventana visible de app.exe."
}
$r = New-Object WinRect
[void][WinCapture]::GetWindowRect($best, [ref]$r)
$bmp = New-Object System.Drawing.Bitmap ($r.Right - $r.Left), ($r.Bottom - $r.Top)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$hdc = $g.GetHdc()
# 2 = PW_RENDERFULLCONTENT: incluye el contenido de DirectComposition (WebView2).
$ok = [WinCapture]::PrintWindow($best, $hdc, 2)
$g.ReleaseHdc($hdc)
$g.Dispose()
if (-not $ok) { $bmp.Dispose(); throw "PrintWindow fallo; no se guarda ninguna captura." }
$bmp.Save($Out)
$bmp.Dispose()
