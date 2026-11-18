# Deck Studio 1.2.9 Revisão 3 — patch de correção e versão pública (18/11/2026)

- **Correção pedida pelo usuário:** a importação de favoritos do Edge foi removida ("não ficou legal e não faz sentido fixar todos os favoritos"). Saíram `EdgeImport.tsx`, `edge_bookmarks.rs` e o bloco da nova aba.
- **Patch de correção para o usuário:** `output/1.2.9-rev3-patch/DeckStudio-1.2.9-Patch-Rev3-x64.exe` (`743B8EEB…`, 1.414.871 bytes), base única = exe da Revisão 2 (`6B8EEF83…`); backup `deck-studio.1.2.9-before-1.2.9-rev3.exe`; `rollback.rs` registra `BASE_129_REV2` (sufixo `1.2.9-rev3`). Teste isolado: passou, sem bloqueio do Defender. Entregue na Área de Trabalho e no Drive (`Patch - DeckStudio-1.2.9-Rev3`).
- **Versão pública v1.2.9 = Revisão 3:** candidata `releases/1.2.9-rev3/deck-studio.exe` (`D07499CB…`), idêntica ao exe do instalador completo `DeckStudio-1.2.9-x64-setup.exe` (`4C4B0B0E…`), assinatura do atualizador conferida. Pacote em `output/1.2.9-full` e `output/1.2.9-release-assets`; Drive `Candidata - DeckStudio-1.2.9` substituída pela versão final.
- Publicada a pedido do usuário antes do teste físico da Revisão 3 (que só remove a importação).

# Deck Studio 1.2.9 Revisão 2 — patch (18/11/2026)

O usuário testou o primeiro patch 1.2.9 ("tudo funcional") e, antes de publicar, pediu as melhorias pendentes. Mesma versão 1.2.9 (não publicada até então), esquema de dados 21.

## O que muda em relação à primeira 1.2.9
- **Aviso próprio de microfone e câmera** para sites do navegador do painel (grande, para toque; Bloquear/Permitir; "Lembrar para este site").
- **Importar favoritos do Edge** na nova aba (Adicionar > Importar favoritos do Edge), sem alterar o Edge.
- **Privacidade e dados do navegador** nas opções do navegador (abre Configurações > Navegador) e **Abrir pasta de dados** em Backup e dados.
- **Saídas de áudio em ordem alfabética**; a selecionada não sobe para o topo.
- **Lista Bluetooth rápida** (API Win32, ~40 ms em vez de ~30 s); aparelhos só LE não aparecem.
- **Botões novos de aplicativo nascem em Alternar** (decisão do usuário); os existentes mantêm o modo.
- Testes nativos das abas e do navegador ajustados ao navegador de abas (rodam com o Deck do usuário aberto).

## Pacote
- `output/1.2.9-rev2-patch/DeckStudio-1.2.9-Patch-Rev2-x64.exe`; base única: o primeiro exe da 1.2.9 (`9466FA45…`, o instalado pelo usuário). Backup: `deck-studio.1.2.9-before-1.2.9-rev2.exe`; `rollback.rs` registra `BASE_129` (sufixo `1.2.9-rev2`).
- Candidata `releases/1.2.9-rev2/deck-studio.exe`, idêntica ao exe do instalador completo 1.2.9 recompilado. **É esta candidata que vai na release pública v1.2.9.**
- Scripts: `scripts/build-patch-1.2.9-rev2.ps1`, `scripts/test-patch-1.2.9-rev2.ps1`, `packaging/patch-1.2.9-rev2.nsi`.

# Deck Studio 1.2.9 — patch (17/11/2026)

Patch gerado a pedido do usuário para testar direto na instalação dele. Ele mesmo aplica; se algo der errado, usa Configurações > Atualizações > Reverter última atualização. Não publicado no GitHub.

## O que muda
- **Navegador novo preenche o quadro** desde a criação (`browser.fill`), sem precisar de "Ajustar tamanho do quadro". Quadros já existentes não mudam.
- **Fechar aplicativo pelo atalho**: item "Fechar aplicativo"/"Fechar pasta" no menu do atalho. Fechamento normal (`SC_CLOSE`), nunca encerra processo; trata bandeja, várias janelas, navegador compartilhado e abas do Explorador.
- **Estado na borda dos atalhos**: luz na cor do botão percorrendo a borda (aberto), segmento fixo na base (minimizado/bandeja), borda original (fechado). Substitui as bolinhas.
- **Bluetooth**: lista dos pareados com estado; Conectar/Desconectar para fones e caixas de som (pedido de áudio do Windows); os demais pelo Windows.
- Detalhes, testes e limitações: `MELHORIAS-PENDENTES.md` (seções de cada item).

## Pacote
- `output/1.2.9-patch/DeckStudio-1.2.9-Patch-x64.exe` (1.515.057 bytes, SHA-256 `EE956A3456DFF5AC856722F33913D173F52A17B629C5C1F40354B057C678CD4D`). Cópia entregue na Área de Trabalho do usuário.
- **Base única:** o `deck-studio.exe` da 1.2.8 (`B116BB80…`), igual ao instalado nesta máquina e ao do instalador completo 1.2.8. Backup criado: `deck-studio.1.2.8-before-1.2.9.exe` (+ desinstalador); a limpeza remove o par antigo do patch 1.2.8.
- Candidata `releases/1.2.9/deck-studio.exe` (`9466FA45…`), idêntica ao exe do instalador completo `Deck Studio_1.2.9_x64-setup.exe` (compilado e assinado com `npm run package`; não publicado, sem `prepare-full-release`).
- `rollback.rs`: `BASE_128` registrada (sufixo 1.2.9), para o Reverter funcionar a partir da 1.2.9.
- **Esquema de dados continua 21**: a 1.2.8 lê o painel da 1.2.9; os dois PCs podem sincronizar mesmo em versões diferentes.
- Scripts: `scripts/build-patch-1.2.9.ps1`, `scripts/test-patch-1.2.9.ps1`, `packaging/patch-1.2.9.nsi`.

## Validação
- Automatizada: vitest 94, Rust 108 (+ ignorados nativos), `tsc`, teste do patch em cópias (bloqueio com exe em uso, aplicação exata, backups, limpeza, dados preservados, reaplicação recusada, backup preexistente, exe adulterado, 11 bases erradas recusadas, instalação real intacta).
- Nativa isolada (build de depuração): `scripts/native-atalhos-bluetooth.mjs`, 12/12.
- **Falta confirmação física do usuário** com aplicativos e fones reais.
