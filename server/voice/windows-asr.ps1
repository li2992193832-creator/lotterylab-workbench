param(
  [Parameter(Mandatory=$true)][string]$WavPath
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Speech

$info = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers() |
        Where-Object { $_.Culture.Name -eq 'zh-CN' } | Select-Object -First 1
if (-not $info) {
  Write-Output '__NO_ZH_ENGINE__'
  exit 2
}

$rec = New-Object System.Speech.Recognition.SpeechRecognitionEngine $info
$rec.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
$rec.SetInputToWaveFile($WavPath)

$sb = New-Object System.Text.StringBuilder
while ($true) {
  try { $r = $rec.Recognize() } catch { break }
  if ($null -eq $r) { break }
  [void]$sb.Append($r.Text)
}
$rec.Dispose()
Write-Output $sb.ToString()