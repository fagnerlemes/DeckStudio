# Deck Studio 1.1.4 — validação e entrega, 01/11/2026

Atualização manual solicitada após aprovação da aba Sobre. Versão anterior pública e base exclusiva do delta: **1.1.3**. Sem mudança de esquema, de recursos de sensores/coletor ou dos dados do usuário. Este relatório registra a validação inicial. Após o usuário confirmar a instalação local funcional, a publicação final no GitHub e Drive foi concluída em 01/11/2026; ver [PUBLICACAO-1.1.4.md](PUBLICACAO-1.1.4.md).

## Pacote

- `output/1.1.4/DeckStudio-1.1.4-Patch-x64.exe`: **1.321.574 bytes**.
- SHA256: `D5B9585C89FB9B9C7B123D182B06F4CA8045D6C1B2E404647FEF0D59DCD33C03`.
- Base 1.1.3: `FB22D322662C8DC0D6EF73352A3E97F2FD4F1AD557286A24C6AFE8263FF30FAF`.
- Candidata 1.1.4: `47AC7E672B745DACB18F602017F61CE0F2FDC25F65F1CC2F1AF3E57FFEB66FA4`.
- Desinstalador novo: `CACAA67BCC828C92227FEF92B28FD61DA341D225D6F076B699B9CF5C579ADC54`.

Na validação inicial, a pasta incluía patch, LEIA-ME, SHA256SUMS e licenças de terceiros; o instalador completo produzido por `npm run package` permanecia intermediário em `src-tauri/target/release/bundle/nsis`. Na publicação final ele foi promovido sem recompilação e acompanhado da assinatura e do feed. Não foi executado sobre a instalação do usuário. Sua assinatura do atualizador foi gerada pela chave existente. O patch manual não é esse instalador assinado.

`build-patch-1.1.4.ps1` extrai o EXE do bundle, confere byte a byte após a marca NSS do Tauri, gera o desinstalador em diretório de trabalho antes de qualquer seção de instalação e arquiva a base em `releases/1.1.4`. Delta, auxiliares e NSIS derivam do fluxo 1.1.3. Atualiza DisplayVersion só para a instalação registrada correspondente e mantém o par `1.1.3-before-1.1.4` após conferir os hashes.

## Evidências executadas

- Build TypeScript/Vite, Rust release e NSIS concluídos. Avisos do extrator de desinstalador: função/variável não utilizadas e tradução `choowHowToInstall` do template; nenhum erro de build.
- 57 testes unitários e cinco cenários Playwright de aviso, cache diário, abertura direta de Atualizações, monitor, teclado e touch emulado passaram com a numeração 1.1.4.
- **Pacote final:** `test-results/patch114-1793534966910/report.json`. Aplicação exata em cópia da 1.1.3; versão de arquivo, EXE/desinstalador e backups conferidos; rollback de EXE/desinstalador bloqueados; limpeza limitada aos backups conhecidos; arquivos de dados, WebView, sensores/coletor e arquivos alheios preservados. Bases antigas, adulteradas e reaplicação recusadas. Hash da instalação real, PIDs e serviço de sensores preservados.
- **Aplicativo nativo isolado:** `test-results/native114-1793535064872/report.json`, por `scripts/native-114.mjs`. WebView2 e backend reais, dados e feed HTTP privados de teste. Consulta automática fez uma única requisição e manteve cache ao recarregar, indicador abriu Atualizações sem baixar. Assinatura original 405 × 98, contato e versão 1.1.4 renderizados. Três monitores reais detectados, escolha aplicada e persistida, perfis/layout preservados. Nenhum erro JavaScript.
- **Fechamento/reinício:** `test-results/patch114-restart-1793535087254/report.json`. Fixture debug usa dados privados e ajusta somente a guarda de versão do NSIS para aceitar sua base debug 1.1.4. Janela de edição impede atualização sem fechamento forçado; aplicativo oculto na bandeja encerra com segurança, recebe delta, preserva dados/backups e reabre visível. O pacote final de produção é conferido separadamente pelo teste anterior; não foi instalado sobre o Deck real.

Touch físico não foi testado. O teste de clipboard foi feito previamente com adaptador simulado, preservando a área de transferência real. Nenhum teste instala uma atualização remota ou envia e-mail. As limitações anteriores de jogos/sensores permanecem; esses recursos não mudaram nesta entrega.
