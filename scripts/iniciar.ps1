<#
    Sartori Babel Tower - inicializador

    Sobe o servidor e o tunel, espera o link ficar pronto, copia para a area
    de transferencia e mostra na tela. Fechar esta janela derruba os dois.
#>

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz

$pastaLogs = Join-Path $raiz 'logs'
New-Item -ItemType Directory -Force -Path $pastaLogs | Out-Null
$logSrv    = Join-Path $pastaLogs 'servidor.log'
$logSrvErr = Join-Path $pastaLogs 'servidor-erro.log'
$logTun    = Join-Path $pastaLogs 'tunel.log'
$logTunErr = Join-Path $pastaLogs 'tunel-erro.log'
$arqUrl    = Join-Path $pastaLogs 'public-url.txt'

$filhos = @()

function Encerrar {
    Write-Host ""
    Write-Host "  Encerrando..." -ForegroundColor DarkGray
    Remove-Item $script:arqUrl -ErrorAction SilentlyContinue
    foreach ($p in $script:filhos) {
        if ($p -and -not $p.HasExited) {
            try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch {}
        }
    }
}

function Caixa($texto, $cor) {
    $linha = '-' * ($texto.Length + 4)
    Write-Host "  $linha" -ForegroundColor $cor
    Write-Host "  | $texto |" -ForegroundColor $cor
    Write-Host "  $linha" -ForegroundColor $cor
}

function Abortar($mensagem) {
    Write-Host "  $mensagem" -ForegroundColor Red
    Encerrar
    Write-Host ""
    Read-Host "  Enter para sair" | Out-Null
    exit 1
}

Write-Host ""
Write-Host "  SARTORI BABEL TOWER" -ForegroundColor Cyan
Write-Host "  videochamada com traducao em tempo real" -ForegroundColor DarkGray
Write-Host ""

# ---------------- verificacoes ----------------

if (-not (Test-Path (Join-Path $raiz '.env'))) {
    Abortar "Falta a configuracao. Rode o configurar.bat primeiro. A chave sai de https://aistudio.google.com/api-keys"
}

$linhaChave = Select-String -Path (Join-Path $raiz '.env') -Pattern '^GEMINI_API_KEY=(.+)$' | Select-Object -First 1
$chave = if ($linhaChave) { $linhaChave.Matches.Groups[1].Value.Trim() } else { '' }
if ($chave -eq '') { Abortar "A chave esta vazia. Rode o configurar.bat. Pegue a sua em https://aistudio.google.com/api-keys" }
$fim = $chave.Substring([Math]::Max(0, $chave.Length - 6))
Write-Host "  [ok] chave encontrada (...$fim)" -ForegroundColor Green

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Abortar "node nao encontrado no PATH. Instale o Node.js 20+ em https://nodejs.org"
}
Write-Host "  [ok] node $(node -v)" -ForegroundColor Green

if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    Abortar "cloudflared nao encontrado. Instale: winget install --id Cloudflare.cloudflared"
}
Write-Host "  [ok] cloudflared instalado" -ForegroundColor Green

$porta = 8080
$linhaPorta = Select-String -Path (Join-Path $raiz '.env') -Pattern '^PORT=(\d+)' | Select-Object -First 1
if ($linhaPorta) { $porta = [int]$linhaPorta.Matches.Groups[1].Value }

if (-not (Test-Path (Join-Path $raiz 'node_modules'))) {
    Write-Host "  Instalando dependencias..." -ForegroundColor Yellow
    npm install --no-audit --no-fund | Out-Null
}

# ---------------- servidor ----------------

function ServidorResponde {
    try {
        Invoke-RestMethod "http://127.0.0.1:$porta/api/health" -TimeoutSec 2 | Out-Null
        return $true
    } catch { return $false }
}

if (ServidorResponde) {
    Write-Host "  [ok] servidor ja estava rodando na porta $porta" -ForegroundColor Green
} else {
    $srv = Start-Process node -ArgumentList 'server/index.js' -PassThru -WindowStyle Hidden -WorkingDirectory $raiz -RedirectStandardOutput $logSrv -RedirectStandardError $logSrvErr
    $filhos += $srv

    $pronto = $false
    foreach ($i in 1..30) {
        Start-Sleep -Milliseconds 400
        if (ServidorResponde) { $pronto = $true; break }
    }
    if (-not $pronto) { Abortar "O servidor nao subiu. Veja $logSrvErr" }
    Write-Host "  [ok] servidor no ar na porta $porta" -ForegroundColor Green
}

# ---------------- tunel ----------------

Write-Host "  Abrindo o tunel..." -ForegroundColor Yellow
Remove-Item $logTun, $logTunErr, $arqUrl -ErrorAction SilentlyContinue

$tun = Start-Process cloudflared -ArgumentList 'tunnel', '--url', "http://localhost:$porta" -PassThru -WindowStyle Hidden -WorkingDirectory $raiz -RedirectStandardOutput $logTun -RedirectStandardError $logTunErr
$filhos += $tun

$url = $null
foreach ($i in 1..60) {
    Start-Sleep -Milliseconds 500

    $texto = ''
    foreach ($arq in @($logTun, $logTunErr)) {
        if ($arq -and (Test-Path $arq)) {
            $conteudo = Get-Content $arq -Raw -ErrorAction SilentlyContinue
            if ($conteudo) { $texto = $texto + "`n" + $conteudo }
        }
    }

    $achado = [regex]::Match($texto, 'https://[a-z0-9-]+\.trycloudflare\.com')
    if ($achado.Success) { $url = $achado.Value; break }
    if ($tun.HasExited) { break }
}

if (-not $url) { Abortar "Nao consegui obter o link do tunel. Veja $logTunErr" }

# O servidor le este arquivo e entrega a URL ao lobby, para o botao
# "Copiar link" gerar um convite que funciona fora desta maquina.
Set-Content -Path $arqUrl -Value $url -Encoding ASCII -NoNewline

# ---------------- pronto ----------------

Write-Host ""
Caixa "LINK PARA ENVIAR PARA A OUTRA PESSOA" Cyan
Write-Host ""
Write-Host "    $url    " -ForegroundColor White -BackgroundColor DarkBlue
Write-Host ""

try {
    Set-Clipboard -Value $url
    Write-Host "  (copiado para a area de transferencia - so colar)" -ForegroundColor Green
} catch {
    Write-Host "  (copie o endereco acima manualmente)" -ForegroundColor DarkGray
}

Write-Host ""
Write-Host "  Para voce, nesta maquina:  http://localhost:$porta" -ForegroundColor DarkGray
Write-Host "  Mais rapido, nao passa pelo tunel. Os dois caem na mesma sala." -ForegroundColor DarkGray
Write-Host "  Usem fones, senao o audio traduzido volta pelo microfone." -ForegroundColor DarkGray
Write-Host ""

Start-Process "http://localhost:$porta"

Caixa "DEIXE ESTA JANELA ABERTA DURANTE A CHAMADA" Yellow
Write-Host ""
Write-Host "  Fechar esta janela derruba o servidor e o link." -ForegroundColor DarkGray
Write-Host "  Ctrl+C para encerrar." -ForegroundColor DarkGray
Write-Host ""

try {
    while ($true) {
        Start-Sleep -Seconds 5
        if ($tun.HasExited) {
            Write-Host "  O tunel caiu. Feche e rode de novo." -ForegroundColor Red
            break
        }
    }
} finally {
    Encerrar
}
