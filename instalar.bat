@echo off
setlocal EnableDelayedExpansion
title Sartori Babel Tower - instalador
cd /d "%~dp0"

REM ============================================================
REM  Baixa e instala o Sartori Babel Tower nesta pasta.
REM  Coloque este arquivo numa pasta vazia e execute.
REM ============================================================

set "REPO=brunnosarttori/sartori-babel-tower"
set "BRANCH=main"

echo.
echo   SARTORI BABEL TOWER
echo   videochamada com traducao de voz em tempo real
echo.
echo   Instalando em: %CD%
echo.

REM ---------- ferramentas do proprio Windows ----------
where curl >nul 2>&1 || goto :semcurl
where tar  >nul 2>&1 || goto :semcurl

REM ---------- Node.js ----------
where node >nul 2>&1
if errorlevel 1 (
  echo   [x] Node.js nao encontrado.
  echo.
  echo   O Babel Tower precisa do Node.js 20 ou mais novo.
  echo   Baixe em https://nodejs.org ^(escolha a versao LTS^),
  echo   instale, feche esta janela e rode de novo.
  echo.
  choice /C SN /M "   Abrir a pagina de download agora"
  if !errorlevel! equ 1 start https://nodejs.org
  goto :fim
)
for /f "tokens=*" %%v in ('node -v') do set "NODEV=%%v"
echo   [ok] Node.js !NODEV!

REM ---------- ja instalado? ----------
if exist "package.json" (
  echo.
  echo   Ja existe uma instalacao nesta pasta.
  choice /C SN /M "   Atualizar para a versao mais recente"
  if !errorlevel! equ 2 goto :fim
  echo   Seu arquivo .env e suas configuracoes sao preservados.
)

REM ---------- download ----------
echo.
echo   Baixando o projeto...
curl -fsSL -o "_babel.zip" "https://github.com/%REPO%/archive/refs/heads/%BRANCH%.zip"
if errorlevel 1 goto :semdownload
if not exist "_babel.zip" goto :semdownload

echo   Extraindo...
tar -xf "_babel.zip"
if errorlevel 1 goto :semzip

REM ---------- mover para a pasta atual ----------
for /f "delims=" %%d in ('dir /b /ad "*-%BRANCH%" 2^>nul') do set "EXTRAIDO=%%d"
if not defined EXTRAIDO goto :semzip

robocopy "!EXTRAIDO!" "." /E /MOVE /XF ".env" /NFL /NDL /NJH /NJS /NC /NS >nul
if !errorlevel! geq 8 goto :semcopia

rmdir /s /q "!EXTRAIDO!" 2>nul
del /q "_babel.zip" 2>nul
echo   [ok] Arquivos no lugar.

REM ---------- dependencias ----------
echo.
echo   Instalando dependencias ^(pode levar um minuto^)...
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 (
  echo   [x] npm install falhou. Veja a mensagem acima.
  goto :fim
)
echo   [ok] Dependencias instaladas.

REM ---------- configuracao ----------
echo.
echo   ============================================
echo    Instalado. Agora vamos configurar a chave.
echo   ============================================
echo.
if exist ".env" (
  echo   Ja existe um .env; a configuracao foi preservada.
  echo   Para usar: iniciar.bat
  echo.
  goto :fim
)
choice /C SN /M "   Configurar a chave do Google agora"
if !errorlevel! equ 1 (
  call configurar.bat
) else (
  echo.
  echo   Quando quiser: rode configurar.bat e depois iniciar.bat
  echo.
)
goto :fim

REM ============================================================
:semcurl
echo   [x] Este Windows nao tem curl ou tar.
echo   Eles vem no Windows 10 versao 1803 e mais novos.
echo   Atualize o Windows, ou baixe o projeto manualmente em:
echo       https://github.com/%REPO%
goto :fim

:semdownload
echo   [x] Nao consegui baixar o projeto.
echo.
echo   Verifique a conexao com a internet. Se estiver atras de
echo   proxy ou firewall corporativo, baixe o ZIP manualmente em:
echo       https://github.com/%REPO%
del /q "_babel.zip" 2>nul
goto :fim

:semzip
echo   [x] O arquivo baixado nao pode ser extraido.
echo   Confira se o repositorio e a branch existem:
echo       https://github.com/%REPO%/tree/%BRANCH%
del /q "_babel.zip" 2>nul
goto :fim

:semcopia
echo   [x] Nao consegui mover os arquivos para esta pasta.
echo   Tente rodar o instalador numa pasta onde voce tenha permissao
echo   de escrita, como uma pasta dentro de Documentos.
goto :fim

:fim
echo.
pause
