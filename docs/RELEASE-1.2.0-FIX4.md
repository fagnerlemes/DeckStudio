# Deck Studio 1.2.0 · Fix 4

Patch incremental para a 1.2.0 original e os Fixes 1, 2 e 3 oficiais, conferidos por hash. Mantém a versão 1.2.0. Não é um instalador completo e não atualiza a série 1.1.x diretamente.

## Alterações

- Arrastar atalhos `.lnk` de aplicativos registrados no Windows, incluindo o atalho ChatGPT relatado, cria um botão com nome e ícone. A abertura usa a identidade estável do aplicativo no Windows, sem depender de uma pasta versionada de executável. A importação não executa o aplicativo nem modifica o atalho original.
- Aplicativos indisponíveis neste computador recebem uma mensagem para instalação ou edição do botão. Atalhos tradicionais, argumentos de executáveis, pastas e sites mantêm o comportamento anterior.
- Tela e inicialização: fechamento e personalização da lingueta ocupam a coluna do atalho. Espaçamentos e textos mais compactos; prévia menor com tamanho, posição e opacidade ao lado. O tamanho real da lingueta salva não é alterado automaticamente. Aplicar confirma; Cancelar descarta o rascunho.
- As ações de adicionar mostram rótulos visíveis “Widget” e “Botão”, inclusive na barra compacta. Widget usa o ícone de grade; Botão mantém o sinal de adicionar. As ações continuam separadas e acessíveis por teclado e toque.

## Instalação e compatibilidade

Execute `DeckStudio-1.2.0-Patch-Fix-4-x64.exe`. Conclua as edições antes de instalar. O patch fecha e reabre o Deck com segurança, mantém os dados e guarda o par anterior para reversão. Recusa bases desconhecidas ou alteradas e reaplicação.

Ao sincronizar ou transferir um painel com os novos atalhos de aplicativos do Windows, atualize os dois PCs para o Fix 4. A versão anterior não entende esse tipo de destino. O aplicativo correspondente precisa estar instalado no PC de destino. A reversão recupera o painel anterior à atualização e mantém uma cópia importável das alterações recentes.

O suporte deste patch é ao arraste de arquivos de atalho `.lnk`, como os da Área de Trabalho. Itens virtuais arrastados diretamente de listas do Windows sem um arquivo de atalho não foram adicionados neste patch.

Não inclui a pauta de foco/toque durante jogos nem mudanças no TelaSync. Não reinstala o efeito Genie. Instalação pessoal e publicação no GitHub não fazem parte dos testes.

## Validação

Consulte [VALIDATION-1.2.0-FIX4.md](VALIDATION-1.2.0-FIX4.md). A importação real do ChatGPT foi testada em leitura, e a abertura foi exercitada com a Calculadora do Windows. O gesto físico de arrastar na tela do usuário depende de confirmação após instalar o patch.
