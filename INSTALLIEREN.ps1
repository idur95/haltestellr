# Spielt die Haltestellen-Anzeige per USB auf.
#   -Geraet heltec_213|crowpanel_213|crowpanel_420   -Port COM5
#   -Esptool "Pfad\esptool.exe"   -NurPruefen (nichts aufspielen)
param(
    [string]$Geraet,
    [string]$Port,
    [string]$Esptool,
    [switch]$NurPruefen
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$geraete = [ordered]@{
    'heltec_213'    = 'Heltec Wireless Paper (2,13 Zoll)'
    'crowpanel_213' = 'CrowPanel 2,13 Zoll'
    'crowpanel_420' = 'CrowPanel 4,2 Zoll'
}
# Offizielle Fassung von Espressif, Pruefsumme fest eingetragen
$toolUrl = 'https://github.com/espressif/esptool/releases/download/v5.7.0/esptool-v5.7.0-windows-amd64.zip'
$toolSha = 'c97911246149141eab535b3a6dd5367cd3c16ba17098bce27ac6af780708c9e9'

function Stop-Install($text) { Write-Host "`n$text" -ForegroundColor Red; exit 1 }

if (-not $Geraet) {
    Write-Host "Welches Geraet?"
    $keys = @($geraete.Keys)
    for ($i = 0; $i -lt $keys.Count; $i++) { Write-Host "  $($i + 1)) $($geraete[$keys[$i]])" }
    $n = 0
    if (-not [int]::TryParse((Read-Host "Nummer"), [ref]$n) -or $n -lt 1 -or $n -gt $keys.Count) {
        Stop-Install "Keine gueltige Auswahl."
    }
    $Geraet = $keys[$n - 1]
}
if (-not $geraete.Contains($Geraet)) { Stop-Install "Unbekanntes Geraet: $Geraet" }

$dir = Join-Path $root "firmware"
if ($Geraet -ne 'heltec_213') { $dir = Join-Path $dir $Geraet }
$parts = @(
    @('0x0', 'bootloader.bin'), @('0x8000', 'partitions.bin'),
    @('0xe000', 'ota_data_initial.bin'), @('0x10000', 'haltestelle.bin')
)
foreach ($p in $parts) {
    if (-not (Test-Path (Join-Path $dir $p[1]))) { Stop-Install "Datei fehlt: $dir\$($p[1])" }
}

if (-not $Port) {
    $ports = @(Get-CimInstance Win32_PnPEntity | Where-Object {
        $_.Name -match '\(COM\d+\)' -and $_.PNPDeviceID -match 'VID_(303A|10C4|1A86)'
    })
    if ($ports.Count -eq 0) {
        Stop-Install "Kein Geraet gefunden. Datenkabel pruefen (manche Kabel laden nur).`nNotfalls Taste BOOT halten, Kabel einstecken, loslassen."
    }
    if ($ports.Count -gt 1) {
        $ports | ForEach-Object { Write-Host "  $($_.Name)" }
        Stop-Install "Mehrere Geraete gefunden. Bitte nur eines anstecken oder -Port angeben."
    }
    $Port = [regex]::Match($ports[0].Name, 'COM\d+').Value
}
Write-Host "Geraet: $($geraete[$Geraet]) an $Port"
if ($NurPruefen) { Write-Host "Pruefung in Ordnung, nichts aufgespielt."; exit 0 }

if (-not $Esptool) { $Esptool = Join-Path $root 'esptool\esptool.exe' }
if (-not (Test-Path $Esptool)) {
    Write-Host "`nEs fehlt das Werkzeug esptool (von Espressif, ca. 65 MB, Lizenz GPL)."
    if ((Read-Host "Jetzt von github.com/espressif herunterladen? (j/n)") -ne 'j') { Stop-Install "Abgebrochen." }
    [Net.ServicePointManager]::SecurityProtocol = 'Tls12'
    $work = Join-Path $env:TEMP "hst-esptool-$([guid]::NewGuid())"
    New-Item -ItemType Directory $work | Out-Null
    $zip = Join-Path $work 'esptool.zip'
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest -Uri $toolUrl -OutFile $zip -UseBasicParsing
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $toolSha) { Stop-Install "Pruefsumme falsch, nichts ausgefuehrt." }
    Expand-Archive $zip -DestinationPath $work
    $exe = Get-ChildItem $work -Recurse -Filter esptool.exe | Select-Object -First 1
    New-Item -ItemType Directory -Force (Split-Path $Esptool) | Out-Null
    Copy-Item (Join-Path $exe.Directory.FullName '*') (Split-Path $Esptool) -Recurse -Force
    Remove-Item $work -Recurse -Force
}

$flashArgs = @('--chip', 'esp32s3', '--port', $Port, '--baud', '921600', 'write-flash')
foreach ($p in $parts) { $flashArgs += $p[0]; $flashArgs += (Join-Path $dir $p[1]) }
# WLAN und Einstellungen bleiben erhalten: dieser Speicherbereich wird nicht beschrieben
& $Esptool @flashArgs
if ($LASTEXITCODE -ne 0) { Stop-Install "Aufspielen fehlgeschlagen. Taste BOOT halten, Kabel neu einstecken, nochmal starten." }
Write-Host "`nFertig. Das Geraet startet neu." -ForegroundColor Green
Write-Host "Neu: Mit dem Handy ins WLAN 'Haltestelle-Setup', dann http://192.168.4.1"
