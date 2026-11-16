# Mide el binario nativo de release — ver docs/PERFORMANCE_BUDGET.md.
#
#   powershell -ExecutionPolicy Bypass -File tools/perf/measure-native.ps1 [-Runs 3] [-Label base]
#
# Por corrida: cierra app.exe, lo lanza en frío, mide el tiempo hasta que
# la ventana tiene título, espera 6 s de reposo y suma la memoria del árbol
# de procesos (app.exe + todos los msedgewebview2.exe descendientes):
# WorkingSet64 y PrivateMemorySize64. Luego mide CPU en reposo durante 5 s
# (delta de TotalProcessorTime del árbol / tiempo de pared / núcleos).
# Imprime cada corrida y la mediana. No toca datos del usuario: el estado
# (recientes, borradores de recuperación) es el que haya en disco, igual
# para "antes" y "después"; anótalo junto al resultado.
param(
  [int]$Runs = 3,
  [string]$Label = "run",
  [string]$Exe = "$PSScriptRoot\..\..\target\release\app.exe"
)

function Get-Tree([int]$rootId) {
  $all = Get-CimInstance Win32_Process
  $ids = New-Object System.Collections.Generic.List[int]
  $ids.Add($rootId)
  $changed = $true
  while ($changed) {
    $changed = $false
    foreach ($p in $all) {
      if ($ids.Contains([int]$p.ParentProcessId) -and -not $ids.Contains([int]$p.ProcessId)) {
        $ids.Add([int]$p.ProcessId); $changed = $true
      }
    }
  }
  $ids | ForEach-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue }
}

$results = @()
for ($i = 1; $i -le $Runs; $i++) {
  Get-Process app -ErrorAction SilentlyContinue | Stop-Process -Force
  Start-Sleep -Milliseconds 1500
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $proc = Start-Process $Exe -PassThru
  while ([string]::IsNullOrEmpty((Get-Process -Id $proc.Id).MainWindowTitle)) {
    Start-Sleep -Milliseconds 10
    if ($sw.ElapsedMilliseconds -gt 20000) { break }
  }
  $startMs = $sw.ElapsedMilliseconds
  Start-Sleep -Seconds 6
  $tree = Get-Tree $proc.Id
  $ws = ($tree | Measure-Object WorkingSet64 -Sum).Sum / 1MB
  $priv = ($tree | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB
  $cpu0 = ($tree | ForEach-Object { $_.TotalProcessorTime.TotalMilliseconds } | Measure-Object -Sum).Sum
  Start-Sleep -Seconds 5
  $tree2 = Get-Tree $proc.Id
  $cpu1 = ($tree2 | ForEach-Object { $_.TotalProcessorTime.TotalMilliseconds } | Measure-Object -Sum).Sum
  $cpuPct = ($cpu1 - $cpu0) / 5000 / [Environment]::ProcessorCount * 100
  $r = [pscustomobject]@{
    run = $i; startMs = $startMs; procs = $tree.Count
    workingSetMB = [math]::Round($ws, 1); privateMB = [math]::Round($priv, 1)
    idleCpuPct = [math]::Round($cpuPct, 2)
  }
  $results += $r
  $r | Format-Table -AutoSize | Out-String | Write-Host
}
Get-Process app -ErrorAction SilentlyContinue | Stop-Process -Force

function Median($xs) { $s = $xs | Sort-Object; $s[[int][math]::Floor(($s.Count - 1) / 2)] }
$exeMB = [math]::Round((Get-Item $Exe).Length / 1MB, 2)
Write-Host ("[{0}] mediana: arranque {1} ms | working set {2} MB | privada {3} MB | CPU reposo {4} % | app.exe {5} MB" -f `
  $Label, (Median $results.startMs), (Median $results.workingSetMB), (Median $results.privateMB), `
  (Median $results.idleCpuPct), $exeMB)
