@echo off
setlocal EnableDelayedExpansion
title Sartori Babel Tower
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
echo   Sartori Babel Tower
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
set "MSG_STARTING=Iniciando Sartori Babel Tower..."
set "MSG_SERVER_UP=Servidor iniciado. Aguarde..."
set "MSG_PRESS_KEY=Pressione qualquer tecla para fechar"
set "MSG_ERROR=[x] Erro ao iniciar o servidor."
set "MSG_CHECK_LOG=Veja o log acima para detalhes."
goto :run

:lang_en
chcp 65001 >nul 2>&1
set "MSG_STARTING=Starting Sartori Babel Tower..."
set "MSG_SERVER_UP=Server started. Please wait..."
set "MSG_PRESS_KEY=Press any key to close"
set "MSG_ERROR=[x] Error starting the server."
set "MSG_CHECK_LOG=See the log above for details."
goto :run

:lang_es
chcp 65001 >nul 2>&1
set "MSG_STARTING=Iniciando Sartori Babel Tower..."
set "MSG_SERVER_UP=Servidor iniciado. Espera..."
set "MSG_PRESS_KEY=Presiona cualquier tecla para cerrar"
set "MSG_ERROR=[x] Error al iniciar el servidor."
set "MSG_CHECK_LOG=Mira el log arriba para detalles."
goto :run

:lang_it
chcp 65001 >nul 2>&1
set "MSG_STARTING=Avvio di Sartori Babel Tower..."
set "MSG_SERVER_UP=Server avviato. Attendere..."
set "MSG_PRESS_KEY=Premi un tasto per chiudere"
set "MSG_ERROR=[x] Errore nell'avvio del server."
set "MSG_CHECK_LOG=Vedi il log sopra per i dettagli."
goto :run

:lang_fr
chcp 65001 >nul 2>&1
set "MSG_STARTING=Démarrage de Sartori Babel Tower..."
set "MSG_SERVER_UP=Serveur démarré. Veuillez patienter..."
set "MSG_PRESS_KEY=Appuyez sur une touche pour fermer"
set "MSG_ERROR=[x] Erreur lors du démarrage du serveur."
set "MSG_CHECK_LOG=Voir le log ci-dessus pour les détails."
goto :run

:lang_ar
chcp 65001 >nul 2>&1
set "MSG_STARTING=جاري بدء Sartori Babel Tower..."
set "MSG_SERVER_UP=تم بدء الخادم. الرجاء الانتظار..."
set "MSG_PRESS_KEY=اضغط أي مفتاح للإغلاق"
set "MSG_ERROR=[x] خطأ في بدء الخادم."
set "MSG_CHECK_LOG=راجع السجل أعلاه للحصول على التفاصيل."
goto :run

:lang_zh
chcp 65001 >nul 2>&1
set "MSG_STARTING=正在启动 Sartori Babel Tower..."
set "MSG_SERVER_UP=服务器已启动。请稍候..."
set "MSG_PRESS_KEY=按任意键关闭"
set "MSG_ERROR=[x] 启动服务器时出错。"
set "MSG_CHECK_LOG=请查看上方的日志以获取详细信息。"
goto :run

:lang_de
chcp 65001 >nul 2>&1
set "MSG_STARTING=Sartori Babel Tower wird gestartet..."
set "MSG_SERVER_UP=Server gestartet. Bitte warten..."
set "MSG_PRESS_KEY=Druecke eine beliebige Taste zum Schliessen"
set "MSG_ERROR=[x] Fehler beim Starten des Servers."
set "MSG_CHECK_LOG=Siehe das Log oben fuer Details."
goto :run

:lang_ru
chcp 65001 >nul 2>&1
set "MSG_STARTING=Запуск Sartori Babel Tower..."
set "MSG_SERVER_UP=Сервер запущен. Подождите..."
set "MSG_PRESS_KEY=Нажмите любую клавишу для закрытия"
set "MSG_ERROR=[x] Ошибка при запуске сервера."
set "MSG_CHECK_LOG=См. журнал выше для получения подробностей."
goto :run

REM ============================================================
REM  INICIALIZACAO
REM ============================================================
:run
cls
echo.
echo   %MSG_STARTING%
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\iniciar.ps1"

if errorlevel 1 (
    echo.
    echo   %MSG_ERROR%
    echo   %MSG_CHECK_LOG%
    echo.
) else (
    echo.
    echo   %MSG_SERVER_UP%
    echo.
)

echo   %MSG_PRESS_KEY%
pause >nul
