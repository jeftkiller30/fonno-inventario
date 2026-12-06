$ErrorActionPreference = 'Stop'
$securePassword = Read-Host 'Contrasena de tu PostgreSQL (usuario postgres)' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
    $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    $password | & node (Join-Path $PSScriptRoot 'conectar-postgresql.mjs')
    if ($LASTEXITCODE -ne 0) { throw 'No se completo la configuracion. Revisa el mensaje anterior.' }
} finally {
    $password = $null
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    $securePassword.Dispose()
}
