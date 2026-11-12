/// Returns false only when the optional bridge is absent. Never open a duplicate
/// after a connected bridge times out: it may already have handled the request.
pub fn activate(url: &str) -> Result<bool, String> {
    #[cfg(windows)] {
        use windows::{core::w, Win32::System::Pipes::CallNamedPipeW};
        let message = serde_json::to_vec(&serde_json::json!({"url":url})).map_err(|e|e.to_string())?;
        if message.len()>8000 { return Ok(false); }
        let mut reply=[0u8;8192]; let mut read=0;
        let result=unsafe { CallNamedPipeW(w!("\\\\.\\pipe\\DeckStudio.EdgeBridge"), Some(message.as_ptr().cast()),message.len() as u32,Some(reply.as_mut_ptr().cast()),reply.len() as u32,&mut read,5000) };
        if !result.as_bool() {
            let error=std::io::Error::last_os_error();
            if error.raw_os_error() == Some(2) {return Ok(false);}
            return Err("Não foi possível confirmar a ativação da aba no Edge. Tente novamente.".into());
        }
        let response:serde_json::Value=serde_json::from_slice(&reply[..read as usize]).map_err(|e|e.to_string())?;
        if response["ok"]==true {return Ok(true);}
        return Err(response["error"].as_str().unwrap_or("Falha ao ativar a aba no Edge.").into());
    }
    #[cfg(not(windows))] {let _=url;Ok(false)}
}

