# Deck Studio 1.2.0 · Fix 2

Correções para validação do usuário, mantendo o número 1.2.0. Patch incremental compatível com a 1.2.0 original e a 1.2.0 · Fix 1 oficiais, verificadas por hash. Não é instalador completo e não atualiza bases 1.1.x diretamente.

## Alterações

- Genie de diálogos: elimina a animação CSS de entrada concorrente, mede o quadro sem transformação e sincroniza as faixas numa única linha de tempo. As cópias visuais não são mais interpretadas como diálogos abertos. Mantém desfoque de fundo durante a transição, foco ao fechar, duração, opção desligada e movimento reduzido.
- Fundo: shaders e editores GLSL/CSS fluem juntos na coluna esquerda; cores começam no topo da direita, seguidas de paleta, modelos clássicos e imagem. Prévia e cartões menores, sem os espaços de alinhamento entre colunas independentes.
- Lingueta: personalização junto aos controles de tela, prévia local preservada. Orientação dentro da seção expansível para não deixar um bloco vazio quando recolhida.
- Central: largura limitada ao quadro, inclusive nomes compridos de dispositivos; ícones/textos dos botões alinhados. Mixer usa os ícones reais dos executáveis, com cache e alternativa para sistema/ícone indisponível.
- Adicionar widget: janela horizontal com duas colunas e uma coluna em janelas estreitas.
- Atalho: consulta o estado real do auxiliar ao abrir as Configurações. Se estiver parado, informa a falha e Aplicar configurações tenta reativar a combinação existente. Um conflito continua sendo informado. Salvamentos comuns e a criação inicial do painel não dependem dessa tentativa. Falhas nativas de recolhimento/restauração deixam de ser descartadas silenciosamente.

## Atalho: limite da confirmação

O caminho externo do auxiliar foi testado em instalação privada: abrir o Deck encerrado, recolher/restaurar, preservar posição/tamanho, conflito de combinação e reinício do auxiliar. A falha intermitente do usuário não foi reproduzida. Nesta máquina, as proteções do TelaSync cobriam os monitores 1 e 2; a regra de trazer o Deck à frente continuava sendo acionada enquanto essa proteção permanecia acima dele. O teste foi concluído no monitor 3, sem alterar ou remover as proteções.

## Instalação e preservação

Executar `DeckStudio-1.2.0-Patch-Fix-2-x64.exe`. Concluir edições e fechar diálogos antes da atualização. O patch fecha o Deck com segurança e o reabre quando já estava em execução; preserva perfis, layouts, atalhos, dados locais, sincronização e recursos auxiliares. Mantém o par anterior para reversão. Bases divergentes e reaplicação são recusadas.

Fix 1 e 1.2.0 original permanecem arquivados separadamente. Esta entrega não publica nem promove a 1.2.0 no GitHub. Fluidez percebida, toque físico e uso prolongado ainda precisam da validação do usuário.
