// Downloads and verifies the public channel as version 1.0.0, without installing.
use std::{path::PathBuf, time::Duration};
use tauri_plugin_updater::UpdaterExt;

fn main() {
    const {
        assert!(
            cfg!(debug_assertions),
            "The integration runner is debug-only"
        )
    };
    let directory = PathBuf::from(std::env::args().nth(1).expect("Expected test directory"))
        .canonicalize()
        .unwrap();
    let allowed = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .join("test-results")
        .canonicalize()
        .unwrap();
    assert!(directory.starts_with(allowed));
    let mut context = tauri::generate_context!();
    context.package_info_mut().version = "1.0.0".parse().unwrap();
    context.config_mut().identifier = "com.fagnerlemes.deckstudio.publicchannelprobe".into();
    context.config_mut().app.windows.clear();
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(move |app| {
            let app = app.handle().clone();
            let dir = directory.clone();
            tauri::async_runtime::spawn(async move {
                let result: Result<(), Box<dyn std::error::Error + Send + Sync>> = async {
                    assert_eq!(app.package_info().version.to_string(), "1.0.0");
                    let update = app.updater_builder().timeout(Duration::from_secs(90))
                        .version_comparator(|current, remote| remote.version > current && remote.version.pre.is_empty())
                        .build()?.check().await?.ok_or("No public update found")?;
                    assert_eq!(update.version, "1.0.1");
                    assert_eq!(update.download_url.as_str(), "https://github.com/fagnerlemes/DeckStudio/releases/download/v1.0.1/DeckStudio-1.0.1-x64-setup.exe");
                    let bytes = update.download(|_, _| {}, || {}).await?;
                    update.verify(&bytes)?;
                    std::fs::write(dir.join("verified-public-installer.exe"), &bytes)?;
                    std::fs::write(dir.join("signed-channel-report.json"), serde_json::to_vec_pretty(&serde_json::json!({
                        "passed": true, "currentVersion": "1.0.0", "offeredVersion": update.version,
                        "url": update.download_url.as_str(), "downloadedBytes": bytes.len(),
                        "signatureVerified": true, "installed": false
                    }))?)?;
                    Ok(())
                }.await;
                match result {
                    Ok(()) => app.exit(0),
                    Err(error) => {
                        let _ = std::fs::write(dir.join("error.txt"), error.to_string());
                        app.exit(1);
                    }
                }
            });
            Ok(())
        })
        .run(context).expect("Public channel probe failed");
}
