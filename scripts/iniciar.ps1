# scripts\iniciar.ps1

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $scriptDir

# 1. Ler idioma salvo
$langFile = Join-Path $rootDir "idioma.txt"
if (Test-Path $langFile) {
    $langChoice = (Get-Content $langFile -Raw).Trim()
} else {
    $langChoice = "1"
}

# 2. Dicionário de mensagens
$messages = @{
    "1" = @{
        title = "SARTORI BABEL TOWER"
        subtitle = "videochamada com traducao em tempo real"
        ok_key = "[ok] chave encontrada"
        ok_node = "[ok] node"
        ok_cloudflared = "[ok] cloudflared instalado"
        ok_server = "[ok] servidor iniciado na porta 8080"
        opening_tunnel = "Abrindo o tunel..."
        link_title = "LINK PARA ENVIAR PARA A OUTRA PESSOA"
        link_copied = "(copiado para a area de transferencia - so colar)"
        localhost_msg = "Para voce, nesta maquina:  http://localhost:8080"
        localhost_fast = "Mais rapido, nao passa pelo tunel. Os dois caem na mesma sala."
        headphone_warn = "Usem fones, senao o audio traduzido volta pelo microfone."
        keep_open_title = "DEIXE ESTA JANELA ABERTA DURANTE A CHAMADA"
        keep_open_warn = "Fechar esta janela derruba o servidor e o link."
        ctrl_c = "Ctrl+C para encerrar."
        err_key = "[x] Chave GEMINI_API_KEY nao encontrada no .env. Rode configurar.bat primeiro."
        err_node = "[x] Node.js nao encontrado ou versao inferior a 20."
        err_cloudflared = "[x] cloudflared nao encontrado. Baixe em https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
        err_tunnel = "[x] Falha ao obter URL do tunel. Verifique o arquivo cloudflared.log"
    }
    "2" = @{
        title = "SARTORI BABEL TOWER"
        subtitle = "real-time voice translation video call"
        ok_key = "[ok] key found"
        ok_node = "[ok] node"
        ok_cloudflared = "[ok] cloudflared installed"
        ok_server = "[ok] server started on port 8080"
        opening_tunnel = "Opening tunnel..."
        link_title = "LINK TO SEND TO THE OTHER PERSON"
        link_copied = "(copied to clipboard - just paste)"
        localhost_msg = "For you, on this machine:  http://localhost:8080"
        localhost_fast = "Faster, skips the tunnel. Both join the same room."
        headphone_warn = "Use headphones, otherwise the translated audio loops back through the mic."
        keep_open_title = "KEEP THIS WINDOW OPEN DURING THE CALL"
        keep_open_warn = "Closing this window kills the server and the link."
        ctrl_c = "Ctrl+C to exit."
        err_key = "[x] GEMINI_API_KEY not found in .env. Run configurar.bat first."
        err_node = "[x] Node.js not found or version below 20."
        err_cloudflared = "[x] cloudflared not found. Download at https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
        err_tunnel = "[x] Failed to get tunnel URL. Check cloudflared.log file."
    }
    "3" = @{
        title = "SARTORI BABEL TOWER"
        subtitle = "videollamada con traduccion en tiempo real"
        ok_key = "[ok] clave encontrada"
        ok_node = "[ok] node"
        ok_cloudflared = "[ok] cloudflared instalado"
        ok_server = "[ok] servidor iniciado en el puerto 8080"
        opening_tunnel = "Abriendo el tunel..."
        link_title = "ENLACE PARA ENVIAR A LA OTRA PERSONA"
        link_copied = "(copiado al portapapeles - solo pegar)"
        localhost_msg = "Para ti, en esta maquina:  http://localhost:8080"
        localhost_fast = "Mas rapido, no pasa por el tunel. Ambos entran en la misma sala."
        headphone_warn = "Usen auriculares, de lo contrario el audio traducido vuelve por el microfono."
        keep_open_title = "DEJA ESTA VENTANA ABIERTA DURANTE LA LLAMADA"
        keep_open_warn = "Cerrar esta ventana detiene el servidor y el enlace."
        ctrl_c = "Ctrl+C para salir."
        err_key = "[x] GEMINI_API_KEY no encontrada en .env. Ejecuta configurar.bat primero."
        err_node = "[x] Node.js no encontrado o version inferior a 20."
        err_cloudflared = "[x] cloudflared no encontrado. Descargalo en https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
        err_tunnel = "[x] Error al obtener la URL del tunel. Verifica el archivo cloudflared.log"
    }
}

$msg = $messages[$langChoice]
if (-not $msg) { $msg = $messages["2"] }

# 3. Verificações
$envFile = Join-Path $rootDir ".env"
if (-not (Test-Path $envFile) -or -not (Select-String -Path $envFile -Pattern "GEMINI_API_KEY=" -Quiet)) {
    Write-Host ""
    Write-Host $msg.err_key -ForegroundColor Red
    Write-Host ""
    pause
    exit 1
}

$keyMatch = Select-String -Path $envFile -Pattern "GEMINI_API_KEY=([a-zA-Z0-9_-]+)"
if ($keyMatch) {
    $key = $keyMatch.Matches.Groups[1].Value
    $maskedKey = $key.Substring($key.Length - [Math]::Min(6, $key.Length))
    Write-Host ""
    Write-Host "  $($msg.title)"
    Write-Host "  $($msg.subtitle)"
    Write-Host ""
    Write-Host "  $($msg.ok_key) (...$maskedKey)"
} else {
    Write-Host ""
    Write-Host "  $($msg.title)"
    Write-Host "  $($msg.subtitle)"
    Write-Host ""
    Write-Host "  $($msg.ok_key)"
}

$nodeVersion = node -v 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "  $($msg.err_node)" -ForegroundColor Red
    pause
    exit 1
}
Write-Host "  $($msg.ok_node) $nodeVersion"

$cloudflaredPath = Get-Command cloudflared -ErrorAction SilentlyContinue
if (-not $cloudflaredPath) {
    Write-Host "  $($msg.err_cloudflared)" -ForegroundColor Red
    pause
    exit 1
}
Write-Host "  $($msg.ok_cloudflared)"

# 4. Iniciar servidor em background se não estiver rodando
$serverRunning = Get-NetTCPConnection -LocalPort 8080 -ErrorAction SilentlyContinue
if (-not $serverRunning) {
    Write-Host "  $($msg.ok_server)"
    Start-Process -FilePath "npm" -ArgumentList "start" -WorkingDirectory $rootDir -WindowStyle Hidden
    Start-Sleep -Seconds 3
} else {
    Write-Host "  $($msg.ok_server)"
}

# 5. Abrir túnel
Write-Host "  $($msg.opening_tunnel)"
Write-Host ""

$tunnelProcess = Start-Process -FilePath "cloudflared" -ArgumentList "tunnel --url http://localhost:8080" -RedirectStandardOutput "$rootDir\cloudflared.log" -PassThru -WindowStyle Hidden

# 6. Esperar pela URL (primeiro do public-url.txt, depois do log)
$tunnelUrl = ""
$maxWait = 30  # Aumentei para 30 segundos

for ($i = 0; $i -lt $maxWait; $i++) {
    Start-Sleep -Seconds 1
    
    # Primeiro tenta ler do public-url.txt (escrito pelo servidor Node.js)
    $publicUrlFile = Join-Path $rootDir "logs\public-url.txt"
    if (Test-Path $publicUrlFile) {
        $url = (Get-Content $publicUrlFile -Raw).Trim()
        if ($url -match "https://[a-zA-Z0-9-]+\.trycloudflare\.com") {
            $tunnelUrl = $url
            break
        }
    }
    
    # Se não encontrou, tenta ler do log do cloudflared
    $logContent = Get-Content "$rootDir\cloudflared.log" -ErrorAction SilentlyContinue
    if ($logContent -match "https://[a-zA-Z0-9-]+\.trycloudflare\.com") {
        $tunnelUrl = $matches[0]
        break
    }
}

if ($tunnelUrl) {
    Write-Host "  ----------------------------------------"
    Write-Host "  | $($msg.link_title) |"
    Write-Host "  ----------------------------------------"
    Write-Host ""
    Write-Host "    $tunnelUrl" -ForegroundColor Green
    Write-Host ""
    Write-Host "  $($msg.link_copied)"
    $tunnelUrl | Set-Clipboard
    
    Write-Host ""
    Write-Host "  $($msg.localhost_msg)"
    Write-Host "  $($msg.localhost_fast)"
    Write-Host "  $($msg.headphone_warn)"
    Write-Host ""
    Write-Host "  ----------------------------------------------"
    Write-Host "  | $($msg.keep_open_title) |"
    Write-Host "  ----------------------------------------------"
    Write-Host ""
    Write-Host "  $($msg.keep_open_warn)"
    Write-Host "  $($msg.ctrl_c)"
    Write-Host ""
    
    # Manter o script rodando
    while ($true) {
        Start-Sleep -Seconds 1
        if (-not (Get-Process -Id $tunnelProcess.Id -ErrorAction SilentlyContinue)) {
            break
        }
    }
} else {
    Write-Host "  $($msg.err_tunnel)" -ForegroundColor Red
    pause
}
