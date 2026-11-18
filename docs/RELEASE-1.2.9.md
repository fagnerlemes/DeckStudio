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
