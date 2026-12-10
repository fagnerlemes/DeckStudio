# Deck Studio — contexto para o Claude

Painel/dock para Windows. Stack: **Tauri 2 (Rust, `src-tauri/`) + React 19 + TypeScript + Vite 7**. Versão publicada no GitHub: **1.2.9** (18/11/2026, release `v1.2.9`, Latest; exe = 1.2.9 Revisão 3). Em uso local: 1.2.10 (não publicada), com o patch 1.2.11 entregue (esquema de dados 21). O código está commitado só no git local (branch `claude/1.2.2`, commit "Deck Studio 1.2.3: grade em meias celulas..."). **Nunca publique essa branch**: o `origin` deste repositório aponta para o repositório público de distribuição.

## Revezamento com o Codex
Esta pasta também é usada pelo Codex (GPT), **nunca ao mesmo tempo**. Ao começar, rode `git status`/`git log -3` para ver o que ele deixou. Regras comuns e estado atual: `CONTEXTO.md`. Textos prontos para o Codex: `docs/PROMPT-CODEX.md`.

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
`node_modules`, `dist`, `maintenance`, `tools` (SDK dotnet local) e as bases antigas de `releases/` (1.1.5 a 1.2.2 do Codex). Aqui só existem `releases/1.2.2-installer`, `1.2.3` e `1.2.3-rev2`, com os executáveis fora do git. Os scripts de patch antigos (1.1.5–1.2.2) dependem das bases do Codex, na pasta do ChatGPT; os da 1.2.3 não.

## Skills do projeto (`.claude/skills/`)
Copiadas de `G:\Meu Drive\GPT - CODEX\SKILLS` (a origem continua lá; atualize a cópia se a original mudar):
- `emil-design-eng`: use ao criar ou revisar componentes, estados, acessibilidade, movimento e acabamento da interface do app.
- `design-taste-frontend`: direção de arte de **páginas públicas** (site, README visual, apresentações). Não se aplica a dashboards nem às telas do app; para o app use `emil-design-eng`.
- `reverse-engineer-anything`: só para analisar binários, pacotes e comportamento em execução (ex.: inspecionar instaladores). Código-fonte comum usa as ferramentas normais.
- Identidade do produto, instruções do usuário e acessibilidade prevalecem sobre qualquer skill. Informe brevemente qual skill usou.

## Instalador completo (sem patch)
- `npm run package` gera o NSIS em `src-tauri/target/release/bundle/nsis/`. Exige `TAURI_SIGNING_PRIVATE_KEY` apontando para `Documents\ChatGPT\Eng Reverse\DeckStudio\maintenance\private\signing\deck-studio.key` (nunca copiar a chave) e `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` vazio. Backup da chave (pedido do usuário em 25/11/2026, sem senha): `G:\Meu Drive\PROGRAMAS\Deck Studio\Chave de assinatura (PRIVADO)`. Não faça outras cópias nem leia o conteúdo.
- Depois rode `node scripts/prepare-full-release.mjs [--notes "..."]`: confere a assinatura contra a chave pública do app e monta `output/<versão>-full/` (instalador renomeado, `.sig`, `latest.json`, `SHA256SUMS.txt`). Não publica nem instala nada.
- Para o atualizador do app oferecer a versão, o GitHub precisa ter a release `v<versão>` com esses arquivos; só o patch não basta.

## Publicar uma release (procedimento que funcionou em 13/11/2026)
- Monte `output/<versão>-release-assets/` só com os 5 arquivos da release (instalador, `.sig`, `latest.json`, `TERCEIROS.zip` e um `SHA256SUMS.txt` que liste só eles, sem o patch).
- O conector do GitHub **não** cria release. Use o **Microsoft Edge** do usuário (ferramentas `claude-in-chrome`, conectadas ao Edge; o usuário pediu "Edge sempre" em 18/11/2026; se o GitHub estiver sem login, peça que ele entre na aba aberta): abra `https://github.com/fagnerlemes/DeckStudio/releases/new?tag=v<versão>`, preencha título e notas e anexe os arquivos pequenos com `file_upload`. **O limite é 10 MB por chamada**, então o instalador (15 MB) o usuário arrasta sozinho (use `reveal_path` para abrir a pasta). Só publique depois de ver os 5 arquivos listados e com a autorização do usuário.
- Depois confira de fora, sem login: `api.github.com/repos/fagnerlemes/DeckStudio/releases/latest` (campo `digest` de cada anexo contra os hashes locais), `releases/latest/download/latest.json` e o link do instalador.
- README e CHANGELOG da `main`: o repositório guarda CRLF, então não escreva pelo conector (mudaria todas as linhas). Faça o commit na cópia `DeckStudio-publico` e o usuário envia com **Push origin** no GitHub Desktop. Publique a release **antes** de enviar o README, porque ele aponta para o instalador.

## Patch (delta binário)
- O patch só funciona sobre um `deck-studio.exe` **byte a byte igual** à base. Builds feitos aqui não são idênticos aos do Codex; use como base o executável extraído do instalador completo anterior (`7z x <instalador> deck-studio.exe`) e guarde-o em `releases/<versão>-installer/` (fora do git; só `BASE.json` entra).
- Modelos mais recentes: `scripts/build-patch-1.2.9.ps1` (versão nova, uma base: 1.2.8) e `scripts/build-patch-1.2.9-rev3.ps1` (revisão da mesma versão, base = revisão anterior; backup `deck-studio.1.2.9-before-1.2.9-rev3.exe`), com os `test-patch-*` e `packaging/patch-*.nsi` correspondentes. O modelo mais novo é `scripts/build-patch-1.2.11.ps1` (base 1.2.10). A base do próximo patch é o exe da **1.2.11** (`releases/1.2.11/deck-studio.exe`, `8BD515BE…`), depois que o usuário o aplicar; registre-a em `rollback.rs`. Ao gerar o NSIS por PowerShell 5.1, grave o script com BOM (UTF-8), senão os acentos se corrompem. Modelo anterior: `scripts/build-patch-1.2.8.ps1` (gera, **duas bases**: o exe da 1.2.6 e o da 1.2.7), `scripts/test-patch-1.2.8.ps1` (testa só em `test-results`, sem tocar a instalação real, as duas bases) e `packaging/patch-1.2.8.nsi`. O modelo `1.2.6` (uma base) é o mais simples. Com duas bases o NSIS escolhe o nome do backup pela versão do exe instalado e `rollback.rs` precisa do mesmo nome por hash. Para o próximo patch: copie o 1.2.8, troque as bases pelos exes dos patches anteriores (`releases/<versão>/deck-studio.exe`), registre-a em `rollback.rs` (`BASES`, `backup_suffix`) e atualize as versões do NSIS (`GetDLLVersion`: 1.2.N.0 = `0x000N0000`). Antes: `npm run package` (precisa da chave, ver acima) e a versão em `package.json`, `tauri.conf.json` e `Cargo.toml`/`Cargo.lock`.
- **Testes nativos isolados** (`scripts/native-tabs.mjs`, `native-browser.mjs`, `native-atalhos-bluetooth.mjs`) usam o **build de depuração** (`cargo build` em `src-tauri` + Vite em 127.0.0.1:1420): só nele o `DECK_STUDIO_TEST_DATA_DIR` isola dados **e** a instância única, então rodam **com o Deck do usuário aberto**. Nunca rode o exe de release com essa variável: ela é ignorada e ele abriria os dados reais. Eles apagam ao final a pasta `com.fagnerlemes.deckstudio.test…` que criam em %LOCALAPPDATA%.
- **Microsoft Defender:** o patch 1.2.9 Rev. 2 foi classificado como `Trojan:Win32/Bearfoos.A!ml` (heurística) ao executar; a varredura estática não acusou nada. Não altere configurações do Defender nem restaure quarentena: isso é decisão do usuário.
- Cada base ganha seu nome de backup (`deck-studio.<versão-base>-before-<sufixo>.exe`) e sua entrada em `rollback.rs`. O `tauri build` só marca como NSIS o exe de dentro do instalador; o script troca `…_UNK` por `…_NSS` e confere que a candidata é idêntica ao exe do instalador.
- Cada patch novo exige registrar a base em `src-tauri/src/rollback.rs` (`BASES`, `UNINSTALLERS`, `backup_suffix`) para o "Reverter última atualização" funcionar, e recompilar antes de gerar o patch.

## Backup no Drive e contexto (regra permanente)
- `CONTEXTO.md` é o resumo para recomeçar em qualquer chat (GPT ou Claude). **Ao concluir uma entrega ou mudança importante, atualize a seção "Estado atual" dele.**
- Ao encerrar cada trabalho concluído, rode `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup-drive.ps1`. Ele grava **um único zip** do código atual em `G:\Meu Drive\PROGRAMAS\Deck Studio\Código-fonte atual\`, mais `CONTEXTO.md` e um `.json` com versão e hash. Exclui `node_modules`, `target`, `dist`, `output`, `releases`, `maintenance`, `.git` e chaves privadas.
- Gravar na pasta sincronizada não prova upload. Diga ao usuário que o arquivo foi gravado e que a confirmação de nuvem é do app do Drive.
- GitHub (`fagnerlemes/DeckStudio`) é **público e só de distribuição**: `main` tem apenas README, CHANGELOG e `docs/images`; os instaladores vão como anexos de release. **Nunca enviar o código-fonte** (nem em branch) nem forçar push. A `main` pública tem histórico separado do git local. Clone de distribuição: `Documents\PROJETOS - CLAUDE\DeckStudio-publico`. O conector do GitHub (sessões novas) edita arquivos e lê releases, mas não cria release nem apaga branch.

## Ambiente nesta máquina
Node 24, Rust/cargo e dotnet instalados. **Git não está no PATH.** Use o Git do GitHub Desktop: `$env:Path="$env:LOCALAPPDATA\GitHubDesktop\app-3.6.11\resources\app\git\cmd;"+$env:Path` (a versão `app-*` pode mudar). Push exige login: faça pelo GitHub Desktop.
