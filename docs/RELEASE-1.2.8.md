# Deck Studio 1.2.8 (patch de 16/11/2026)

Patch local que aceita **duas bases**: a **1.2.6** (`deck-studio.exe` `F132C759…E62`) e a **1.2.7** (`13D46C5F…8E9`). Formato do painel: **21**. **Aguardando o teste do usuário no app real**; não publicado no GitHub.

## O que mudou
- **Nova aba com sites padrão.** Todo navegador novo nasce com 12 sites fixados (`DEFAULT_PINS` em `model.rs`, `defaultPins` em `model.ts`): Google, YouTube, WhatsApp, Instagram, Facebook, Discord, GitHub, Gmail, Google Drive, Claude, ChatGPT e Spotify.
- **O navegador abre na nova aba** (página de atalhos), não mais na página inicial. A página inicial continua sendo o destino do botão "Início". Com "Restaurar a última página" ligado e abas salvas, elas ainda são restauradas.
- **Reset único dos navegadores existentes (esquema 21).** Em `upgrade`, ao subir de um painel anterior ao formato 21, todo navegador recebe os 12 sites padrão (os fixados que já tinha ficam depois, sem repetir o mesmo site, até 24) e `restoreLast` passa a `false`. Roda uma vez por painel; depois disso o que o usuário tirar não volta. O Deck guarda `config.v20.backup.json` (cópia exata do painel anterior). Espelhado em `mergePins` (`model.ts`) para a prévia. `validate`, `storage`, `assets` (backups até 21) e `sync` (18 a 21) atualizados.
- **Barra de abas rola com dedo, mouse e roda.** Arrastar (ponteiro, com captura só depois de 6 px de movimento para não atrapalhar o toque) rola a barra e não aciona a aba sob o ponteiro; a roda do mouse rola para o lado; a aba ativa é trazida para a parte visível; o botão "+" fica fixo à direita. Corrige o relato de que só o atalho lateral do mouse rolava.
- Inclui tudo da 1.2.7 (abas mantidas ao trocar de perfil/página, privacidade em Configurações > Navegador), que só estava no patch 1.2.7.

## Pacote
- Exe `B116BB8077BEAA3795B3032369831DA702654B08F236B2880B3FDD9D3441A8ED`; patch `DeckStudio-1.2.8-Patch-x64.exe`, 1.641.870 bytes, SHA-256 `3E1BA5C6CBC901ED9756616A0ABCBFB3F7FC7FC0F92443F2EE622CB99F1BBD3B`.
- Backups de recuperação: a base 1.2.6 mantém o nome da 1.2.7 (`deck-studio.1.2.6-before-1.2.7.exe`); a base 1.2.7 recebe `deck-studio.1.2.7-before-1.2.8.exe` e a limpeza remove o backup do patch 1.2.7. `rollback.rs` registra `BASE_126` (sufixo `1.2.7`) e `BASE_127` (sufixo `1.2.8`).

## Atenção ao atualizar
O formato do painel passa para a versão 21: atualize **os dois PCs** antes de depender da sincronização (versões anteriores recusam o painel novo com mensagem clara). "Reverter última atualização" restaura a cópia de antes (os sites fixados feitos depois se perdem).

## Validação
Automatizada: `npm run build`, vitest 93, `cargo test --lib` 102 (novo teste da migração: padrões e fixados próprios, uma vez só, sem repetição), `scripts/test-patch-1.2.8.ps1` nas **duas bases** (bloqueio, aplicação exata, backups, limpeza, dados preservados, reaplicação, backup preexistente, exe adulterado, bases erradas, instalação real intacta). O arrastar da barra foi conferido na prévia com eventos simulados de ponteiro (arrastar 120 px rolou a barra pela escala certa).
**Não validado no app real:** a migração no painel do usuário, a nova aba como primeira aba, o arrastar com o dedo real no monitor e o estacionar/restaurar de abas (1.2.7).

## Confirmação do usuário
16/11/2026: o usuário testou no outro PC (1.2.7 para 1.2.8) e relatou que parece ter funcionado tudo bem. Validação detalhada (migração do painel, nova aba como primeira aba, arrastar com o dedo) não foi registrada ponto a ponto.
