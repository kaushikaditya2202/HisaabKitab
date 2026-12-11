#!/bin/bash
# HisaabKitab - Android SDK helper. Runs inside WSL, called by build-apk.bat.
#   wsl-sdk-setup.sh check        -> verify Java + SDK, accept licences, install NDK
#   wsl-sdk-setup.sh local-props  -> write android/local.properties (sdk.dir)

# Must match the NDK version named in the Gradle error. Change it here if Gradle asks for another one.
NDK_VERSION="26.1.10909125"

SDK="${ANDROID_HOME:-$ANDROID_SDK_ROOT}"
if [ -z "$SDK" ]; then
  for d in "$HOME/Android/Sdk" "$HOME/android-sdk" "$HOME/Android" "/opt/android-sdk" "/usr/lib/android-sdk"; do
    if [ -d "$d/cmdline-tools" ]; then SDK="$d"; break; fi
  done
fi

if [ -z "$SDK" ] || [ ! -d "$SDK" ]; then
  echo "[ERROR] Android SDK folder not found."
  echo "        Set ANDROID_HOME in ~/.profile (for example: export ANDROID_HOME=\$HOME/android-sdk)"
  echo "        and install the Android command-line tools into \$ANDROID_HOME/cmdline-tools/latest/"
  exit 1
fi
echo "[info] Android SDK: $SDK"

if [ "$1" = "local-props" ]; then
  echo "sdk.dir=$SDK" > "$HOME/hisaabkitab/android/local.properties"
  echo "[OK] Wrote android/local.properties"
  # React Native 0.76.5 compiles with Kotlin 1.9.24, but the Expo template defaults to 1.9.25.
  # That mismatch breaks :expo-modules-core (Compose compiler error). Pin Kotlin to 1.9.24.
  GP="$HOME/hisaabkitab/android/gradle.properties"
  if ! grep -q "^android.kotlinVersion=" "$GP"; then
    printf '\nandroid.kotlinVersion=1.9.24\n' >> "$GP"
  fi
  echo "[OK] Pinned Kotlin version to 1.9.24 in gradle.properties"
  exit 0
fi

if ! command -v java >/dev/null 2>&1; then
  echo "[ERROR] Java (JDK) not found in WSL. Install a JDK and try again."
  exit 1
fi

SDKMANAGER="$SDK/cmdline-tools/latest/bin/sdkmanager"
if [ ! -x "$SDKMANAGER" ]; then
  echo "[ERROR] sdkmanager not found at: $SDKMANAGER"
  echo "        The command-line tools folder must be named exactly 'latest':"
  echo "        \$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
  exit 1
fi

if [ ! -w "$SDK" ]; then
  echo "[ERROR] You do not have write permission on $SDK"
  echo "        Run this once in Ubuntu, then run the build again:"
  echo "        sudo chown -R \$USER:\$USER $SDK"
  exit 1
fi

if [ -d "$SDK/ndk/$NDK_VERSION" ]; then
  echo "[OK] NDK $NDK_VERSION is already installed."
  exit 0
fi

echo "[info] Accepting Android SDK licences..."
yes | "$SDKMANAGER" --sdk_root="$SDK" --licenses > /dev/null 2>&1

echo "[info] Installing platform-tools and NDK $NDK_VERSION (large download, please wait)..."
"$SDKMANAGER" --sdk_root="$SDK" "platform-tools" "ndk;$NDK_VERSION"
if [ $? -ne 0 ]; then
  echo "[ERROR] sdkmanager could not install the NDK. Read the message above (network, disk space or permissions)."
  exit 1
fi
echo "[OK] NDK $NDK_VERSION installed."
