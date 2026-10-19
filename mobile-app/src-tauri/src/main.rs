// Desktop entry point, used only for running the shell locally. Android starts
// the library directly.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    xro_vault_lib::run()
}
