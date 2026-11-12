# Mac Island & Dock: oportunidades para o Deck Studio

06/11/2026. Análise estática do fonte público 3.0.0, commit `11347634795228e9aff5efcb89f39c9f758113bc`. Não verifica a versão instalada pelo usuário e não mede FPS/latência. Não altera o Deck nem o mod instalado. Relatório externo detalhado: [ANALISE-MAC-ISLAND-DOCK-FONTE.md](ANALISE-MAC-ISLAND-DOCK-FONTE.md).

## Comparação do código

| Before (Deck hoje) | After (proposta, não implementada) | Why |
| --- | --- | --- |
| `src-tauri/src/dock_animation.rs:130`: snapshot via PrintWindow, animação de 220 ms, Bitmap::new por quadro, StretchBlt e espera de 10 ms | Reutilizar buffers e experimentar temporização alinhada ao monitor, mantendo janela real imóvel | Oportunidade concreta de reduzir alocações e irregularidade dos quadros em 4K; ganho depende de medição |
| `src/material.css:108`: transform de 120 ms e estados hover/active | Pequenas transições com continuidade ao inverter o gesto; retorno suave de menus/lingueta | Adaptar o princípio das molas do mod ao ambiente React/WebView, sem copiar efeitos que atrapalhem touch |
| `src/docking.css`: lingueta e lateral com comportamento atual | Opções de tamanho, posição vertical, transparência e movimento da lingueta, preservando monitor | Personalização útil para a tela portátil sem mudar a organização dos widgets |
| `src/material.css:57`: gradientes, sombras e backdrop-filter; `src/App.tsx:759`: CSS de fundo | Separar superfície de vidro, fundo shader e intensidade de movimento | Shader de fundo não substitui composição do vidro nem resolve sozinho fluidez |
| Configurações separadas por área | Presets de movimento Desligado/Discreto/Completo, prévia reversível e opções avançadas agrupadas | Evitar tornar toda personalização uma coleção extensa de campos; preservar Cancelar e preferências locais |

## Prioridade sugerida

1. Medir e aprimorar recolhimento/restauração em 4K: buffers, pacing e preservação de geometria.
2. Unificar feedback de toque, menus e lingueta; animação opcional e sem atrasar a ação.
3. Modelos de vidro/movimento com controles claros; manter os fundos shader como trabalho separado.
4. Avaliar depois uma prateleira temporária de arquivos, aproveitando o arraste nativo que o Deck já possui.

## Limites

- O mod integra-se à barra do Windows/Explorer, inclusive XAML; o Deck é aplicativo Tauri/React. Não transplantar hooks do Explorer para obter acabamento visual.
- Magnificação de ícones estilo dock faz sentido para hover com mouse, mas não como padrão na grade touch: preservar dimensões e área de toque.
- Fonte declara GPL-3.0. Esta pesquisa propõe adaptar conceitos com implementação própria; reutilização literal exige análise de compatibilidade da distribuição e da licença.
- Não houve benchmark comparativo, inspeção da configuração instalada ou promessa de mesma fluidez. Validar toque físico, composição do vidro/WebView e consumo de GPU antes de entregar.

## Fontes primárias

- [Fonte analisado, versão fixa](https://github.com/ramensoftware/windhawk-mods/blob/11347634795228e9aff5efcb89f39c9f758113bc/mods/mac-island-dock.wh.cpp).
- [Molas e preferências de movimento](https://github.com/ramensoftware/windhawk-mods/blob/11347634795228e9aff5efcb89f39c9f758113bc/mods/mac-island-dock.wh.cpp#L3089-L3321).
- [Temporização de quadros](https://github.com/ramensoftware/windhawk-mods/blob/11347634795228e9aff5efcb89f39c9f758113bc/mods/mac-island-dock.wh.cpp#L8391-L8458).
- [Buffers reutilizados da ilha](https://github.com/ramensoftware/windhawk-mods/blob/11347634795228e9aff5efcb89f39c9f758113bc/mods/mac-island-dock.wh.cpp#L26215-L26365).
