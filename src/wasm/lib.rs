//! WASM module for devizahitel-copilot
//! Compiles Rust analysis logic to run in browser via WebAssembly

pub mod damage_calculator;
pub mod clause_analyzer;
pub mod exchange_rates;

use wasm_bindgen::prelude::*;

// Initialize panic hook for better error messages in browser console
#[wasm_bindgen(start)]
pub fn init() {
    #[cfg(feature = "console_error_panic_hook")]
    console_error_panic_hook::set_once();
}

/// Get library version
#[wasm_bindgen]
pub fn version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}
