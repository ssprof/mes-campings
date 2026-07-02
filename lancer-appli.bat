@echo off
cd /d "%~dp0"
echo Demarrage du serveur local pour Mes Campings...
start "" http://localhost:8123/
python -m http.server 8123
