//! Stable Windows AppsFolder identities, never versioned WindowsApps executables.
use windows::{
    core::PCWSTR,
    Win32::{System::Com::*, UI::Shell::*},
};

const PREFIX: &str = "shell:AppsFolder\\";
const NAMESPACE: &str = "::{4234d49b-0245-4df3-b780-3893943456e1}\\";

pub fn id(target: &str) -> Option<&str> {
    let value = target.strip_prefix(PREFIX)?;
    (!value.is_empty()
        && value.len() <= 512
        && value
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'_' | b'-' | b'!')))
    .then_some(value)
}

pub fn target_from_parsing_name(name: &str) -> Option<String> {
    let value = name
        .strip_prefix(PREFIX)
        .or_else(|| {
            name.get(..NAMESPACE.len())
                .filter(|prefix| prefix.eq_ignore_ascii_case(NAMESPACE))
                .and_then(|_| name.get(NAMESPACE.len()..))
        })
        .or_else(|| name.contains('!').then_some(name))?;
    let target = format!("{PREFIX}{value}");
    id(&target)?;
    Some(target)
}

pub fn check_available(target: &str) -> Result<(), String> {
    id(target).ok_or("Identidade de aplicativo do Windows inválida.")?;
    let name: Vec<u16> = target.encode_utf16().chain(Some(0)).collect();
    unsafe {
        let com = CoInitializeEx(None, COINIT_MULTITHREADED);
        // An existing STA can also query the Shell. Balance only successful initialization.
        if com.is_err() && com.0 != -2147417850 {
            return Err("Não foi possível consultar os aplicativos do Windows.".into());
        }
        let result = SHCreateItemFromParsingName::<_, _, IShellItem>(PCWSTR(name.as_ptr()), None);
        let available = result.is_ok();
        drop(result);
        if com.is_ok() {
            CoUninitialize();
        }
        if available {
            Ok(())
        } else {
            Err("Este aplicativo do Windows não está disponível neste computador. Instale-o ou edite o botão.".into())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn accepts_only_application_identities_in_appsfolder() {
        assert_eq!(
            target_from_parsing_name(
                "::{4234D49B-0245-4DF3-B780-3893943456E1}\\Example.App_abc!App"
            )
            .as_deref(),
            Some("shell:AppsFolder\\Example.App_abc!App")
        );
        for value in [
            "shell:AppsFolder\\",
            "shell:AppsFolder\\bad/../app",
            "shell:AppsFolder\\app --run",
            "shell:AppsFolder\\app\"",
            "shell:AppsFolder\\app\\file",
            "shell:AppsFolder\\app\n",
            "shell:ControlPanel",
            "C:\\app.exe",
        ] {
            assert!(id(value).is_none(), "{value}");
        }
    }
}
