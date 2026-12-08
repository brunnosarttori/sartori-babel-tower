<#
    Sartori Babel Tower - configuracao

    Pergunta a chave de API, confere se ela funciona de verdade e grava o .env.
#>

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz

$LINK_CHAVE = 'https://aistudio.google.com/api-keys'

function Titulo($texto) {
    Write-Host ""
    Write-Host "  $texto" -ForegroundColor Cyan
    Write-Host "  $('-' * $texto.Length)" -ForegroundColor DarkGray
}

function LerTexto($pergunta, $padrao) {
    $sufixo = if ($padrao) { " [$padrao]" } else { "" }
    $r = Read-Host "  $pergunta$sufixo"
    if ([string]::IsNullOrWhiteSpace($r)) { return $padrao }
    return $r.Trim()
}

function LerSenha($pergunta) {
    $seguro = Read-Host "  $pergunta" -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($seguro)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim() }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

function LerSimNao($pergunta, $padraoSim) {
    $dica = if ($padraoSim) { "[S/n]" } else { "[s/N]" }
    $r = (Read-Host "  $pergunta $dica").Trim().ToLower()
    if ($r -eq '') { return $padraoSim }
    return ($r -eq 's' -or $r -eq 'sim' -or $r -eq 'y' -or $r -eq 'yes')
}

function ValorAtual($chave) {
    if (-not (Test-Path (Join-Path $raiz '.env'))) { return $null }
    $linha = Select-String -Path (Join-Path $raiz '.env') -Pattern "^$chave=(.*)$" | Select-Object -First 1
    if ($linha) { return $linha.Matches.Groups[1].Value.Trim() }
    return $null
}

Clear-Host
Write-Host ""
Write-Host "  SARTORI BABEL TOWER - configuracao" -ForegroundColor Cyan
Write-Host ""

# ----------------------------------------------------------------
Titulo "Quantas chaves eu preciso?"
Write-Host "  Uma so: a do Google AI Studio, que faz a traducao." -ForegroundColor Gray
Write-Host ""
Write-Host "  O Cloudflare NAO precisa de chave nem de conta." -ForegroundColor Green
Write-Host "  O tunel rapido e anonimo: por isso a URL e aleatoria e muda" -ForegroundColor DarkGray
Write-Host "  a cada vez que voce inicia." -ForegroundColor DarkGray

# ----------------------------------------------------------------
Titulo "Chave do Google AI Studio"
Write-Host "  Pegue a sua aqui:" -ForegroundColor Gray
Write-Host "      $LINK_CHAVE" -ForegroundColor White -BackgroundColor DarkBlue
Write-Host ""
Write-Host "  Entre com a conta Google, clique em 'Create API key' e copie." -ForegroundColor DarkGray
Write-Host "  Atencao: tem que ser do AI Studio, nao do Vertex / Google Cloud." -ForegroundColor DarkGray
Write-Host "  Sao servicos diferentes e so o AI Studio tem camada gratuita." -ForegroundColor DarkGray
Write-Host ""

if (LerSimNao "Abrir essa pagina no navegador agora?" $true) {
    Start-Process $LINK_CHAVE
    Write-Host "  Pagina aberta. Volte aqui quando tiver a chave copiada." -ForegroundColor DarkGray
}

$atual = ValorAtual 'GEMINI_API_KEY'
if ($atual) {
    $fim = $atual.Substring([Math]::Max(0, $atual.Length - 6))
    Write-Host ""
    Write-Host "  Ja existe uma chave configurada (...$fim)." -ForegroundColor Yellow
    if (-not (LerSimNao "Quer trocar?" $false)) { $chave = $atual }
}

while (-not $chave) {
    Write-Host ""
    Write-Host "  Cole a chave e tecle Enter. Ela nao aparece na tela," -ForegroundColor DarkGray
    Write-Host "  mas o Ctrl+V funciona normalmente." -ForegroundColor DarkGray
    $tentativa = LerSenha "Chave"
    if ([string]::IsNullOrWhiteSpace($tentativa)) {
        Write-Host "  Nada foi digitado." -ForegroundColor Red
        continue
    }

    Write-Host "  Conferindo com o Google..." -ForegroundColor DarkGray
    $valida = $false
    try {
        $url = "https://generativelanguage.googleapis.com/v1beta/models?key=$([uri]::EscapeDataString($tentativa))"
        $r = Invoke-RestMethod -Uri $url -TimeoutSec 20
        $valida = $true
        Write-Host "  Chave valida. $($r.models.Count) modelos disponiveis." -ForegroundColor Green
    } catch {
        $detalhe = $_.ErrorDetails.Message
        if ($detalhe -and $detalhe -match 'API key not valid') {
            Write-Host "  O Google recusou: essa chave nao e valida." -ForegroundColor Red
        } elseif ($detalhe -and $detalhe -match 'SERVICE_DISABLED|has not been used') {
            Write-Host "  A chave existe, mas a API Generative Language esta desativada" -ForegroundColor Red
            Write-Host "  no projeto dela. Crie a chave pelo AI Studio, nao pelo console." -ForegroundColor Red
        } else {
            Write-Host "  Nao consegui verificar agora: $($_.Exception.Message)" -ForegroundColor Yellow
            if (LerSimNao "Gravar assim mesmo e testar depois?" $false) { $valida = $true }
        }
    }
    if ($valida) { $chave = $tentativa }
}

# ----------------------------------------------------------------
$modelo     = (ValorAtual 'GEMINI_LIVE_MODEL'); if (-not $modelo) { $modelo = 'gemini-4-live-translate' }
$voz        = ValorAtual 'GEMINI_VOICE_NAME'
$porta      = (ValorAtual 'PORT'); if (-not $porta) { $porta = '8080' }
$maxPessoas = (ValorAtual 'MAX_PARTICIPANTS'); if (-not $maxPessoas) { $maxPessoas = '4' }

Titulo "Opcoes avancadas"
Write-Host "  Os valores padrao servem para a maioria dos casos." -ForegroundColor DarkGray
if (LerSimNao "Quer ajustar?" $false) {
    Write-Host ""
    $modelo = LerTexto "Modelo de traducao" $modelo
    Write-Host "  Voz: vazio faz o modelo imitar a voz de quem fala." -ForegroundColor DarkGray
    Write-Host "  Um nome fixo (ex.: Kore) usa a mesma voz para todos." -ForegroundColor DarkGray
    $voz = LerTexto "Voz (vazio = imitar)" $voz
    $porta = LerTexto "Porta do servidor" $porta
    Write-Host "  Acima de 4 pessoas o video em malha degrada, e cada idioma" -ForegroundColor DarkGray
    Write-Host "  a mais multiplica o custo da traducao." -ForegroundColor DarkGray
    $maxPessoas = LerTexto "Maximo de participantes por sala" $maxPessoas
}

# ----------------------------------------------------------------
Titulo "Gravando o .env"

$modeloArquivo = Join-Path $raiz '.env.example'
if (-not (Test-Path $modeloArquivo)) {
    Write-Host "  Falta o arquivo .env.example. Nao consigo montar o .env." -ForegroundColor Red
    Read-Host "  Enter para sair" | Out-Null; exit 1
}

$valores = @{
    'GEMINI_API_KEY'    = $chave
    'GEMINI_LIVE_MODEL' = $modelo
    'GEMINI_VOICE_NAME' = $voz
    'PORT'              = $porta
    'MAX_PARTICIPANTS'  = $maxPessoas
}

# Parte do .env.example para manter os comentarios que explicam cada opcao.
$linhas = Get-Content $modeloArquivo
$saida = foreach ($linha in $linhas) {
    $trocou = $false
    foreach ($nome in $valores.Keys) {
        if ($linha -match "^$nome=") {
            "$nome=$($valores[$nome])"
            $trocou = $true
            break
        }
    }
    if (-not $trocou) { $linha }
}

$destino = Join-Path $raiz '.env'
if (Test-Path $destino) {
    $backup = Join-Path $raiz ('.env.backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
    Copy-Item $destino $backup
    Write-Host "  Copia do .env anterior: $(Split-Path $backup -Leaf)" -ForegroundColor DarkGray
}
Set-Content -Path $destino -Value $saida -Encoding UTF8

Write-Host "  .env gravado." -ForegroundColor Green
Write-Host "    modelo            $modelo"
Write-Host "    voz               $(if ($voz) { $voz } else { 'imitar quem fala' })"
Write-Host "    porta             $porta"
Write-Host "    max participantes $maxPessoas"

# ----------------------------------------------------------------
Titulo "Pronto"
Write-Host "  Agora rode o iniciar.bat para subir a chamada." -ForegroundColor Gray
Write-Host ""

if (Get-Command node -ErrorAction SilentlyContinue) {
    if (LerSimNao "Quer testar a traducao agora (npm run check)?" $false) {
        if (-not (Test-Path (Join-Path $raiz 'node_modules'))) {
            Write-Host "  Instalando dependencias..." -ForegroundColor Yellow
            npm install --no-audit --no-fund | Out-Null
        }
        Write-Host ""
        npm run check
    }
}

Write-Host ""
Read-Host "  Enter para fechar" | Out-Null
