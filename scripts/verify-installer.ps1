param(
    [Parameter(Mandatory)][string]$File,
    [string]$Signature,
    [string]$Bootstrap = 'installer/dist/TurtleClient-Setup.exe'
)
$ErrorActionPreference = 'Stop'
if (!$Signature) { $Signature = $File + '.sig' }
$filePath = (Resolve-Path -LiteralPath $File -ErrorAction Stop).ProviderPath
$signaturePath = (Resolve-Path -LiteralPath $Signature -ErrorAction Stop).ProviderPath
$bootstrapPath = (Resolve-Path -LiteralPath $Bootstrap -ErrorAction Stop).ProviderPath
$start = [Diagnostics.ProcessStartInfo]::new()
$start.FileName = $bootstrapPath
$start.UseShellExecute = $false
$start.CreateNoWindow = $true
$start.WindowStyle = [Diagnostics.ProcessWindowStyle]::Hidden
foreach ($argument in @('--verify-file', $filePath, $signaturePath)) {
    $start.ArgumentList.Add($argument)
}
foreach ($name in @('TAURI_SIGNING_PRIVATE_KEY', 'TAURI_SIGNING_PRIVATE_KEY_PASSWORD')) {
    $start.Environment.Remove($name) | Out-Null
}
$process = [Diagnostics.Process]::Start($start)
try {
    $process.WaitForExit()
    if ($process.ExitCode -ne 0) {
        throw "Installer signature verification failed with exit code $($process.ExitCode)."
    }
} finally {
    $process.Dispose()
}
Write-Output "Verified installer signature: $(Split-Path -Leaf $filePath)"
