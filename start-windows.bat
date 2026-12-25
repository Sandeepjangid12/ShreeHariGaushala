@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Pehle Node.js install karo: https://nodejs.org  ^(LTS version^), phir ye file dobara chalao.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Packages install ho rahe hain...
  call npm install
)
if not exist .env (
  > .env echo JWT_SECRET=change-this-to-any-long-random-text-123456789
  >> .env echo ADMIN_EMAIL=admin@gaushala.com
  >> .env echo ADMIN_PASSWORD=Admin@12345
  >> .env echo MONGODB_URI=mongodb://127.0.0.1:27017/shri_hari_gaushala
)
set /p HASDB=MongoDB install hai? (y/n, na ho to n likho - data restart par hat jayega): 
if /i "%HASDB%"=="n" set USE_MEMORY_DB=1
echo.
echo Site: http://localhost:5000
echo Admin login: admin@gaushala.com  /  Admin@12345   (Admin Login button, footer me)
echo.
call npm start
pause
