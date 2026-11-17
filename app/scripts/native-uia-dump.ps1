# Vuelca el árbol de UI Automation de la ventana de app.exe: lo mismo que
# reciben NVDA, Narrador y JAWS (WebView2 expone la accesibilidad de la
# página por UIA). Una línea por elemento de la vista de controles:
#   profundidad|TipoDeControl|Nombre|estado
# donde estado incluye Toggle (pulsado), Selected (pestaña), Expand
# (desplegado) y Disabled. Uso:
#   powershell -File scripts/native-uia-dump.ps1 <salida.txt> [maxNodos]
param([Parameter(Mandatory = $true)][string]$Out, [int]$MaxNodes = 6000)

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$A = [System.Windows.Automation.AutomationElement]
$h = (Get-Process app -ErrorAction Stop | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1).MainWindowHandle
$root = $A::FromHandle($h)
$walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
$lines = New-Object System.Collections.Generic.List[string]

function State($el) {
  $s = @()
  try { if (-not $el.Current.IsEnabled) { $s += "Disabled" } } catch {}
  $p = $null
  if ($el.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$p)) {
    $s += "Toggle=" + $p.Current.ToggleState
  }
  if ($el.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern, [ref]$p)) {
    $s += "Selected=" + $p.Current.IsSelected
  }
  if ($el.TryGetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern, [ref]$p)) {
    $s += "Expand=" + $p.Current.ExpandCollapseState
  }
  return ($s -join ",")
}

function Walk($el, [int]$depth) {
  if ($lines.Count -ge $MaxNodes -or $depth -gt 40) { return }
  $c = $el.Current
  $type = $c.ControlType.ProgrammaticName -replace "ControlType\.", ""
  $name = ($c.Name -replace "[\r\n|]", " ")
  $lines.Add("$depth|$type|$name|$(State $el)")
  $child = $walker.GetFirstChild($el)
  while ($null -ne $child) {
    Walk $child ($depth + 1)
    $child = $walker.GetNextSibling($child)
  }
}

Walk $root 0
[System.IO.File]::WriteAllLines($Out, $lines, [System.Text.Encoding]::UTF8)
"$($lines.Count) elementos"
