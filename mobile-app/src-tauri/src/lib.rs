// RaiOne vault app shell, for Android (and iOS, unbuilt).
//
// A window around the vault's own web build (`dist-mobile/`), bundled into the
// app rather than loaded from xrovault.raione.cc. That is the point of the
// app: the code that handles a seed ships signed inside the APK, so a change
// to the web host cannot change what runs on a phone.
//
// It registers no commands and grants the page no capabilities. The vault
// needs nothing native -- it does its own proof-of-work (WASM/WebGL) and talks
// to the node through the same public endpoints as the website.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running the RaiOne vault");
}
