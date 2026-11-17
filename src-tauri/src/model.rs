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
    #[serde(default)]
    pub sidebar_collapsed: bool,
    #[serde(default = "enabled")]
    pub collapse_animation: bool,
    #[serde(default = "crate::shortcuts::default_shortcut")]
    pub dock_shortcut: String,
}
fn enabled() -> bool {
    true
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Profile {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub appearance: Option<Appearance>,
    pub id: String,
    pub name: String,
    pub icon: String,
    pub pages: Vec<Page>,
    pub active_page_id: String,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Page {
    #[serde(default, rename = "gridRows")]
    pub grid_rows: Option<u32>,
    pub id: String,
    pub name: String,
    pub buttons: Vec<DeckButton>,
    #[serde(default)]
    pub widgets: Vec<Widget>,
    #[serde(default)]
    pub layout: std::collections::BTreeMap<String, GridRect>,
    #[serde(default)]
    pub locked: Vec<String>,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct GridRect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}
#[derive(Clone, Serialize, Deserialize, Debug, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Lifecycle {
    pub close_behavior: CloseBehavior,
    pub autostart: bool,
    pub start_minimized: bool,
    #[serde(default)]
    pub hide_taskbar: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub motion: Option<Motion>,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Motion {
    pub level: String,
    pub speed: u32,
    pub tab_size: u32,
    pub tab_position: u32,
    pub tab_opacity: u32,
    #[serde(default = "default_duration")]
    pub duration_ms: u32,
    #[serde(default = "default_true")]
    pub animate_restore: bool,
    #[serde(default = "default_true")]
    pub overlays: bool,
}
impl Default for Motion {
    fn default() -> Self {
        Self {
            level: "subtle".into(),
            speed: 100,
            tab_size: 100,
            tab_position: 50,
            tab_opacity: 95,
            duration_ms: 450,
            animate_restore: true,
            overlays: true,
        }
    }
}
fn default_duration() -> u32 {
    450
}
fn default_true() -> bool {
    true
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
    #[serde(default)]
    pub folder_favorites: Vec<String>,
    #[serde(default)]
    pub folder_tabs: Vec<FolderTab>,
    #[serde(default)]
    pub active_folder_tab: Option<String>,
    #[serde(default)]
    pub weather_location: Option<WeatherLocation>,
    #[serde(default)]
    pub controls_hidden: bool,
    #[serde(default)]
    pub folder_view: FolderView,
    #[serde(default)]
    pub surface: Surface,
    pub id: String,
    pub kind: WidgetKind,
    pub placement: Placement,
    pub tasks: Vec<Task>,
    pub source: Option<String>,
    #[serde(default)]
    pub drive: Option<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub drives: Vec<String>,
    #[serde(default)]
    pub media_mode: MediaMode,
    #[serde(default)]
    pub browser: BrowserSettings,
}
#[derive(Clone, Copy, Serialize, Deserialize, Debug, Default, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum FolderView {
    #[default]
    List,
    Icons,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct FolderTab {
    #[serde(default)]
    pub location: Option<FolderLocation>,
    #[serde(default)]
    pub startup: FolderStartup,
    pub id: String,
    pub source: Option<String>,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(tag = "kind", rename_all = "lowercase", deny_unknown_fields)]
pub enum FolderLocation {
    Computer,
    Folder { path: String },
}
#[derive(Clone, Serialize, Deserialize, Debug, Default)]
#[serde(rename_all = "lowercase")]
pub enum FolderStartup {
    #[default]
    Favorite,
    Computer,
    Last,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct WeatherLocation {
    pub name: String,
    pub latitude: f64,
    pub longitude: f64,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct BrowserSettings {
    pub home_url: String,
    pub restore_last: bool,
    pub zoom: f64,
    #[serde(default)]
    pub fill: bool,
    #[serde(default)]
    pub controls_hidden: bool,
    // Sites pinned on the new-tab page (schema 20); frequent sites stay local to each PC.
    // Schema 21 gave every existing browser the default sites once (see upgrade).
    #[serde(default)]
    pub pins: Vec<BrowserPin>,
}
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct BrowserPin {
    pub url: String,
    pub title: String,
}
// Sites every new browser starts with on its new-tab page (the TypeScript copy is
// `defaultPins` in model.ts).
pub const DEFAULT_PINS: [(&str, &str); 12] = [
    ("Google", "https://www.google.com/"),
    ("YouTube", "https://www.youtube.com/"),
    ("WhatsApp", "https://web.whatsapp.com/"),
    ("Instagram", "https://www.instagram.com/"),
    ("Facebook", "https://www.facebook.com/"),
    ("Discord", "https://discord.com/app"),
    ("GitHub", "https://github.com/"),
    ("Gmail", "https://mail.google.com/"),
    ("Google Drive", "https://drive.google.com/"),
    ("Claude", "https://claude.ai/"),
    ("ChatGPT", "https://chatgpt.com/"),
    ("Spotify", "https://open.spotify.com/"),
];
fn pin_host(url: &str) -> String {
    url::Url::parse(url)
        .ok()
        .and_then(|u| u.host_str().map(|h| h.trim_start_matches("www.").to_ascii_lowercase()))
        .unwrap_or_default()
}
pub fn default_pins() -> Vec<BrowserPin> {
    DEFAULT_PINS
        .iter()
        .map(|(title, url)| BrowserPin {
            url: (*url).into(),
            title: (*title).into(),
        })
        .collect()
}
impl Default for BrowserSettings {
    fn default() -> Self {
        Self {
            home_url: "https://www.youtube.com/".into(),
            restore_last: false,
            zoom: 0.8,
            fill: false,
            controls_hidden: false,
            pins: default_pins(),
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
    Folders,
    Games,
    Spacer,
    Lighting,
    Cputemp,
    Gputemp,
    Storage,
    Network,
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
    #[serde(default)]
    pub surface: Surface,
    pub id: String,
    pub name: String,
    pub kind: ActionKind,
    pub target: String,
    pub icon: String,
    pub color: String,
    pub image: Option<String>,
    #[serde(default, rename = "iconSource")]
    pub icon_source: Option<String>,
    #[serde(default)]
    pub application: ApplicationOptions,
}
#[derive(Clone, Serialize, Deserialize, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ApplicationOptions {
    #[serde(default)]
    pub mode: ApplicationMode,
    #[serde(default)]
    pub app_id: Option<String>,
    /// Executable owning the window, distinct from the original launch target.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub window_path: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub arguments: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub working_directory: Option<String>,
}
#[derive(Clone, Serialize, Deserialize, Debug, Default, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ApplicationMode {
    #[default]
    Launch,
    Activate,
    Toggle,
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
    #[serde(default)]
    pub theme: Theme,
    #[serde(default = "default_accent")]
    pub accent: String,
    #[serde(default)]
    pub surface: Surface,
    #[serde(default)]
    pub background_image: Option<String>,
    #[serde(default)]
    pub background_style: BackgroundStyle,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub background_secondary: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub background_highlight: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub background_css: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub shader: Option<ShaderSettings>,
    pub tile_size: u32,
    pub gap: u32,
    #[serde(default = "default_background")]
    pub background: String,
    #[serde(default = "default_glow")]
    pub glow: u32,
    #[serde(default = "default_blur")]
    pub blur: u32,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ShaderSettings {
    pub preset: String,
    pub code: String,
    pub speed: u32,
    pub scale: u32,
    pub quality: u32,
}
fn default_background() -> String {
    "#385bff".into()
}
#[derive(Clone, Serialize, Deserialize, Debug, Default)]
#[serde(rename_all = "lowercase")]
pub enum BackgroundStyle {
    #[default]
    Classic,
    Aurora,
    Flow,
    Halo,
}
fn default_accent() -> String {
    "#258cff".into()
}
#[derive(Clone, Serialize, Deserialize, Debug, Default)]
#[serde(rename_all = "lowercase")]
pub enum Theme {
    #[default]
    Liquid,
    Minimal,
    Neon,
}
#[derive(Clone, Serialize, Deserialize, Debug, Default)]
#[serde(deny_unknown_fields)]
pub struct Surface {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub opacity: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub blur: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub radius: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shadow: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reflection: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub glow: Option<u32>,
}
fn valid_color(value: &str) -> bool {
    value.len() == 7 && value.starts_with('#') && value[1..].chars().all(|c| c.is_ascii_hexdigit())
}
fn validate_surface(s: &Surface) -> Result<(), String> {
    if s.color.as_deref().is_some_and(|c| !valid_color(c))
        || s.opacity.is_some_and(|v| !(10..=95).contains(&v))
        || s.blur.is_some_and(|v| v > 40)
        || s.radius.is_some_and(|v| !(8..=36).contains(&v))
        || [s.shadow, s.reflection, s.glow]
            .into_iter()
            .flatten()
            .any(|v| v > 100)
    {
        return Err("Aparência fora dos limites permitidos.".into());
    }
    Ok(())
}
fn default_glow() -> u32 {
    80
}
fn default_blur() -> u32 {
    32
}

/// Older media cards used 8 x 4 cells. Shrink in place, preserving neighboring positions.
pub fn upgrade(config: &mut Config) {
    for profile in &mut config.profiles {
        for page in &mut profile.pages {
            for (old, combined) in [
                (WidgetKind::Cputemp, WidgetKind::Cpu),
                (WidgetKind::Gputemp, WidgetKind::Gpu),
            ] {
                let mut exists = page.widgets.iter().any(|w| w.kind == combined);
                for i in (0..page.widgets.len()).rev() {
                    if page.widgets[i].kind != old {
                        continue;
                    }
                    if exists {
                        page.layout.remove(&page.widgets[i].id);
                        page.widgets.remove(i);
                    } else {
                        page.widgets[i].kind = combined;
                        page.widgets[i].placement = Placement::Top;
                        exists = true;
                    }
                }
            }
        }
    }
    if config.schema_version < 6 {
        for profile in &mut config.profiles {
            for page in &mut profile.pages {
                for widget in &page.widgets {
                    if widget.kind == WidgetKind::Media {
                        if let Some(rect) = page.layout.get_mut(&widget.id) {
                            if rect.w == 8.0 && rect.h == 4.0 {
                                rect.w = 6.0;
                                rect.h = 3.0;
                            }
                        }
                    }
                }
            }
        }
    }
    // One-time step (schema 21): every existing browser gets the default sites (the pins it
    // already had are kept, after them) and opens on the new-tab page instead of restoring old
    // tabs. Later saves keep whatever the user chooses.
    if config.schema_version < 21 {
        for profile in &mut config.profiles {
            for page in &mut profile.pages {
                for widget in &mut page.widgets {
                    if widget.kind == WidgetKind::Browser {
                        let mut pins = default_pins();
                        for own in std::mem::take(&mut widget.browser.pins) {
                            if !pins.iter().any(|p| pin_host(&p.url) == pin_host(&own.url)) {
                                pins.push(own);
                            }
                        }
                        pins.truncate(24);
                        widget.browser.pins = pins;
                        widget.browser.restore_last = false;
                    }
                }
            }
        }
    }
    if config.schema_version <= 21 {
        config.schema_version = 21;
    }
}

fn label(s: &str, max: usize) -> Result<(), String> {
    if s.trim().is_empty() || s.chars().count() > max || s.chars().any(char::is_control) {
        return Err("Nome vazio, longo demais ou com caracteres inválidos.".into());
    }
    Ok(())
}
/// Block additional duplicates without making existing layouts/backups unreadable.
pub fn validate_widget_additions(previous: Option<&Config>, next: &Config) -> Result<(), String> {
    for profile in &next.profiles {
        for page in &profile.pages {
            let old_page = previous
                .and_then(|c| c.profiles.iter().find(|p| p.id == profile.id))
                .and_then(|p| p.pages.iter().find(|p| p.id == page.id));
            for widget in &page.widgets {
                if matches!(widget.kind, WidgetKind::Cputemp | WidgetKind::Gputemp) {
                    return Err("A temperatura agora faz parte dos widgets CPU e GPU.".into());
                }
                let count = page
                    .widgets
                    .iter()
                    .filter(|w| w.kind == widget.kind)
                    .count();
                let old_count = old_page.map_or(0, |p| {
                    p.widgets.iter().filter(|w| w.kind == widget.kind).count()
                });
                if !matches!(widget.kind, WidgetKind::Spacer | WidgetKind::Folders)
                    && count > old_count.max(1)
                {
                    return Err("Esse widget já foi adicionado nesta página.".into());
                }
            }
        }
    }
    Ok(())
}
fn validate_appearance(appearance: &Appearance) -> Result<(), String> {
    if !(120..=260).contains(&appearance.tile_size) || !(8..=32).contains(&appearance.gap) {
        return Err("Tamanho da grade inválido.".into());
    }
    if appearance.glow > 100
        || appearance.blur > 60
        || appearance.background.len() != 7
        || !appearance.background.starts_with('#')
        || !appearance.background[1..]
            .chars()
            .all(|c| c.is_ascii_hexdigit())
    {
        return Err("Cor, intensidade ou desfoque do fundo inválido.".into());
    }
    if let Some(s) = &appearance.shader {
        if !["aurora", "liquid", "iridescent", "mist", "custom"].contains(&s.preset.as_str())
            || s.code.chars().count() > 6000
            || s.speed > 100
            || !(50..=200).contains(&s.scale)
            || s.quality > 2
        {
            return Err("Shader fora dos limites permitidos.".into());
        }
    }
    validate_surface(&appearance.surface)?;
    if [
        &appearance.background_secondary,
        &appearance.background_highlight,
    ]
    .iter()
    .any(|c| c.as_ref().is_some_and(|v| !valid_color(v)))
        || appearance
            .background_css
            .as_ref()
            .is_some_and(|v| v.chars().count() > 6000)
    {
        return Err("Cores ou CSS do fundo inválidos.".into());
    }
    if !valid_color(&appearance.accent) {
        return Err("Cor principal inválida.".into());
    }
    if let Some(image) = &appearance.background_image {
        use base64::Engine;
        let raw = image
            .strip_prefix("data:image/webp;base64,")
            .or_else(|| image.strip_prefix("data:image/png;base64,"))
            .or_else(|| image.strip_prefix("data:image/jpeg;base64,"));
        if image.len() > 4_000_000
            || raw.is_none()
            || base64::engine::general_purpose::STANDARD
                .decode(raw.unwrap_or(""))
                .is_err()
        {
            return Err("Imagem de fundo inválida ou muito grande.".into());
        }
    }
    Ok(())
}
pub fn validate(config: &Config) -> Result<(), String> {
    crate::shortcuts::parse(&config.dock_shortcut)?;
    if config.schema_version != 21 {
        return Err("Esta configuração pertence a outra versão. Atualize o Deck Studio; seus dados foram preservados.".into());
    }
    if config.profiles.is_empty() || config.profiles.len() > 30 {
        return Err("Use de 1 a 30 perfis.".into());
    }
    if config.monitor.as_ref().is_some_and(|s| s.len() > 256) {
        return Err("Monitor inválido.".into());
    }
    if let Some(m) = &config.lifecycle.motion {
        if !["off", "subtle", "full"].contains(&m.level.as_str())
            || !(50..=200).contains(&m.speed)
            || !(100..=150).contains(&m.tab_size)
            || !(50..=2000).contains(&m.duration_ms)
            || m.tab_position > 100
            || !(40..=100).contains(&m.tab_opacity)
        {
            return Err("Movimento ou lingueta fora dos limites.".into());
        }
    }
    validate_appearance(&config.appearance)?;
    let mut ids = HashSet::new();
    let mut add_id = |id: &str| -> Result<(), String> {
        label(id, 100)?;
        if !ids.insert(id.to_owned()) {
            return Err("Identificador duplicado.".into());
        }
        Ok(())
    };
    for profile in &config.profiles {
        if let Some(appearance) = &profile.appearance {
            validate_appearance(appearance)?;
        }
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
            let item_ids: HashSet<&str> = page
                .buttons
                .iter()
                .map(|b| b.id.as_str())
                .chain(page.widgets.iter().map(|w| w.id.as_str()))
                .collect();
            if page.grid_rows.is_some_and(|v| !(13..=24).contains(&v)) {
                return Err("Altura da grade inválida.".into());
            }
            let mut placed: Vec<&GridRect> = vec![];
            let mut locked = HashSet::new();
            for key in &page.locked {
                if !item_ids.contains(key.as_str()) || !locked.insert(key) {
                    return Err("Bloqueio de elemento desconhecido ou repetido.".into());
                }
            }
            for (id, r) in &page.layout {
                if !item_ids.contains(id.as_str())
                    || ![r.x, r.y, r.w, r.h]
                        .iter()
                        .all(|v| v.is_finite() && *v >= 0.0 && (v * 2.0).fract() == 0.0)
                    || r.w == 0.0
                    || r.h == 0.0
                    || r.w > 48.0
                    || r.h > 80.0
                    || r.x > 48.0 - r.w
                    || r.y > 80.0 - r.h
                {
                    return Err("Posição fora da grade ou bloco desconhecido.".into());
                }
                if page.buttons.iter().any(|b| &b.id == id)
                    && !((r.w == 3.0 && r.h == 3.0) || (r.w == 1.5 && r.h == 1.5))
                {
                    return Err("Os atalhos devem manter o formato quadrado.".into());
                }
                // Widgets may use half-cell sizes (schema 19); the shared check above
                // already requires every coordinate and dimension to be a multiple of 0.5.
                if placed.iter().any(|b| {
                    r.x < b.x + b.w && r.x + r.w > b.x && r.y < b.y + b.h && r.y + r.h > b.y
                }) {
                    return Err("Blocos sobrepostos na grade.".into());
                }
                placed.push(r);
            }
            if page
                .widgets
                .iter()
                .filter(|w| w.kind == WidgetKind::Browser)
                .count()
                > 1
            {
                return Err("Use um navegador por página.".into());
            }
            if page.widgets.len() > 24 {
                return Err("Limite de 24 widgets por página.".into());
            }
            for widget in &page.widgets {
                add_id(&widget.id)?;
                validate_surface(&widget.surface)?;
                if widget.drives.len() > 26
                    || widget
                        .drives
                        .iter()
                        .collect::<std::collections::HashSet<_>>()
                        .len()
                        != widget.drives.len()
                {
                    return Err("Selecione até 26 unidades sem repetições.".into());
                }
                for drive in widget.drive.iter().chain(widget.drives.iter()) {
                    let b = drive.as_bytes();
                    if b.len() != 3 || !b[0].is_ascii_uppercase() || b[1] != b':' || b[2] != b'\\' {
                        return Err("Selecione uma unidade local válida.".into());
                    }
                }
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
                    if widget.browser.pins.len() > 24 {
                        return Err("Use até 24 sites fixados no navegador.".into());
                    }
                    for pin in &widget.browser.pins {
                        crate::browser::validate_url(&pin.url)?;
                        if pin.title.chars().count() > 80 || pin.title.chars().any(char::is_control) {
                            return Err("Nome de site fixado inválido.".into());
                        }
                    }
                }
                if widget.tasks.len() > 100 {
                    return Err("Limite de 100 tarefas por widget.".into());
                }
                if widget.source.as_ref().is_some_and(|s| {
                    s.len()
                        > if widget.kind == WidgetKind::Folders {
                            32760
                        } else {
                            512
                        }
                        || s.chars().any(char::is_control)
                }) {
                    return Err("Origem de mídia inválida.".into());
                }
                if widget.kind == WidgetKind::Folders {
                    if let Some(path) = &widget.source {
                        crate::folders::validate_path(path)?;
                    }
                }
                if widget.folder_favorites.len() > 30 {
                    return Err("Limite de 30 favoritos.".into());
                }
                for path in &widget.folder_favorites {
                    crate::folders::validate_path(path)?;
                }
                if widget.folder_tabs.len() > 3 {
                    return Err("Arquivos permite no máximo três abas.".into());
                }
                let mut tab_ids = std::collections::HashSet::new();
                for tab in &widget.folder_tabs {
                    label(&tab.id, 80)?;
                    if !tab_ids.insert(&tab.id) {
                        return Err("Identificadores de abas repetidos.".into());
                    }
                    if let Some(FolderLocation::Folder { path }) = &tab.location {
                        crate::folders::validate_path(path)?;
                    }
                    if let Some(path) = &tab.source {
                        crate::folders::validate_path(path)?;
                    }
                }
                if widget
                    .active_folder_tab
                    .as_ref()
                    .is_some_and(|id| !tab_ids.contains(id))
                {
                    return Err("Aba de arquivos não encontrada.".into());
                }
                if let Some(location) = &widget.weather_location {
                    label(&location.name, 180)?;
                    if !location.latitude.is_finite()
                        || !location.longitude.is_finite()
                        || !(-90.0..=90.0).contains(&location.latitude)
                        || !(-180.0..=180.0).contains(&location.longitude)
                    {
                        return Err("Localização do clima inválida.".into());
                    }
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
                validate_surface(&button.surface)?;
                if let Some(app_id) = &button.application.app_id {
                    label(app_id, 512)?;
                }
                add_id(&button.id)?;
                label(&button.name, 60)?;
                label(&button.icon, 40)?;
                if button
                    .icon_source
                    .as_ref()
                    .is_some_and(|s| s.len() > 1000 || s.chars().any(char::is_control))
                {
                    return Err("Origem do ícone inválida.".into());
                }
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
        schema_version: 21,
        active_profile_id: "p".into(),
        profiles: vec![Profile {
            appearance: None,
            id: "p".into(),
            name: "Design".into(),
            icon: "palette".into(),
            pages: vec![Page {
                grid_rows: None,
                id: "page".into(),
                name: "Principal".into(),
                buttons: vec![],
                widgets: vec![],
                layout: Default::default(),
                locked: vec![],
            }],
            active_page_id: "page".into(),
        }],
        appearance: Appearance {
            theme: Theme::default(),
            accent: default_accent(),
            surface: Surface::default(),
            background_image: None,
            background_style: BackgroundStyle::default(),
            background_secondary: None,
            background_highlight: None,
            background_css: None,
            shader: None,
            tile_size: 172,
            gap: 16,
            background: default_background(),
            glow: default_glow(),
            blur: default_blur(),
        },
        monitor: None,
        fullscreen: false,
        lifecycle: Lifecycle::default(),
        sidebar_collapsed: false,
        collapse_animation: true,
        dock_shortcut: crate::shortcuts::default_shortcut(),
    }
}
#[cfg(test)]
mod tests {
    #[test]
    fn storage_drive_selection_preserves_legacy_and_roundtrips() {
        let mut value = serde_json::to_value(super::sample()).unwrap();
        value["profiles"][0]["pages"][0]["widgets"] = serde_json::json!([{
            "id":"storage", "kind":"storage", "placement":"bottom", "tasks":[], "drive":"D:\\"
        }]);
        let legacy: super::Config = serde_json::from_value(value.clone()).unwrap();
        super::validate(&legacy).unwrap();
        assert!(legacy.profiles[0].pages[0].widgets[0].drives.is_empty());
        assert!(
            serde_json::to_value(&legacy).unwrap()["profiles"][0]["pages"][0]["widgets"][0]
                .get("drives")
                .is_none()
        );
        value["profiles"][0]["pages"][0]["widgets"][0]["drives"] =
            serde_json::json!(["D:\\", "C:\\"]);
        let selected: super::Config = serde_json::from_value(value.clone()).unwrap();
        super::validate(&selected).unwrap();
        let restored: super::Config =
            serde_json::from_slice(&serde_json::to_vec(&selected).unwrap()).unwrap();
        assert_eq!(
            restored.profiles[0].pages[0].widgets[0].drives,
            vec!["D:\\", "C:\\"]
        );
        for invalid in [
            serde_json::json!(["C:\\", "C:\\"]),
            serde_json::json!(["C:\\Users"]),
        ] {
            value["profiles"][0]["pages"][0]["widgets"][0]["drives"] = invalid;
            assert!(super::validate(&serde_json::from_value(value.clone()).unwrap()).is_err());
        }
    }
    #[test]
    fn shader_and_local_motion_survive_config_roundtrip() {
        let mut value = serde_json::to_value(super::sample()).unwrap();
        value["appearance"]["shader"] =
            serde_json::json!({"preset":"iridescent","code":"","speed":30,"scale":100,"quality":1});
        value["lifecycle"]["motion"] = serde_json::json!({"level":"full","speed":120,"tabSize":130,"tabPosition":80,"tabOpacity":70});
        let config: super::Config = serde_json::from_value(value.clone()).unwrap();
        super::validate(&config).unwrap();
        let restored: super::Config =
            serde_json::from_slice(&serde_json::to_vec(&config).unwrap()).unwrap();
        assert_eq!(restored.appearance.shader.unwrap().preset, "iridescent");
        assert_eq!(restored.lifecycle.motion.unwrap().tab_size, 130);
        value["lifecycle"]["motion"]["speed"] = 0.into();
        assert!(super::validate(&serde_json::from_value(value.clone()).unwrap()).is_err());
        value["lifecycle"].as_object_mut().unwrap().remove("motion");
        value["appearance"]["shader"]["quality"] = 9.into();
        assert!(super::validate(&serde_json::from_value(value).unwrap()).is_err());
    }
    #[test]
    fn background_styles_and_css_roundtrip_with_legacy_defaults() {
        let mut value = serde_json::to_value(super::sample()).unwrap();
        value["appearance"]
            .as_object_mut()
            .unwrap()
            .remove("backgroundStyle");
        let mut config: super::Config = serde_json::from_value(value).unwrap();
        assert!(matches!(
            config.appearance.background_style,
            super::BackgroundStyle::Classic
        ));
        config.appearance.background_style = super::BackgroundStyle::Flow;
        config.appearance.background_secondary = Some("#7534c5".into());
        config.appearance.background_highlight = Some("#ff944a".into());
        config.appearance.background_css = Some("background: conic-gradient(red, blue);".into());
        super::validate(&config).unwrap();
        let restored: super::Config =
            serde_json::from_slice(&serde_json::to_vec(&config).unwrap()).unwrap();
        assert!(matches!(
            restored.appearance.background_style,
            super::BackgroundStyle::Flow
        ));
        assert_eq!(
            restored.appearance.background_css,
            config.appearance.background_css
        );
        config.appearance.background_highlight = Some("url(test)".into());
        assert!(super::validate(&config).is_err());
    }
    #[test]
    fn schema_21_gives_every_browser_the_default_sites_only_once() {
        let mut value = serde_json::to_value(super::sample()).unwrap();
        value["schemaVersion"] = 20.into();
        value["profiles"][0]["pages"][0]["widgets"] = serde_json::json!([
            {"id":"empty", "kind":"browser", "placement":"bottom", "tasks":[],
             "browser":{"homeUrl":"https://www.youtube.com/", "restoreLast":true, "zoom":0.8}},
            {"id":"own", "kind":"browser", "placement":"bottom", "tasks":[],
             "browser":{"homeUrl":"https://www.youtube.com/", "restoreLast":true, "zoom":0.8,
             "pins":[{"url":"https://example.org/","title":"Meu site"}]}}
        ]);
        let mut config: super::Config = serde_json::from_value(value).unwrap();
        super::upgrade(&mut config);
        assert_eq!(config.schema_version, 21);
        let widgets = &config.profiles[0].pages[0].widgets;
        assert_eq!(widgets[0].browser.pins.len(), super::DEFAULT_PINS.len());
        assert!(!widgets[0].browser.restore_last);
        // Pins the user already had are kept, after the defaults.
        assert_eq!(widgets[1].browser.pins.len(), super::DEFAULT_PINS.len() + 1);
        assert_eq!(widgets[1].browser.pins.last().unwrap().title, "Meu site");
        assert!(!widgets[1].browser.restore_last);
        // Once migrated, removing every pin sticks (no second reset).
        config.profiles[0].pages[0].widgets[0].browser.pins.clear();
        super::upgrade(&mut config);
        assert!(config.profiles[0].pages[0].widgets[0].browser.pins.is_empty());
        // New browsers start with the default sites, all valid and distinct.
        let fresh = super::BrowserSettings::default();
        assert_eq!(fresh.pins.len(), super::DEFAULT_PINS.len());
        for pin in &fresh.pins {
            crate::browser::validate_url(&pin.url).unwrap();
        }
        let mut urls: Vec<_> = fresh.pins.iter().map(|p| p.url.clone()).collect();
        urls.sort();
        urls.dedup();
        assert_eq!(urls.len(), fresh.pins.len());
    }
    #[test]
    fn pinned_sites_roundtrip_and_validate() {
        let mut value = serde_json::to_value(super::sample()).unwrap();
        value["profiles"][0]["pages"][0]["widgets"] = serde_json::json!([{
            "id":"browser", "kind":"browser", "placement":"bottom", "tasks":[],
            "browser":{"homeUrl":"https://www.youtube.com/", "restoreLast":true, "zoom":0.8,
            "pins":[{"url":"https://web.whatsapp.com/","title":"WhatsApp"}]}
        }]);
        let config: super::Config = serde_json::from_value(value.clone()).unwrap();
        super::validate(&config).unwrap();
        let again: super::Config =
            serde_json::from_slice(&serde_json::to_vec(&config).unwrap()).unwrap();
        assert_eq!(again.profiles[0].pages[0].widgets[0].browser.pins.len(), 1);
        // An older panel without pins stays valid (the field is optional).
        value["profiles"][0]["pages"][0]["widgets"][0]["browser"]
            .as_object_mut()
            .unwrap()
            .remove("pins");
        let old: super::Config = serde_json::from_value(value).unwrap();
        super::validate(&old).unwrap();
        // Unsafe addresses, long names and too many pins are refused.
        let mut bad = again.clone();
        bad.profiles[0].pages[0].widgets[0].browser.pins[0].url = "file:///C:/Windows/win.ini".into();
        assert!(super::validate(&bad).is_err());
        let mut long = again.clone();
        long.profiles[0].pages[0].widgets[0].browser.pins[0].title = "x".repeat(81);
        assert!(super::validate(&long).is_err());
        let mut many = again;
        let pin = many.profiles[0].pages[0].widgets[0].browser.pins[0].clone();
        many.profiles[0].pages[0].widgets[0].browser.pins = vec![pin; 25];
        assert!(super::validate(&many).is_err());
    }
    #[test]
    fn profile_theme_and_browser_chrome_roundtrip_and_validate() {
        let mut value = serde_json::to_value(super::sample()).unwrap();
        value["profiles"][0]["appearance"] = value["appearance"].clone();
        value["profiles"][0]["appearance"]["glow"] = 43.into();
        value["profiles"][0]["pages"][0]["widgets"] = serde_json::json!([{
            "id":"browser", "kind":"browser", "placement":"bottom", "tasks":[],
            "browser":{"homeUrl":"https://www.youtube.com/", "restoreLast":false,
            "zoom":0.8, "controlsHidden":true}
        }]);
        let config: super::Config = serde_json::from_value(value).unwrap();
        super::validate(&config).unwrap();
        let restored: super::Config =
            serde_json::from_slice(&serde_json::to_vec(&config).unwrap()).unwrap();
        assert_eq!(restored.profiles[0].appearance.as_ref().unwrap().glow, 43);
        assert!(
            restored.profiles[0].pages[0].widgets[0]
                .browser
                .controls_hidden
        );
        let mut invalid = restored;
        invalid.profiles[0]
            .appearance
            .as_mut()
            .unwrap()
            .surface
            .opacity = Some(101);
        assert!(super::validate(&invalid).is_err());
    }
    #[test]
    fn surface_limits_and_unknown_fields_are_rejected() {
        let mut c = super::sample();
        c.appearance.surface.opacity = Some(9);
        assert!(super::validate(&c).is_err());
        c.appearance.surface.opacity = Some(32);
        c.appearance.surface.blur = Some(0);
        assert!(super::validate(&c).is_ok());
        c.appearance.surface.color = Some("url(https://example.com)".into());
        assert!(super::validate(&c).is_err());
        assert!(
            serde_json::from_value::<super::Surface>(serde_json::json!({"css":"color:red"}))
                .is_err()
        );
        let mut value = serde_json::to_value(super::sample()).unwrap();
        value["profiles"][0]["pages"][0]["widgets"] = serde_json::json!([{"id":"cpu","kind":"cpu","placement":"top","tasks":[],"surface":{"blur":41}}]);
        let invalid: super::Config = serde_json::from_value(value).unwrap();
        assert!(super::validate(&invalid).is_err());
    }
    use super::*;
    #[test]
    fn validates_file_tabs_and_weather_location() {
        let mut c = sample();
        let w: Widget = serde_json::from_value(serde_json::json!({
            "id":"files", "kind":"folders", "placement":"bottom", "tasks":[],
            "source":"C:\\Users", "activeFolderTab":"a",
            "folderTabs":[{"id":"a","source":"C:\\Users"},{"id":"b","source":"D:\\"},{"id":"c","source":null}],
            "weatherLocation":{"name":"Curitiba","latitude":-25.4,"longitude":-49.3}
        })).unwrap();
        c.profiles[0].pages[0].widgets.push(w);
        assert!(validate(&c).is_ok());
        let mut bad = c.clone();
        bad.profiles[0].pages[0].widgets[0]
            .folder_tabs
            .push(FolderTab {
                location: None,
                startup: Default::default(),
                id: "d".into(),
                source: None,
            });
        assert!(validate(&bad).is_err());
        let mut bad = c.clone();
        bad.profiles[0].pages[0].widgets[0].active_folder_tab = Some("missing".into());
        assert!(validate(&bad).is_err());
        let mut bad = c.clone();
        bad.profiles[0].pages[0].widgets[0].folder_tabs[1].source = Some("relative/path".into());
        assert!(validate(&bad).is_err());
        c.profiles[0].pages[0].widgets[0]
            .weather_location
            .as_mut()
            .unwrap()
            .latitude = 91.0;
        assert!(validate(&c).is_err());
    }
    #[test]
    fn rejects_new_schema_and_invalid_selection() {
        let mut c = sample();
        c.schema_version = 99;
        assert!(validate(&c).is_err());
        c.schema_version = 21;
        c.active_profile_id = "missing".into();
        assert!(validate(&c).is_err());
    }
    #[test]
    fn rejects_duplicate_ids() {
        let mut c = sample();
        c.profiles.push(c.profiles[0].clone());
        assert!(validate(&c).is_err());
    }
    #[test]
    fn accepts_existing_locks_and_rejects_unknown_or_repeated_keys() {
        let mut c = sample();
        c.profiles[0].pages[0].widgets.push(
            serde_json::from_value(serde_json::json!({
                "id":"b", "kind":"cpu", "placement":"top", "tasks":[]
            }))
            .unwrap(),
        );
        c.profiles[0].pages[0].locked = vec!["b".into()];
        assert!(validate(&c).is_ok());
        c.profiles[0].pages[0].locked.push("b".into());
        assert!(validate(&c).is_err());
        c.profiles[0].pages[0].locked = vec!["missing".into()];
        assert!(validate(&c).is_err());
    }
    #[test]
    fn blocks_added_duplicates_but_preserves_legacy_and_allows_other_pages() {
        let mut old = sample();
        let widget: Widget = serde_json::from_value(serde_json::json!({
            "id": "cpu1", "kind": "cpu", "placement": "top", "tasks": [], "source": null
        }))
        .unwrap();
        old.profiles[0].pages[0].widgets.push(widget.clone());
        let mut next = old.clone();
        let mut duplicate = widget.clone();
        duplicate.id = "cpu2".into();
        next.profiles[0].pages[0].widgets.push(duplicate);
        assert!(validate_widget_additions(Some(&old), &next).is_err());
        assert!(validate_widget_additions(None, &next).is_err());
        assert!(validate_widget_additions(Some(&next), &next).is_ok());
        assert!(validate_widget_additions(Some(&next), &old).is_ok());
        let mut other = old.profiles[0].pages[0].clone();
        other.id = "other".into();
        other.widgets[0].id = "other-cpu".into();
        old.profiles[0].pages.push(other);
        assert!(validate_widget_additions(None, &old).is_ok());
    }
}
