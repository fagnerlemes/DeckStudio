$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$manifest = Join-Path $root 'tests\fixtures\updater-probe.manifest'
# Cargo examples do not automatically receive Tauri's main-executable manifest.
# Common Controls v6 is required by the native dialog imports in the probe.
cargo rustc --manifest-path (Join-Path $root 'src-tauri\Cargo.toml') --example updater_probe -- -C 'link-arg=/MANIFEST:EMBED' -C "link-arg=/MANIFESTINPUT:$manifest"
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o teste do atualizador.' }
