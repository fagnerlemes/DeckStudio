use crate::model::{ActionKind, DeckButton};
use std::path::Path;

pub fn validate_target(button: &DeckButton, exists: bool) -> Result<(), String> {
    if let Some(path) = &button.application.window_path {
        let p = Path::new(path);
        if button.kind != ActionKind::Application
            || !p.is_absolute()
            || path.len() > 32760
            || path.chars().any(char::is_control)
            || path.contains('"')
            || path.starts_with("\\\\.\\")
            || !p.extension().is_some_and(|e| e.eq_ignore_ascii_case("exe"))
        {
            return Err("Executável da janela inválido. Identifique a janela novamente.".into());
        }
    }
    if let Some(args) = &button.application.arguments {
        if args.len() > 32760
            || args.chars().any(char::is_control)
            || button.kind != ActionKind::Application
        {
            return Err("Argumentos do atalho inválidos.".into());
        }
    }
    if let Some(dir) = &button.application.working_directory {
        if button.kind != ActionKind::Application
            || !Path::new(dir).is_absolute()
            || dir.len() > 32760
            || dir.chars().any(char::is_control)
            || dir.contains('"')
            || dir.starts_with("\\\\.\\")
        {
            return Err("Pasta de trabalho do atalho inválida.".into());
        }
        if exists && !Path::new(dir).is_dir() {
            return Err("A pasta de trabalho do atalho não está disponível. Edite o botão.".into());
        }
    }
    let target = &button.target;
    if target.trim().is_empty() || target.len() > 32760 || target.chars().any(char::is_control) {
        return Err("Destino vazio ou inválido.".into());
    }
    if button.kind == ActionKind::Url {
        let parsed = url::Url::parse(target).map_err(|_| "Endereço inválido.")?;
        if !matches!(parsed.scheme(), "http" | "https")
            || parsed.host_str().is_none()
            || !parsed.username().is_empty()
            || parsed.password().is_some()
        {
            return Err("Somente sites http/https sem credenciais são permitidos.".into());
        }
        return Ok(());
    }
    if crate::registered_apps::id(target).is_some() {
        if button.kind != ActionKind::Application
            || button.application.arguments.is_some()
            || button.application.working_directory.is_some()
        {
            return Err("Aplicativos registrados no Windows não aceitam parâmetros ou pasta de trabalho neste botão.".into());
        }
        return if exists {
            crate::registered_apps::check_available(target)
        } else {
            Ok(())
        };
    }
    let path = Path::new(target);
    if !path.is_absolute() || target.starts_with("\\\\.\\") || target.contains('"') {
        return Err("Selecione um caminho absoluto, sem aspas ou argumentos.".into());
    }
    let ext = path
        .extension()
        .and_then(|x| x.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    match button.kind {
        ActionKind::Application if ext != "exe" => return Err("Selecione um aplicativo .exe. Scripts não são suportados nesta versão.".into()),
        ActionKind::File if ["exe", "com", "bat", "cmd", "ps1", "psm1", "psd1", "vbs", "vbe", "js", "jse", "wsf", "wsh", "hta", "lnk", "url", "msi", "msp", "scr", "reg", "cpl", "dll", "appref-ms", "application", "msc"].contains(&ext.as_str()) => return Err("Esse tipo de arquivo pode executar comandos. Para programas, use a ação Aplicativo (.exe).".into()),
        _ => {}
    }
    if exists {
        let metadata = path.metadata().map_err(|_| "Destino não encontrado ou sem permissão de acesso. Edite o botão para escolher outro caminho.")?;
        if button.kind == ActionKind::Folder && !metadata.is_dir() {
            return Err("O destino não é uma pasta.".into());
        }
        if button.kind != ActionKind::Folder && !metadata.is_file() {
            return Err("O destino não é um arquivo.".into());
        }
    }
    Ok(())
}
pub fn execute(button: &DeckButton) -> Result<(), String> {
    validate_target(button, true)?;
    if button.kind == ActionKind::Url && crate::edge_tabs::activate(&button.target)? { return Ok(()); }
    if crate::registered_apps::id(&button.target).is_some() {
        return shell_open(&button.target);
    }
    if button.kind == ActionKind::Application {
        // A window identity is only an activation hint. Windows opens the saved
        // target with its original arguments and working directory, like Open.
        let directory = button
            .application
            .working_directory
            .as_deref()
            .or_else(|| Path::new(&button.target).parent().and_then(Path::to_str));
        shell_open_request(
            &button.target,
            button.application.arguments.as_deref(),
            directory,
        )
    } else {
        shell_open(&button.target)
    }
}
#[cfg(windows)]
pub(crate) fn shell_open(target: &str) -> Result<(), String> {
    shell_open_request(target, None, None)
}
#[cfg(windows)]
fn shell_open_request(
    target: &str,
    arguments: Option<&str>,
    directory: Option<&str>,
) -> Result<(), String> {
    use windows::{
        core::{w, PCWSTR},
        Win32::{
            System::Com::*,
            UI::{Shell::*, WindowsAndMessaging::SW_SHOWNORMAL},
        },
    };
    fn shell_path(value: &str) -> String {
        if let Some(unc) = value.strip_prefix("\\\\?\\UNC\\") {
            format!("\\\\{unc}")
        } else {
            value.strip_prefix("\\\\?\\").unwrap_or(value).to_owned()
        }
    }
    let wide = |value: &str| value.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
    let file = wide(&shell_path(target));
    let args = arguments.map(wide);
    let dir = directory.map(|value| wide(&shell_path(value)));
    // Shell extensions may need STA. NOASYNC keeps activation alive until this
    // short-lived worker finishes; no command interpreter is involved.
    std::thread::spawn(move || unsafe {
        CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE)
            .ok()
            .map_err(|e| format!("Não foi possível preparar a abertura: {e}"))?;
        let mut info = SHELLEXECUTEINFOW {
            cbSize: std::mem::size_of::<SHELLEXECUTEINFOW>() as u32,
            fMask: SEE_MASK_NOASYNC | SEE_MASK_FLAG_NO_UI,
            lpVerb: w!("open"),
            lpFile: PCWSTR(file.as_ptr()),
            lpParameters: args
                .as_ref()
                .map_or(PCWSTR::null(), |value| PCWSTR(value.as_ptr())),
            lpDirectory: dir
                .as_ref()
                .map_or(PCWSTR::null(), |value| PCWSTR(value.as_ptr())),
            nShow: SW_SHOWNORMAL.0,
            ..Default::default()
        };
        let result = ShellExecuteExW(&mut info)
            .map_err(|e| format!("O Windows não conseguiu abrir o destino: {e}"));
        CoUninitialize();
        result
    })
    .join()
    .map_err(|_| "A abertura do aplicativo foi interrompida.".to_owned())?
}
#[cfg(not(windows))]
fn shell_open_request(_: &str, _: Option<&str>, _: Option<&str>) -> Result<(), String> {
    Err("A execução é suportada somente no Windows.".into())
}
#[cfg(not(windows))]
pub(crate) fn shell_open(_: &str) -> Result<(), String> {
    Err("A execução é suportada somente no Windows.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "opens only Windows Calculator; caller must close only the new test process"]
    fn native_registered_calculator_launches_through_windows() {
        assert_eq!(std::env::var("DECK_TEST_CALCULATOR").as_deref(), Ok("1"));
        let b = button(
            "shell:AppsFolder\\Microsoft.WindowsCalculator_8wekyb3d8bbwe!App",
            ActionKind::Application,
        );
        execute(&b).unwrap();
    }
    #[test]
    fn missing_registered_app_reports_unavailable() {
        let b = button(
            "shell:AppsFolder\\DeckStudio.NonexistentFixture_abc!App",
            ActionKind::Application,
        );
        assert!(validate_target(&b, true)
            .unwrap_err()
            .contains("não está disponível"));
    }
    #[test]
    fn registered_app_targets_validate_without_local_executable() {
        let mut b = button(
            "shell:AppsFolder\\Example.App_abc!App",
            ActionKind::Application,
        );
        assert!(validate_target(&b, false).is_ok());
        b.application.arguments = Some("--unexpected".into());
        assert!(validate_target(&b, false).is_err());
        b.application.arguments = None;
        b.kind = ActionKind::File;
        assert!(validate_target(&b, false).is_err());
        b.kind = ActionKind::Application;
        for target in [
            "shell:AppsFolder\\app\\file.exe",
            "shell:AppsFolder\\app --run",
            "shell:ControlPanel",
            "shell:AppsFolder\\",
        ] {
            b.target = target.into();
            assert!(validate_target(&b, false).is_err());
        }
    }
    fn button(target: &str, kind: ActionKind) -> DeckButton {
        DeckButton {
            surface: Default::default(),
            id: "a".into(),
            name: "A".into(),
            kind,
            target: target.into(),
            icon: "globe".into(),
            color: "#ffffff".into(),
            image: None,
            icon_source: None,
            application: Default::default(),
        }
    }
    #[test]
    fn safe_url_schemes_only() {
        for s in [
            "javascript:alert(1)",
            "file:///C:/Windows",
            "https://user:pass@example.org",
            "ms-settings:",
        ] {
            assert!(validate_target(&button(s, ActionKind::Url), false).is_err());
        }
        assert!(validate_target(
            &button("https://example.org/?q=hello&x=1", ActionKind::Url),
            false
        )
        .is_ok());
    }
    #[test]
    fn rejects_controls() {
        assert!(validate_target(&button("https://example.org\n", ActionKind::Url), false).is_err());
    }
    #[cfg(windows)]
    #[test]
    fn scripts_and_relative_paths_rejected() {
        for p in [
            "C:\\a.cmd",
            "C:\\a.ps1",
            "C:\\a.lnk",
            "C:\\a.url",
            "relative.txt",
        ] {
            assert!(validate_target(&button(p, ActionKind::File), false).is_err());
        }
        assert!(validate_target(
            &button("C:\\Windows\\notepad.exe -x", ActionKind::Application),
            false
        )
        .is_err());
    }
    #[test]
    fn missing_file_is_actionable_error() {
        assert!(validate_target(
            &button("C:\\missing-deck-studio-file.txt", ActionKind::File),
            true
        )
        .is_err());
    }
}
