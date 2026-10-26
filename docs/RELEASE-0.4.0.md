# Deck Studio 0.4.0 — novidades e uso

- Painel em grade invisível de 24 × 14 células, com composição padrão para 12 atalhos e os oito widgets. Organizar mantém exatamente as dimensões e posições; arraste o quadro inteiro. Soltar sobre um quadro do mesmo tamanho troca as posições. Em áreas ocupadas por tamanhos diferentes, a posição é recusada. Alt + setas move para células livres. Clique no quadro em Organizar para editar ou remover.
- Botões sempre quadrados, ícones e nomes maiores, cores de destaque mais vivas. Ícones de CPU/GPU/RAM maiores e valores ampliados.
- Janela inicial em proporção 16:10 baseada em 2560 × 1600, reduzida proporcionalmente quando o monitor atual não comporta esse tamanho. A composição escala uniformemente; janelas muito pequenas usam rolagem interna para preservar a proporção.
- Relógio centralizado sobre paisagem própria: dia entre 06:00 e 17:59, noite entre 18:00 e 05:59, usando o horário local. Não é uma previsão meteorológica nem usa localização.
- Configurações → Fundo e iluminação: sete modelos prontos (azul, violeta, oceano, esmeralda, rosa, âmbar e grafite), cor personalizada e intensidade das luzes.
- Editor → Ícone do aplicativo: extrai uma imagem do executável selecionado. Buscar ícones pesquisa o catálogo público Iconify e salva a escolha como PNG dentro do painel. A busca precisa de internet; o uso posterior e o backup funcionam offline. A identificação da coleção e licença acompanha o ícone quando fornecida pelo catálogo.
- Configurações → Backup do painel: exporta perfis, páginas, posições, tarefas, destinos, imagens e aparência para um arquivo JSON. Restaurar mostra confirmação e guarda uma cópia do painel anterior. Monitor, tela cheia e inicialização do Windows são mantidos conforme o computador atual. Não inclui programas instalados, cookies, senhas ou histórico de navegação.
- Atalhos com destino ausente exibem Corrigir destino. Clique para selecionar o local correto; o restante do painel continua funcionando.

## Instalar ou atualizar

Se você está na **0.3.0**, encerre o Deck Studio pelo ícone da bandeja e execute **DeckStudio-Patch-0.3.0-para-0.4.0-x64.exe**. O patch verifica a versão e a base binária, aplica somente o delta e guarda o executável anterior. Não exige desinstalação. Não apaga o diretório de dados do usuário.

Para uma instalação nova ou outra versão de origem, use **Deck Studio_0.4.0_x64-setup.exe**. A assinatura digital de distribuição não está configurada.

## Login do mini navegador

O mini navegador usa WebView2 com armazenamento próprio em `browser-data`, dentro dos dados do Deck Studio. Cookies persistentes podem manter o login após reiniciar, conforme as regras e expiração de cada site. Abrir no navegador externo usa a sessão daquele navegador; não transfere a sessão para o painel. Google e outros provedores podem recusar autenticação incorporada. Não há cópia de cookies nem simulação de outro navegador para contornar bloqueios.

Referências técnicas: [Microsoft — armazenamento do WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/user-data-folder), [Google — política OAuth](https://developers.google.com/identity/protocols/oauth2/policies), [Iconify API](https://iconify.design/docs/api/), [referência de degradês enviada pelo usuário](https://cssgradient.io/gradient-backgrounds/).

## Arte do relógio

Gerada com a ferramenta integrada imagegen, sem fotos de terceiros. Arquivos: `public/landscapes/night.png` e `public/landscapes/day.png`.

Prompt noturno: “Create a single landscape asset for a desktop clock widget, no UI, no text, no numbers, no border. Cinematic stylized alpine mountain landscape at blue hour: dramatic jagged navy mountain range in the bottom half, dark pine silhouettes at bottom, indigo and subdued violet sky above with a delicate peach glow on the horizon. Sophisticated digital matte painting, crisp angular rocky peaks, layered atmospheric depth, subtle natural detail. Wide landscape 3:2 composition. Upper left and upper middle should be uncluttered dark blue sky, suitable for large white time text overlaid later. Landscape alone fills entire image, no devices or mockups.”

Prompt diurno: “Edit this mountain landscape into bright daytime: retain exact composition and same mountains, pine forest, valley and sky framing. Crisp blue daytime sky and soft sunlight on snowy peaks. Calm natural daylight. No text, clocks, UI, borders, logos or devices. Keep upper sky uncluttered. It will be background for white clock text with a dark CSS overlay later.”
