#!/usr/bin/env bash
#
# Build the vault's Android APK: the Angular mobile bundle, then the Tauri app
# around it.
#
# The Angular half runs in the node:16 build image, because Angular 13 fails on
# Node 18+ (ERR_OSSL_EVP_UNSUPPORTED). The Rust/Gradle half runs on the host
# with the cargo CLI -- not npx, which would bake `npm` into the generated
# Gradle task and need a package.json the Android build cannot satisfy.
#
# Everything after the script name goes to `cargo tauri android build`.
#
# Usage:
#   mobile-app/build-android.sh --apk --target aarch64            # release, unsigned
#   mobile-app/build-android.sh --apk --target aarch64 --debug    # debug-signed, installs as is
#   mobile-app/build-android.sh --apk                             # all four ABIs
#   SKIP_WEB=1 mobile-app/build-android.sh --apk ...              # reuse dist-mobile/

set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$HERE")"
IMAGE="${XRO_VAULT_BUILD_IMAGE:-xro-vault-build:node16}"

export PATH="$HOME/.cargo/bin:$PATH"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export NDK_HOME="${NDK_HOME:-$(ls -d "$ANDROID_HOME"/ndk/* 2>/dev/null | sort -V | tail -1)}"
export JAVA_HOME="${JAVA_HOME:-$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")}"

[ -d "$NDK_HOME" ] || { echo "no NDK under $ANDROID_HOME/ndk; set NDK_HOME" >&2; exit 1; }

if [ "${SKIP_WEB:-0}" != 1 ]; then
  docker run --rm -v "$ROOT":/app -w /app --user "$(id -u):$(id -g)" -e HOME=/tmp "$IMAGE" \
    sh -c '[ -d node_modules ] || npm ci --no-audit --no-fund; npm run wallet:build-mobile'
fi

# Fail here rather than ship an APK around a stale or missing bundle.
[ -f "$ROOT/dist-mobile/index.html" ] || { echo "dist-mobile/index.html missing" >&2; exit 1; }
if [ -e "$ROOT/dist-mobile/ngsw-worker.js" ]; then
  echo "dist-mobile has a service worker; that is the web build, not the mobile one" >&2
  exit 1
fi

cd "$HERE"
STAMP="$(mktemp)"; trap 'rm -f "$STAMP"' EXIT
cargo tauri android build "$@"

# Only what this run made; older APKs of other build types sit alongside.
find "$HERE/src-tauri/gen/android/app/build/outputs/apk" -name '*.apk' -newer "$STAMP"
