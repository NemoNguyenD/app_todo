#!/bin/sh
# Build bộ cài Windows trên Linux (Rust 1.97 + rust-src, mingw-w64, nsis). Trên Windows: `npx @tauri-apps/cli build`.
set -e
cd "$(dirname "$0")/.."
export PATH=/usr/lib/rust-1.97/bin:$(echo "$PATH" | tr ":" "\n" | grep -v "/.cargo/bin" | paste -sd:) RUSTC_BOOTSTRAP=1  # bỏ rustup khỏi PATH để tauri không đòi cài target
"${TAURI:-tauri}" build --target x86_64-pc-windows-gnu --bundles nsis -- -Zbuild-std=std,panic_abort
