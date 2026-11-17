# Deck Studio 1.2.7 (patch de 15/11/2026)

Patch local sobre a **1.2.6** (base única: `deck-studio.exe` `F132C759…E62`). Formato do painel inalterado (20). **Aguardando o teste do usuário no app real**; não publicado no GitHub.

## O que mudou
- **Abas mantidas ao trocar de perfil ou de página.** Antes, ao sair da tela o navegador fechava todas as janelas das abas. Agora (`browser.rs`: `park_current`, `restore_parked`) as janelas ficam vivas, escondidas e **suspensas** (`TrySuspend` do WebView2, mais pausa dos elementos de vídeo e áudio) e voltam do mesmo ponto (`Resume`). Teto global de **12 abas escondidas**: acima disso as da sessão escondida mais antiga são fechadas primeiro. Ao apagar o quadro do navegador, a página ou o perfil que o contém, o `save_config` chama `browser::prune` e as abas escondidas dele são fechadas na hora. "Tentar novamente" fecha as abas de verdade (`discard`). Fechar o Deck ou desligar o PC reinicia tudo (as abas só vivem na memória; os endereços continuam em `browser-tabs.json`).
- **Configurações > Navegador (privacidade)** (`BrowserPrivacy.tsx`, comandos `browser_privacy_state`, `browser_privacy_set`, `browser_clear`):
  - Chave **Oferecer salvar senhas** (desligada por padrão; preferência deste PC em `browser-privacy.json`, aplicada a todas as abas). Liga `IsPasswordAutosaveEnabled`; o preenchimento de endereços e cartões fica sempre desligado.
  - **Limpar dados** por tipo, pela chamada `ClearBrowsingData` do perfil WebView2: logins e dados dos sites (`ALL_SITE`), cache, histórico e downloads, senhas e preenchimento, permissões (`SETTINGS`), mais visitados e ícones do Deck. **Apagar tudo** usa `ALL_PROFILE` mais os dados do Deck. Páginas abertas recarregam após apagar logins. Se não houver nenhuma aba aberta, usa uma janela oculta temporária do mesmo perfil. Confirmação antes de apagar.
  - Nada disso entra no backup do painel nem na sincronização.
- Exe `13D46C5F037FF27E4FD9C68D493BCE80AD0E81DA8EC31FF003FBBBE76AF888E9`; patch `DeckStudio-1.2.7-Patch-x64.exe`, 1.411.647 bytes, SHA-256 `AB71F2DF936F5A187A5D902F71BAE826F2861E7BE49127A925B3FA7032375308`.

## Recuperação
Base registrada em `rollback.rs` (`BASE_126`, sufixo `1.2.7`); backups `deck-studio.1.2.6-before-1.2.7.exe`. "Reverter última atualização" volta para a 1.2.6.

## Validação
Automatizada: `npm run build`, vitest 93, `cargo test --lib` 101 (inclui a base 1.2.6), `scripts/test-patch-1.2.7.ps1` em `test-results` (bloqueio, aplicação exata, backups, limpeza, dados preservados, reaplicação, backup preexistente, exe adulterado, bases erradas, instalação real intacta) e conferência visual da nova tela na prévia.
**Não validado no app real:** estacionar e restaurar abas e a limpeza de dados dependem do navegador nativo; `scripts/native-tabs.mjs` não cobre esses cenários ainda e exige o Deck fechado.

## Pontos a conferir no teste
1. Abrir 2 ou 3 abas com um vídeo tocando, trocar de perfil e voltar: abas no lugar, vídeo pausado.
2. Limpar só o cache; limpar logins (o YouTube deve pedir login de novo); apagar tudo.
3. Ligar "Oferecer salvar senhas" e ver se um site oferece salvar.
4. Apagar o quadro do navegador e ver se a memória é liberada.

## Confirmação do usuário
16/11/2026: o usuário testou a 1.2.8 (que inclui tudo da 1.2.7) no outro PC e relatou que parece ter funcionado tudo bem. Detalhe de uso: as opções de privacidade ficam em Configurações > Navegador (não no botão de opções do quadro); ele chegou a procurar no lugar errado antes de encontrar. Um atalho dentro das opções do quadro ficou como ideia.
