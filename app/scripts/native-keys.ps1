# Envía pulsaciones de teclado REALES (SendInput de Win32) a la ventana de
# app.exe: pasan por el bucle de mensajes de Windows igual que un teclado
# físico, a diferencia de las de CDP/Playwright, que entran directo en el
# renderizador. Sirve para comprobar teclas que Windows trata aparte (Alt
# solo activa el "modo menú" de la ventana).
#
# Uso: powershell -File scripts/native-keys.ps1 "ALT" "N" "S"
#   Cada argumento es una pulsación; "ALT+I" mantiene Alt mientras pulsa I.
#   Nombres: letras, dígitos, ALT, ESC, ENTER, CTRL.
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Keys)

Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class NativeKeys {
  [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Explicit, Size = 40)] struct INPUT { [FieldOffset(0)] public uint type; [FieldOffset(8)] public KEYBDINPUT ki; }
  [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] inputs, int size);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  public static void Key(ushort vk, bool up) {
    var i = new INPUT[1];
    i[0].type = 1; i[0].ki.wVk = vk; i[0].ki.dwFlags = up ? 2u : 0u;
    SendInput(1, i, Marshal.SizeOf(typeof(INPUT)));
  }
}
"@

$proc = Get-Process app -ErrorAction Stop | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
$hwnd = $proc.MainWindowHandle
if ([NativeKeys]::GetForegroundWindow() -ne $hwnd) {
  # Windows solo deja traer una ventana al frente tras una entrada reciente.
  [NativeKeys]::Key(0x11, $false); [NativeKeys]::Key(0x11, $true)
  [void][NativeKeys]::SetForegroundWindow($hwnd)
  Start-Sleep -Milliseconds 250
}
if ([NativeKeys]::GetForegroundWindow() -ne $hwnd) { Write-Error "app.exe no está al frente"; exit 1 }

function Vk([string]$name) {
  switch ($name) {
    "ALT" { return 0x12 }
    "ESC" { return 0x1B }
    "ENTER" { return 0x0D }
    "CTRL" { return 0x11 }
    default { return [int][char]$name.ToUpper() }
  }
}
foreach ($k in $Keys) {
  $parts = $k.Split("+")
  foreach ($p in $parts) { [NativeKeys]::Key((Vk $p), $false); Start-Sleep -Milliseconds 30 }
  [array]::Reverse($parts)
  foreach ($p in $parts) { [NativeKeys]::Key((Vk $p), $true); Start-Sleep -Milliseconds 30 }
  Start-Sleep -Milliseconds 150
}
