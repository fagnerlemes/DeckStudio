# Abas do Edge — Deck Studio 1.2.2

Esta extensão é opcional. O patch funciona sem ela; nesse caso, os atalhos continuam abrindo endereços pelo Windows.

1. Guarde esta pasta em um local permanente.
2. Execute Instalar.cmd. Não precisa de administrador. Isso registra somente o auxiliar do Deck para seu usuário do Windows.
3. No Edge, abra edge://extensions, habilite Modo de desenvolvedor e escolha Carregar sem compactação. Selecione esta pasta.
4. Clique no ícone da extensão para conectar. Use um único perfil do Edge para esta integração.

Ao clicar em um atalho de site no Deck, a extensão procura o endereço completo entre as abas desse perfil. Se encontrar, ativa a aba e sua janela. Caso contrário, abre uma aba. Caminhos e parâmetros diferentes são considerados páginas diferentes; não tenta adivinhar pela marca ou título do site. Não acessa o conteúdo das páginas nem envia a lista de abas ao Deck.

A permissão de abas permite comparar os endereços; a de comunicação nativa permite receber pedidos do Deck. Não há servidor na rede. A conexão local é restrita ao usuário do Windows. Não é necessário ativar depuração remota do Edge.

Para remover: remova a extensão no Edge e execute Remover.ps1. A remoção não altera suas abas nem o Deck. Se atualizar o auxiliar com o Edge aberto, feche o navegador antes de executar Registrar.ps1 novamente.

