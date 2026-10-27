# Validação 0.4.3

## Conferências funcionais

- `npm run build`: TypeScript e Vite.
- `npm test`: 15 testes, incluindo tema inicial, ícones incorporados, isolamento de páginas, bloqueio e remoção/reinclusão de widgets, formato 9 × 6 e distribuição de 12 atalhos sem colisões.
- `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --lib`: 18 testes, incluindo bloqueio nativo de duplicatas, preservação de layouts legados, backups e persistência. A primeira execução no sandbox não pôde concluir três testes de gravação atômica por restrição do Windows; a execução normal em diretórios temporários passou integralmente.
- `cargo clippy --locked --offline --manifest-path src-tauri/Cargo.toml --lib -- -D warnings`: passou.
- `npm run test:ui`: 11 cenários no Edge. A primeira instalação e a geometria foram verificadas em 1920 × 1080, 2560 × 1600, 1707 × 1067 e 1280 × 800. Nenhum bloco se sobrepõe, todos cabem no painel e as seis imagens estão carregadas. Os cenários de regressão partem explicitamente de um painel vazio salvo, separado do teste de primeira instalação.

## Aplicativo Windows real

`scripts/native-starter.mjs` usa o executável Tauri/WebView2 com armazenamento e perfil de navegador temporários. Relatório: `test-results/starter-native-1793063305735/report.json`.

- Primeira execução real: seis sites, nove widgets únicos, navegador 9 × 6 e catálogo bloqueado para os tipos existentes.
- Tentativas de adicionar duplicatas dos nove tipos pela IPC são rejeitadas sem alterar os bytes de `config.json`.
- Exportação e restauração do backup mantêm as seis imagens e o layout.
- Reabrir um painel personalizado mantém os bytes exatos de configuração, cor e navegador 12 × 7. Nenhum atalho padrão reaparece sobre o painel vazio existente.
- Backup legado com duplicata continua restaurável/editável; uma cópia adicional é rejeitada. O mesmo tipo em outra página/perfil é permitido.

## Revisão visual

Skills consultadas: design-taste-frontend (exclui aplicativos; nenhuma etapa de site imposta) e emil-design-eng (defaults, clareza dos estados e coerência).

| Before | After | Why |
| --- | --- | --- |
| Primeira abertura vazia | Painel de referência com seis sites e widgets prontos | Permite uso imediato sem escolher caminhos de programas |
| Tipos já usados continuavam disponíveis | Estado legível “Já adicionado nesta página”, com check e botão desabilitado | Explica a indisponibilidade e evita repetição |
| Navegador novo 6 × 6 | Novo navegador e formato Vídeo 9 × 6 | Corresponde às dimensões indicadas no print |
| Ajustar espaços restaurava o navegador estreito | Distribuição reserva nove células de largura | Evita desfazer o novo formato ao ajustar a página |

Prévias `starter-043-<largura>.png` e `widgets-added-043.png` foram geradas por testes, com dados nativos indisponíveis identificados como tal. A prévia 1920 × 1080 foi inspecionada visualmente. A integração nativa foi validada separadamente; os prints da prévia não simulam números de CPU/GPU ou reprodução de mídia.

## Pacotes

Roteiro: `npm run package`, `scripts/test-release-0.4.3.ps1 -StageOnly`, `scripts/build-patch-0.4.3.ps1`, `scripts/test-release-0.4.3.ps1`. O relatório de execução acompanha os pacotes na pasta de entrega.

Os testes usam cópias isoladas e restauram o registro original. Verificam igualdade do executável obtido pelo instalador e pelo patch, preservação do backup de rollback, recusa de base adulterada, arquivo bloqueado e reaplicação. Hashes da instalação e da configuração reais são comparados ao fim. Nenhuma sessão pessoal de site é usada nos testes.
