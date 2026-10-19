# RaiOne Vault — Android app

The vault, packaged as an Android app with Tauri 2. It is the same Angular
code as `xrovault.raione.cc`, built with the `mobile` configuration and
**bundled inside the APK** rather than loaded from the web host.

That is the reason to have an app at all. On the website, whoever controls the
hosting controls the JavaScript that handles a seed. In the app, that code
ships signed in the APK, and a change to the web host cannot reach a phone.

The shell registers no commands and grants the page no Tauri capabilities. The
vault does its own proof-of-work (WASM/WebGL) and talks to the node through the
same public endpoints as the website, `api.raione.cc` and `ws.raione.cc`.

## Building

```bash
mobile-app/build-android.sh --apk --target aarch64            # release, unsigned
mobile-app/build-android.sh --apk --target aarch64 --debug    # debug-signed, installs as is
```

The script builds `dist-mobile/` in the `xro-vault-build:node16` image
(Angular 13 needs Node 16), then runs `cargo tauri android build` on the host.
Arguments after the script name go to the Tauri CLI. `SKIP_WEB=1` reuses an
existing `dist-mobile/`.

Needs Rust with the Android targets, `tauri-cli` 2, a JDK (21), and the Android
SDK with platform 36 and NDK 29. `ANDROID_HOME`, `NDK_HOME` and `JAVA_HOME` are
guessed from `~/Android/Sdk` and `javac` if unset.

APKs land in `src-tauri/gen/android/app/build/outputs/apk/`. A release APK is
unsigned and will not install until signed (see `ApplicationTools/desktop`'s
README for the `zipalign` + `apksigner` steps); a debug APK installs directly.

## The `mobile` build configuration

`environment.mobile.ts` sets `mobile: true`, which:

- turns on **hash routing**, as the Electron build does, so every route resolves
  to the one bundled `index.html`;
- turns off the **service worker**. The app's files only change when the APK
  does, and a worker caching them could only serve a stale wallet.

It builds to `dist-mobile/`, so it never overwrites the web build in `dist/`.

## Decisions that are expensive to change later

- **`identifier` is `cc.raione.xro.vault`.** Android treats a different
  application ID as a different app; changing it means users install a second
  app and restore from seed.
- **`useHttpsScheme: true`.** The page is served from `https://tauri.localhost`.
  The origin owns the webview's `localStorage`, which is where the encrypted
  wallet lives, so flipping this later would make every installed wallet look
  empty. HTTPS makes the page unambiguously a secure context, which camera
  access (QR scanning) requires.
- **The signing key.** Whatever key signs the first release must sign every
  update, or the update will not install over it.

## Android-specific changes in `gen/android`

`gen/android` is committed here, unlike the console, because it carries edits:

- `allowBackup="false"` plus `data_extraction_rules.xml`, so the webview storage
  holding the encrypted wallet is neither backed up to the cloud nor copied to a
  new phone. Moving phones means restoring from the seed.
- `CAMERA` permission (camera hardware not required) for QR scanning. wry turns
  the webview's `getUserMedia` request into Android's runtime prompt.
- `MainActivity.kt` pads the content view by the system-bar, display-cutout and
  keyboard insets. Android 15+ forces edge-to-edge on apps targeting SDK 35+,
  and without this the page runs under the status bar (seen on a Galaxy S23).
  `adjustResize` and a `#22222A` `windowBackground` (the vault's top bar, so
  the strip behind the status bar matches it) go with it.

`cargo tauri android init` regenerates this directory and **overwrites these
edits**. If you re-run it, check `git diff` and restore them.

## Not done yet

- **Not run on a device or emulator.** The build machine has no KVM, so there
  is no emulator here. Install the debug APK on a phone to check it.
- **Ledger hardware wallets** will not connect. Android's WebView has no WebUSB
  or WebHID.
- **No Content Security Policy** (`csp: null`). One that pins `connect-src` to
  the two endpoints would stop injected code from sending a seed anywhere else,
  but it has to be tested against every feature that fetches (price, QR, etc.).
- **iOS** is unbuilt; it needs a Mac and an Apple developer account.
