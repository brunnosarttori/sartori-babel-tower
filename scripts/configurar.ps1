<#
Sartori Babel Tower - configuracao
Pergunta a chave de API, confere se ela funciona de verdade e grava o .env.
#>
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$LINK_CHAVE = 'https://aistudio.google.com/api-keys'

# 1. Ler idioma salvo
$langFile = Join-Path $raiz "idioma.txt"
if (Test-Path $langFile) {
    $langChoice = (Get-Content $langFile -Raw).Trim()
} else {
    $langChoice = "1" # Padrão: Português
}

# 2. Dicionário de mensagens (9 idiomas)
$msg = @{
    "1" = @{
        title = "SARTORI BABEL TOWER - configuracao"
        how_many_keys_title = "Quantas chaves eu preciso?"
        how_many_keys_text = "Uma so: a do Google AI Studio, que faz a traducao."
        cloudflare_no_key = "O Cloudflare NAO precisa de chave nem de conta."
        cloudflare_anon = "O tunel rapido e anonimo: por isso a URL e aleatoria e muda a cada vez que voce inicia."
        ai_studio_title = "Chave do Google AI Studio"
        get_key_here = "Pegue a sua aqui:"
        create_key_instr = "Entre com a conta Google, clique em 'Create API key' e copie."
        ai_studio_only = "Atencao: tem que ser do AI Studio, nao do Vertex / Google Cloud. Sao servicos diferentes e so o AI Studio tem camada gratuita."
        open_browser_q = "Abrir essa pagina no navegador agora?"
        page_opened = "Pagina aberta. Volte aqui quando tiver a chave copiada."
        key_exists = "Ja existe uma chave configurada (...{0})."
        change_key_q = "Quer trocar?"
        paste_key_instr = "Cole a chave e tecle Enter. Ela nao aparece na tela, mas o Ctrl+V funciona normalmente."
        nothing_typed = "Nada foi digitado."
        checking_google = "Conferindo com o Google..."
        key_valid = "Chave valida. {0} modelos disponiveis."
        key_invalid = "O Google recusou: essa chave nao e valida."
        api_disabled = "A chave existe, mas a API Generative Language esta desativada no projeto dela. Crie a chave pelo AI Studio, nao pelo console."
        check_failed = "Nao consegui verificar agora: {0}"
        save_anyway_q = "Gravar assim mesmo e testar depois?"
        advanced_title = "Opcoes avancadas"
        default_ok = "Os valores padrao servem para a maioria dos casos."
        adjust_q = "Quer ajustar?"
        model_prompt = "Modelo de traducao"
        voice_instr = "Voz: vazio faz o modelo imitar a voz de quem fala. Um nome fixo (ex.: Kore) usa a mesma voz para todos."
        voice_prompt = "Voz (vazio = imitar)"
        port_prompt = "Porta do servidor"
        max_participants_instr = "Acima de 4 pessoas o video em malha degrada, e cada idioma a mais multiplica o custo da traducao."
        max_participants_prompt = "Maximo de participantes por sala"
        saving_env_title = "Gravando o .env"
        missing_example = "Falta o arquivo .env.example. Nao consigo montar o .env."
        env_saved = ".env gravado."
        ready_title = "Pronto"
        run_start = "Agora rode o iniciar.bat para subir a chamada."
        test_now_q = "Quer testar a traducao agora (npm run check)?"
        installing_deps = "Instalando dependencias..."
        enter_to_close = "Enter para fechar"
        yes_no_hint = "[S/n]"
    }
    "2" = @{
        title = "SARTORI BABEL TOWER - configuration"
        how_many_keys_title = "How many keys do I need?"
        how_many_keys_text = "Just one: the Google AI Studio key, which handles the translation."
        cloudflare_no_key = "Cloudflare does NOT need a key or an account."
        cloudflare_anon = "The tunnel is fast and anonymous: that's why the URL is random and changes every time you start."
        ai_studio_title = "Google AI Studio Key"
        get_key_here = "Get yours here:"
        create_key_instr = "Log in with your Google account, click 'Create API key' and copy it."
        ai_studio_only = "Attention: it must be from AI Studio, not Vertex / Google Cloud. They are different services and only AI Studio has a free tier."
        open_browser_q = "Open this page in the browser now?"
        page_opened = "Page opened. Come back here once you have the key copied."
        key_exists = "A key is already configured (...{0})."
        change_key_q = "Do you want to change it?"
        paste_key_instr = "Paste the key and press Enter. It won't appear on the screen, but Ctrl+V works normally."
        nothing_typed = "Nothing was typed."
        checking_google = "Checking with Google..."
        key_valid = "Valid key. {0} models available."
        key_invalid = "Google refused: this key is not valid."
        api_disabled = "The key exists, but the Generative Language API is disabled in its project. Create the key via AI Studio, not the console."
        check_failed = "Could not verify right now: {0}"
        save_anyway_q = "Save anyway and test later?"
        advanced_title = "Advanced options"
        default_ok = "Default values work for most cases."
        adjust_q = "Do you want to adjust them?"
        model_prompt = "Translation model"
        voice_instr = "Voice: empty makes the model mimic the speaker's voice. A fixed name (e.g., Kore) uses the same voice for everyone."
        voice_prompt = "Voice (empty = mimic)"
        port_prompt = "Server port"
        max_participants_instr = "Above 4 people the mesh video degrades, and each additional language multiplies the translation cost."
        max_participants_prompt = "Maximum participants per room"
        saving_env_title = "Saving .env"
        missing_example = "Missing .env.example file. I cannot build the .env."
        env_saved = ".env saved."
        ready_title = "Ready"
        run_start = "Now run iniciar.bat to start the call."
        test_now_q = "Do you want to test the translation now (npm run check)?"
        installing_deps = "Installing dependencies..."
        enter_to_close = "Press Enter to close"
        yes_no_hint = "[Y/n]"
    }
    "3" = @{
        title = "SARTORI BABEL TOWER - configuracion"
        how_many_keys_title = "¿Cuántas claves necesito?"
        how_many_keys_text = "Solo una: la de Google AI Studio, que hace la traducción."
        cloudflare_no_key = "Cloudflare NO necesita clave ni cuenta."
        cloudflare_anon = "El túnel es rápido y anónimo: por eso la URL es aleatoria y cambia cada vez que inicias."
        ai_studio_title = "Clave de Google AI Studio"
        get_key_here = "Consigue la tuya aquí:"
        create_key_instr = "Inicia sesión con tu cuenta de Google, haz clic en 'Create API key' y cópiala."
        ai_studio_only = "Atención: debe ser de AI Studio, no de Vertex / Google Cloud. Son servicios diferentes y solo AI Studio tiene capa gratuita."
        open_browser_q = "¿Abrir esta página en el navegador ahora?"
        page_opened = "Página abierta. Vuelve aquí cuando tengas la clave copiada."
        key_exists = "Ya existe una clave configurada (...{0})."
        change_key_q = "¿Quieres cambiarla?"
        paste_key_instr = "Pega la clave y pulsa Enter. No aparecerá en la pantalla, pero Ctrl+V funciona normalmente."
        nothing_typed = "No se escribió nada."
        checking_google = "Comprobando con Google..."
        key_valid = "Clave válida. {0} modelos disponibles."
        key_invalid = "Google rechazó: esta clave no es válida."
        api_disabled = "La clave existe, pero la API Generative Language está desactivada en su proyecto. Crea la clave desde AI Studio, no desde la consola."
        check_failed = "No pude verificar ahora: {0}"
        save_anyway_q = "¿Guardar de todos modos y probar después?"
        advanced_title = "Opciones avanzadas"
        default_ok = "Los valores predeterminados sirven para la mayoría de los casos."
        adjust_q = "¿Quieres ajustarlos?"
        model_prompt = "Modelo de traducción"
        voice_instr = "Voz: vacío hace que el modelo imite la voz de quien habla. Un nombre fijo (ej. Kore) usa la misma voz para todos."
        voice_prompt = "Voz (vacío = imitar)"
        port_prompt = "Puerto del servidor"
        max_participants_instr = "Por encima de 4 personas el video en malla se degrada, y cada idioma adicional multiplica el coste de la traducción."
        max_participants_prompt = "Máximo de participantes por sala"
        saving_env_title = "Guardando .env"
        missing_example = "Falta el archivo .env.example. No puedo construir el .env."
        env_saved = ".env guardado."
        ready_title = "Listo"
        run_start = "Ahora ejecuta iniciar.bat para iniciar la llamada."
        test_now_q = "¿Quieres probar la traducción ahora (npm run check)?"
        installing_deps = "Instalando dependencias..."
        enter_to_close = "Pulsa Enter para cerrar"
        yes_no_hint = "[S/n]"
    }
    "4" = @{
        title = "SARTORI BABEL TOWER - configurazione"
        how_many_keys_title = "Quante chiavi mi servono?"
        how_many_keys_text = "Solo una: quella di Google AI Studio, che gestisce la traduzione."
        cloudflare_no_key = "Cloudflare NON ha bisogno di chiave né di account."
        cloudflare_anon = "Il tunnel è veloce e anonimo: ecco perché l'URL è casuale e cambia ogni volta che avvii."
        ai_studio_title = "Chiave di Google AI Studio"
        get_key_here = "Ottieni la tua qui:"
        create_key_instr = "Accedi con il tuo account Google, clicca su 'Create API key' e copiala."
        ai_studio_only = "Attenzione: deve essere di AI Studio, non di Vertex / Google Cloud. Sono servizi diversi e solo AI Studio ha un livello gratuito."
        open_browser_q = "Aprire questa pagina nel browser ora?"
        page_opened = "Pagina aperta. Torna qui una volta copiata la chiave."
        key_exists = "Esiste già una chiave configurata (...{0})."
        change_key_q = "Vuoi cambiarla?"
        paste_key_instr = "Incolla la chiave e premi Invio. Non apparirà sullo schermo, ma Ctrl+V funziona normalmente."
        nothing_typed = "Non è stato digitato nulla."
        checking_google = "Verifica con Google in corso..."
        key_valid = "Chiave valida. {0} modelli disponibili."
        key_invalid = "Google ha rifiutato: questa chiave non è valida."
        api_disabled = "La chiave esiste, ma l'API Generative Language è disattivata nel suo progetto. Crea la chiave tramite AI Studio, non dalla console."
        check_failed = "Impossibile verificare ora: {0}"
        save_anyway_q = "Salvare comunque e testare dopo?"
        advanced_title = "Opzioni avanzate"
        default_ok = "I valori predefiniti vanno bene per la maggior parte dei casi."
        adjust_q = "Vuoi modificarli?"
        model_prompt = "Modello di traduzione"
        voice_instr = "Voce: vuoto fa sì che il modello imiti la voce di chi parla. Un nome fisso (es. Kore) usa la stessa voce per tutti."
        voice_prompt = "Voce (vuoto = imita)"
        port_prompt = "Porta del server"
        max_participants_instr = "Oltre 4 persone il video a maglia si degrada, e ogni lingua in più moltiplica il costo della traduzione."
        max_participants_prompt = "Massimo di partecipanti per stanza"
        saving_env_title = "Salvataggio di .env"
        missing_example = "Manca il file .env.example. Non posso creare il .env."
        env_saved = ".env salvato."
        ready_title = "Pronto"
        run_start = "Ora esegui iniciar.bat per avviare la chiamata."
        test_now_q = "Vuoi testare la traduzione ora (npm run check)?"
        installing_deps = "Installazione delle dipendenze..."
        enter_to_close = "Premi Invio per chiudere"
        yes_no_hint = "[S/n]"
    }
    "5" = @{
        title = "SARTORI BABEL TOWER - configuration"
        how_many_keys_title = "Combien de clés ai-je besoin ?"
        how_many_keys_text = "Une seule : celle de Google AI Studio, qui gère la traduction."
        cloudflare_no_key = "Cloudflare n'a PAS besoin de clé ni de compte."
        cloudflare_anon = "Le tunnel est rapide et anonyme : c'est pourquoi l'URL est aléatoire et change à chaque démarrage."
        ai_studio_title = "Clé Google AI Studio"
        get_key_here = "Obtenez la vôtre ici :"
        create_key_instr = "Connectez-vous avec votre compte Google, cliquez sur 'Create API key' et copiez-la."
        ai_studio_only = "Attention : elle doit provenir d'AI Studio, pas de Vertex / Google Cloud. Ce sont des services différents et seul AI Studio a une offre gratuite."
        open_browser_q = "Ouvrir cette page dans le navigateur maintenant ?"
        page_opened = "Page ouverte. Revenez ici une fois la clé copiée."
        key_exists = "Une clé est déjà configurée (...{0})."
        change_key_q = "Voulez-vous la changer ?"
        paste_key_instr = "Collez la clé et appuyez sur Entrée. Elle n'apparaîtra pas à l'écran, mais Ctrl+V fonctionne normalement."
        nothing_typed = "Rien n'a été saisi."
        checking_google = "Vérification avec Google..."
        key_valid = "Clé valide. {0} modèles disponibles."
        key_invalid = "Google a refusé : cette clé n'est pas valide."
        api_disabled = "La clé existe, mais l'API Generative Language est désactivée dans son projet. Créez la clé via AI Studio, pas via la console."
        check_failed = "Impossible de vérifier maintenant : {0}"
        save_anyway_q = "Enregistrer quand même et tester plus tard ?"
        advanced_title = "Options avancées"
        default_ok = "Les valeurs par défaut conviennent à la plupart des cas."
        adjust_q = "Voulez-vous les ajuster ?"
        model_prompt = "Modèle de traduction"
        voice_instr = "Voix : laisser vide permet au modèle d'imiter la voix de l'interlocuteur. Un nom fixe (ex. : Kore) utilise la même voix pour tous."
        voice_prompt = "Voix (vide = imiter)"
        port_prompt = "Port du serveur"
        max_participants_instr = "Au-delà de 4 personnes, la vidéo en maillage se dégrade, et chaque langue supplémentaire multiplie le coût de la traduction."
        max_participants_prompt = "Nombre maximum de participants par salle"
        saving_env_title = "Enregistrement du .env"
        missing_example = "Fichier .env.example manquant. Je ne peux pas construire le .env."
        env_saved = ".env enregistré."
        ready_title = "Prêt"
        run_start = "Exécutez maintenant iniciar.bat pour lancer l'appel."
        test_now_q = "Voulez-vous tester la traduction maintenant (npm run check) ?"
        installing_deps = "Installation des dépendances..."
        enter_to_close = "Appuyez sur Entrée pour fermer"
        yes_no_hint = "[O/n]"
    }
    "6" = @{
        title = "SARTORI BABEL TOWER - الإعداد"
        how_many_keys_title = "كم عدد المفاتيح التي أحتاجها؟"
        how_many_keys_text = "واحد فقط: مفتاح Google AI Studio، الذي يتعامل مع الترجمة."
        cloudflare_no_key = "لا يحتاج Cloudflare إلى مفتاح أو حساب."
        cloudflare_anon = "النفق سريع ومجهول: لذلك يكون عنوان URL عشوائيًا ويتغير في كل مرة تبدأ فيها."
        ai_studio_title = "مفتاح Google AI Studio"
        get_key_here = "احصل على مفتاحك هنا:"
        create_key_instr = "سجل الدخول بحساب Google الخاص بك، انقر على 'Create API key' وانسخه."
        ai_studio_only = "انتبه: يجب أن يكون من AI Studio، وليس من Vertex / Google Cloud. إنها خدمات مختلفة و AI Studio فقط لديه طبقة مجانية."
        open_browser_q = "هل تريد فتح هذه الصفحة في المتصفح الآن؟"
        page_opened = "تم فتح الصفحة. عد إلى هنا بمجرد نسخ المفتاح."
        key_exists = "تم تكوين مفتاح بالفعل (...{0})."
        change_key_q = "هل تريد تغييره؟"
        paste_key_instr = "الصق المفتاح واضغط على Enter. لن يظهر على الشاشة، لكن Ctrl+V يعمل بشكل طبيعي."
        nothing_typed = "لم يتم كتابة شيء."
        checking_google = "جارٍ التحقق مع Google..."
        key_valid = "مفتاح صالح. {0} نماذج متاحة."
        key_invalid = "رفضت Google: هذا المفتاح غير صالح."
        api_disabled = "المفتاح موجود، لكن واجهة برمجة تطبيقات Generative Language معطلة في مشروعه. أنشئ المفتاح عبر AI Studio، وليس من وحدة التحكم."
        check_failed = "تعذر التحقق الآن: {0}"
        save_anyway_q = "هل تريد الحفظ على أي حال والاختبار لاحقًا؟"
        advanced_title = "خيارات متقدمة"
        default_ok = "القيم الافتراضية تناسب معظم الحالات."
        adjust_q = "هل تريد تعديلها؟"
        model_prompt = "نموذج الترجمة"
        voice_instr = "الصوت: تركه فارغًا يجعل النموذج يقلد صوت المتحدث. اسم ثابت (مثل Kore) يستخدم نفس الصوت للجميع."
        voice_prompt = "الصوت (فارغ = تقليد)"
        port_prompt = "منفذ الخادم"
        max_participants_instr = "أكثر من 4 أشخاص، يتدهور فيديو الشبكة، وكل لغة إضافية تضاعف تكلفة الترجمة."
        max_participants_prompt = "الحد الأقصى للمشاركين في كل غرفة"
        saving_env_title = "حفظ .env"
        missing_example = "ملف .env.example مفقود. لا يمكنني بناء .env."
        env_saved = "تم حفظ .env."
        ready_title = "جاهز"
        run_start = "الآن قم بتشغيل iniciar.bat لبدء المكالمة."
        test_now_q = "هل تريد اختبار الترجمة الآن (npm run check)؟"
        installing_deps = "جارٍ تثبيت التبعيات..."
        enter_to_close = "اضغط على Enter للإغلاق"
        yes_no_hint = "[ن/ل]"
    }
    "7" = @{
        title = "SARTORI BABEL TOWER - 配置"
        how_many_keys_title = "我需要多少个密钥？"
        how_many_keys_text = "只需一个：处理翻译的 Google AI Studio 密钥。"
        cloudflare_no_key = "Cloudflare 不需要密钥或帐户。"
        cloudflare_anon = "隧道快速且匿名：这就是为什么 URL 是随机的，并且每次启动时都会更改。"
        ai_studio_title = "Google AI Studio 密钥"
        get_key_here = "在此处获取您的密钥："
        create_key_instr = "使用您的 Google 帐户登录，点击“Create API key”并复制它。"
        ai_studio_only = "注意：它必须来自 AI Studio，而不是 Vertex / Google Cloud。它们是不同的服务，只有 AI Studio 有免费层。"
        open_browser_q = "现在在浏览器中打开此页面？"
        page_opened = "页面已打开。复制密钥后请回到这里。"
        key_exists = "已配置密钥 (...{0})。"
        change_key_q = "您要更改它吗？"
        paste_key_instr = "粘贴密钥并按 Enter。它不会显示在屏幕上，但 Ctrl+V 正常工作。"
        nothing_typed = "未输入任何内容。"
        checking_google = "正在与 Google 验证..."
        key_valid = "密钥有效。{0} 个模型可用。"
        key_invalid = "Google 拒绝：此密钥无效。"
        api_disabled = "密钥存在，但其项目中的 Generative Language API 已禁用。请通过 AI Studio 创建密钥，而不是控制台。"
        check_failed = "现在无法验证：{0}"
        save_anyway_q = "仍然保存并稍后测试？"
        advanced_title = "高级选项"
        default_ok = "默认值适用于大多数情况。"
        adjust_q = "您要调整它们吗？"
        model_prompt = "翻译模型"
        voice_instr = "语音：留空会使模型模仿说话者的声音。固定名称（例如 Kore）对所有人使用相同的声音。"
        voice_prompt = "语音（留空 = 模仿）"
        port_prompt = "服务器端口"
        max_participants_instr = "超过 4 人时，网状视频会降级，并且每种额外语言都会使翻译成本成倍增加。"
        max_participants_prompt = "每个房间的最大参与者数"
        saving_env_title = "保存 .env"
        missing_example = "缺少 .env.example 文件。我无法构建 .env。"
        env_saved = ".env 已保存。"
        ready_title = "准备就绪"
        run_start = "现在运行 iniciar.bat 启动通话。"
        test_now_q = "您想现在测试翻译吗 (npm run check)？"
        installing_deps = "正在安装依赖项..."
        enter_to_close = "按 Enter 键关闭"
        yes_no_hint = "[Y/n]"
    }
    "8" = @{
        title = "SARTORI BABEL TOWER - Konfiguration"
        how_many_keys_title = "Wie viele Schlüssel benötige ich?"
        how_many_keys_text = "Nur einen: den Google AI Studio-Schlüssel, der die Übersetzung übernimmt."
        cloudflare_no_key = "Cloudflare benötigt KEINEN Schlüssel und kein Konto."
        cloudflare_anon = "Der Tunnel ist schnell und anonym: Deshalb ist die URL zufällig und ändert sich bei jedem Start."
        ai_studio_title = "Google AI Studio Schlüssel"
        get_key_here = "Holen Sie sich Ihren hier:"
        create_key_instr = "Melden Sie sich mit Ihrem Google-Konto an, klicken Sie auf 'Create API key' und kopieren Sie ihn."
        ai_studio_only = "Achtung: Er muss von AI Studio sein, nicht von Vertex / Google Cloud. Es sind unterschiedliche Dienste und nur AI Studio hat eine kostenlose Stufe."
        open_browser_q = "Diese Seite jetzt im Browser öffnen?"
        page_opened = "Seite geöffnet. Kommen Sie hierher zurück, sobald Sie den Schlüssel kopiert haben."
        key_exists = "Es ist bereits ein Schlüssel konfiguriert (...{0})."
        change_key_q = "Möchten Sie ihn ändern?"
        paste_key_instr = "Fügen Sie den Schlüssel ein und drücken Sie Enter. Er wird nicht auf dem Bildschirm angezeigt, aber Strg+V funktioniert normal."
        nothing_typed = "Es wurde nichts eingegeben."
        checking_google = "Überprüfung mit Google..."
        key_valid = "Gültiger Schlüssel. {0} Modelle verfügbar."
        key_invalid = "Google hat abgelehnt: Dieser Schlüssel ist ungültig."
        api_disabled = "Der Schlüssel existiert, aber die Generative Language API ist in seinem Projekt deaktiviert. Erstellen Sie den Schlüssel über AI Studio, nicht über die Konsole."
        check_failed = "Konnte jetzt nicht überprüfen: {0}"
        save_anyway_q = "Trotzdem speichern und später testen?"
        advanced_title = "Erweiterte Optionen"
        default_ok = "Standardwerte funktionieren für die meisten Fälle."
        adjust_q = "Möchten Sie sie anpassen?"
        model_prompt = "Übersetzungsmodell"
        voice_instr = "Stimme: Leer lässt das Modell die Stimme des Sprechers imitieren. Ein fester Name (z. B. Kore) verwendet für alle dieselbe Stimme."
        voice_prompt = "Stimme (leer = imitieren)"
        port_prompt = "Server-Port"
        max_participants_instr = "Ab 4 Personen verschlechtert sich das Mesh-Video, und jede zusätzliche Sprache vervielfacht die Übersetzungskosten."
        max_participants_prompt = "Maximale Teilnehmer pro Raum"
        saving_env_title = ".env wird gespeichert"
        missing_example = "Die Datei .env.example fehlt. Ich kann die .env nicht erstellen."
        env_saved = ".env gespeichert."
        ready_title = "Fertig"
        run_start = "Führen Sie jetzt iniciar.bat aus, um den Anruf zu starten."
        test_now_q = "Möchten Sie die Übersetzung jetzt testen (npm run check)?"
        installing_deps = "Abhängigkeiten werden installiert..."
        enter_to_close = "Drücken Sie Enter zum Schließen"
        yes_no_hint = "[J/n]"
    }
    "9" = @{
        title = "SARTORI BABEL TOWER - конфигурация"
        how_many_keys_title = "Сколько ключей мне нужно?"
        how_many_keys_text = "Всего один: ключ Google AI Studio, который обрабатывает перевод."
        cloudflare_no_key = "Cloudflare НЕ требует ключа или аккаунта."
        cloudflare_anon = "Туннель быстрый и анонимный: поэтому URL случайный и меняется при каждом запуске."
        ai_studio_title = "Ключ Google AI Studio"
        get_key_here = "Получите свой здесь:"
        create_key_instr = "Войдите в свой аккаунт Google, нажмите 'Create API key' и скопируйте его."
        ai_studio_only = "Внимание: он должен быть из AI Studio, а не из Vertex / Google Cloud. Это разные сервисы, и только у AI Studio есть бесплатный уровень."
        open_browser_q = "Открыть эту страницу в браузере сейчас?"
        page_opened = "Страница открыта. Вернитесь сюда, как только скопируете ключ."
        key_exists = "Ключ уже настроен (...{0})."
        change_key_q = "Хотите изменить его?"
        paste_key_instr = "Вставьте ключ и нажмите Enter. Он не появится на экране, но Ctrl+V работает нормально."
        nothing_typed = "Ничего не введено."
        checking_google = "Проверка с Google..."
        key_valid = "Ключ действителен. Доступно {0} моделей."
        key_invalid = "Google отклонил: этот ключ недействителен."
        api_disabled = "Ключ существует, но API Generative Language отключен в его проекте. Создайте ключ через AI Studio, а не через консоль."
        check_failed = "Не удалось проверить сейчас: {0}"
        save_anyway_q = "Сохранить в любом случае и протестировать позже?"
        advanced_title = "Дополнительные параметры"
        default_ok = "Значения по умолчанию подходят для большинства случаев."
        adjust_q = "Хотите их настроить?"
        model_prompt = "Модель перевода"
        voice_instr = "Голос: если оставить пустым, модель будет имитировать голос говорящего. Фиксированное имя (например, Kore) использует один и тот же голос для всех."
        voice_prompt = "Голос (пусто = имитировать)"
        port_prompt = "Порт сервера"
        max_participants_instr = "При более чем 4 участниках качество mesh-видео ухудшается, а каждый дополнительный язык умножает стоимость перевода."
        max_participants_prompt = "Максимальное количество участников в комнате"
        saving_env_title = "Сохранение .env"
        missing_example = "Отсутствует файл .env.example. Я не могу создать .env."
        env_saved = ".env сохранен."
        ready_title = "Готово"
        run_start = "Теперь запустите iniciar.bat, чтобы начать звонок."
        test_now_q = "Хотите протестировать перевод сейчас (npm run check)?"
        installing_deps = "Установка зависимостей..."
        enter_to_close = "Нажмите Enter для закрытия"
        yes_no_hint = "[Д/н]"
    }
}

$currentMsg = $msg[$langChoice]
if (-not $currentMsg) { $currentMsg = $msg["1"] }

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
    $dica = $currentMsg.yes_no_hint
    $r = (Read-Host "  $pergunta $dica").Trim().ToLower()
    if ($r -eq '') { return $padraoSim }
    # Aceita S, Sim, Y, Yes, Д, Да, ن para verdadeiro
    return ($r -eq 's' -or $r -eq 'sim' -or $r -eq 'y' -or $r -eq 'yes' -or $r -eq 'д' -or $r -eq 'да' -or $r -eq 'ن')
}

function ValorAtual($chave) {
    if (-not (Test-Path (Join-Path $raiz '.env'))) { return $null }
    $linha = Select-String -Path (Join-Path $raiz '.env') -Pattern "^$chave=(.*)$" | Select-Object -First 1
    if ($linha) { return $linha.Matches.Groups[1].Value.Trim() }
    return $null
}

Clear-Host
Write-Host ""
Write-Host "  $($currentMsg.title)" -ForegroundColor Cyan
Write-Host ""

Titulo $currentMsg.how_many_keys_title
Write-Host "  $($currentMsg.how_many_keys_text)" -ForegroundColor Gray
Write-Host ""
Write-Host "  $($currentMsg.cloudflare_no_key)" -ForegroundColor Green
Write-Host "  $($currentMsg.cloudflare_anon)" -ForegroundColor DarkGray

Titulo $currentMsg.ai_studio_title
Write-Host "  $($currentMsg.get_key_here)" -ForegroundColor Gray
Write-Host "      $LINK_CHAVE" -ForegroundColor White -BackgroundColor DarkBlue
Write-Host ""
Write-Host "  $($currentMsg.create_key_instr)" -ForegroundColor DarkGray
Write-Host "  $($currentMsg.ai_studio_only)" -ForegroundColor DarkGray
Write-Host ""

if (LerSimNao $currentMsg.open_browser_q $true) {
    Start-Process $LINK_CHAVE
    Write-Host "  $($currentMsg.page_opened)" -ForegroundColor DarkGray
}

$atual = ValorAtual 'GEMINI_API_KEY'
$chave = $null
if ($atual) {
    $fim = $atual.Substring([Math]::Max(0, $atual.Length - 6))
    Write-Host ""
    Write-Host ($currentMsg.key_exists -f $fim) -ForegroundColor Yellow
    if (-not (LerSimNao $currentMsg.change_key_q $false)) { $chave = $atual }
}

while (-not $chave) {
    Write-Host ""
    Write-Host "  $($currentMsg.paste_key_instr)" -ForegroundColor DarkGray
    $tentativa = LerSenha "Chave"
    if ([string]::IsNullOrWhiteSpace($tentativa)) {
        Write-Host "  $($currentMsg.nothing_typed)" -ForegroundColor Red
        continue
    }
    Write-Host "  $($currentMsg.checking_google)" -ForegroundColor DarkGray
    $valida = $false
    try {
        $url = "https://generativelanguage.googleapis.com/v1beta/models?key=$([uri]::EscapeDataString($tentativa))"
        $r = Invoke-RestMethod -Uri $url -TimeoutSec 20
        $valida = $true
        Write-Host ($currentMsg.key_valid -f $r.models.Count) -ForegroundColor Green
    } catch {
        $detalhe = $_.ErrorDetails.Message
        if ($detalhe -and $detalhe -match 'API key not valid') {
            Write-Host "  $($currentMsg.key_invalid)" -ForegroundColor Red
        } elseif ($detalhe -and $detalhe -match 'SERVICE_DISABLED|has not been used') {
            Write-Host "  $($currentMsg.api_disabled)" -ForegroundColor Red
        } else {
            Write-Host ($currentMsg.check_failed -f $_.Exception.Message) -ForegroundColor Yellow
            if (LerSimNao $currentMsg.save_anyway_q $false) { $valida = $true }
        }
    }
    if ($valida) { $chave = $tentativa }
}

$modelo     = (ValorAtual 'GEMINI_LIVE_MODEL'); if (-not $modelo) { $modelo = 'gemini-4-live-translate' }
$voz        = ValorAtual 'GEMINI_VOICE_NAME'
$porta      = (ValorAtual 'PORT'); if (-not $porta) { $porta = '8080' }
$maxPessoas = (ValorAtual 'MAX_PARTICIPANTS'); if (-not $maxPessoas) { $maxPessoas = '4' }

Titulo $currentMsg.advanced_title
Write-Host "  $($currentMsg.default_ok)" -ForegroundColor DarkGray
if (LerSimNao $currentMsg.adjust_q $false) {
    Write-Host ""
    $modelo = LerTexto $currentMsg.model_prompt $modelo
    Write-Host "  $($currentMsg.voice_instr)" -ForegroundColor DarkGray
    $voz = LerTexto $currentMsg.voice_prompt $voz
    $porta = LerTexto $currentMsg.port_prompt $porta
    Write-Host "  $($currentMsg.max_participants_instr)" -ForegroundColor DarkGray
    $maxPessoas = LerTexto $currentMsg.max_participants_prompt $maxPessoas
}

Titulo $currentMsg.saving_env_title
$modeloArquivo = Join-Path $raiz '.env.example'
if (-not (Test-Path $modeloArquivo)) {
    Write-Host "  $($currentMsg.missing_example)" -ForegroundColor Red
    Read-Host $currentMsg.enter_to_close | Out-Null; exit 1
}

$valores = @{
    'GEMINI_API_KEY'    = $chave
    'GEMINI_LIVE_MODEL' = $modelo
    'GEMINI_VOICE_NAME' = $voz
    'PORT'              = $porta
    'MAX_PARTICIPANTS'  = $maxPessoas
}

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
Write-Host "  $($currentMsg.env_saved)" -ForegroundColor Green
Write-Host "    modelo            $modelo"
Write-Host "    voz               $(if ($voz) { $voz } else { 'imitar quem fala' })"
Write-Host "    porta             $porta"
Write-Host "    max participantes $maxPessoas"

Titulo $currentMsg.ready_title
Write-Host "  $($currentMsg.run_start)" -ForegroundColor Gray
Write-Host ""

if (Get-Command node -ErrorAction SilentlyContinue) {
    if (LerSimNao $currentMsg.test_now_q $false) {
        if (-not (Test-Path (Join-Path $raiz 'node_modules'))) {
            Write-Host "  $($currentMsg.installing_deps)" -ForegroundColor Yellow
            npm install --no-audit --no-fund | Out-Null
        }
        Write-Host ""
        npm run check
    }
}

Write-Host ""
Read-Host $currentMsg.enter_to_close | Out-Null
