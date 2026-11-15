# Deck Studio 1.2.3 — Revisão 3 (patch)

Data: 14/11/2026. Mesma versão 1.2.3; o formato do painel continua na versão 19.

## O que mudou
- **Mini navegador não para mais o vídeo quando uma mensagem aparece.** Antes, a mensagem de abertura de um atalho (toast) cobria o mini navegador e o código escondia a janela nativa inteira, o que cortava o vídeo. Agora a janela continua visível e rodando; só o retângulo da mensagem é recortado dela (região da janela com "buraco"), e a mensagem aparece por cima.
- Diálogos, menus de contexto e o menu lateral continuam escondendo o navegador, como antes (decisão: só a mensagem de abertura precisava mudar).
- Arquivos: `src/components/BrowserWidget.tsx` (separa avisos pequenos de sobreposições grandes e envia os recortes) e `src-tauri/src/browser.rs` (campo `cutouts` em `Bounds`; `clip_surface` subtrai cada recorte da região arredondada).

## Pacote
- `DeckStudio-1.2.3-Patch-Rev3-x64.exe` (1.295.830 bytes), SHA256 `32031346876AAB03B6C902AE75E73B9D955361378C54A09F375530526509E9C2`.
- Executável novo: `0D3A8A9E52666C233B02424F71E9C663BA7666C3AD0F0AC0A1B903FADF9F4160`.
- **Única base aceita:** o `deck-studio.exe` da Revisão 2, `8D8AAE59F53A66F3DE1E263F5499454FABA3E1A5906D66C3DB8EE76DDBA95A91`, que é também o executável do instalador completo 1.2.3 (release `v1.2.3`). Qualquer outra base é recusada sem alterar nada.
- Backups de recuperação criados: `deck-studio.1.2.3-before-1.2.3-rev3.exe` e `uninstall.1.2.3-before-1.2.3-rev3.exe`; os `-rev2` são removidos pela limpeza. Base registrada em `src-tauri/src/rollback.rs` (`BASE_123_REV2`), então "Reverter última atualização" funciona.
- Scripts: `scripts/build-patch-1.2.3-rev3.ps1`, `scripts/test-patch-1.2.3-rev3.ps1`, `packaging/patch-1.2.3-rev3.nsi`. Registro da base em `releases/1.2.3-rev3/BASE.json` (o executável fica fora do git).

## Validação
Automatizada:
- `npm run build`, `cargo check`, vitest 93 testes, Rust `rollback` 5 testes (um novo cobre a base Rev. 2 e o sufixo `-rev3`).
- `test-patch-1.2.3-rev3.ps1`, só em `test-results`: bloqueio com executável em uso, aplicação exata, backups `-rev3`, limpeza dos `-rev2`, dados preservados, recusa de reaplicação, de backup preexistente, de executável adulterado e de bases erradas (a própria Rev. 3, o primeiro build da 1.2.3, o exe do instalador 1.2.2 e os 1.2.2 do Codex). Instalação real, processos e serviço de sensores intactos.

Manual (usuário, 14/11/2026): aplicou o patch na instalação real; **o vídeo do mini navegador segue tocando** ao clicar em atalhos e a mensagem aparece normalmente. Confirmado pelo usuário.

## Limites
- Os scripts nativos antigos (`scripts/native-fix110*.mjs`, `native-visual-refinements.mjs`) esperam o navegador escondido em alguns cenários e não foram reexecutados.
- Não publicado no GitHub nem incluído em instalador distribuído; o instalador completo gerado no build ficou só local.
