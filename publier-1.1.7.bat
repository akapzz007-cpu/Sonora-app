@echo off
chcp 65001 >nul
cd /d F:\sonora\sonora
echo ===== Sonora 1.1.7 : deploiement et installateur ===== > publier-log.txt
echo %date% %time% >> publier-log.txt

echo [1/3] Fermeture de Sonora... >> publier-log.txt
taskkill /F /IM Sonora.exe >nul 2>&1
taskkill /F /IM electron.exe >nul 2>&1

echo [2/3] Deploiement du serveur (relay)... >> publier-log.txt
cd /d F:\sonora\sonora\relay
call npx wrangler deploy >> ..\publier-log.txt 2>&1
echo CODE_DEPLOY=%errorlevel% >> ..\publier-log.txt

echo [3/3] Fabrication de l'installateur... >> ..\publier-log.txt
cd /d F:\sonora\sonora
call npm run dist >> publier-log.txt 2>&1
echo CODE_DIST=%errorlevel% >> publier-log.txt

echo ===== TERMINE ===== >> publier-log.txt
dir /b release >> publier-log.txt 2>&1
