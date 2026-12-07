$ErrorActionPreference = 'Stop'
$backendDir = Split-Path $PSScriptRoot -Parent
$envPath = Join-Path $backendDir '.env'
if (Test-Path -LiteralPath $envPath) { throw '.env ya existe: no se sobrescribe. Solicita revisar la configuración sin mostrar secretos.' }
$psqlPath = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
if (!(Test-Path -LiteralPath $psqlPath)) { throw 'No se encontró psql de PostgreSQL 18.' }
Write-Host 'Solo PostgreSQL local 127.0.0.1:5432. Las bases deben existir. No se recrearán.'
Write-Host 'Introduce la contraseña del administrador postgres cuando psql la solicite.'
Write-Host 'Después define contraseñas distintas para aytana_migrator y aytana_app (dos entradas por rol).'
& $psqlPath -X -h 127.0.0.1 -p 5432 -U postgres -d postgres -W -f (Join-Path $PSScriptRoot 'provision-local.psql')
if ($LASTEXITCODE -ne 0) { throw 'No se completó el aprovisionamiento. No se ha creado .env.' }
function Read-EncodedSecret([string]$label) {
  $secure = Read-Host $label -AsSecureString
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    if (!$plain) { throw 'La contraseña no puede estar vacía.' }
    return [Uri]::EscapeDataString($plain)
  } finally {
    $plain = $null
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    $secure.Dispose()
  }
}
Write-Host 'Reintroduce las contraseñas recién asignadas para guardar las conexiones en .env local.'
$migratorSecret = Read-EncodedSecret 'Contraseña de aytana_migrator'
$appSecret = Read-EncodedSecret 'Contraseña de aytana_app'
try {
  # Crear el archivo vacío con ACL privada antes de escribir secretos.
  $stream = [IO.File]::Open($envPath, [IO.FileMode]::CreateNew)
  $stream.Dispose()
  $acl = Get-Acl -LiteralPath $envPath
  $acl.SetAccessRuleProtection($true, $false)
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent().User
  $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($identity, 'FullControl', 'Allow'))
  Set-Acl -LiteralPath $envPath -AclObject $acl
  $lines = @(
    "DATABASE_URL=`"postgresql://aytana_migrator:$migratorSecret@127.0.0.1:5432/aytana_dev?schema=public`"",
    "TEST_DATABASE_URL=`"postgresql://aytana_migrator:$migratorSecret@127.0.0.1:5432/aytana_test?schema=public`"",
    "APP_DATABASE_URL=`"postgresql://aytana_app:$appSecret@127.0.0.1:5432/aytana_dev?schema=public`"",
    "TEST_APP_DATABASE_URL=`"postgresql://aytana_app:$appSecret@127.0.0.1:5432/aytana_test?schema=public`"",
    'SESSION_TTL_SECONDS=28800', 'RECOVERY_TTL_SECONDS=1800', 'INVITATION_TTL_SECONDS=172800'
  )
  [IO.File]::WriteAllLines($envPath, $lines, [Text.UTF8Encoding]::new($false))
  Write-Host 'Configuración local guardada con ACL privada. No compartas el archivo ni su contenido.'
} finally { $migratorSecret = $null; $appSecret = $null; $lines = $null }
