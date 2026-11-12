# Validação — 1.2.0 Fix 5

06/11/2026. Candidata CE07FCA21948BC65F56760864524FD35974DB905E254DDCB7BABCDA18DECDCA2; patch 81DB571EE972134258A16415E16805D73115CF31B21341B78F53549720489B1B, 1872934 bytes.

## Código e interface

- Build frontend e release Tauri sem bundle concluídos. Aviso já conhecido de bundle JS acima de 500 kB.
- 80 testes Vitest; 92 Rust aprovados, 10 integrações específicas ignoradas. Testes com arquivos temporários passaram fora da restrição de execução; nenhuma correção foi necessária na recuperação.
- 11 cenários Playwright: game-mode, display-power, fixes-120-3 e fixes-120-4. Estado do Modo jogo, saída para digitação, preservação de sliders, teclado, feedback de falha, barra de 800 px, configurações em 3 larguras e regressões de arquivos/armazenamento.
- Política nativa e evento para o botão: test-results/input-probe-1794011580893/report.json. O diagnóstico usa o mesmo game_mode.rs da distribuição.
- Standby nativo testado contra janela de mensagens própria que consome o comando sem apagar monitores reais.

## Confirmação física

Usuário confirmou que conseguiu continuar jogando Crimson Desert em tela cheia apenas em Sem ativar. Registro: test-results/input-probe-1794010953911/events.jsonl. Normal transfere primeiro plano de CrimsonDesert PID 39656 para Deck PID 41884; sem ativação mantém o jogo em primeiro plano em vários toques e conserva o cursor na região do jogo. A confirmação foi no experimento, cuja política nativa foi incorporada ao botão opcional. Outros jogos, WebViews filhas e uso de todos os controles reais não foram confirmados.

## Pacote e recuperação

- 1.2.0-fix4: test-results\patch120-fix5-1794011814840\report.json
- 1.2.0-fix3: test-results\patch120-fix5-1794011825667\report.json
- 1.2.0-fix2: test-results\patch120-fix5-1794011835537\report.json
- 1.2.0-fix1: test-results\patch120-fix5-1794011845357\report.json
- 1.2.0: test-results\patch120-fix5-1794011855213\report.json

Todas as bases produziram a candidata exata. Exercitados bloqueio de executável, base desconhecida/adulterada, reaplicação e backup existente; dados, sensores, desinstalador, arquivos auxiliares e instalação pessoal preservados.

Helper real de rollback: test-results/rollback120-fix5-1794011466668/report.json. Restaurou bytes exatos do Fix 4 e painel anterior, guardou painel recente, pausou sincronização e não abriu a versão antiga. Reabertura automática do instalador usa o fluxo herdado do Fix 4; essa interação visual não foi repetida nesta rodada.

## Limites

Apagar/acordar monitores físicos ainda precisa de confirmação do usuário. Sem mudanças no TelaSync, sem reinstalação pessoal e sem publicação GitHub. Modo jogo é opcional e não persiste entre execuções; campos de texto e restauração do Deck o encerram.
