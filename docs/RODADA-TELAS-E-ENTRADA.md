# Rodada após 1.2.0 Fix 4 — telas, toque e mouse

Atualizado em 06/11/2026. Versão preservada em 1.2.0. O usuário reuniu a ação de apagar telas e a investigação de entrada nesta rodada. Após confirmação física, o comportamento sem ativação foi incorporado como Modo jogo opcional no Fix 5; ver `RELEASE-1.2.0-FIX5.md`. Não alterar TelaSync.

## Escopo consolidado

| Item | Estado |
| --- | --- |
| Compactar Tela e inicialização, prévia da lingueta e distinguir Widget/Botão | Entregue no Fix 4; preservar |
| Importar atalhos `.lnk` de aplicativos registrados no Windows | Entregue no Fix 4; gesto físico a confirmar |
| Apagar todas as telas, ao lado de Desligar computador | Implementado nesta rodada; confirmação física pendente |
| Toque/mouse sem interromper o jogo | Teste físico confirmado no Crimson Desert; política incorporada ao Modo jogo opcional do Fix 5 |
| Jogo de referência | Crimson Desert, opção “tela cheia”, informado pelo usuário. Não inferir tela cheia exclusiva apenas pelo nome da opção |
| Genie e telas pretas do TelaSync | Fora desta rodada; efeitos continuam removidos |

## Apagar as telas

O botão “Apagar todas as telas” está imediatamente à esquerda de “Desligar computador”. O comando fixo `turn_off_displays` aguarda 1 segundo para terminar o gesto e envia `WM_SYSCOMMAND / SC_MONITORPOWER / 2` à janela principal do Deck, com limite de espera de 2 segundos. O manipulador padrão do Windows processa esse comando. Não transmite repetidamente a outras janelas.

Não muda tempos de inatividade, plano de energia, suspensão, bloqueio, dispositivos HID ou funcionamento dos aplicativos. Não desenha sobreposição preta. Solicitações simultâneas são recusadas; falha libera nova tentativa e aparece na interface. Confirmar entrega da mensagem não é medir fisicamente os monitores. Acordar por mouse/teclado e manutenção do toque precisam ser confirmados no equipamento.

Referência: [WM_SYSCOMMAND — SC_MONITORPOWER](https://learn.microsoft.com/en-us/windows/win32/menurc/wm-syscommand).

## Investigação de entrada

Medir separadamente janela em primeiro plano (destino do teclado), posição do cursor e captura de mouse. Não mover o cursor por temporizador nem forçar o jogo ao primeiro plano após cada toque.

No código atual, restaurar o Deck chama `set_focus()` em `docking.rs`. No Wry 0.57.1, a janela pai encaminha `WM_SETFOCUS` a `ICoreWebView2Controller::MoveFocus`. No Tao 0.37.2, `set_focusable(false)` corresponde a `WS_EX_NOACTIVATE`. São mecanismos observados nos fontes, não reprodução da falha do Crimson Desert.

O diagnóstico `input_probe.rs` só é compilado em debug e exige `DECK_STUDIO_INPUT_PROBE=1` e dados isolados. Após o teste físico, passou a exercitar a mesma política de `game_mode.rs` usada no produto: `WS_EX_NOACTIVATE` e respostas `MA_NOACTIVATE`/`PA_NOACTIVATE` na janela raiz. Não intercepta outros aplicativos. Os filhos WebView2 podem ter comportamento próprio; a resposta da raiz sozinha não comprova compatibilidade com todos os controles e jogos.

`scripts/native-input-probe.mjs --interactive` registra tipo de ponteiro do DOM, eventos de captura, PID/janela em primeiro plano, foco, captura e posição do cursor. Não registra teclas, títulos de janelas ou conteúdo pessoal. Os controles de teste não alteram áudio. Requer Vite local na porta 1420 e build debug; fecha somente a cópia de teste e grava em `test-results/input-probe-*/events.jsonl`. `--smoke` testa só a política nativa, sem mover o ponteiro nem injetar toque.

### Roteiro usado na confirmação física

1. Posicionar a cópia de teste na tela portátil, escolher Normal, voltar ao Crimson Desert em tela cheia e tocar no botão/slider de teste.
2. Repetir em “Sem ativar (experimento)”, voltando ao jogo antes de tocar. Confirmar controles, teclado no jogo, posição do cursor e se o jogo minimiza.
3. Voltar a Normal e concluir. Não aprovar apenas porque os controles receberam eventos ou a janela possui o estilo.
4. Antes de incorporar um modo opcional, validar lingueta, atalho, menus, digitação e WebView filha.

Fontes: [WM_MOUSEACTIVATE](https://learn.microsoft.com/en-us/windows/win32/inputdev/wm-mouseactivate), [WM_POINTERACTIVATE](https://learn.microsoft.com/en-us/windows/win32/inputmsg/wm-pointeractivate).

## Evidências automatizadas

- Frontend e executável release compilados; 80 testes Vitest aprovados. Candidata final e hashes em `releases/1.2.0-fix5/BASE.json`.
- 92 testes Rust aprovados; 10 testes de integração específicos ignorados conforme seus contratos. A execução restrita falhou no teste de arquivos temporários da recuperação; a execução autorizada passou sem mudar a recuperação.
- 11 cenários Playwright aprovados: controles de telas e Modo jogo, saída para texto, estado vindo do backend, barra em 800 px, configurações em 1440/1100/800 px e regressões de Arquivos, Armazenamento e remoção de Genie. Captura da barra revisada em `test-results/display-power-toolbar.png`.
- Teste nativo de standby intercepta o comando em janela própria e nunca o encaminha ao Windows; nenhum monitor real foi apagado.
- `test-results/input-probe-1794010424312/report.json`: estilo sem ativação alternado; resposta de mouse 1 → 3 → 1 e resposta de ponteiro do experimento 3. Não houve gesto físico nessa checagem; ela não prova preservação de foco durante interação. Na observação física, a consulta a cada 100 ms apenas lê estado, sem enviar mensagens de ativação.
- Instalação pessoal conferida somente por leitura: SHA256 `1269855E2D53CF9428B022A5CEE881CF873C95B5A222E48409E60CBE646A97A2`, correspondente ao Fix 4. Nenhum executável instalado foi substituído nesta rodada.
- Teste físico `test-results/input-probe-1794010953911/events.jsonl`: processo CrimsonDesert PID 39656, Deck isolado PID 41884. Dois toques no modo normal trouxeram o Deck ao primeiro plano; vários toques no modo sem ativação mantiveram PID 39656 ativo e o cursor na região do jogo. O usuário confirmou “Apenas no modo Sem ativar”. O primeiro ensaio, `input-probe-1794010537132`, era na área de trabalho e não foi usado como prova de compatibilidade com o jogo.
- A ligação final do botão ao módulo de produção foi conferida em `test-results/input-probe-1794011580893/report.json`. Detalhes finais em `VALIDATION-1.2.0-FIX5.md`. Retorno físico do standby e outros jogos permanecem a confirmar.
