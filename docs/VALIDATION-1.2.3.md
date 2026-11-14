# Validação — Deck Studio 1.2.3

12/11/2026.

## Automatizada

- TypeScript: `npx tsc -b` sem erros.
- vitest: **92 testes** aprovados (84 anteriores + 8 novos em `src/half-cells.test.ts`). Os novos cobrem: tamanhos em múltiplos de 0,5 aceitos e 3,3 recusado; mínimo de cada widget preservado; arraste de borda em meia célula parando no vizinho; soltar um widget numa faixa de 3,5; Preencher grade chegando a 7,5 linhas; ciclo 13/15/18 que pula alturas menores que a área ocupada; seis atalhos 3 × 3 em coluna só com 18 linhas.
- Rust (`cargo test --lib`): **94 aprovados, 0 falhas**, 10 interativos ignorados (como antes). Inclui `half_cell_widgets_need_schema_19_and_keep_the_v18_backup`: migra um arquivo 1.2.2 (esquema 18) para 19, preserva os bytes originais em `config.v18.backup.json`, grava e reabre um widget de 3,5 e recusa 3,3. Os testes existentes de migração (v1 a v17), importação de backup e sincronização foram atualizados para o esquema 19 e passam.

## Manual (usuário)

O usuário testou o app em modo desenvolvimento (`npm run desktop`) com dados isolados (`DECK_STUDIO_TEST_DATA_DIR`, sem tocar no painel real) e informou que funciona como queria. Os detalhes do que foi observado não foram registrados além dessa confirmação.

## Não verificado

- Instalação por cima de uma 1.2.2 com painel real (migração 18 para 19 nos dados de verdade).
- Sincronização entre dois PCs com versões diferentes.
- Monitor portátil físico, toque e DPI diferentes.
- O instalador completo foi gerado (`DeckStudio-1.2.3-x64-setup.exe`, 15.718.501 bytes, SHA-256 `01D3E4C0A7AAAAFCDF87EC36BBF78FFCBC109A0DD62E1252A28C30E9D98DAFA2`, recompilado depois da mudança em `rollback.rs`) e a assinatura confere com a chave pública embutida no app, mas o instalador **não foi executado**.
- O patch foi gerado e testado **somente em pastas temporárias** (`scripts/test-patch-1.2.3.ps1`, 7 verificações): aplicação válida produz exatamente a candidata (SHA-256 `A8D01270…5101C`, idêntica ao executável de dentro do instalador); executável em uso recusado; reaplicação recusada; bases erradas recusadas (a própria 1.2.3 e os dois 1.2.2 do Codex); executável adulterado recusado; backup preexistente preservado; instalação real, processos e serviço de sensores intactos. **Não foi aplicado na instalação real do usuário nem em outro computador.**
- **Revisão 2 (menu de altura e segunda base):** vitest **93 aprovados** (os testes do botão único foram trocados por testes de `gridRowsChoices`: lista as três alturas com a atual marcada e desativa as que não cabem, inclusive os casos 13 com itens em 17,5 linhas e 18 com itens em 17,5 linhas). Rust **96 aprovados**. O instalador foi recompilado (SHA-256 `27B3C88F8384B3CBC1504E4011A9E204A6CDE32C3AB8640160BD4D7AF1C93A25`, assinatura conferida) e contém o mesmo executável do patch Rev. 2 (`8D8AAE59…95A91`).
- **Patch Rev. 2**, testado somente em pastas temporárias com as **duas bases** (`scripts/test-patch-1.2.3-rev2.ps1`): aplicação exata, executável em uso recusado, reaplicação recusada, backup preexistente preservado, executável adulterado recusado, dados/sensores/coletor/atalho preservados, histórico limpo só após sucesso, e bases desconhecidas recusadas (a própria Rev. 2 e os dois 1.2.2 do Codex). Instalação real, processos e serviço de sensores intactos durante o teste.
- (Primeira rodada, hoje superada) Rust após a mudança de `rollback.rs`: 96 testes aprovados (inclui 2 novos de recuperação). Os 2 testes de recuperação que leem bases arquivadas (1.1.9 e 1.2.0) continuam ignorados e não foram executados.
- Não verificado: o botão "Reverter última atualização" de ponta a ponta depois de aplicar o patch.
