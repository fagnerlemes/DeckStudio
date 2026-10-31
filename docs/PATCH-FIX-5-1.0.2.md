# Deck Studio 1.0.2 — Patch Fix 5

Correções cumulativas sobre a versão 1.0.2 original e os Fixes 1, 2, 3 e 4. A versão continua sendo **1.0.2**. Este pacote é somente um patch; não exige reinstalar o programa.

## O que mudou

- **Iluminação:** botão de energia sem recorte no tamanho 3 × 3; nos formatos horizontais, energia à esquerda, brilho e efeito à direita. As opções aparecem progressivamente: efeito a partir de 5 × 3, cores em 5 × 4 e controles completos em 5 × 5 ou 4 × 6. Nos formatos estreitos, as demais opções continuam acessíveis pelos três pontos. Tamanho inicial e máximo de 6 × 7.
- **Controles rápidos:** tamanho máximo de 9 × 4. O limite de largura preserva o modelo inicial de 9 × 3 e seus dois espaços livres. O mínimo permanece 3 × 3.
- **Seletores do programa:** listas arredondadas com o visual do Deck, rolagem, seleção por teclado e controles adequados ao toque. As listas se posicionam dentro do widget ou da janela de configuração. Isso vale para efeitos, monitor, ações dos botões, unidades, player, zoom e demais seletores.
- **Rede:** em quadros com 4 ou 5 células de largura e pelo menos 4 de altura, os gráficos ficam à direita dos valores de download e upload. Em 3 × 3, permanecem os valores sem gráficos.
- **Música:** mínimo reduzido para 3 × 3, do tamanho de um botão. Em 3 × 3 até 4 × 4, a capa ocupa o quadro, com progresso e controles de anterior, reproduzir/pausar e próxima faixa. Os três pontos continuam acessíveis. Ao ampliar, retornam nome, artista e tempos. Sem capa disponível, permanece o símbolo de música.

Quadros de Iluminação e Controles rápidos já salvos acima dos novos limites são reduzidos no próprio lugar. Os quadros vizinhos não são reorganizados. Perfis, atalhos, tarefas, aparência, sessões do navegador e preferências continuam preservados.

## Como aplicar

1. Encerre o Deck Studio pela bandeja do Windows.
2. Execute `DeckStudio-1.0.2-Patch-Fix-5-x64.exe`.
3. Confira a pasta da instalação e conclua o patch.
4. Abra o Deck Studio novamente.

O patch aceita somente os executáveis originais da 1.0.2 ou dos Fixes 1–4. Recusa outras versões, arquivos alterados, executáveis em uso e reaplicação. Guarda o executável anterior como `deck-studio.1.0.2-before-fix5.exe`.

O serviço de sensores já autorizado é preservado; este patch não reinstala nem reinicia o serviço. Não é necessário autorizar novamente a leitura de temperatura por causa destas alterações.

## Validação

- Compilação TypeScript/Vite e compilação Windows em modo release.
- 45 testes de lógica aprovados, incluindo mínimos/máximos e preservação do layout inicial.
- 51 cenários de interface verificados entre a execução de regressão e as reexecuções das falhas corrigidas. Um dos cenários percorre os 20 tamanhos permitidos de Iluminação, de 3 × 3 até 6 × 7.
- Verificação nativa em WebView2, com dados isolados: estado real do SignalRGB, seletor dentro do quadro, fechamento por Esc, tamanho compacto e persistência. Nenhum comando de alteração de iluminação foi enviado neste teste.
- Aplicação do patch validada em cópias isoladas das cinco bases aceitas, com conferência do executável resultante, backup, desinstalador e arquivos de sensores; casos de recusa também conferidos.

As verificações de interface foram feitas com mouse e teclado. Toque físico e avaliação visual no monitor do usuário ficam para a revisão do usuário. A instalação real e os dados do painel não foram usados como destino de teste.

O pacote está preparado para distribuição pelo Drive. Esta entrega não foi publicada no GitHub.
