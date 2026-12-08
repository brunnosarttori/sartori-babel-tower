# scripts\iniciar.ps1

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $scriptDir

# 1. Ler idioma salvo
$langFile = Join-Path $rootDir "idioma.txt"
if (Test-Path $langFile) {
    $langChoice = (Get-Content $langFile -Raw).Trim()
} else {
    $langChoice = "1" # Padrão: Português
}

# 2. Dicionário de mensagens (9 idiomas)
$messages = @{
    "1" = @{
        title = "SARTORI BABEL TOWER"
        subtitle = "videochamada com traducao de voz em tempo real"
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
    }
    "3" = @{
        title = "SARTORI BABEL TOWER"
        subtitle = "videollamada con traduccion de voz en tiempo real"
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
    }
    "4" = @{
        title = "SARTORI BABEL TOWER"
        subtitle = "videochiamata con traduzione vocale in tempo reale"
        ok_key = "[ok] chiave trovata"
        ok_node = "[ok] node"
        ok_cloudflared = "[ok] cloudflared installato"
        ok_server = "[ok] server avviato sulla porta 8080"
        opening_tunnel = "Apertura del tunnel..."
        link_title = "LINK DA INVIARE ALL'ALTRA PERSONA"
        link_copied = "(copiato negli appunti - basta incollare)"
        localhost_msg = "Per te, su questa macchina:  http://localhost:8080"
        localhost_fast = "Piu veloce, salta il tunnel. Entrambi entrano nella stessa stanza."
        headphone_warn = "Usate le cuffie, altrimenti l'audio tradotto torna nel microfono."
        keep_open_title = "LASCIA QUESTA FINESTRA APERTA DURANTE LA CHIAMATA"
        keep_open_warn = "Chiudere questa finestra ferma il server e il link."
        ctrl_c = "Ctrl+C per uscire."
        err_key = "[x] GEMINI_API_KEY non trovata in .env. Esegui configurar.bat prima."
        err_node = "[x] Node.js non trovato o versione inferiore a 20."
        err_cloudflared = "[x] cloudflared non trovato. Scarica da https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
    }
    "5" = @{
        title = "SARTORI BABEL TOWER"
        subtitle = "appel video avec traduction vocale en temps reel"
        ok_key = "[ok] cle trouvee"
        ok_node = "[ok] node"
        ok_cloudflared = "[ok] cloudflared installe"
        ok_server = "[ok] serveur demarre sur le port 8080"
        opening_tunnel = "Ouverture du tunnel..."
        link_title = "LIEN A ENVOYER A L'AUTRE PERSONNE"
        link_copied = "(copie dans le presse-papiers - il suffit de coller)"
        localhost_msg = "Pour vous, sur cette machine:  http://localhost:8080"
        localhost_fast = "Plus rapide, evite le tunnel. Vous rejoignez tous les deux la meme salle."
        headphone_warn = "Utilisez des ecouteurs, sinon l'audio traduit revient par le micro."
        keep_open_title = "LAISSEZ CETTE FENETRE OUVERTE PENDANT L'APPEL"
        keep_open_warn = "Fermer cette fenetre arrete le serveur et le lien."
        ctrl_c = "Ctrl+C pour quitter."
        err_key = "[x] GEMINI_API_KEY non trouvee dans .env. Lancez configurar.bat d'abord."
        err_node = "[x] Node.js non trouve ou version inferieure a 20."
        err_cloudflared = "[x] cloudflared non trouve. Telechargez sur https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
    }
    "6" = @{
        title = "SARTORI BABEL TOWER"
        subtitle = "مكالمة فيديو مع ترجمة صوتية في الوقت الفعلي"
        ok_key = "[ok] تم العثور على المفتاح"
        ok_node = "[ok] node"
        ok_cloudflared = "[ok] cloudflared مثبت"
        ok_server = "[ok] تم بدء الخادم على المنفذ 8080"
        opening_tunnel = "جاري فتح النفق..."
        link_title = "رابط لإرساله للشخص الآخر"
        link_copied = "(تم النسخ إلى الحافظة - فقط الصق)"
        localhost_msg = "بالنسبة لك، على هذا الجهاز: http://localhost:8080"
        localhost_fast = "أسرع، يتخطى النفق. كلاهما ينضم إلى نفس الغرفة."
        headphone_warn = "استخدم سماعات الرأس، وإلا سيعود الصوت المترجم عبر الميكروفون."
        keep_open_title = "اترك هذه النافذة مفتوحة أثناء المكالمة"
        keep_open_warn = "إغلاق هذه النافذة يوقف الخادم والرابط."
        ctrl_c = "Ctrl+C للخروج."
        err_key = "[x] لم يتم العثور على GEMINI_API_KEY في .env. قم بتشغيل configurar.bat أولاً."
        err_node = "[x] لم يتم العثور على Node.js أو الإصدار أقل من 20."
        err_cloudflared = "[x] لم يتم العثور على cloudflared. قم بالتنزيل من https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
    }
    "7" = @{
        title = "SARTORI BABEL TOWER"
        subtitle = "实时语音翻译视频通话"
        ok_key = "[ok] 找到密钥"
        ok_node = "[ok] node"
        ok_cloudflared = "[ok] cloudflared 已安装"
        ok_server = "[ok] 服务器已在端口 8080 启动"
        opening_tunnel = "正在打开隧道..."
        link_title = "发送给对方的链接"
        link_copied = "（已复制到剪贴板 - 直接粘贴即可）"
        localhost_msg = "对于您，在此机器上：http://localhost:8080"
        localhost_fast = "更快，跳过隧道。两人进入同一房间。"
        headphone_warn = "请使用耳机，否则翻译后的音频会通过麦克风循环。"
        keep_open_title = "通话期间请保持此窗口打开"
        keep_open_warn = "关闭此窗口将停止服务器和链接。"
        ctrl_c = "按 Ctrl+C 退出。"
        err_key = "[x] 在 .env 中未找到 GEMINI_API_KEY。请先运行 configurar.bat。"
        err_node = "[x] 未找到 Node.js 或版本低于 20。"
        err_cloudflared = "[x] 未找到 cloudflared。请从 https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/ 下载"
    }
    "8" = @{
        title = "SARTORI BABEL TOWER"
        subtitle = "Videoanruf mit Echtzeit-Sprachuebersetzung"
        ok_key = "[ok] Schluessel gefunden"
        ok_node = "[ok] node"
        ok_cloudflared = "[ok] cloudflared installiert"
        ok_server = "[ok] Server auf Port 8080 gestartet"
        opening_tunnel = "Tunnel wird geoeffnet..."
        link_title = "LINK ZUM SENDEN AN DIE ANDERE PERSON"
        link_copied = "(in die Zwischenablage kopiert - einfach einfuegen)"
        localhost_msg = "Fuer dich auf diesem Rechner:  http://localhost:8080"
        localhost_fast = "Schneller, umgeht den Tunnel. Beide treten demselben Raum bei."
        headphone_warn = "Verwendet Kopfhorer, sonst geht der uebersetzte Ton zurueck ins Mikrofon."
        keep_open_title = "DIESES FENSTER WAEHREND DES ANRUFS GEoeffnet LASSEN"
        keep_open_warn = "Das Schliessen dieses Fensters stoppt den Server und den Link."
        ctrl_c = "Strg+C zum Beenden."
        err_key = "[x] GEMINI_API_KEY nicht in .env gefunden. Fuehre zuerst configurar.bat aus."
        err_node = "[x] Node.js nicht gefunden oder Version unter 20."
        err_cloudflared = "[x] cloudflared nicht gefunden. Herunterladen unter https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
    }
    "9" = @{
        title = "SARTORI BABEL TOWER"
        subtitle = "Видеозвонок с переводом голоса в реальном времени"
        ok_key = "[ok] ключ найден"
        ok_node = "[ok] node"
        ok_cloudflared = "[ok] cloudflared установлен"
        ok_server = "[ok] сервер запущен на порту 8080"
        opening_tunnel = "Открытие туннеля..."
        link_title = "ССЫЛКА ДЛЯ ОТПРАВКИ ДРУГОМУ ЧЕЛОВЕКУ"
        link_copied = "(скопировано в буфер обмена - просто вставьте)"
        localhost_msg = "Для вас на этом компьютере:  http://localhost:8080"
        localhost_fast = "Быстрее, минуя туннель. Оба присоединяются к одной комнате."
        headphone_warn = "Используйте наушники, иначе переведенный звук вернется через микрофон."
        keep_open_title = "НЕ ЗАКРЫВАЙТЕ ЭТО ОКНО ВО ВРЕМЯ ЗВОНКА"
        keep_open_warn = "Закрытие этого окна остановит сервер и ссылку."
        ctrl_c = "Ctrl+C для выхода."
        err_key = "[x] GEMINI_API_KEY не найден в .env. Сначала запустите configurar.bat."
        err_node = "[x] Node.js не найден или версия ниже 20."
        err_cloudflared = "[x] cloudflared не найден. Скачайте с https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
    }
}

$msg = $messages[$langChoice]
if (-not $msg) { $msg = $messages["2"] } # Fallback para inglês se algo der errado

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
    Write-Host "  $($msg.ok_key) (oculta)"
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

Start-Sleep -Seconds 4

$tunnelUrl = ""
for ($i = 0; $i -lt 10; $i++) {
    Start-Sleep -Seconds 1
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
    
    # Manter o script rodando enquanto o usuário não fechar (Ctrl+C)
    while ($true) {
        Start-Sleep -Seconds 1
        if (-not (Get-Process -Id $tunnelProcess.Id -ErrorAction SilentlyContinue)) {
            break
        }
    }
} else {
    Write-Host "  [x] Falha ao obter URL do tunel. Verifique o arquivo cloudflared.log" -ForegroundColor Red
    pause
}
