# Toque e mouse durante jogos — pauta separada

Atualização de 06/11/2026 após Fix 4: o usuário reuniu esta pauta ao botão de apagar telas. O teste físico com Crimson Desert em tela cheia confirmou continuidade do jogo no modo sem ativação. A política foi incorporada como Modo jogo opcional no Fix 5; ver `RODADA-TELAS-E-ENTRADA.md` e `RELEASE-1.2.0-FIX5.md`. A proposta abaixo preserva o registro anterior à implementação e seus limites.

Registrada após a geração e validação do Patch 1.2.0 Fix 3, em 06/11/2026. Nenhuma alteração de captura, ativação de janela ou foco para jogos foi incluída nesse pacote. O clique duplo de Arquivos é uma preferência local de navegação, independente desta pauta.

## Objetivo

Operar controles do Deck na tela portátil sem retirar involuntariamente o foco do jogo no outro monitor. Preservar a posição do Deck e a possibilidade de usar teclado, menus e aplicativos quando isso for intencional.

## Base técnica consultada

O Windows permite responder a `WM_MOUSEACTIVATE` com `MA_NOACTIVATE`, recebendo o clique sem ativar a janela. Para ponteiro primário existe `WM_POINTERACTIVATE`/`PA_NOACTIVATE`. Isso oferece um ponto de partida nativo; não demonstra, por si só, que os controles WebView2 e todos os jogos aceitarão o mesmo comportamento. Fontes: [WM_MOUSEACTIVATE](https://learn.microsoft.com/en-us/windows/win32/inputdev/wm-mouseactivate) e [WM_POINTERACTIVATE](https://learn.microsoft.com/en-us/windows/win32/inputmsg/wm-pointeractivate).

`WS_EX_NOACTIVATE` evita ativação automática da janela principal, mas também afeta teclado/acessibilidade e a presença padrão na barra de tarefas. Não deve ser aplicado permanentemente ao Deck inteiro sem um mecanismo claro de entrada/saída do modo. Fonte: [Extended Window Styles](https://learn.microsoft.com/en-us/windows/win32/winmsg/extended-window-styles).

## Proposta a validar no próximo trabalho

1. Prototipar um modo opcional para uso durante jogos. Primeiro escopo: volume, reprodução e iluminação, que não precisam de digitação. Entrada e saída explícitas, com comportamento normal como alternativa.
2. Registrar em uma fixture nativa a origem do evento (mouse, toque ou caneta), a janela em primeiro plano e a sequência de ativação. Separar três problemas: foco do jogo, posição do cursor e captura do mouse. Não assumir que corrigir um resolverá os demais.
3. Examinar a cadeia da janela Tauri e seus filhos WebView2, incluindo o mini navegador. CSS ou bloquear apenas eventos React pode ocorrer tarde demais para impedir ativação do Windows; isso é uma hipótese a verificar na fixture.
4. Para digitar, configurar, abrir menus do Windows ou lançar outro aplicativo, permitir a ativação intencional. Não disputar o foco continuamente nem forçar o jogo à frente depois de cada clique.
5. Testar mouse físico e touch da tela portátil em 4K/DPI real; jogos em janela sem bordas e tela cheia exclusiva; pressão prolongada, sliders, lingueta e Ctrl+Alt+D. Confirmar que o teclado continua no jogo, que o cursor não fica preso/deslocado e que o Deck permanece no monitor escolhido.

Critério para entrega: comportamento confirmado com a tela e jogos do usuário, opção de desativar e nenhuma regressão nos controles, edição ou acessibilidade. Não há promessa de suporte universal a jogos em tela cheia exclusiva. Este documento é proposta, não implementação.
