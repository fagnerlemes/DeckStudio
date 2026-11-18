//! Import metadata only. Dropping a shortcut never launches it or modifies it.
use crate::model::{ActionKind, ApplicationMode, DeckButton};
use std::path::Path;
use windows::{
    core::{Interface, PCWSTR},
    Win32::{System::Com::*, UI::Shell::*},
};

#[derive(serde::Serialize)]
pub struct Imported {
    path: String,
    button: Option<DeckButton>,
    error: Option<String>,
}
fn string(buffer: &[u16]) -> String {
    String::from_utf16_lossy(&buffer[..buffer.iter().position(|c| *c == 0).unwrap_or(buffer.len())])
}
fn link(path: &str) -> Result<(String, Option<String>, Option<String>), String> {
    unsafe {
        CoInitializeEx(None, COINIT_MULTITHREADED)
            .ok()
            .map_err(|e| e.to_string())?;
        struct Com;
        impl Drop for Com {
            fn drop(&mut self) {
                unsafe { CoUninitialize() };
            }
        }
        let _com = Com;
        let shell: IShellLinkW =
            CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER).map_err(|e| e.to_string())?;
        let file: IPersistFile = shell.cast().map_err(|e| e.to_string())?;
        let wide: Vec<_> = path.encode_utf16().chain(Some(0)).collect();
        file.Load(PCWSTR(wide.as_ptr()), STGM_READ)
            .map_err(|_| "Não foi possível ler este atalho.")?;
        let mut target = vec![0u16; 32768];
        let mut args = vec![0u16; 32768];
        let mut dir = vec![0u16; 32768];
        // No Resolve(): never opens a search dialog or modifies an advertised link.
        shell
            .GetPath(&mut target, std::ptr::null_mut(), 0)
            .map_err(|e| e.to_string())?;
        shell.GetArguments(&mut args).map_err(|e| e.to_string())?;
        shell
            .GetWorkingDirectory(&mut dir)
            .map_err(|e| e.to_string())?;
        let (target, args, dir) = (string(&target), string(&args), string(&dir));
        if target.is_empty() {
            // Packaged applications have a Shell item ID list instead of a file path.
            let pidl = shell
                .GetIDList()
                .map_err(|_| "Este atalho não informa um destino reconhecido.")?;
            if pidl.is_null() {
                return Err("Este atalho não informa um destino reconhecido.".into());
            }
            let name = SHGetNameFromIDList(pidl, SIGDN_DESKTOPABSOLUTEPARSING);
            CoTaskMemFree(Some(pidl.cast()));
            let name =
                name.map_err(|_| "Não foi possível identificar o aplicativo deste atalho.")?;
            let parsed = name.to_string();
            CoTaskMemFree(Some(name.0.cast()));
            let target = parsed
                .ok()
                .and_then(|name| crate::registered_apps::target_from_parsing_name(&name))
                .ok_or(
                    "Este atalho não aponta para um arquivo ou aplicativo registrado no Windows.",
                )?;
            if !args.is_empty() || !dir.is_empty() {
                return Err(
                    "Este atalho de aplicativo tem parâmetros que precisam de revisão.".into(),
                );
            }
            return Ok((target, None, None));
        }
        Ok((
            target,
            (!args.is_empty()).then_some(args),
            (!dir.is_empty()).then_some(dir),
        ))
    }
}
fn internet_shortcut(path: &Path) -> Result<String, String> {
    let bytes = std::fs::read(path).map_err(|e| e.to_string())?;
    if bytes.len() > 65536 {
        return Err("Atalho de internet muito grande.".into());
    }
    let text = if bytes.starts_with(&[0xff, 0xfe]) {
        String::from_utf16_lossy(
            &bytes[2..]
                .chunks_exact(2)
                .map(|v| u16::from_le_bytes([v[0], v[1]]))
                .collect::<Vec<_>>(),
        )
    } else {
        String::from_utf8_lossy(&bytes).into_owned()
    };
    let mut section = false;
    for line in text.lines() {
        let line = line.trim().trim_start_matches('\u{feff}');
        if line.starts_with('[') {
            section = line.eq_ignore_ascii_case("[InternetShortcut]");
        }
        if section {
            if let Some((key, val)) = line.split_once('=') {
                if key.eq_ignore_ascii_case("URL") {
                    return Ok(val.trim().into());
                }
            }
        }
    }
    Err("Este atalho não contém um endereço de internet.".into())
}
fn import(path: &str) -> Result<DeckButton, String> {
    let source = Path::new(path);
    if !source.is_absolute() || path.chars().any(char::is_control) || path.len() > 32760 {
        return Err("Caminho inválido.".into());
    }
    let meta = source
        .metadata()
        .map_err(|_| "Item não encontrado ou inacessível.")?;
    let ext = source
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let mut target = path.to_string();
    let mut arguments = None;
    let mut working_directory = None;
    if meta.is_file() && ext == "lnk" {
        if meta.len() > 1024 * 1024 {
            return Err("Atalho muito grande.".into());
        }
        (target, arguments, working_directory) = link(path)?;
    } else if meta.is_file() && ext == "url" {
        target = internet_shortcut(source)?;
    }
    let destination = Path::new(&target);
    let kind = if ext == "url" {
        ActionKind::Url
    } else if destination.is_dir() {
        ActionKind::Folder
    } else if crate::registered_apps::id(&target).is_some()
        || destination
            .extension()
            .is_some_and(|e| e.eq_ignore_ascii_case("exe"))
    {
        ActionKind::Application
    } else {
        ActionKind::File
    };
    if kind != ActionKind::Application && (arguments.is_some() || working_directory.is_some()) {
        // Folder links commonly contain a redundant working directory, but args need review.
        if arguments.is_some() {
            return Err("Este atalho tem parâmetros que precisam de revisão. Crie o botão escolhendo seu destino.".into());
        }
        working_directory = None;
    }
    let name = if meta.is_dir() {
        source.file_name()
    } else {
        source.file_stem()
    }
    .and_then(|s| s.to_str())
    .unwrap_or("Novo botão")
    .chars()
    .take(60)
    .collect();
    let icon = match kind {
        ActionKind::Application => "app",
        ActionKind::Folder => "folder",
        ActionKind::Url => "globe",
        _ => "file",
    }
    .into();
    let mut button = DeckButton {
        surface: Default::default(),
        id: "import".into(),
        name,
        kind,
        target,
        icon,
        color: "#4285ff".into(),
        image: None,
        icon_source: None,
        application: crate::model::ApplicationOptions {
            // New shortcuts toggle (open, bring forward or minimise); saved ones keep their mode.
            mode: ApplicationMode::Toggle,
            arguments,
            working_directory,
            ..Default::default()
        },
    };
    crate::actions::validate_target(&button, true)?;
    if let Ok(image) = crate::assets::extract(path) {
        button.image = Some(image);
        button.icon_source = Some("Ícone do atalho no Windows".into());
    }
    Ok(button)
}
#[tauri::command]
pub async fn import_targets(paths: Vec<String>) -> Result<Vec<Imported>, String> {
    if paths.is_empty() || paths.len() > 20 {
        return Err("Arraste de 1 a 20 itens por vez.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        paths
            .into_iter()
            .map(|path| match import(&path) {
                Ok(button) => Imported {
                    path,
                    button: Some(button),
                    error: None,
                },
                Err(error) => Imported {
                    path,
                    button: None,
                    error: Some(error),
                },
            })
            .collect()
    })
    .await
    .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "read-only local Windows shortcut probe; set DECK_TEST_APP_LINK"]
    fn registered_app_shortcut_imports_without_launching() {
        let path = std::env::var("DECK_TEST_APP_LINK").expect("fixture link path");
        let before = std::fs::read(&path).unwrap();
        let button = import(&path).unwrap();
        assert_eq!(button.kind, ActionKind::Application);
        assert!(
            button.target.starts_with("shell:AppsFolder\\"),
            "{}",
            button.target
        );
        assert!(button.image.is_some(), "shortcut icon must survive import");
        assert_eq!(std::fs::read(&path).unwrap(), before);
        let restored: DeckButton =
            serde_json::from_str(&serde_json::to_string(&button).unwrap()).unwrap();
        crate::actions::validate_target(&restored, true).unwrap();
        println!(
            "Imported {}: {} (icon retained, source unchanged)",
            button.name, button.target
        );
    }
    #[test]
    fn plain_folder_and_url_are_classified_without_launching() {
        let dir = tempfile::tempdir().unwrap();
        let folder = import(dir.path().to_str().unwrap()).unwrap();
        assert_eq!(folder.kind, ActionKind::Folder);
        let file = dir.path().join("Website.url");
        std::fs::write(
            &file,
            "[InternetShortcut]\r\nURL=https://example.com/test\r\n",
        )
        .unwrap();
        let site = import(file.to_str().unwrap()).unwrap();
        assert_eq!(site.kind, ActionKind::Url);
        assert_eq!(site.name, "Website");
        std::fs::write(&file, "[InternetShortcut]\nURL=javascript:alert(1)").unwrap();
        assert!(import(file.to_str().unwrap()).is_err());
    }
    #[test]
    fn shell_link_keeps_arguments_and_working_folder() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("Editor.lnk");
        let exe = std::env::var("WINDIR").unwrap() + "\\notepad.exe";
        unsafe {
            CoInitializeEx(None, COINIT_MULTITHREADED).ok().unwrap();
            let shell: IShellLinkW =
                CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER).unwrap();
            let w = |v: &str| v.encode_utf16().chain(Some(0)).collect::<Vec<_>>();
            shell.SetPath(PCWSTR(w(&exe).as_ptr())).unwrap();
            shell
                .SetArguments(PCWSTR(w("\"arquivo com espaços.txt\"").as_ptr()))
                .unwrap();
            shell
                .SetWorkingDirectory(PCWSTR(w(dir.path().to_str().unwrap()).as_ptr()))
                .unwrap();
            let persist: IPersistFile = shell.cast().unwrap();
            persist
                .Save(PCWSTR(w(file.to_str().unwrap()).as_ptr()), true)
                .unwrap();
            drop(persist);
            drop(shell);
            CoUninitialize();
        }
        let b = import(file.to_str().unwrap()).unwrap();
        assert_eq!(b.kind, ActionKind::Application);
        assert_eq!(b.application.mode, ApplicationMode::Toggle);
        assert!(b.application.app_id.is_none());
        assert_eq!(
            b.application.arguments.as_deref(),
            Some("\"arquivo com espaços.txt\"")
        );
        assert_eq!(
            b.application.working_directory.as_deref(),
            dir.path().to_str()
        );
        assert!(file.exists());
    }
}
