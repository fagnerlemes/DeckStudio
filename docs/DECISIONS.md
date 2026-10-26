# Decisões técnicas — 0.1.0

1. **Manter Tauri 2 + React + TypeScript + Rust.** Combina interface customizável com execução nativa pequena e usa o WebView2 do Windows. Electron carregaria um Chromium próprio; WPF seria uma alternativa válida exclusivamente Windows, mas não oferece ganho suficiente para abandonar a stack solicitada e a direção visual CSS.
2. **JSON com gravação atômica, não banco de dados no MVP.** O conjunto de dados é pequeno e editado por uma única instância. Um esquema versionado torna futuras migrações e backup explícitos. SQLite poderá entrar quando histórico e telemetria realmente exigirem consultas.
3. **Comandos Rust restritos, sem plugin de shell genérico no frontend.** Execução por ID persistido, enum de tipos e validação em profundidade. Argumentos de executáveis são adiados com macros/scripts para evitar um editor de comandos prematuro.
4. **NSIS por usuário.** Entrega `.exe`, atualiza os arquivos de instalação e mantém configurações em Local AppData. Nenhum serviço ou registro de inicialização automática. A chave `identifier` deve permanecer estável nas próximas versões.
5. **Imagem incorporada e limitada.** PNG/JPG/WebP em data URL elimina dependência do caminho original. SVG enviado pelo usuário não é aceito. Imagens grandes devem ser reduzidas antes de importadas.
6. **Arrastar nativo do HTML com alternativa por teclado.** Sem biblioteca extra para uma lista ordenada. `dragDropEnabled: false` no Tauri permite os eventos HTML. Arrastar só no modo Organizar, evitando reorganização acidental ao abrir programas; a busca precisa estar limpa.
7. **Direção visual das referências do usuário.** Azul profundo, transparência, bordas luminosas discretas e ícones coloridos. `design-taste-frontend` foi consultada, respeitando sua exclusão de aplicativos; as restrições de websites não se sobrepõem às referências. `emil-design-eng` orienta foco, estados, movimento reduzido, feedback breve e consistência. Nenhum widget de desempenho ou mídia simulado.
8. **Git independente.** A pasta pai contém junctions para TelaSync. Deck Studio não modifica nem reutiliza o repositório desse aplicativo.

Fontes oficiais consultadas em 26/10/2026:

- [Pré-requisitos Tauri](https://v2.tauri.app/start/prerequisites/)
- [Instalador Windows e WebView2](https://v2.tauri.app/distribute/windows-installer/)
- [API nativa de janelas/monitores](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindow.html)
- [Automação WebView2 com Playwright](https://playwright.dev/docs/webview2)
