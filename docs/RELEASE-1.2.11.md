# Deck Studio 1.2.11 (patch, 09/12/2026, não publicado no GitHub)

Patch pedido pelo usuário, só com a correção do atalho de abrir e recolher o Deck. Base única: o exe do instalador completo **1.2.10**. Formato do painel continua 21.

## O problema

O Ctrl+Alt+D abria o Deck, mas não recolhia mais. O atalho decide pelo estado (`toggle` em `src-tauri/src/docking.rs`): escondido, minimizado ou **coberto** por outra janela → traz para a frente; livre → recolhe. O Deck se achava coberto o tempo todo.

Medido nas janelas abertas em 09/12/2026:
- o NOVA mantém uma janela transparente, sempre no topo, que deixa os cliques passarem, em `0,0–1920×1079` (estilo estendido `0x280028`);
- o Deck, maximizado no monitor de baixo, tem moldura visível em `-906,1080–2934,3240`, mas `GetWindowRect` devolve `-922,1064–2950,3256`, com a borda invisível entrando 16 px no monitor de cima;
- as duas se encostavam em cerca de 15 px. Como a janela do NOVA fica sempre por cima, trazer o Deck para a frente nunca resolvia.

O usuário confirmou: com o NOVA fechado, o atalho voltou a recolher.

## A correção (`src-tauri/src/docking.rs`)

- A área do Deck e das outras janelas passou a ser a **moldura visível** (`DWMWA_EXTENDED_FRAME_BOUNDS`), com `GetWindowRect` só como reserva.
- Janelas que deixam os cliques passarem (`WS_EX_LAYERED` + `WS_EX_TRANSPARENT`) **não contam mais** como cobertura.
- Janelas comuns, inclusive as sempre no topo, continuam contando.

## Validação (automatizada, 09/12/2026)

- `cargo test --lib`: 118 passando, 14 ignorados (3 testes novos em `docking.rs`).
- `npm test`: 104 passando.
- Teste nativo isolado `node scripts/native-overlay-shortcut.mjs` (build de depuração + Vite em 1420, sem teclas nem ponteiro), **3 de 3**: com uma camada transparente no topo recolhe e restaura; com uma janela comum por cima traz para a frente; sem nada por cima recolhe e restaura.
- `scripts/test-patch-1.2.11.ps1`, só em cópias: aplicação exata, backup, dados preservados, recusa de reaplicação, de exe adulterado e de outras versões. Instalação real intacta.
- Microsoft Defender, varredura estática do patch: nenhuma ameaça. Isso não garante que a heurística não reaja ao executar, como ocorreu na 1.2.9 Rev. 2.

**Pendente de confirmação manual:** aplicar o patch e apertar Ctrl+Alt+D com o NOVA aberto.

## Arquivos

| Item | SHA-256 |
|---|---|
| Patch `DeckStudio-1.2.11-Patch-x64.exe` (1.211.884 bytes) | `E3E8B3189CF3654E85249771A187FF1F8FCEFDA6C70EE89B72C1B8F546DE6C5A` |
| Base: exe 1.2.10 | `90AA2358FB39AF0528876289FDC9E949D91AB887E8F262D6669AE5ADD3899BC3` |
| Resultado: exe 1.2.11 (= exe de dentro do instalador 1.2.11 compilado) | `8BD515BE7078A95D1C36FE5F0A0E76FEBAB088B0692C1D97B90E54DEF068EE18` |
| Desinstalador da 1.2.10 (novo em `UNINSTALLERS`) | `6E492B21B259C7780E23A306714C0D656462443216DE3B1CDA5EDF2CC2CF9816` |

Local: `output/1.2.11-patch/`. Drive: `G:\Meu Drive\PROGRAMAS\Deck Studio\Patch - DeckStudio-1.2.11`. Scripts: `build-patch-1.2.11.ps1`, `test-patch-1.2.11.ps1`, `packaging/patch-1.2.11.nsi`. A base entrou em `rollback.rs` (`BASE_1210`; backup `deck-studio.1.2.10-before-1.2.11.exe`).

**Não feito:** nada publicado no GitHub, sem push, e o patch não foi aplicado no Deck do usuário. O instalador completo 1.2.11 foi compilado só como origem do patch, em `src-tauri/target/release/bundle/nsis`; não foi entregue.
