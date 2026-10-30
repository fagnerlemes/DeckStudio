// Isolated integration-test runner. Never included in the application installer.
use std::path::PathBuf;
use tauri_plugin_updater::UpdaterExt;

fn main() {
    const {
        assert!(
            cfg!(debug_assertions),
            "The integration runner is debug-only"
        )
    };
    let args: Vec<String> = std::env::args().collect();
    assert_eq!(
        args.len(),
        3,
        "Expected local feed URL and isolated installation path"
    );
    let endpoint = url::Url::parse(&args[1]).unwrap();
    assert_eq!(endpoint.scheme(), "http");
    assert_eq!(endpoint.host_str(), Some("127.0.0.1"));
    let install = PathBuf::from(&args[2]).canonicalize().unwrap();
    let allowed = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .join("test-results")
        .canonicalize()
        .unwrap();
    assert!(install.starts_with(allowed));
    assert!(install.join("deck-studio.exe").is_file());
    let mut context = tauri::generate_context!();
    context.config_mut().identifier = "com.fagnerlemes.deckstudio.updaterprobe".into();
    context.config_mut().app.windows.clear();
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(move |app| {
            let app = app.handle().clone();
            let dir = install.clone();
            tauri::async_runtime::spawn(async move {
                let result = async {
                    let update = app
                        .updater_builder()
                        .endpoints(vec![endpoint])?
                        .version_comparator(|_, remote| {
                            remote.version.to_string() == env!("CARGO_PKG_VERSION")
                        })
                        .restart_after_install(false)
                        .installer_args([
                            "/S".into(),
                            "/NS".into(),
                            format!("/D={}", dir.display()),
                        ])
                        .build()?
                        .check()
                        .await?
                        .expect("No test update");
                    let bytes = update.download(|_, _| {}, || {}).await?;
                    std::fs::write(
                        dir.join("updater-download-verified.txt"),
                        update.version.as_bytes(),
                    )?;
                    update.install(bytes)
                }
                .await;
                if let Err(error) = result {
                    let _ = std::fs::write(dir.join("updater-error.txt"), error.to_string());
                    app.exit(1);
                }
            });
            Ok(())
        })
        .run(context)
        .expect("Updater integration runner failed");
}
