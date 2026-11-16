# Deck Studio — contexto para recomeçar em qualquer chat

> Anexe este arquivo (ou o zip do código) ao iniciar uma conversa nova com o GPT, o Claude ou outra IA. Ele resume o projeto sem precisar ler tudo. **Atualize a seção "Estado atual" a cada entrega concluída.**

## O que é
Deck Studio é um painel (dock) para Windows. Ele transforma um monitor em uma central pessoal de atalhos (aplicativos, arquivos, pastas, sites) e widgets. A interface é em português e feita para mouse e toque. Autor: Fagner Lemes. Identificador do app: `com.fagnerlemes.deckstudio`.

## Estado atual
- **Versão em uso (local): 1.2.6** (15/11/2026), instalada pelo usuário por patches sucessivos (1.2.4, 1.2.5, 1.2.6). **A versão publicada no GitHub continua a 1.2.3** (12/11/2026; release `v1.2.3` publicada em 13/11/2026); da 1.2.4 à 1.2.6 não houve publicação. Instalador completo 1.2.6 assinado em `output/1.2.6-full` e no Drive (`Candidata - DeckStudio-1.2.6`); patches em `Patch - DeckStudio-1.2.4/1.2.5/1.2.6`. Detalhes em `docs/RELEASE-1.2.6.md`. **Esquema de dados 20** (fixados do navegador); uma 1.2.5 ou anterior recusa um painel 20: atualizar os dois PCs da sincronização. Fonte da verdade: `package.json` e `src-tauri/tauri.conf.json`. A 1.2.2 (instalador completo compilado e assinado em 12/11/2026, `output/1.2.2-full`, Drive `Candidata - DeckStudio-1.2.2`) foi publicada como `v1.2.2` e instalada pelo usuário com funcionamento normal.
- **Publicado:** a **1.2.3** é a release Latest (`v1.2.3`, em `fagnerlemes/DeckStudio`) com instalador completo, `.sig`, `latest.json`, `SHA256SUMS.txt` e `TERCEIROS.zip`; hashes dos 5 anexos conferidos contra o pacote local, e o endereço do atualizador (`releases/latest/download/latest.json`) devolve a 1.2.3 com a assinatura correta. O `README.md` e o `CHANGELOG.md` da `main` já descrevem a 1.2.3. A `v1.2.2` e a `v1.1.5` continuam como releases anteriores. Da 1.1.6 à 1.2.1 houve apenas patches locais. O repositório público é **só de distribuição** (`main` com README, CHANGELOG e imagens de `docs/`); o código-fonte não fica lá e a branch temporária `claude/1.2.2` foi apagada. O código vive na pasta local, no Drive (zip) e no histórico git local.
- **O que mudou desde a 1.1.5:** veja `docs/HISTORICO-1.1.5-A-1.2.2.md` (resumo por versão). Destaques: sincronização por pasta (1.1.8 Rev. 3), fundos WebGL, Central de controles com mixer, lingueta discreta e reverter atualização (1.2.0), Modo jogo (1.2.0 Fix 5), Organizar Painel e integração opcional com o Edge (1.2.2).
- **Última entrega: 1.2.6 (patch, 15/11/2026), aprovada pelo usuário ("ficou bom").** Mini navegador com **abas** (uma janela nativa por aba, até 8, abas restauradas ao voltar), **nova aba** com sites **fixados** (guardados no painel, entram no backup e na sincronização) e **mais visitados** (contagem local, fora do backup), ícones baixados do próprio site, abas na linha do título em quadros largos, botão de **tela cheia no painel**, **permissão de microfone e câmera por site** (aviso padrão do WebView2) e **Configurações > Integração com o Edge** (a extensão e o auxiliar vão embutidos no exe e são preparados pelo app). Base única do patch: o exe da 1.2.5 (`81F270B1…`). **Não validado no app real por teste automático:** `scripts/native-tabs.mjs` exige o Deck fechado (instância única). Entregas anteriores desta série: 1.2.4 e 1.2.5 (patches intermediários, ver `docs/RELEASE-1.2.6.md`). Ideias adiadas: importar favoritos do Edge, salvar senhas no Deck, aviso de permissão maior para toque e **manter as abas do navegador ao trocar de perfil/página** (hoje elas fecham e voltam ao estado original; o usuário quer que só o fechamento do Deck ou o desligamento do PC reinicie; detalhes em `docs/MELHORIAS-PENDENTES.md`).
- **Entrega anterior: 1.2.3 Revisão 3 (patch, 14/11/2026), testada pelo usuário e funcionando.** Corrige o mini navegador: o vídeo não para mais quando a mensagem de abertura de um atalho aparece (a janela nativa deixou de ser escondida; só o retângulo da mensagem é recortado). Mesma versão 1.2.3, painel ainda no esquema 19. Única base aceita: o exe da Revisão 2 (`8D8AAE59…`, igual ao do instalador completo 1.2.3). Pacote `output/1.2.3-rev3-patch/DeckStudio-1.2.3-Patch-Rev3-x64.exe`; scripts `build-patch-1.2.3-rev3.ps1` e `test-patch-1.2.3-rev3.ps1`. **Não está no GitHub.** Cópia no Drive em `Patch - DeckStudio-1.2.3-Rev3` (patch, LEIA-ME, NOTAS, SHA256SUMS), além de `output/`. Detalhes: `docs/RELEASE-1.2.3-REV3.md`. Entrega anterior: 1.2.2 Revisão 2 (`docs/RELEASE-1.2.2-REV2.md`).
- **1.2.3 (publicada; o código-fonte fica só local: commit "Deck Studio 1.2.3: grade em meias celulas..." na branch `claude/1.2.2` do git local, nunca enviado ao GitHub).** Grade em meias células para widgets (6 × 3,5), Preencher grade com passo de 0,5 e altura de página de 13/15/18 linhas (seis atalhos 3 × 3 em coluna). **Esquema de dados 19** (uma 1.2.2 recusa um painel 19; atualizar os dois PCs da sincronização). Testes: vitest 92, Rust 94, e o usuário testou no app com dados isolados. **Instalador completo 1.2.3 compilado e assinado em 12/11/2026** (`output/1.2.3-full`, `output/1.2.3-release-assets` = exatamente o que foi enviado ao GitHub, cópia no Drive em `Candidata - DeckStudio-1.2.3`, assinatura conferida contra a chave do app); **foi publicado em 13/11/2026**, mas o instalador em si não foi executado pelo usuário (ele aplicou o patch Rev. 2, que traz o mesmo executável). **Patch Revisão 2** `DeckStudio-1.2.3-Patch-Rev2-x64.exe` (mesma versão 1.2.3; na pasta do Drive) aceita só duas bases exatas: o `deck-studio.exe` do instalador completo 1.2.2 de 12/11/2026 (`02AF55F2…`) e o primeiro build da 1.2.3 que o usuário já aplicou (`A8D01270…`); recusa os 1.2.2 do Codex. O usuário aplicou o primeiro patch e depois a Revisão 2 na instalação real (a Rev. 2 troca o botão de altura por um menu com as três opções; está instalada e funcionando). **Falta:** testar a atualização do outro PC (que estava na 1.1.2, nunca uma release pública) pelo botão "Verificar atualizações" ou pelo instalador da release. Veja `docs/RELEASE-1.2.3.md` e `docs/VALIDATION-1.2.3.md`.
- **Pendências conhecidas:** a extensão do Edge (`edge-extension/`) **funciona** (confirmado pelo usuário em 14/11/2026; a falha antes relatada foi teste incorreto, nada a corrigir); **ideias para depois (14/11/2026, ainda sem plano):** o instalador deixar a extensão do Edge e o auxiliar já registrados, com uma janela guiando a ativação no navegador (padrão do DownloadPilot, provável 1.2.4), e um widget de site para WhatsApp/Discord/Claude web; aplicativos dentro do "Espaço reservado" só anotados; monitor portátil físico e testes de toque/DPI reais dependem de confirmação do usuário; `TERCEIROS.zip` da candidata foi ajustado à mão (inclui `tokio-macros 2.7.2`).
- **Atenção:** o `AGENTS.md` ganhou um bloco "LEIA PRIMEIRO" no topo (14/11/2026), mas o histórico abaixo dele para na 1.2.0; o `README.md` desta pasta tem avisos antigos (1.0.x). Prefira `docs/HISTORICO-1.1.5-A-1.2.2.md` e `docs/RELEASE-1.2.2*.md` para o estado real.

## Stack
Tauri 2 (backend Rust em `src-tauri/`) + React 19 + TypeScript + Vite 7. Testes: vitest (unidade) e Playwright (interface). Instalador: NSIS por usuário.

## Mapa do código
- `src/`: interface. `App.tsx` (estado, perfis, páginas), `model.ts` (tipos), `api.ts` (única fronteira com o IPC), `layout.ts`/`arrangeLayout.ts`/`widgetPlacement.ts` (grade e Organizar), `themes.ts`/`appearance.ts`, `panelSync.ts`, `components/` (editor de botão, widgets, configurações, diálogos).
- `src-tauri/src/`: backend. `model.rs` (esquema persistido), `storage.rs` (gravação atômica), `actions.rs`, `display.rs`/`window_placement.rs` (monitores), `docking.rs`/`tab_reveal.rs` (lingueta), `audio_mixer.rs`/`audio_outputs.rs`/`media.rs`, `sync.rs` (sincronização por pasta), `rollback.rs` (recuperação de atualização), `updates.rs`, `hardware.rs`/`metrics.rs`.
- `docs/`: `ARCHITECTURE.md`, `DECISIONS.md`, `SINCRONIZACAO.md`, `UPDATE-CHANNEL.md`, e um `RELEASE-*` e um `VALIDATION-*` por versão.
- `scripts/`: build e testes de patch/nativos. `packaging/`, `sensor-reader/`, `edge-extension/`, `third-party/`, `tests/`.
- `AGENTS.md`: histórico detalhado de decisões e armadilhas por versão. Leia a parte relevante antes de mexer em comportamento.
- `GLOSSARY.md`: vocabulário do domínio (Perfil, Ambiente, Painel compartilhado, Backup do painel).

## Comandos
```
npm install        # dependências
npm run dev        # Vite em 127.0.0.1 (prévia web, sem recursos nativos)
npm run desktop    # tauri dev (app nativo)
npm run build      # tsc -b && vite build
npm test           # vitest
npm run test:ui    # Playwright
npm run package    # instalador NSIS
```
Requer Node 24, Rust/cargo e dotnet instalados.

## Decisões e regras do projeto
- Dados do usuário ficam em `%LOCALAPPDATA%\com.fagnerlemes.deckstudio`, fora da instalação. O esquema do painel está na versão 20 (desde a 1.2.6; a 19 veio com a 1.2.3), com migração e backups.
- Entregas são **patches delta** sobre bases exatas (hash SHA-256), mais instaladores completos em marcos. As bases ficam em `releases/<versão>/BASE.json` (não incluídas neste zip).
- Nunca instalar sobre o app real do usuário em testes (usar diretório isolado), nem publicar no GitHub sem pedido explícito.
- Testes de áudio só na sessão silenciosa da fixture. Não mover o ponteiro físico nem rodar testes de arraste automaticamente.
- Separar sempre validação automatizada de confirmação manual/física.
- Chaves privadas de assinatura ficam em `maintenance/private`, fora do git, do Drive comum e deste zip.

## Onde ficam as coisas
- **Pasta de trabalho:** `C:\Users\Fagner Lemes\Documents\PROJETOS - CLAUDE\Deck Studio` (git, branch `claude/1.2.2`).
- **GitHub:** `fagnerlemes/DeckStudio` é **público e só de distribuição**: a `main` tem README, CHANGELOG e `docs/images` (já descrevem a 1.2.3) e os instaladores ficam como anexos de release (Latest = `v1.2.3`). O código-fonte **nunca** vai para lá; a branch `claude/1.2.2` existe só no git local. Os históricos são separados. Clone de distribuição: `Documents\PROJETOS - CLAUDE\DeckStudio-publico`.
- **Drive:** `G:\Meu Drive\PROGRAMAS\Deck Studio` guarda instaladores e patches oficiais por versão e, em `Código-fonte atual`, o zip deste código.
- **Origem anterior (não editar):** `C:\Users\Fagner Lemes\Documents\ChatGPT\Eng Reverse\DeckStudio`, usada com o Codex até 10/11/2026. Hoje é só backup, mas guarda a chave de assinatura (`maintenance\private\signing`), o SDK dotnet (`tools`) e as bases antigas de `releases/`. Não apagar. Em 14/11/2026 o Codex fez uma limpeza nela (apagou `node_modules`, `dist`, `src-tauri\target`, `test-results` e 130 arquivos de `output` com cópia idêntica conferida por SHA256 no Drive); os protegidos ficaram intactos. Registro em `Documents\ChatGPT\Eng Reverse\maintenance\deck-output-audit-20261114` (guardar). As cópias `source-*` em `output` ficaram.

## Regras para qualquer IA (Codex, Claude, outras)
- **Uma IA por vez** na pasta de trabalho. Ao começar: `git status` e `git log -3` para ver o que a anterior deixou (no PowerShell desta máquina o Git não está no PATH; veja o `CLAUDE.md`, seção Ambiente).
- Ao terminar uma entrega: commit local, atualizar "Estado atual" acima, rodar `scripts\backup-drive.ps1`. Se algo ficou pela metade, diga isso na mensagem do commit e em "Estado atual". Nunca dar push.
- Idioma: português do Brasil. Não instalar sobre o app real, não publicar e não gerar instalador sem pedido explícito.
- Leitura recomendada, em ordem: este arquivo, `AGENTS.md` (topo e a seção da versão em questão), `CLAUDE.md`, `docs/`.
