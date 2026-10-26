use serde::{Deserialize, Serialize};
use std::collections::HashSet;

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Config {
    pub schema_version: u32,
    pub active_profile_id: String,
    pub profiles: Vec<Profile>,
    pub appearance: Appearance,
    pub monitor: Option<String>,
    pub fullscreen: bool,
    #[serde(default)]
    pub lifecycle: Lifecycle,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub icon: String,
    pub pages: Vec<Page>,
    pub active_page_id: String,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Page {
    pub id: String,
    pub name: String,
    pub buttons: Vec<DeckButton>,
    #[serde(default)]
    pub widgets: Vec<Widget>,
}
#[derive(Clone, Serialize, Deserialize, Debug, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Lifecycle {
    pub close_behavior: CloseBehavior,
    pub autostart: bool,
    pub start_minimized: bool,
}
#[derive(Clone, Copy, Serialize, Deserialize, Debug, Default, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum CloseBehavior {
    #[default]
    Ask,
    Tray,
    Exit,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Widget {
    pub id: String,
    pub kind: WidgetKind,
    pub placement: Placement,
    pub tasks: Vec<Task>,
    pub source: Option<String>,
    #[serde(default)]
    pub media_mode: MediaMode,
    #[serde(default)]
    pub browser: BrowserSettings,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct BrowserSettings {
    pub home_url: String,
    pub restore_last: bool,
    pub zoom: f64,
}
impl Default for BrowserSettings {
    fn default() -> Self {
        Self {
            home_url: "https://www.youtube.com/".into(),
            restore_last: false,
            zoom: 0.8,
        }
    }
}
#[derive(Clone, Copy, Serialize, Deserialize, Debug, Default, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum MediaMode {
    #[default]
    Native,
    Keys,
}
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum WidgetKind {
    Cpu,
    Gpu,
    Ram,
    Calendar,
    Media,
    Controls,
    Tasks,
    Browser,
}
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Placement {
    Top,
    Bottom,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Task {
    pub id: String,
    pub text: String,
    pub done: bool,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct DeckButton {
    pub id: String,
    pub name: String,
    pub kind: ActionKind,
    pub target: String,
    pub icon: String,
    pub color: String,
    pub image: Option<String>,
}
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ActionKind {
    Application,
    File,
    Folder,
    Url,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Appearance {
    pub tile_size: u32,
    pub gap: u32,
}

fn label(s: &str, max: usize) -> Result<(), String> {
    if s.trim().is_empty() || s.chars().count() > max || s.chars().any(char::is_control) {
        return Err("Nome vazio, longo demais ou com caracteres inválidos.".into());
    }
    Ok(())
}
pub fn validate(config: &Config) -> Result<(), String> {
    if config.schema_version != 3 {
        return Err("Esta configuração pertence a outra versão. Atualize o Deck Studio; seus dados foram preservados.".into());
    }
    if config.profiles.is_empty() || config.profiles.len() > 30 {
        return Err("Use de 1 a 30 perfis.".into());
    }
    if !(120..=260).contains(&config.appearance.tile_size)
        || !(8..=32).contains(&config.appearance.gap)
    {
        return Err("Tamanho da grade inválido.".into());
    }
    if config.monitor.as_ref().is_some_and(|s| s.len() > 256) {
        return Err("Monitor inválido.".into());
    }
    let mut ids = HashSet::new();
    let mut add_id = |id: &str| -> Result<(), String> {
        label(id, 100)?;
        if !ids.insert(id.to_owned()) {
            return Err("Identificador duplicado.".into());
        }
        Ok(())
    };
    for profile in &config.profiles {
        add_id(&profile.id)?;
        label(&profile.name, 60)?;
        label(&profile.icon, 40)?;
        if profile.pages.is_empty() || profile.pages.len() > 20 {
            return Err("Use de 1 a 20 páginas por perfil.".into());
        }
        if !profile.pages.iter().any(|p| p.id == profile.active_page_id) {
            return Err("Página ativa não encontrada.".into());
        }
        for page in &profile.pages {
            add_id(&page.id)?;
            label(&page.name, 60)?;
            if page
                .widgets
                .iter()
                .filter(|w| w.kind == WidgetKind::Browser)
                .count()
                > 1
            {
                return Err("Use um navegador por página.".into());
            }
            if page.widgets.len() > 12 {
                return Err("Limite de 12 widgets por página.".into());
            }
            for widget in &page.widgets {
                add_id(&widget.id)?;
                if widget.kind == WidgetKind::Browser {
                    crate::browser::validate_url(&widget.browser.home_url)?;
                    if !widget.browser.zoom.is_finite()
                        || !(0.5..=1.5).contains(&widget.browser.zoom)
                    {
                        return Err("Zoom do navegador deve ficar entre 50% e 150%.".into());
                    }
                    if widget.placement != Placement::Bottom {
                        return Err("O navegador fica na faixa inferior.".into());
                    }
                }
                if widget.tasks.len() > 100 {
                    return Err("Limite de 100 tarefas por widget.".into());
                }
                if widget
                    .source
                    .as_ref()
                    .is_some_and(|s| s.len() > 512 || s.chars().any(char::is_control))
                {
                    return Err("Origem de mídia inválida.".into());
                }
                for task in &widget.tasks {
                    add_id(&task.id)?;
                    label(&task.text, 240)?;
                }
            }
            if page.buttons.len() > 120 {
                return Err("Limite de 120 botões por página.".into());
            }
            for button in &page.buttons {
                add_id(&button.id)?;
                label(&button.name, 60)?;
                label(&button.icon, 40)?;
                if button.color.len() != 7
                    || !button.color.starts_with('#')
                    || !button.color[1..].chars().all(|c| c.is_ascii_hexdigit())
                {
                    return Err("Cor inválida.".into());
                }
                crate::actions::validate_target(button, false)?;
                if let Some(image) = &button.image {
                    if image.len() > 1_500_000
                        || ![
                            "data:image/png;base64,",
                            "data:image/jpeg;base64,",
                            "data:image/webp;base64,",
                        ]
                        .iter()
                        .any(|p| image.starts_with(p))
                    {
                        return Err("Use uma imagem PNG, JPG ou WebP de até 1 MB.".into());
                    }
                }
            }
        }
    }
    if !config
        .profiles
        .iter()
        .any(|p| p.id == config.active_profile_id)
    {
        return Err("Perfil ativo não encontrado.".into());
    }
    Ok(())
}

#[cfg(test)]
pub fn sample() -> Config {
    Config {
        schema_version: 3,
        active_profile_id: "p".into(),
        profiles: vec![Profile {
            id: "p".into(),
            name: "Design".into(),
            icon: "palette".into(),
            pages: vec![Page {
                id: "page".into(),
                name: "Principal".into(),
                buttons: vec![],
                widgets: vec![],
            }],
            active_page_id: "page".into(),
        }],
        appearance: Appearance {
            tile_size: 172,
            gap: 16,
        },
        monitor: None,
        fullscreen: false,
        lifecycle: Lifecycle::default(),
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_new_schema_and_invalid_selection() {
        let mut c = sample();
        c.schema_version = 99;
        assert!(validate(&c).is_err());
        c.schema_version = 3;
        c.active_profile_id = "missing".into();
        assert!(validate(&c).is_err());
    }
    #[test]
    fn rejects_duplicate_ids() {
        let mut c = sample();
        c.profiles.push(c.profiles[0].clone());
        assert!(validate(&c).is_err());
    }
}
