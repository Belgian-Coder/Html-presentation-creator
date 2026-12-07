# make_voices.ps1: speaks each test talk (talks\<lang>.txt) with every installed Windows voice of that language into a WAV file.
#   powershell.exe -NoProfile -ExecutionPolicy Bypass -File D:\Projects\Html-presentation-creator\tools\speech\make_voices.ps1 [-Out <folder>] [-Langs en,nl,fr]
# Needs Windows PowerShell 5.1 (powershell.exe, not pwsh): it uses the Windows speech voices (OneCore, Settings > Time & language > Speech).
# A blank line in a talk is a pause of 2.5 s (the captions start a new line after it). Writes <lang>-<voice>.wav and voices.json.
param([string]$Out = "$PSScriptRoot\..\..\.work\speech\voices", [string[]]$Langs = @('en', 'nl', 'fr'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
function Wait-Async($operation, [Type]$type) { $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation)); $task.Wait(-1) | Out-Null; $task.Result }

New-Item -ItemType Directory -Force $Out | Out-Null
$Out = (Resolve-Path $Out).Path
$list = @()
$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
foreach ($lang in $Langs) {
  $talk = Join-Path $PSScriptRoot "talks\$lang.txt"
  $text = [IO.File]::ReadAllText($talk, [Text.Encoding]::UTF8).Trim()
  $parts = $text -split '\r?\n\s*\r?\n' | ForEach-Object { [Security.SecurityElement]::Escape($_.Trim()) }
  $voices = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.Language -like "$lang-*" }
  foreach ($voice in $voices) {
    $synth.Voice = $voice
    $ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='$($voice.Language)'>" + ($parts -join "<break time='2500ms'/>") + "</speak>"
    $stream = Wait-Async ($synth.SynthesizeSsmlToStreamAsync($ssml)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
    $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
    $size = [uint32]$stream.Size
    Wait-Async ($reader.LoadAsync($size)) ([uint32]) | Out-Null
    $bytes = New-Object byte[] $size
    $reader.ReadBytes($bytes)
    $name = ($voice.DisplayName -replace '^Microsoft\s+', '' -replace '\s+', '')
    $file = Join-Path $Out "$lang-$($voice.Language)-$name.wav"
    [IO.File]::WriteAllBytes($file, $bytes)
    $list += [pscustomobject]@{ file = $file; lang = $lang; locale = $voice.Language; voice = $voice.DisplayName; gender = "$($voice.Gender)"; talk = $talk }
    Write-Output "$lang  $($voice.Language)  $($voice.DisplayName)  -> $file"
  }
  if (-not $voices) { Write-Output "$lang  no Windows voice installed (Settings > Time & language > Speech > Add voices)" }
}
$list | ConvertTo-Json | Set-Content -Encoding UTF8 (Join-Path $Out 'voices.json')
