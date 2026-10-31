//! SignalRGB Pro's local API. Never accepts a host, URL or shell command from web content.
use reqwest::{blocking::Client, Method, StatusCode};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    io::Read,
    sync::{Mutex, OnceLock},
    time::Duration,
};

static CONTROL: Mutex<()> = Mutex::new(());
static CLIENT: OnceLock<Result<Client, String>> = OnceLock::new();
const SOLID: &str = "Solid Color.html";

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LightingState {
    enabled: bool,
    brightness: u8,
    effect_id: String,
    effect_name: String,
    color: Option<String>,
}
#[derive(Debug, Serialize)]
pub struct Effect {
    id: String,
    name: String,
}
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ColorChange {
    effect_id: String,
    color: String,
}
#[derive(Clone, Debug, Deserialize)]
#[serde(tag = "kind", content = "value", rename_all = "camelCase")]
pub enum LightingAction {
    Power(bool),
    Brightness(u8),
    Effect(String),
    Color(ColorChange),
}

fn endpoint(segments: &[&str]) -> Result<url::Url, String> {
    let mut url = url::Url::parse("http://127.0.0.1:16038/api/v1/lighting").unwrap();
    for s in segments {
        if s.is_empty()
            || s.len() > 256
            || matches!(*s, "." | "..")
            || s.contains(['/', '\\'])
            || s.chars().any(char::is_control)
        {
            return Err("Identificador de efeito inválido.".into());
        }
    }
    url.path_segments_mut()
        .unwrap()
        .extend(segments.iter().copied());
    Ok(url)
}
fn valid_color(color: &str) -> bool {
    color.len() == 7 && color.starts_with('#') && color[1..].bytes().all(|c| c.is_ascii_hexdigit())
}
fn client() -> Result<&'static Client, String> {
    // Constructed on a worker thread: blocking I/O never runs on the window thread.
    CLIENT
        .get_or_init(|| {
            let _ = rustls::crypto::ring::default_provider().install_default();
            Client::builder()
                .no_proxy()
                .redirect(reqwest::redirect::Policy::none())
                .timeout(Duration::from_secs(4))
                .connect_timeout(Duration::from_secs(2))
                .build()
                .map_err(|_| "Não foi possível iniciar a conexão local.".to_string())
        })
        .as_ref()
        .map_err(Clone::clone)
}
fn request(method: Method, segments: &[&str], body: Option<Value>) -> Result<Value, String> {
    let mut req = client()?.request(method, endpoint(segments)?);
    if let Some(body) = body {
        req = req.json(&body);
    }
    let response = req.send().map_err(|_| {
        "SignalRGB indisponível. Abra o SignalRGB com a API local ativa e tente novamente."
            .to_string()
    })?;
    let status = response.status();
    if status == StatusCode::FORBIDDEN {
        return Err(
            "Entre no SignalRGB com uma assinatura Pro ativa para liberar o controle.".into(),
        );
    }
    if !status.is_success() {
        return Err(format!(
            "O SignalRGB recusou a operação (HTTP {}). Tente atualizar a lista de efeitos.",
            status.as_u16()
        ));
    }
    decode_response(response)
}
fn decode_response(response: reqwest::blocking::Response) -> Result<Value, String> {
    let mut bytes = Vec::new();
    response
        .take(2_000_001)
        .read_to_end(&mut bytes)
        .map_err(|_| "Não foi possível ler a resposta do SignalRGB.")?;
    if bytes.len() > 2_000_000 {
        return Err("A resposta do SignalRGB excedeu o limite permitido.".into());
    }
    let value: Value =
        serde_json::from_slice(&bytes).map_err(|_| "Resposta inválida do SignalRGB.")?;
    if value["status"] == "error"
        || value.get("error").is_some()
        || value["result"]["isError"] == true
        || value["errors"].as_array().is_some_and(|e| !e.is_empty())
    {
        return Err("O SignalRGB não conseguiu concluir a operação.".into());
    }
    Ok(value)
}
fn parse_state(value: &Value) -> Result<LightingState, String> {
    let data = &value["data"];
    let attr = &data["attributes"];
    let bad = || "O SignalRGB retornou um estado de iluminação incompleto.".to_string();
    let brightness = attr["global_brightness"]
        .as_u64()
        .filter(|n| *n <= 100)
        .ok_or_else(bad)?;
    Ok(LightingState {
        enabled: attr["enabled"].as_bool().ok_or_else(bad)?,
        brightness: brightness as u8,
        effect_id: data["id"].as_str().unwrap_or_default().into(),
        effect_name: attr["name"].as_str().unwrap_or("Sem efeito").into(),
        color: None,
    })
}
fn snapshot() -> Result<LightingState, String> {
    let mut state = parse_state(&request(Method::GET, &[], None)?)?;
    if !state.effect_id.is_empty() {
        let info = request(Method::GET, &["effects", &state.effect_id], None)?;
        let param = &info["data"]["attributes"]["parameters"]["color"];
        if param["type"] == "color" {
            state.color = param["value"]
                .as_str()
                .filter(|s| valid_color(s))
                .map(str::to_ascii_lowercase);
        }
    }
    Ok(state)
}
fn effects() -> Result<Vec<Effect>, String> {
    let value = request(Method::GET, &["effects"], None)?;
    let items = value["data"]["items"]
        .as_array()
        .ok_or("Lista de efeitos inválida.")?;
    let mut result: Vec<_> = items
        .iter()
        .filter_map(|item| {
            Some(Effect {
                id: item["id"].as_str()?.to_string(),
                name: item["attributes"]["name"].as_str()?.to_string(),
            })
        })
        .collect();
    result.sort_by_cached_key(|e| e.name.to_lowercase());
    Ok(result)
}
fn set_properties(properties: Value) -> Result<(), String> {
    // SignalRGB 2.5 exposes this native tool on its local MCP server. No LLM,
    // cloud account, arbitrary tool selection or arbitrary host is involved.
    const MCP: &str = "http://127.0.0.1:16037/mcp";
    let failed = || {
        "Não foi possível ajustar a cor. Use uma versão atual do SignalRGB com a integração local ativa.".to_string()
    };
    let response = client()?.post(MCP).header("Accept", "application/json, text/event-stream")
        .json(&json!({"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"DeckStudio","version":"1.0.2"}}}))
        .send().map_err(|_| failed())?;
    if !response.status().is_success() {
        return Err(failed());
    }
    let session = response.headers().get("mcp-session-id").cloned();
    decode_response(response)?;
    let post = |body: Value| {
        let mut req = client()?
            .post(MCP)
            .header("Accept", "application/json, text/event-stream")
            .header("MCP-Protocol-Version", "2025-06-18");
        if let Some(session) = &session {
            req = req.header("Mcp-Session-Id", session);
        }
        req.json(&body).send().map_err(|_| failed())
    };
    let result = (|| {
        post(json!({"jsonrpc":"2.0","method":"notifications/initialized"}))?;
        let response = post(
            json!({"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"effect_setproperties","arguments":properties}}),
        )?;
        if !response.status().is_success() {
            return Err(failed());
        }
        decode_response(response)?;
        Ok(())
    })();
    if let Some(session) = session {
        let _ = client()?
            .delete(MCP)
            .header("Mcp-Session-Id", session)
            .timeout(Duration::from_secs(1))
            .send();
    }
    result
}
fn control(action: LightingAction) -> Result<LightingState, String> {
    let _guard = CONTROL
        .lock()
        .map_err(|_| "O controle de iluminação está indisponível.")?;
    match action.clone() {
        LightingAction::Power(enabled) => {
            request(
                Method::PATCH,
                &["enabled"],
                Some(json!({"enabled":enabled})),
            )?;
        }
        LightingAction::Brightness(n) => {
            if n > 100 {
                return Err("O brilho deve estar entre 0 e 100%.".into());
            }
            request(
                Method::PATCH,
                &["global_brightness"],
                Some(json!({"global_brightness":n})),
            )?;
        }
        LightingAction::Effect(id) => {
            request(Method::POST, &["effects", &id, "apply"], None)?;
        }
        LightingAction::Color(change) => {
            if !valid_color(&change.color) {
                return Err("Escolha uma cor hexadecimal válida.".into());
            }
            let state = snapshot()?;
            if state.effect_id != change.effect_id {
                return Err(
                    "O efeito mudou no SignalRGB. Confira o efeito atual antes de escolher a cor."
                        .into(),
                );
            }
            if state.color.is_none() {
                return Err("Este efeito não oferece uma cor principal. Selecione Cor fixa ou ajuste-o no SignalRGB.".into());
            }
            let mut properties = json!({"color":change.color});
            if state.effect_name.eq_ignore_ascii_case("Visor") {
                properties["randomColors"] = json!(false);
            }
            if state.effect_id == SOLID {
                properties["breathe"] = json!(false);
            }
            set_properties(properties)?;
        }
    }
    for _ in 0..10 {
        std::thread::sleep(Duration::from_millis(200));
        let state = snapshot()?;
        let confirmed = match &action {
            LightingAction::Power(value) => state.enabled == *value,
            LightingAction::Brightness(value) => state.brightness == *value,
            LightingAction::Effect(value) => state.effect_id == *value,
            LightingAction::Color(value) => {
                state.effect_id == value.effect_id
                    && state
                        .color
                        .as_deref()
                        .is_some_and(|color| color.eq_ignore_ascii_case(&value.color))
            }
        };
        if confirmed {
            return Ok(state);
        }
    }
    Err(
        "O SignalRGB não confirmou a alteração. Confira o estado no aplicativo e tente novamente."
            .into(),
    )
}
#[tauri::command]
pub async fn lighting_snapshot() -> Result<LightingState, String> {
    tauri::async_runtime::spawn_blocking(snapshot)
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn lighting_effects() -> Result<Vec<Effect>, String> {
    tauri::async_runtime::spawn_blocking(effects)
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn lighting_control(action: LightingAction) -> Result<LightingState, String> {
    tauri::async_runtime::spawn_blocking(move || control(action))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "changes the real local SignalRGB briefly, then restores it"]
    fn live_signalrgb_round_trip() {
        let original = snapshot().unwrap();
        let solid = request(Method::GET, &["effects", SOLID], None).unwrap();
        let original_color = solid["data"]["attributes"]["parameters"]["color"]["value"]
            .as_str()
            .unwrap()
            .to_string();
        let original_breathe = solid["data"]["attributes"]["parameters"]["breathe"]["value"]
            .as_bool()
            .unwrap();
        let original_info = request(Method::GET, &["effects", &original.effect_id], None).unwrap();
        let original_params = original_info["data"]["attributes"]["parameters"].clone();
        let result = (|| -> Result<(), String> {
            let list = effects()?;
            if !list.iter().any(|e| e.id == SOLID) {
                return Err("Solid Color missing".into());
            }
            let brightness = control(LightingAction::Brightness(70))?;
            if brightness.brightness != 70 {
                return Err("Brightness not confirmed".into());
            }
            let off = control(LightingAction::Power(false))?;
            if off.enabled {
                return Err("Power off not confirmed".into());
            }
            control(LightingAction::Power(true))?;
            control(LightingAction::Effect(SOLID.into()))?;
            let color = control(LightingAction::Color(ColorChange {
                effect_id: SOLID.into(),
                color: "#2684ff".into(),
            }))?;
            if color.color.as_deref() != Some("#2684ff") {
                return Err("Color not confirmed".into());
            }
            control(LightingAction::Effect(original.effect_id.clone()))?;
            if original.effect_name == "Visor" {
                let visor = control(LightingAction::Color(ColorChange {
                    effect_id: original.effect_id.clone(),
                    color: "#23dcea".into(),
                }))?;
                if visor.effect_id != original.effect_id
                    || visor.color.as_deref() != Some("#23dcea")
                {
                    return Err("Visor color not confirmed".into());
                }
                let after = request(Method::GET, &["effects", &original.effect_id], None)?;
                for name in ["bgColor", "speed", "trail", "vertical", "barWidth"] {
                    if after["data"]["attributes"]["parameters"][name] != original_params[name] {
                        return Err(format!("Visor parameter changed: {name}"));
                    }
                }
            }
            println!("Confirmed: effects={}, brightness=70, power off/on, solid color and Visor color without changing animation parameters",list.len());
            Ok(())
        })();
        println!("Round-trip result: {:?}", result);
        control(LightingAction::Effect(SOLID.into())).unwrap();
        set_properties(json!({"color":original_color,"breathe":original_breathe})).unwrap();
        control(LightingAction::Effect(original.effect_id.clone())).unwrap();
        let properties: serde_json::Map<String, Value> = original_params
            .as_object()
            .unwrap()
            .iter()
            .map(|(k, v)| (k.clone(), v["value"].clone()))
            .collect();
        set_properties(Value::Object(properties)).unwrap();
        control(LightingAction::Brightness(original.brightness)).unwrap();
        let restored = control(LightingAction::Power(original.enabled)).unwrap();
        assert_eq!(restored.effect_id, original.effect_id);
        assert_eq!(restored.brightness, original.brightness);
        assert_eq!(restored.enabled, original.enabled);
        println!(
            "Restored: {} / {}% / enabled={}",
            restored.effect_name, restored.brightness, restored.enabled
        );
        result.unwrap();
    }
    #[test]
    fn only_local_encoded_effect_paths() {
        let url = endpoint(&["effects", "Solid Color.html", "apply"]).unwrap();
        assert_eq!(
            url.as_str(),
            "http://127.0.0.1:16038/api/v1/lighting/effects/Solid%20Color.html/apply"
        );
        for id in ["..", "../enabled", "https://evil.test/", "a\\b", "a\n"] {
            assert!(endpoint(&["effects", id]).is_err());
        }
    }
    #[test]
    fn color_values_cannot_inject_parameters() {
        assert!(valid_color("#12ABef"));
        for color in ["red", "#ff00", "#ffffff&speed=9", "#zzzzzz"] {
            assert!(!valid_color(color));
        }
    }
    #[test]
    fn incomplete_state_does_not_pretend_connected() {
        assert!(parse_state(&json!({"data":{"attributes":{"enabled":true}}})).is_err());
        assert!(parse_state(
            &json!({"data":{"attributes":{"enabled":false,"global_brightness":101}}})
        )
        .is_err());
        let state = parse_state(&json!({"data":{"id":"a", "attributes":{"enabled":false,"global_brightness":0,"name":"A"}}})).unwrap();
        assert!(!state.enabled);
        assert_eq!(state.brightness, 0);
    }
}
