# Gira la rueda del ratón (entrada REAL, mouse_event) sobre un punto de la
# ventana de app.exe, en fracciones de su tamaño. Sirve para desplazar la
# vista previa de impresión de WebView2, que CDP no controla.
# Uso: powershell -File scripts/native-wheel.ps1 <fracX> <fracY> <muescas>
#   (muescas negativas = hacia abajo)
param([double]$FracX = 0.6, [double]$FracY = 0.5, [int]$Notches = -6)

Add-Type @"
using System;
using System.Runtime.InteropServices;
public struct WheelRect { public int Left, Top, Right, Bottom; }
public static class Wheel {
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out WheelRect r);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, int d, UIntPtr e);
}
"@
$h = (Get-Process app -ErrorAction Stop | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1).MainWindowHandle
$r = New-Object WheelRect
[void][Wheel]::GetWindowRect($h, [ref]$r)
[void][Wheel]::SetCursorPos($r.Left + [int](($r.Right - $r.Left) * $FracX), $r.Top + [int](($r.Bottom - $r.Top) * $FracY))
$step = if ($Notches -lt 0) { -120 } else { 120 }
for ($i = 0; $i -lt [math]::Abs($Notches); $i++) {
  [Wheel]::mouse_event(0x0800, 0, 0, $step, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 150
}
