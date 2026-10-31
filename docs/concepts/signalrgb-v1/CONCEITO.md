# Widget Iluminação — proposta visual

Status: conceito aprovado pelo usuário; implementação no Patch Fix 4 da versão 1.0.2. Esta imagem permanece como referência de proposta. Na implementação, a pedido do usuário, as cores preservam o efeito Visor em vez de ativarem Cor fixa automaticamente. Botões arredondados e amostras maiores e mais vivas foram reforçados após a revisão visual.

A consulta de leitura à API local em 31/10/2026 retornou HTTP 200 após a ativação do Pro, com efeito Visor e brilho de 100%. Os 70% da prévia são apenas um estado ilustrativo.

- Ampliado: conexão, ligar/apagar, brilho, efeito atual, cores rápidas e seletor de cor personalizada.
- Compacto: ligar/apagar e brilho; cores e efeitos pelo menu.
- Escolher uma cor rápida deve aplicar Cor fixa, sem sugerir que todos os efeitos possuem um parâmetro universal de cor.
- Desligado: propor botão de energia em vermelho e texto Apagado. Manter o comando para voltar a ligar acessível.
- Os tamanhos mínimos, o retorno de erros e o mapeamento de comandos ainda serão definidos e testados na implementação.

Imagem: widget-iluminacao.png. Gerada com a ferramenta integrada image_gen; sem CLI alternativa. Referência de estilo: docs/presentation-1.0.2/inputs/painel.png.

## Prompt utilizado

Use case: ui-mockup.
Create a crisp, carefully designed visual proposal for a new "Iluminação" widget in the Windows desktop app Deck Studio. The attached screenshot is a STYLE REFERENCE for the existing app only: use its dark translucent glass widgets, slightly glowing rounded edges, subtle diagonal glass reflection, Segoe UI-like readable sans-serif text, navy base with cyan and muted violet light. Do not recreate the whole dashboard. Design only TWO size variants of the same widget, shown together on a dark navy ambient blue/plum background, as a product UI design review. This is a still mockup, not implemented software.
Wide landscape image around 1600x1050, no perspective, no laptop or hardware. One large widget on the left, one compact nearly square widget on the right. Top left headline "Iluminação no Deck". Under it small sentence "Controle do SignalRGB, no seu painel." Tiny top-right caption "PROPOSTA VISUAL". Plenty of room to read the controls; no crowded labels. Avoid oversized glow, neon rainbows around edges, gradients across text or excessive fake 3D. Match the real app rather than a futuristic sci-fi dashboard.

Left widget: label outside above "Ampliado". Size approx 800px wide by 670px high. It must look like a real responsive desktop widget, not a huge settings dialog.
Internal header: a small outlined cyan lightbulb icon and title "Iluminação", at far right a 44px touch-sized three-dots menu.
Below the header, on the left a small green status dot and "SignalRGB conectado"; on the right one clear power button showing a power symbol and the word "Ligado". The button is cyan-tinted when on. No duplicate switches.
Next block: label "Brilho", value "70%" aligned right, and a generous blue slider with its thumb precisely at 70 percent, thick enough for touch.
Next block: label "Efeito atual"; a wide dark translucent selection field containing small decorative effect icon, the name "Visor", and a down chevron on the right. The dropdown is closed. No invented devices, no fan speed controls.
Next block: label "Cores rápidas". A single row of six circular color buttons (blue, cyan, green, warm amber, pink, white) followed by one circular multicolor custom-color picker button with a small plus sign. All buttons at least 48px, evenly spaced. None of these palette buttons appears selected because the effect Visor is active.
Below this row, one small readable helper line "Escolher uma cor ativa o modo Cor fixa."
Keep paddings consistent, clear spacing between the three functional blocks, no unrelated visualizations, no giant empty gaps.

Right widget: label outside above "Compacto". Width approx 350px and height approx 350px. Top header small lightbulb, title "Iluminação", and three-dots menu with proper touch padding. A small green connected indicator may sit by the header icon. Middle: one prominent but restrained circular power button, cyan outline, power glyph, with text "Ligado" beneath. Bottom: "Brilho" on left and "70%" on right with a blue slider below whose thumb is at 70 percent. Keep the slider away from the bottom edge with visible padding; do not clip it. No color row or effect selector inside this compact variant.
Below this small widget, outside it, two short explanatory lines: "Ligar/apagar e ajustar o brilho." and "Cores e efeitos no menu de opções."
The compact card should be vertically centered roughly with the larger card's upper-middle, leaving intentional space for the explanation below.

At bottom left unobtrusive footer "Deck Studio · Integração SignalRGB".
All Portuguese text and accents must be exact, no fake status reading beyond the simulated 70 percent, no price badges, no download buttons. These are proposed controls for a real app; prioritize believable sizes, legibility, accessibility and coherent spacing. It must be visibly clear that it is a proposal rather than a screenshot of an already implemented feature.
