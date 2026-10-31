# Deck Studio 1.1.0

By Fagner Lemes

## Atualizar a versão 1.0.2

Use **DeckStudio-Patch-1.0.2-para-1.1.0-x64.exe**. O patch aceita a 1.0.2 original, os Fixes 1 a 6 e o Patch Atual. Ele verifica os bytes da versão instalada antes de aplicar a atualização. A versão 1.0.1 e executáveis modificados não são bases compatíveis.

Conclua ou cancele as edições em andamento e execute o patch. Se o Deck estiver aberto, o patch o fecha com segurança e o reabre atualizado. Edições antigas podem pedir confirmação para fechar. Não é necessário desinstalar nem autorizar novamente os sensores já instalados.

Para uma instalação nova, use **DeckStudio-1.1.0-x64-setup.exe**. Escolha apenas um dos pacotes. Perfis, páginas, botões, widgets, tarefas, aparência e dados do navegador permanecem no computador.

## Painel lateral recolhível

O botão de recolher fica no topo do painel lateral. Ao recolhê-lo, resta uma barrinha e a área liberada passa a aceitar mais botões e widgets. O limite antigo de 12 atalhos na interface foi removido; cada página aceita até 120 botões, conforme o espaço disponível.

Clique ou toque na barrinha para abrir o painel por cima do conteúdo. Os itens não mudam de posição durante essa abertura. Recolha pelo botão do painel, tocando fora dele ou pressionando Esc. O botão de fixar volta ao modo lateral permanente. Posições já utilizadas na área extra são preservadas.

## Espaço reservado

Em **Adicionar widget → Espaço reservado**, crie uma área vazia e ajuste sua posição e tamanho em **Organizar**, como nos demais widgets. É possível criar mais de uma reserva. Outros itens não podem ocupar essa área; Ajustar espaços preserva a reserva na posição escolhida.

Você pode arrastar manualmente seu robozinho flutuante do Windows sobre essa área. O Deck não controla o avatar e não possui integração com ChatGPT ou API para isso. O posicionamento manual do robozinho ainda precisa ser conferido no seu ambiente.

## Recolher o Deck inteiro

O botão de duas setas para a esquerda, no topo do Deck, oculta a janela e deixa uma lingueta na borda esquerda do monitor. Clique ou toque nela para restaurar o programa. Essa função preserva o perfil, o painel, o tamanho e a posição da janela, inclusive em tela cheia.

Em **Configurações → Tela e inicialização**, a opção **Animar ao recolher e restaurar o Deck** controla o efeito de encolhimento até a lingueta. Desativada, a troca é imediata. A preferência de movimento reduzido do Windows também é respeitada. Se a captura visual não estiver disponível no driver gráfico, a operação continua sem animação.

## Dados e publicação

A primeira leitura da configuração antiga conserva uma cópia exata em `config.v11.backup.json` antes da migração para o esquema 12. O patch também mantém cópias dos executáveis anteriores na pasta instalada. Não restaure apenas um executável antigo sobre dados já editados na versão nova.

Esta entrega foi preparada para instalação manual. A versão 1.1.0 ainda não foi publicada no GitHub nem disponibilizada pelo canal de busca de atualizações. O arquivo `latest.json` é material de publicação futura, não deve ser importado no painel.

Consulte **VALIDACAO.md** para os testes realizados e **SHA256SUMS.txt** para conferir os arquivos.
