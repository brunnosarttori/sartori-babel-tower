@echo off
setlocal EnableDelayedExpansion
title Sartori Babel Tower - Installer
cd /d "%~dp0"

REM ============================================================
REM  VERIFICA SE JA EXISTE UMA PREFERENCIA DE IDIOMA SALVA
REM ============================================================
if exist "idioma.txt" (
    set /p LANG_CHOICE=<idioma.txt
    goto :aplicar_idioma
)

REM ============================================================
REM  MENU DE IDIOMA (aparece apenas na primeira vez)
REM ============================================================
cls
echo.
echo   ============================================================
echo   Sartori Babel Tower - Setup
echo   ============================================================
echo.
echo   Select your language / Seleccione su idioma:
echo.
echo   1. Portugues
echo   2. English
echo   3. Espanol
echo   4. Italiano
echo   5. Francais
echo   6. Arabic
echo   7. Chinese
echo   8. Deutsch
echo   9. Russian
echo.
set /p "LANG_CHOICE=  Your choice (1-9): "

REM Salva a escolha para as proximas vezes
echo %LANG_CHOICE% > idioma.txt

:aplicar_idioma
if "%LANG_CHOICE%"=="1" goto :lang_pt
if "%LANG_CHOICE%"=="2" goto :lang_en
if "%LANG_CHOICE%"=="3" goto :lang_es
if "%LANG_CHOICE%"=="4" goto :lang_it
if "%LANG_CHOICE%"=="5" goto :lang_fr
if "%LANG_CHOICE%"=="6" goto :lang_ar
if "%LANG_CHOICE%"=="7" goto :lang_zh
if "%LANG_CHOICE%"=="8" goto :lang_de
if "%LANG_CHOICE%"=="9" goto :lang_ru
goto :lang_en

REM ============================================================
REM  SUBROTINAS DE IDIOMA
REM ============================================================
:lang_pt
chcp 65001 >nul 2>&1
set "MSG_INSTALLING=Instalando em:"
set "MSG_NODE_MISSING=[x] Node.js nao encontrado."
set "MSG_NODE_NEED=O Babel Tower precisa do Node.js 20 ou mais novo."
set "MSG_NODE_DOWNLOAD=Baixe em https://nodejs.org (escolha a versao LTS),"
set "MSG_NODE_INSTALL_AFTER=instale, feche esta janela e rode de novo."
set "MSG_NODE_OPEN=  Abrir a pagina de download agora"
set "MSG_ALREADY_EXISTS=Ja existe uma instalacao nesta pasta."
set "MSG_UPDATE=  Atualizar para a versao mais recente"
set "MSG_ENV_PRESERVED=Seu arquivo .env e suas configuracoes sao preservados."
set "MSG_DOWNLOADING=Baixando o projeto..."
set "MSG_EXTRACTING=Extraindo..."
set "MSG_FILES_READY=[ok] Arquivos no lugar."
set "MSG_INSTALLING_DEPS=Instalando dependencias (pode levar um minuto)..."
set "MSG_NPM_FAIL=[x] npm install falhou. Veja a mensagem acima."
set "MSG_DEPS_READY=[ok] Dependencias instaladas."
set "MSG_CONFIG_TITLE=Instalado. Agora vamos configurar a chave."
set "MSG_ENV_EXISTS=Ja existe um .env; a configuracao foi preservada."
set "MSG_CONFIG_ASK=  Configurar a chave do Google agora"
set "MSG_CONFIG_LATER=Quando quiser: rode configurar.bat e depois iniciar.bat"
set "MSG_NO_CURL=[x] Este Windows nao tem curl ou tar."
set "MSG_NO_CURL_HINT=Eles vem no Windows 10 versao 1803 e mais novos."
set "MSG_NO_CURL_ALT=Atualize o Windows, ou baixe o projeto manualmente em:"
set "MSG_NO_DOWNLOAD=[x] Nao consegui baixar o projeto."
set "MSG_CHECK_INTERNET=Verifique a conexao com a internet."
set "MSG_PROXY_HINT=Se estiver atras de proxy ou firewall corporativo, baixe o ZIP manualmente."
set "MSG_NO_ZIP=[x] O arquivo baixado nao pode ser extraido."
set "MSG_CHECK_REPO=Confira se o repositorio e a branch existem:"
set "MSG_NO_COPY=[x] Nao consegui mover os arquivos para esta pasta."
set "MSG_NO_COPY_HINT=Tente rodar o instalador numa pasta onde voce tenha permissao de escrita,"
set "MSG_NO_COPY_HINT2=como uma pasta dentro de Documentos."
set "MSG_PRESS_KEY=Pressione qualquer tecla para continuar..."
goto :run

:lang_en
chcp 65001 >nul 2>&1
set "MSG_INSTALLING=Installing in:"
set "MSG_NODE_MISSING=[x] Node.js not found."
set "MSG_NODE_NEED=Babel Tower requires Node.js 20 or newer."
set "MSG_NODE_DOWNLOAD=Download from https://nodejs.org (pick the LTS version),"
set "MSG_NODE_INSTALL_AFTER=install it, close this window and run this script again."
set "MSG_NODE_OPEN=  Open the download page now"
set "MSG_ALREADY_EXISTS=There is already an installation in this folder."
set "MSG_UPDATE=  Update to the latest version"
set "MSG_ENV_PRESERVED=Your .env file and settings are preserved."
set "MSG_DOWNLOADING=Downloading the project..."
set "MSG_EXTRACTING=Extracting..."
set "MSG_FILES_READY=[ok] Files in place."
set "MSG_INSTALLING_DEPS=Installing dependencies (this may take a minute)..."
set "MSG_NPM_FAIL=[x] npm install failed. See the message above."
set "MSG_DEPS_READY=[ok] Dependencies installed."
set "MSG_CONFIG_TITLE=Installed. Now let's configure the key."
set "MSG_ENV_EXISTS=An .env already exists; your settings were preserved."
set "MSG_CONFIG_ASK=  Configure the Google key now"
set "MSG_CONFIG_LATER=When you want: run configurar.bat and then iniciar.bat"
set "MSG_NO_CURL=[x] This Windows does not have curl or tar."
set "MSG_NO_CURL_HINT=They come with Windows 10 version 1803 and newer."
set "MSG_NO_CURL_ALT=Update Windows, or download the project manually at:"
set "MSG_NO_DOWNLOAD=[x] Could not download the project."
set "MSG_CHECK_INTERNET=Check your internet connection."
set "MSG_PROXY_HINT=If behind a proxy or corporate firewall, download the ZIP manually."
set "MSG_NO_ZIP=[x] The downloaded file could not be extracted."
set "MSG_CHECK_REPO=Check if the repository and branch exist:"
set "MSG_NO_COPY=[x] Could not move the files to this folder."
set "MSG_NO_COPY_HINT=Try running the installer in a folder where you have write access,"
set "MSG_NO_COPY_HINT2=like a folder inside Documents."
set "MSG_PRESS_KEY=Press any key to continue..."
goto :run

:lang_es
chcp 65001 >nul 2>&1
set "MSG_INSTALLING=Instalando en:"
set "MSG_NODE_MISSING=[x] Node.js no encontrado."
set "MSG_NODE_NEED=Babel Tower requiere Node.js 20 o mas reciente."
set "MSG_NODE_DOWNLOAD=Descargalo en https://nodejs.org (elige la version LTS),"
set "MSG_NODE_INSTALL_AFTER=instalalo, cierra esta ventana y ejecuta el script de nuevo."
set "MSG_NODE_OPEN=  Abrir la pagina de descarga ahora"
set "MSG_ALREADY_EXISTS=Ya existe una instalacion en esta carpeta."
set "MSG_UPDATE=  Actualizar a la ultima version"
set "MSG_ENV_PRESERVED=Tu archivo .env y tus configuraciones se conservan."
set "MSG_DOWNLOADING=Descargando el proyecto..."
set "MSG_EXTRACTING=Extrayendo..."
set "MSG_FILES_READY=[ok] Archivos en su lugar."
set "MSG_INSTALLING_DEPS=Instalando dependencias (puede tardar un minuto)..."
set "MSG_NPM_FAIL=[x] npm install fallo. Mira el mensaje de arriba."
set "MSG_DEPS_READY=[ok] Dependencias instaladas."
set "MSG_CONFIG_TITLE=Instalado. Ahora vamos a configurar la clave."
set "MSG_ENV_EXISTS=Ya existe un .env; la configuracion se ha conservado."
set "MSG_CONFIG_ASK=  Configurar la clave de Google ahora"
set "MSG_CONFIG_LATER=Cuando quieras: ejecuta configurar.bat y luego iniciar.bat"
set "MSG_NO_CURL=[x] Este Windows no tiene curl ni tar."
set "MSG_NO_CURL_HINT=Vienen en Windows 10 version 1803 y posteriores."
set "MSG_NO_CURL_ALT=Actualiza Windows o descarga el proyecto manualmente en:"
set "MSG_NO_DOWNLOAD=[x] No se pudo descargar el proyecto."
set "MSG_CHECK_INTERNET=Comprueba tu conexion a internet."
set "MSG_PROXY_HINT=Si estas detras de un proxy o firewall corporativo, descarga el ZIP manualmente."
set "MSG_NO_ZIP=[x] El archivo descargado no se pudo extraer."
set "MSG_CHECK_REPO=Comprueba si el repositorio y la rama existen:"
set "MSG_NO_COPY=[x] No se pudieron mover los archivos a esta carpeta."
set "MSG_NO_COPY_HINT=Intenta ejecutar el instalador en una carpeta donde tengas permisos,"
set "MSG_NO_COPY_HINT2=como una carpeta dentro de Documentos."
set "MSG_PRESS_KEY=Presiona cualquier tecla para continuar..."
goto :run

:lang_it
chcp 65001 >nul 2>&1
set "MSG_INSTALLING=Installazione in:"
set "MSG_NODE_MISSING=[x] Node.js non trovato."
set "MSG_NODE_NEED=Babel Tower richiede Node.js 20 o piu recente."
set "MSG_NODE_DOWNLOAD=Scarica da https://nodejs.org (scegli la versione LTS),"
set "MSG_NODE_INSTALL_AFTER=installalo, chiudi questa finestra e riesegui lo script."
set "MSG_NODE_OPEN=  Aprire ora la pagina di download"
set "MSG_ALREADY_EXISTS=Esiste gia un'installazione in questa cartella."
set "MSG_UPDATE=  Aggiornare all'ultima versione"
set "MSG_ENV_PRESERVED=Il tuo file .env e le tue impostazioni sono conservati."
set "MSG_DOWNLOADING=Scaricamento del progetto..."
set "MSG_EXTRACTING=Estrazione..."
set "MSG_FILES_READY=[ok] File al loro posto."
set "MSG_INSTALLING_DEPS=Installazione dipendenze (puo richiedere un minuto)..."
set "MSG_NPM_FAIL=[x] npm install fallito. Vedi il messaggio sopra."
set "MSG_DEPS_READY=[ok] Dipendenze installate."
set "MSG_CONFIG_TITLE=Installato. Ora configuriamo la chiave."
set "MSG_ENV_EXISTS=Esiste gia un .env; le tue impostazioni sono state conservate."
set "MSG_CONFIG_ASK=  Configurare ora la chiave Google"
set "MSG_CONFIG_LATER=Quando vuoi: esegui configurar.bat e poi iniciar.bat"
set "MSG_NO_CURL=[x] Questo Windows non ha curl o tar."
set "MSG_NO_CURL_HINT=Sono inclusi in Windows 10 versione 1803 e successivi."
set "MSG_NO_CURL_ALT=Aggiorna Windows o scarica il progetto manualmente da:"
set "MSG_NO_DOWNLOAD=[x] Impossibile scaricare il progetto."
set "MSG_CHECK_INTERNET=Controlla la connessione internet."
set "MSG_PROXY_HINT=Se dietro proxy o firewall aziendale, scarica lo ZIP manualmente."
set "MSG_NO_ZIP=[x] Il file scaricato non puo essere estratto."
set "MSG_CHECK_REPO=Verifica che il repository e il branch esistano:"
set "MSG_NO_COPY=[x] Impossibile spostare i file in questa cartella."
set "MSG_NO_COPY_HINT=Prova a eseguire l'installer in una cartella dove hai permessi di scrittura,"
set "MSG_NO_COPY_HINT2=come una cartella dentro Documenti."
set "MSG_PRESS_KEY=Premi un tasto per continuare..."
goto :run

:lang_fr
chcp 65001 >nul 2>&1
set "MSG_INSTALLING=Installation dans:"
set "MSG_NODE_MISSING=[x] Node.js introuvable."
set "MSG_NODE_NEED=Babel Tower necessite Node.js 20 ou plus recent."
set "MSG_NODE_DOWNLOAD=Telechargez-le sur https://nodejs.org (choisissez la version LTS),"
set "MSG_NODE_INSTALL_AFTER=installez-le, fermez cette fenetre et relancez le script."
set "MSG_NODE_OPEN=  Ouvrir la page de telechargement maintenant"
set "MSG_ALREADY_EXISTS=Une installation existe deja dans ce dossier."
set "MSG_UPDATE=  Mettre a jour vers la derniere version"
set "MSG_ENV_PRESERVED=Votre fichier .env et vos parametres sont conserves."
set "MSG_DOWNLOADING=Telechargement du projet..."
set "MSG_EXTRACTING=Extraction..."
set "MSG_FILES_READY=[ok] Fichiers en place."
set "MSG_INSTALLING_DEPS=Installation des dependances (cela peut prendre une minute)..."
set "MSG_NPM_FAIL=[x] npm install a echoue. Voir le message ci-dessus."
set "MSG_DEPS_READY=[ok] Dependances installees."
set "MSG_CONFIG_TITLE=Installe. Configurons maintenant la cle."
set "MSG_ENV_EXISTS=Un .env existe deja; vos parametres ont ete conserves."
set "MSG_CONFIG_ASK=  Configurer la cle Google maintenant"
set "MSG_CONFIG_LATER=Quand vous voulez: executez configurar.bat puis iniciar.bat"
set "MSG_NO_CURL=[x] Ce Windows n'a pas curl ou tar."
set "MSG_NO_CURL_HINT=Ils sont inclus dans Windows 10 version 1803 et plus recents."
set "MSG_NO_CURL_ALT=Mettez Windows a jour, ou telechargez le projet manuellement sur:"
set "MSG_NO_DOWNLOAD=[x] Impossible de telecharger le projet."
set "MSG_CHECK_INTERNET=Verifiez votre connexion internet."
set "MSG_PROXY_HINT=Si derriere un proxy ou firewall d'entreprise, telechargez le ZIP manuellement."
set "MSG_NO_ZIP=[x] Le fichier telecharge n'a pas pu etre extrait."
set "MSG_CHECK_REPO=Verifiez que le depot et la branche existent:"
set "MSG_NO_COPY=[x] Impossible de deplacer les fichiers dans ce dossier."
set "MSG_NO_COPY_HINT=Essayez d'executer l'installateur dans un dossier ou vous avez les droits d'ecriture,"
set "MSG_NO_COPY_HINT2=comme un dossier dans Documents."
set "MSG_PRESS_KEY=Appuyez sur une touche pour continuer..."
goto :run

:lang_ar
chcp 65001 >nul 2>&1
set "MSG_INSTALLING=التثبيت في:"
set "MSG_NODE_MISSING=[x] لم يتم العثور على Node.js."
set "MSG_NODE_NEED=يتطلب Babel Tower إصدار Node.js 20 أو أحدث."
set "MSG_NODE_DOWNLOAD=قم بالتنزيل من https://nodejs.org (اختر إصدار LTS)"
set "MSG_NODE_INSTALL_AFTER=ثم ثبته، أغلق هذه النافذة، وشغل البرنامج مرة أخرى."
set "MSG_NODE_OPEN=  فتح صفحة التنزيل الآن"
set "MSG_ALREADY_EXISTS=يوجد تثبيت مسبق في هذا المجلد."
set "MSG_UPDATE=  التحديث إلى أحدث إصدار"
set "MSG_ENV_PRESERVED=ملف .env والإعدادات الخاصة بك محفوظة."
set "MSG_DOWNLOADING=جاري تنزيل المشروع..."
set "MSG_EXTRACTING=جاري الاستخراج..."
set "MSG_FILES_READY=[ok] الملفات في مكانها."
set "MSG_INSTALLING_DEPS=جاري تثبيت التبعيات (قد يستغرق دقيقة)..."
set "MSG_NPM_FAIL=[x] فشل npm install. انظر الرسالة أعلاه."
set "MSG_DEPS_READY=[ok] تم تثبيت التبعيات."
set "MSG_CONFIG_TITLE=تم التثبيت. الآن سنقوم بإعداد المفتاح."
set "MSG_ENV_EXISTS=يوجد ملف .env بالفعل؛ تم حفظ إعداداتك."
set "MSG_CONFIG_ASK=  إعداد مفتاح Google الآن"
set "MSG_CONFIG_LATER=عندما تريد: شغّل configurar.bat ثم iniciar.bat"
set "MSG_NO_CURL=[x] لا يحتوي هذا الويندوز على curl أو tar."
set "MSG_NO_CURL_HINT=إنها تأتي مع ويندوز 10 الإصدار 1803 وما بعده."
set "MSG_NO_CURL_ALT=قم بتحديث الويندوز، أو حمّل المشروع يدويًا من:"
set "MSG_NO_DOWNLOAD=[x] تعذر تنزيل المشروع."
set "MSG_CHECK_INTERNET=تحقق من اتصال الإنترنت."
set "MSG_PROXY_HINT=إذا كنت خلف خادم وكيل، حمّل ملف ZIP يدويًا."
set "MSG_NO_ZIP=[x] تعذر استخراج الملف الذي تم تنزيله."
set "MSG_CHECK_REPO=تحقق من وجود المستودع والفرع:"
set "MSG_NO_COPY=[x] تعذر نقل الملفات إلى هذا المجلد."
set "MSG_NO_COPY_HINT=جرب تشغيل المثبت في مجلد لديك فيه صلاحيات الكتابة،"
set "MSG_NO_COPY_HINT2=مثل مجلد داخل Documents."
set "MSG_PRESS_KEY=اضغط أي مفتاح للمتابعة..."
goto :run

:lang_zh
chcp 65001 >nul 2>&1
set "MSG_INSTALLING=正在安装到:"
set "MSG_NODE_MISSING=[x] 未找到 Node.js。"
set "MSG_NODE_NEED=Babel Tower 需要 Node.js 20 或更新版本。"
set "MSG_NODE_DOWNLOAD=请从 https://nodejs.org 下载（选择 LTS 版本），"
set "MSG_NODE_INSTALL_AFTER=安装后关闭此窗口并重新运行此脚本。"
set "MSG_NODE_OPEN=  立即打开下载页面"
set "MSG_ALREADY_EXISTS=此文件夹中已存在安装。"
set "MSG_UPDATE=  更新到最新版本"
set "MSG_ENV_PRESERVED=您的 .env 文件和设置将被保留。"
set "MSG_DOWNLOADING=正在下载项目..."
set "MSG_EXTRACTING=正在解压..."
set "MSG_FILES_READY=[ok] 文件已就位。"
set "MSG_INSTALLING_DEPS=正在安装依赖（可能需要一分钟）..."
set "MSG_NPM_FAIL=[x] npm install 失败。请查看上方的错误信息。"
set "MSG_DEPS_READY=[ok] 依赖已安装。"
set "MSG_CONFIG_TITLE=已安装。现在让我们配置密钥。"
set "MSG_ENV_EXISTS=已存在 .env；您的设置已保留。"
set "MSG_CONFIG_ASK=  现在配置 Google 密钥"
set "MSG_CONFIG_LATER=需要时：运行 configurar.bat 然后再运行 iniciar.bat"
set "MSG_NO_CURL=[x] 此 Windows 没有 curl 或 tar。"
set "MSG_NO_CURL_HINT=它们随 Windows 10 1803 版本及更高版本提供。"
set "MSG_NO_CURL_ALT=请更新 Windows，或从以下地址手动下载项目："
set "MSG_NO_DOWNLOAD=[x] 无法下载项目。"
set "MSG_CHECK_INTERNET=请检查您的互联网连接。"
set "MSG_PROXY_HINT=如果位于代理或公司防火墙之后，请手动下载 ZIP。"
set "MSG_NO_ZIP=[x] 无法解压下载的文件。"
set "MSG_CHECK_REPO=请检查仓库和分支是否存在："
set "MSG_NO_COPY=[x] 无法将文件移动到此文件夹。"
set "MSG_NO_COPY_HINT=请尝试在具有写权限的文件夹中运行安装程序，"
set "MSG_NO_COPY_HINT2=例如 Documents 内的文件夹。"
set "MSG_PRESS_KEY=按任意键继续..."
goto :run

:lang_de
chcp 65001 >nul 2>&1
set "MSG_INSTALLING=Installieren in:"
set "MSG_NODE_MISSING=[x] Node.js nicht gefunden."
set "MSG_NODE_NEED=Babel Tower benoetigt Node.js 20 oder neuer."
set "MSG_NODE_DOWNLOAD=Lade es von https://nodejs.org herunter (waehle die LTS-Version),"
set "MSG_NODE_INSTALL_AFTER=installiere es, schliesse dieses Fenster und starte das Skript erneut."
set "MSG_NODE_OPEN=  Download-Seite jetzt oeffnen"
set "MSG_ALREADY_EXISTS=In diesem Ordner existiert bereits eine Installation."
set "MSG_UPDATE=  Auf die neueste Version aktualisieren"
set "MSG_ENV_PRESERVED=Deine .env-Datei und Einstellungen bleiben erhalten."
set "MSG_DOWNLOADING=Projekt wird heruntergeladen..."
set "MSG_EXTRACTING=Wird entpackt..."
set "MSG_FILES_READY=[ok] Dateien sind an ihrem Platz."
set "MSG_INSTALLING_DEPS=Abhaengigkeiten werden installiert (dies kann eine Minute dauern)..."
set "MSG_NPM_FAIL=[x] npm install fehlgeschlagen. Siehe Meldung oben."
set "MSG_DEPS_READY=[ok] Abhaengigkeiten installiert."
set "MSG_CONFIG_TITLE=Installiert. Jetzt konfigurieren wir den Schluessel."
set "MSG_ENV_EXISTS=Es existiert bereits eine .env; deine Einstellungen wurden beibehalten."
set "MSG_CONFIG_ASK=  Google-Schluessel jetzt konfigurieren"
set "MSG_CONFIG_LATER=Wenn du moechtest: fuehre configurar.bat und dann iniciar.bat aus"
set "MSG_NO_CURL=[x] Dieses Windows hat weder curl noch tar."
set "MSG_NO_CURL_HINT=Sie sind in Windows 10 Version 1803 und neuer enthalten."
set "MSG_NO_CURL_ALT=Aktualisiere Windows oder lade das Projekt manuell herunter von:"
set "MSG_NO_DOWNLOAD=[x] Projekt konnte nicht heruntergeladen werden."
set "MSG_CHECK_INTERNET=Pruefe deine Internetverbindung."
set "MSG_PROXY_HINT=Wenn du hinter einem Proxy oder Firmen-Firewall bist, lade das ZIP manuell herunter."
set "MSG_NO_ZIP=[x] Die heruntergeladene Datei konnte nicht entpackt werden."
set "MSG_CHECK_REPO=Pruefe, ob Repository und Branch existieren:"
set "MSG_NO_COPY=[x] Dateien konnten nicht in diesen Ordner verschoben werden."
set "MSG_NO_COPY_HINT=Versuche, das Installationsprogramm in einem Ordner mit Schreibrechten auszufuehren,"
set "MSG_NO_COPY_HINT2=wie einem Ordner unter Dokumente."
set "MSG_PRESS_KEY=Druecke eine beliebige Taste, um fortzufahren..."
goto :run

:lang_ru
chcp 65001 >nul 2>&1
set "MSG_INSTALLING=Установка в:"
set "MSG_NODE_MISSING=[x] Node.js не найден."
set "MSG_NODE_NEED=Babel Tower требует Node.js 20 или новее."
set "MSG_NODE_DOWNLOAD=Скачайте с https://nodejs.org (выберите LTS-версию),"
set "MSG_NODE_INSTALL_AFTER=установите, закройте это окно и запустите скрипт снова."
set "MSG_NODE_OPEN=  Открыть страницу загрузки сейчас"
set "MSG_ALREADY_EXISTS=В этой папке уже есть установка."
set "MSG_UPDATE=  Обновить до последней версии"
set "MSG_ENV_PRESERVED=Ваш файл .env и настройки сохранены."
set "MSG_DOWNLOADING=Загрузка проекта..."
set "MSG_EXTRACTING=Распаковка..."
set "MSG_FILES_READY=[ok] Файлы на месте."
set "MSG_INSTALLING_DEPS=Установка зависимостей (может занять минуту)..."
set "MSG_NPM_FAIL=[x] npm install не удался. См. сообщение выше."
set "MSG_DEPS_READY=[ok] Зависимости установлены."
set "MSG_CONFIG_TITLE=Установлено. Теперь настроим ключ."
set "MSG_ENV_EXISTS=Файл .env уже существует; ваши настройки сохранены."
set "MSG_CONFIG_ASK=  Настроить ключ Google сейчас"
set "MSG_CONFIG_LATER=Когда захотите: запустите configurar.bat, а затем iniciar.bat"
set "MSG_NO_CURL=[x] В этом Windows нет curl или tar."
set "MSG_NO_CURL_HINT=Они входят в Windows 10 версии 1803 и новее."
set "MSG_NO_CURL_ALT=Обновите Windows или скачайте проект вручную по адресу:"
set "MSG_NO_DOWNLOAD=[x] Не удалось скачать проект."
set "MSG_CHECK_INTERNET=Проверьте подключение к интернету."
set "MSG_PROXY_HINT=Если вы за прокси или корпоративным файрволом, скачайте ZIP вручную."
set "MSG_NO_ZIP=[x] Не удалось распаковать загруженный файл."
set "MSG_CHECK_REPO=Проверьте, существуют ли репозиторий и ветка:"
set "MSG_NO_COPY=[x] Не удалось переместить файлы в эту папку."
set "MSG_NO_COPY_HINT=Попробуйте запустить установщик в папке, где у вас есть права на запись,"
set "MSG_NO_COPY_HINT2=например, в папке внутри Documents."
set "MSG_PRESS_KEY=Нажмите любую клавишу для продолжения..."
goto :run

REM ============================================================
REM  INICIO DA INSTALACAO
REM ============================================================
:run
cls
echo.
echo   SARTORI BABEL TOWER
echo   Video call with real-time voice translation
echo.
echo   %MSG_INSTALLING% %CD%
echo.

REM ---------- ferramentas do proprio Windows ----------
where curl >nul 2>&1 || goto :semcurl
where tar  >nul 2>&1 || goto :semcurl

REM ---------- Node.js (procura em varios locais) ----------
set "NODE_FOUND=0"

REM 1. Tenta o PATH padrao primeiro
where node >nul 2>&1
if not errorlevel 1 (
    set "NODE_FOUND=1"
    goto :node_ok
)

REM 2. Procura em locais comuns do Windows
if exist "C:\Program Files\nodejs\node.exe" (
    set "PATH=C:\Program Files\nodejs;%PATH%"
    set "NODE_FOUND=1"
    goto :node_ok
)

if exist "C:\Program Files (x86)\nodejs\node.exe" (
    set "PATH=C:\Program Files (x86)\nodejs;%PATH%"
    set "NODE_FOUND=1"
    goto :node_ok
)

if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" (
    set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
    set "NODE_FOUND=1"
    goto :node_ok
)

if exist "%APPDATA%\nvm\current\node.exe" (
    set "PATH=%APPDATA%\nvm\current;%PATH%"
    set "NODE_FOUND=1"
    goto :node_ok
)

REM 3. Se nada funcionou, mostra erro
if "%NODE_FOUND%"=="0" goto :semnode

:node_ok
for /f "tokens=*" %%v in ('node -v') do set "NODEV=%%v"
echo   [ok] Node.js !NODEV!

REM ---------- ja instalado? ----------
if exist "package.json" (
    echo.
    echo   %MSG_ALREADY_EXISTS%
    choice /C SN /M "%MSG_UPDATE%"
    if !errorlevel! equ 2 goto :fim
    echo   %MSG_ENV_PRESERVED%
)

REM ---------- download ----------
echo.
echo   %MSG_DOWNLOADING%
curl -fsSL -o "_babel.zip" "https://github.com/brunnosarttori/sartori-babel-tower/archive/refs/heads/main.zip"
if errorlevel 1 goto :semdownload
if not exist "_babel.zip" goto :semdownload
echo   %MSG_EXTRACTING%
tar -xf "_babel.zip"
if errorlevel 1 goto :semzip

REM ---------- mover para a pasta atual ----------
for /f "delims=" %%d in ('dir /b /ad "*-main" 2^>nul') do set "EXTRAIDO=%%d"
if not defined EXTRAIDO goto :semzip
robocopy "!EXTRAIDO!" "." /E /MOVE /XF ".env" /NFL /NDL /NJH /NJS /NC /NS >nul
if !errorlevel! geq 8 goto :semcopia
rmdir /s /q "!EXTRAIDO!" 2>nul
del /q "_babel.zip" 2>nul
echo   %MSG_FILES_READY%

REM ---------- dependencias ----------
echo.
echo   %MSG_INSTALLING_DEPS%
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 (
    echo   %MSG_NPM_FAIL%
    goto :fim
)
echo   %MSG_DEPS_READY%

REM ---------- configuracao ----------
echo.
echo   ============================================
echo    %MSG_CONFIG_TITLE%
echo   ============================================
echo.
if exist ".env" (
    echo   %MSG_ENV_EXISTS%
    echo   Use: iniciar.bat
    echo.
    goto :fim
)
choice /C SN /M "%MSG_CONFIG_ASK%"
if !errorlevel! equ 1 (
    call configurar.bat
) else (
    echo.
    echo   %MSG_CONFIG_LATER%
    echo.
)
goto :fim

REM ============================================================
:semnode
echo   %MSG_NODE_MISSING%
echo.
echo   %MSG_NODE_NEED%
echo   %MSG_NODE_DOWNLOAD%
echo   %MSG_NODE_INSTALL_AFTER%
echo.
choice /C SN /M "%MSG_NODE_OPEN%"
if !errorlevel! equ 1 start https://nodejs.org
goto :fim

:semcurl
echo   %MSG_NO_CURL%
echo   %MSG_NO_CURL_HINT%
echo   %MSG_NO_CURL_ALT%
echo       https://github.com/brunnosarttori/sartori-babel-tower
goto :fim

:semdownload
echo   %MSG_NO_DOWNLOAD%
echo.
echo   %MSG_CHECK_INTERNET% %MSG_PROXY_HINT%
echo       https://github.com/brunnosarttori/sartori-babel-tower
del /q "_babel.zip" 2>nul
goto :fim

:semzip
echo   %MSG_NO_ZIP%
echo   %MSG_CHECK_REPO%
echo       https://github.com/brunnosarttori/sartori-babel-tower/tree/main
del /q "_babel.zip" 2>nul
goto :fim

:semcopia
echo   %MSG_NO_COPY%
echo   %MSG_NO_COPY_HINT%
echo   %MSG_NO_COPY_HINT2%
goto :fim

:fim
echo.
echo   %MSG_PRESS_KEY%
pause >nul
