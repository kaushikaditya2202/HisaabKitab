@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
title HisaabKitab - Local APK Builder

echo.
echo ===================================================
echo   HisaabKitab - Local Offline APK Builder
echo ===================================================
echo.

REM --- Step 1: Check .env file ---
if not exist "app\.env" (
    echo [ERROR] app\.env not found!
    echo         Please create app\.env and set EXPO_PUBLIC_API_URL before building.
    goto fail
)

findstr /i "EXPO_PUBLIC_API_URL" "app\.env" >nul
if errorlevel 1 (
    echo [ERROR] EXPO_PUBLIC_API_URL not found in app\.env!
    goto fail
)

echo [OK] Using configured API URL from app\.env:
findstr "EXPO_PUBLIC_API_URL" "app\.env"
echo.

REM --- Step 2: Check WSL2 ---
echo [1/6] Checking WSL2 Linux environment...
wsl echo "WSL OK" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] WSL2 is not running. Please start WSL2 or Ubuntu and try again.
    goto fail
)
echo [OK] WSL2 is ready.
echo.

REM --- Step 3: Check Android SDK, licences and NDK (no Android Studio needed) ---
echo [2/6] Checking Android SDK, licences and NDK...
if not exist "wsl-sdk-setup.sh" (
    echo [ERROR] wsl-sdk-setup.sh is missing from %~dp0
    goto fail
)
wsl bash -l /mnt/d/HisaabKitab/wsl-sdk-setup.sh check
if errorlevel 1 (
    echo [ERROR] Android SDK setup failed. Read the message above.
    goto fail
)
echo.

REM --- Step 4: Sync project to WSL filesystem ---
echo [3/6] Syncing project files to WSL2 Linux filesystem...
wsl bash -c "mkdir -p ~/hisaabkitab && cp -r /mnt/d/HisaabKitab/app/* ~/hisaabkitab/ && cp /mnt/d/HisaabKitab/app/.env ~/hisaabkitab/.env"
if errorlevel 1 (
    echo [ERROR] Failed to sync files to WSL2.
    goto fail
)
echo [OK] Files synced to ~/hisaabkitab.
echo.

REM --- Step 5: Install dependencies ---
echo [4/6] Verifying npm dependencies...
wsl bash -l -c "cd ~/hisaabkitab && npm install"
if errorlevel 1 (
    echo [ERROR] npm install failed. Check errors above.
    goto fail
)
echo [OK] Dependencies verified.
echo.

REM --- Step 6: Native prebuild (--clean removes any half-built android folder from a failed run) ---
echo [5/6] Generating native Android configuration...
wsl bash -l -c "cd ~/hisaabkitab && npx expo prebuild --platform android --clean"
if errorlevel 1 (
    echo [ERROR] Expo prebuild failed. Check errors above.
    goto fail
)
wsl bash -l /mnt/d/HisaabKitab/wsl-sdk-setup.sh local-props
if errorlevel 1 (
    echo [ERROR] Could not write android/local.properties.
    goto fail
)
echo [OK] Android project configured.
echo.

REM --- Step 7: Gradle assembleRelease ---
echo [6/6] Compiling APK locally with Gradle (this may take several minutes)...
wsl bash -l -c "cd ~/hisaabkitab/android && ./gradlew assembleRelease"
if errorlevel 1 (
    echo [ERROR] Gradle compilation failed. Check errors above.
    goto fail
)

REM --- Step 8: Copy APK to Windows folder ---
echo.
echo Copying generated APK to D:\HisaabKitab\HisaabKitab.apk...
wsl bash -c "cp ~/hisaabkitab/android/app/build/outputs/apk/release/app-release.apk /mnt/d/HisaabKitab/HisaabKitab.apk"
if errorlevel 1 (
    echo [!] Could not auto-copy app-release.apk. Checking for any APK in build folder...
    wsl bash -c "find ~/hisaabkitab/android/app/build/outputs/apk/ -name '*.apk' | head -1 | xargs -I{} cp {} /mnt/d/HisaabKitab/HisaabKitab.apk"
)

if not exist "D:\HisaabKitab\HisaabKitab.apk" (
    echo [ERROR] Could not find the generated APK.
    goto fail
)

echo.
echo ===================================================
echo   BUILD SUCCESSFUL!
echo.
echo   Your APK is ready at:
echo   D:\HisaabKitab\HisaabKitab.apk
echo.
echo   You can copy this file to your Android phone
echo   and tap to install!
echo ===================================================
goto done

:fail
echo.
echo ===================================================
echo   BUILD FAILED. Please review the errors above.
echo   Tip: if the message mentions NDK or SDK, fix that first;
echo   later Gradle errors are often caused by it.
echo ===================================================

:done
echo.
pause
endlocal
