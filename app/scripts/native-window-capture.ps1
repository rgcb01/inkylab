# Captura SOLO la ventana de app.exe (nunca el resto de la pantalla del
# usuario) a un PNG. Sirve para lo que CDP no ve: diálogos nativos y la
# vista previa de impresión de WebView2.
# Uso: powershell -File scripts/native-window-capture.ps1 <archivo.png>
param([Parameter(Mandatory = $true)][string]$Out)

Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public struct WinRect { public int Left, Top, Right, Bottom; }
public static class WinCapture {
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out WinRect r);
}
"@
$h = (Get-Process app -ErrorAction Stop | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1).MainWindowHandle
$r = New-Object WinRect
[void][WinCapture]::GetWindowRect($h, [ref]$r)
$bmp = New-Object System.Drawing.Bitmap ($r.Right - $r.Left), ($r.Bottom - $r.Top)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($r.Left, $r.Top, 0, 0, $bmp.Size)
$bmp.Save($Out)
