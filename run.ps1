# ============================================================================
# run.ps1 - Hace TODO: instala Python y Node si faltan, crea el venv, instala
# Django y las dependencias, migra la base de datos, crea un admin de
# desarrollo y arranca backend + frontend.
#
# Uso (desde cualquier carpeta):
#   .\run.ps1              todo automatico
#   .\run.ps1 -Reset       borra y recrea el venv desde cero
#   .\run.ps1 -NoAdmin     no crea el usuario admin de desarrollo
#   .\run.ps1 -NoBrowser   no abre el navegador
#
# Si Windows bloquea el script:
#   powershell -ExecutionPolicy Bypass -File .\run.ps1
# ============================================================================
param(
    [switch]$Reset,
    [switch]$NoAdmin,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'

function Step($msg) { Write-Host ""; Write-Host "==> $msg" -ForegroundColor Cyan }
function Info($msg) { Write-Host $msg -ForegroundColor DarkGray }
function Fail($msg) { Write-Host ""; Write-Host "ERROR: $msg" -ForegroundColor Red; exit 1 }

# ---------- Ubicar la raiz del proyecto (funciona en la raiz o dentro de scripts\) ----------
$here = $PSScriptRoot
if (Test-Path (Join-Path $here 'backend\manage.py')) {
    $root = $here
} elseif (Test-Path (Join-Path (Split-Path -Parent $here) 'backend\manage.py')) {
    $root = Split-Path -Parent $here
} else {
    Fail "No encuentro backend\manage.py. Pon este script en la carpeta del proyecto (junto a las carpetas backend y frontend)."
}

$backend  = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$venv     = Join-Path $backend '.venv'
$py       = Join-Path $venv 'Scripts\python.exe'
$req      = Join-Path $backend 'requirements.txt'

if (-not (Test-Path $req))  { Fail "Falta $req" }
if (-not (Test-Path (Join-Path $frontend 'package.json'))) { Fail "Falta frontend\package.json" }

# Credenciales del admin SOLO para desarrollo local (usa -NoAdmin en cualquier otro entorno).
$adminUser = 'admin'
$adminPass = 'admin12345'
$adminMail = 'admin@local.test'

# Los ejecutables nativos no lanzan excepciones: hay que revisar el codigo de salida.
function Run {
    param([string]$Exe, [string[]]$Arguments)
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { Fail "Fallo el comando: $Exe $($Arguments -join ' ')" }
}

function Refresh-Path {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user    = [Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = "$machine;$user"
}

function Install-WithWinget([string]$id, [string]$name) {
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
        Fail "No encuentro $name ni winget para instalarlo. Instala $name manualmente y vuelve a ejecutar."
    }
    Step "Instalando $name con winget (puede tardar unos minutos)"
    & winget install -e --id $id --silent --accept-package-agreements --accept-source-agreements
    Refresh-Path
}

# Busca un Python 3.10 o superior que funcione de verdad (ignora el atajo falso de la Microsoft Store).
function Find-Python {
    foreach ($c in @(@{ Exe = 'py'; Args = @('-3') }, @{ Exe = 'python'; Args = @() })) {
        if (-not (Get-Command $c.Exe -ErrorAction SilentlyContinue)) { continue }
        try {
            & $c.Exe @($c.Args) -c "import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)" 2>$null
            if ($LASTEXITCODE -eq 0) { return $c }
        } catch { }
    }
    return $null
}

function Changed([string]$file, [string]$stampFile) {
    $hash = (Get-FileHash $file -Algorithm SHA256).Hash
    return -not ((Test-Path $stampFile) -and ((Get-Content $stampFile -Raw).Trim() -eq $hash))
}
function Stamp([string]$file, [string]$stampFile) {
    (Get-FileHash $file -Algorithm SHA256).Hash | Set-Content $stampFile -NoNewline
}

Info "Proyecto: $root"

# ---------- 1. Python y Node ----------
Step 'Comprobando Python y Node'
$python = Find-Python
if (-not $python) {
    Install-WithWinget 'Python.Python.3.12' 'Python 3.12'
    $python = Find-Python
    if (-not $python) { Fail 'Python se instalo pero esta ventana no lo ve. Cierra y abre PowerShell y ejecuta el script otra vez.' }
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    Install-WithWinget 'OpenJS.NodeJS.LTS' 'Node.js LTS'
    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { Fail 'Node se instalo pero esta ventana no lo ve. Cierra y abre PowerShell y ejecuta el script otra vez.' }
}
Info 'Python y Node listos.'

# ---------- 2. Entorno virtual ----------
if ($Reset -and (Test-Path $venv)) {
    Step 'Borrando el venv anterior'
    Remove-Item $venv -Recurse -Force
}
if (-not (Test-Path $py)) {
    Step 'Creando el entorno virtual en backend\.venv'
    Run $python.Exe (@($python.Args) + @('-m', 'venv', $venv))
}

# ---------- 3. Django y dependencias ----------
$reqStamp = Join-Path $venv '.requirements.sha256'
$djangoOk = $false
try { & $py -c "import django" 2>$null; $djangoOk = ($LASTEXITCODE -eq 0) } catch { }

if ((Changed $req $reqStamp) -or -not $djangoOk) {
    Step 'Instalando Django y el resto de dependencias de Python'
    Run $py @('-m', 'pip', 'install', '--upgrade', 'pip', '--disable-pip-version-check')
    Run $py @('-m', 'pip', 'install', '-r', $req, '--disable-pip-version-check')
    Stamp $req $reqStamp
}
$djangoVersion = & $py -c "import django; print(django.get_version())"
if ($LASTEXITCODE -ne 0) { Fail 'Django no quedo instalado en el venv.' }
Info "Django $djangoVersion instalado en el venv."

# ---------- 4. Base de datos y admin ----------
Step 'Aplicando migraciones'
Push-Location $backend
try {
    Run $py @('manage.py', 'migrate', '--noinput')

    if (-not $NoAdmin) {
        $out = & $py manage.py shell -v 0 -c "from django.contrib.auth import get_user_model as g; print(g().objects.filter(is_superuser=True).exists())"
        $hasAdmin = (($out | Select-Object -Last 1) -match 'True')
        if (-not $hasAdmin) {
            Step "Creando usuario admin de desarrollo ($adminUser / $adminPass)"
            $env:DJANGO_SUPERUSER_USERNAME = $adminUser
            $env:DJANGO_SUPERUSER_PASSWORD = $adminPass
            $env:DJANGO_SUPERUSER_EMAIL    = $adminMail
            Run $py @('manage.py', 'createsuperuser', '--noinput')
            Remove-Item Env:DJANGO_SUPERUSER_USERNAME, Env:DJANGO_SUPERUSER_PASSWORD, Env:DJANGO_SUPERUSER_EMAIL
        }
    }

    Step 'Cargando datos de demostracion'
    Run $py @('manage.py', 'seed_demo')
    Run $py @('manage.py', 'seed_ads')
} finally { Pop-Location }

# ---------- 5. Frontend ----------
$pkg      = Join-Path $frontend 'package.json'
$pkgStamp = Join-Path $frontend 'node_modules\.package.sha256'
if (-not (Test-Path (Join-Path $frontend 'node_modules')) -or (Changed $pkg $pkgStamp)) {
    Step 'Instalando dependencias de Node (npm install)'
    Push-Location $frontend
    try {
        Run 'npm' @('install')
        Stamp $pkg $pkgStamp
    } finally { Pop-Location }
} else {
    Info 'Dependencias de Node al dia.'
}

# ---------- 6. Arranque ----------
Step 'Arrancando backend y frontend en ventanas separadas'
$backendCmd  = "`$host.UI.RawUI.WindowTitle = 'Backend :8000'; & '$py' manage.py runserver 127.0.0.1:8000"
$frontendCmd = "`$host.UI.RawUI.WindowTitle = 'Frontend :5173'; npm run dev"
Start-Process powershell -WorkingDirectory $backend  -ArgumentList '-NoExit', '-Command', $backendCmd
Start-Process powershell -WorkingDirectory $frontend -ArgumentList '-NoExit', '-Command', $frontendCmd

if (-not $NoBrowser) {
    Start-Sleep -Seconds 5
    Start-Process 'http://localhost:5173'
}

Write-Host ""
Write-Host "Todo listo." -ForegroundColor Green
Write-Host "  App:    http://localhost:5173"
Write-Host "  API:    http://localhost:8000/api/"
if (-not $NoAdmin) { Write-Host "  Admin:  http://localhost:8000/admin/   ($adminUser / $adminPass)" }
Write-Host "  Demo fan: demo.ana / Demo12345!"
Write-Host "  Demo creadora: demo.luna / Demo12345!"
Info 'Cierra las dos ventanas nuevas para detener los servidores.'