use crate::model::{ActionKind, DeckButton};
use std::path::Path;

pub fn validate_target(button: &DeckButton, exists: bool) -> Result<(), String> {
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
    if button.kind == ActionKind::Application {
        // Imported .lnk arguments retain Windows quoting, without a command shell.
        let canonical = std::fs::canonicalize(&button.target).map_err(|e| e.to_string())?;
        let mut command = std::process::Command::new(&canonical);
        if let Some(parent) = canonical.parent() {
            command.current_dir(parent);
        }
        if let Some(dir) = &button.application.working_directory {
            command.current_dir(dir);
        }
        #[cfg(windows)]
        if let Some(args) = &button.application.arguments {
            use std::os::windows::process::CommandExt;
            command.raw_arg(args);
        }
        let mut child = command
            .spawn()
            .map_err(|e| format!("Não foi possível abrir o aplicativo: {e}"))?;
        std::thread::spawn(move || {
            let _ = child.wait();
        });
        Ok(())
    } else {
        shell_open(&button.target)
    }
}
#[cfg(windows)]
pub(crate) fn shell_open(target: &str) -> Result<(), String> {
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
    let target: Vec<u16> = target.encode_utf16().chain(Some(0)).collect();
    let verb: Vec<u16> = "open".encode_utf16().chain(Some(0)).collect();
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            target.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        )
    } as isize;
    if result <= 32 {
        Err(format!("O Windows não conseguiu abrir o destino (código {result}). Verifique o aplicativo padrão e as permissões."))
    } else {
        Ok(())
    }
}
#[cfg(not(windows))]
pub(crate) fn shell_open(_: &str) -> Result<(), String> {
    Err("A execução é suportada somente no Windows.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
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
