# Deck Studio — contexto para o Claude

Painel/dock para Windows. Stack: **Tauri 2 (Rust, `src-tauri/`) + React 19 + TypeScript + Vite 7**. Versão atual: **1.2.2**.

## Leia primeiro
- `AGENTS.md`: instruções e histórico detalhado de cada versão, herdados do trabalho feito com o Codex/ChatGPT. É a principal fonte de decisões e armadilhas já conhecidas. Leia a seção do estado atual antes de alterar comportamento.
- `GLOSSARY.md`, `README.md` e `docs/` (`RELEASE-*.md`, `VALIDATION-*.md`, `SINCRONIZACAO.md`).

## Comandos
- `npm install`: instala as dependências (`node_modules` não foi copiado).
- `npm run dev`: Vite em 127.0.0.1.
- `npm run desktop`: `tauri dev` (app nativo).
- `npm run build`: `tsc -b && vite build`.
- `npm test`: vitest. `npm run test:ui`: Playwright.
- `npm run package`: instalador NSIS via `tauri build`.

## Onde fica o quê
- `src/`: interface React (ex.: `ShaderBackground.tsx`, `shaders.ts`, `arrangeLayout.ts`, `SyncSettings.tsx`).
- `src-tauri/src/`: backend Rust (`audio_mixer.rs`, `sync.rs`, `rollback.rs`, `tab_reveal.rs`...).
- `scripts/`: build e testes nativos de patch. `packaging/`: empacotamento. `sensor-reader/`, `edge-extension/`, `third-party/`.

## Regras de trabalho (decididas pelo usuário)
- **Esta pasta é o repositório de trabalho do Claude.** Não editar `Documents\ChatGPT\Eng Reverse\DeckStudio` (original do Codex). Ela serve só como referência e backup.
- Não instalar sobre o app real do usuário, não publicar no GitHub e não gerar instalador sem pedido explícito.
- Testes de áudio só na sessão silenciosa da fixture. Não mover o ponteiro físico nem rodar testes de arraste automaticamente (veja `AGENTS.md`).
- Distinguir sempre teste automatizado de confirmação manual/física.
- Idioma: responder em português do Brasil.

## Não copiado do original (existe só na pasta do ChatGPT)
`src-tauri/target` (25 GB, recompilável), `node_modules`, `dist`, `output`, `test-results`, `maintenance`, `tools` (SDK dotnet local) e **`releases/`** (bases `BASE.json` e executáveis de versões anteriores). Os scripts de patch delta (1.1.5–1.2.x) dependem de `releases/`. Copie-o de lá se for gerar um novo patch.

## Ambiente nesta máquina
Node 24, Rust/cargo e dotnet instalados. **Git não está no PATH** (a pasta `.git` foi copiada, mas é preciso instalar o Git for Windows ou apontar o caminho para usar `git`).
