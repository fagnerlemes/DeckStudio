# Análise da referência Genie do Windhawk

Data: 06/11/2026. Pesquisa estática para a lista de correções; nenhuma implementação, instalação ou execução do mod. Não comprova fluidez no computador do usuário.

## Referência exata

[MacOS Minimize Animation](https://windhawk.net/mods/macos-minimize-animation), versão **3.2.0**, Abdullah Masood, arquivo `mods/macos-minimize-animation.wh.cpp`. Revisão consultada: [`f6935fd18ae8941fe2ad6da3803b1329433aee0f`](https://github.com/ramensoftware/windhawk-mods/commit/f6935fd18ae8941fe2ad6da3803b1329433aee0f), de 24/10/2026. O cabeçalho declara MIT. A implementação moderna credita Potassiumuncher; o fechamento direcional credita MrCrustyToast. [Fonte e créditos](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L1-L65).

## Como o efeito funciona

O mod captura pixels e desenha uma janela fantasma transparente, sem ativação e sem receber cliques. A janela verdadeira muda de estado por baixo. Não deforma o HWND nem seus controles ao vivo. Na captura comum usa `PrintWindow(..., PW_RENDERFULLCONTENT)`; no fechamento da janela em primeiro plano tenta `BitBlt` da tela. [Captura](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L2106-L2187), [janela fantasma e Direct2D](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L1121-L1154).

- **Modern:** `CalculateLampVertexMacOS` deforma vértices de uma malha. Nos primeiros 30% do progresso deformado, aproxima a extremidade do destino e forma o gargalo; depois recolhe o restante. Um termo senoidal curva as laterais. O progresso usa smoothstep e a restauração percorre a mesma deformação ao contrário. Cada célula recebe pixels por transformação do bitmap brush em Direct2D. [Curva](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L888-L926), [progresso e grade](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L1192-L1226), [desenho por célula](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L1313-L1354).
- **Classic:** remapeia linhas do snapshot com largura e centro variáveis; as linhas mais próximas do destino lideram a deformação. É o padrão configurado em 3.2.0. [Renderer](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L1693-L1776). A menção histórica do README ao padrão Modern na 3.0.0 não altera a configuração atual.

## Reaproveitamento proposto para o Deck

Estas são inferências de engenharia, ainda sem protótipo:

| Antes: referência externa | Depois: adaptação proposta | Motivo |
| --- | --- | --- |
| Hooks globais de operações Win32 | Acionamento pelo fluxo de recolher/restaurar do próprio Deck | O Deck já controla suas transições; não precisa interceptar outros programas. |
| Destino na barra de tarefas obtido por UI Automation | Retângulo real da lingueta, no monitor do Deck | A lingueta é o destino do produto e sua posição é conhecida. |
| Curva orientada verticalmente, com espelhamento para destino acima | Eixos locais orientados à borda da lingueta, convertidos ao desktop apenas na saída | Apenas trocar o ponto de destino não garante um gargalo horizontal correto. |
| Renderização da janela nativa | Snapshot, renderer temporário e sincronização com a janela verdadeira | Evitar flash, duplicação e mudança prematura de geometria. |
| Efeito em janelas top-level | Renderer separado para diálogos internos, possivelmente textura WebGL | Um diálogo HTML não é uma janela Win32 independente; o código C++ não se aplica diretamente. |

Reaproveitar principalmente a matemática da curva, o princípio de deformação por malha e o cuidado na passagem entre imagem temporária e conteúdo real. Concentrar captura, cancelamento, conclusão e liberação de recursos atrás de uma interface pequena do módulo de animação. Para diálogos web, escala/opacidade podem servir de fallback, mas não equivalem visualmente a uma deformação Genie. Uma textura exigiria validar captura de texto, sombras, imagens e conteúdo nativo incorporado; a entrada de dados e o foco devem continuar pertencendo ao diálogo real.

## Limitações e critérios futuros

O autor registra deslocamento inicial em múltiplos monitores e limitações de transparência/Mica; o snapshot não conserva o desfoque vivo. O suporte multimonitor do mod é experimental e desativado por padrão ([configuração](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L227-L231)). Isso impede tratar o mod como solução já validada para o Deck. [Limites declarados](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L66-L90).

A malha moderna usa resolução configurável (8–96; padrão 35), conforme [limites declarados](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L307-L309). O número de células cresce ao quadrado; resolução de malha e quantidade de pixels do snapshot são custos diferentes. O renderer limita o canvas à região entre janela e destino e usa timer de alta resolução com alvo de duas vezes a frequência da tela. Essas escolhas são referências de otimização, não comprovação de desempenho em 4K. [Canvas limitado](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L1062-L1107), [cadência](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L1161-L1190).

Uma implementação futura deve verificar 4K, escalas diferentes, coordenadas negativas, ida e volta, acionamentos repetidos, cancelamento, captura vazia, movimento reduzido e retorno do foco. Escape deve fechar somente o diálogo superior. Preservar o monitor e o retângulo original. A preferência explícita do usuário por animação no atalho prevalece sobre a recomendação genérica da skill Emil de eliminar animações de teclado.

## Licença e método

A declaração MIT permite considerar adaptação, preservando os avisos de copyright e de permissão nas cópias ou porções substanciais utilizadas. Registrar autores, contribuições, revisão de origem e texto de licença junto de qualquer código efetivamente incorporado. Não foi incorporado código nesta pesquisa. [Declaração do mod](https://github.com/ramensoftware/windhawk-mods/blob/f6935fd18ae8941fe2ad6da3803b1329433aee0f/mods/macos-minimize-animation.wh.cpp#L1-L10), [texto MIT da OSI](https://opensource.org/license/mit).

Skills consultadas: `codebase-design` (isolamento da implementação), `research` (fontes primárias e registro), `design-taste-frontend` (exclusão de telas de aplicativos respeitada) e `emil-design-eng` (continuidade, interrupção, foco e movimento reduzido). Validação realizada: leitura estática do código público fixado na revisão acima. Nenhum teste nativo, build ou instalação foi executado.

