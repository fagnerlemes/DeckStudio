# Deck Studio 1.1.0 · Patch Fix 3

Atualização de 31/10/2026, para **Deck Studio 1.1.0 com Patch Fix 2**.

## Como atualizar

1. Execute `DeckStudio-1.1.0-Patch-Fix-3-x64.exe` e confira a pasta do Deck.
2. Conclua ou cancele as edições abertas antes de continuar. O patch não descarta uma edição em andamento.
3. Continue a atualização. Se o Deck estiver aberto, inclusive na bandeja, ele será fechado e reaberto atualizado. Se estiver fechado, abra-o normalmente depois.
4. Confira **v1.1.0 · Fix 3** na parte inferior do painel lateral.

Este pacote é somente um patch delta; não é um instalador completo. Requer o **Fix 2**. Se estiver na 1.1.0 original, aplique primeiro o Fix 1 e depois o Fix 2. Bases diferentes, modificadas ou já atualizadas são recusadas antes da substituição.

## O que mudou

### Remoção de widgets

Corrigida a tela em branco ao remover o mini navegador. A mesma correção protege a remoção de Armazenamento. O restante do painel continua acessível depois da exclusão.

### Organização e widgets novos

Quando não houver espaço, o widget novo pode aparecer temporariamente abaixo do painel e o Deck entra em Organização. Para concluir, encaixe o widget na área original, movendo ou redimensionando os quadros.

Se tentar concluir ou salvar ao fechar antes de encaixá-lo, o Deck permite **Continuar organizando** ou **Cancelar inclusão**. Cancelar a inclusão remove apenas os novos widgets pendentes e mantém as outras edições no rascunho. **Cancelar edição** continua descartando todo o rascunho. Layouts antigos já maiores são preservados.

### Pastas

- Os controles de navegação ficam junto ao título, liberando espaço para a lista.
- Use a seta para recolher o topo. A pesquisa permanece visível; a pequena aba superior traz os controles de volta.
- Nos três pontos, escolha **Lista** ou **Ícones grandes**. A preferência é salva separadamente para cada widget.
- Na lista, quando houver largura suficiente, a coluna **Modificado em** mostra a data e a hora de modificação dos arquivos e pastas, no horário local do Windows.
- Ícones grandes distribui os itens em uma grade que acompanha o tamanho do widget.
- No formato compacto, os comandos **Pasta inicial** e **Atualizar pasta** também podem ser acessados pelos três pontos.

A busca filtra os nomes da pasta exibida. Navegar continua sem alterar a pasta inicial salva. O widget não move, renomeia ou exclui arquivos.

### Limpeza dos backups de atualização

Após aplicar e conferir a atualização, o patch remove as cópias antigas de executáveis criadas pelos patches e mantém apenas o par anterior mais recente:

- `deck-studio.1.1.0-before-fix3.exe`
- `uninstall.1.1.0-before-fix3.exe`

A limpeza se limita aos nomes conhecidos de backups na pasta de instalação. Não percorre subpastas nem remove configurações, arquivos pessoais, sensores ou o monitor de jogos. Se um backup antigo estiver em uso, ele fica preservado para uma próxima atualização. A limpeza não altera o arquivo de versões no Drive.

## Preservação e compatibilidade

Perfis, widgets, botões, tarefas, layouts, aparência, atalhos de teclado e dados do navegador são preservados. Sensores e coletor de jogos não são reinstalados nem reiniciados pelo patch.

A configuração passa para o esquema 15, com uma cópia exata do formato anterior em `config.v14.backup.json`. As escolhas de visualização e recolhimento de Pastas acompanham o backup do painel. Não faça downgrade trocando manualmente o executável: versões anteriores não reconhecem os novos campos.

Esta entrega é manual pelo Drive. Não altera o canal de atualizações do GitHub e não instala o patch automaticamente no computador do usuário.

## Validação

Compilação Windows, lógica, interface e uso nativo de Pastas foram conferidos em ambientes isolados. Foram testados datas reais de arquivos, visualizações, pesquisa com o topo recolhido, persistência, remoção do navegador nativo e bloqueio de conclusão com widgets fora da área.

O pacote final foi validado sobre uma cópia da base Fix 2, incluindo preservação dos dados, limpeza de backups e recusas de bases incompatíveis. O fluxo de fechamento e reinício foi validado com o mesmo empacotador e executáveis de teste isolados. Touch físico e reprodução longa de vídeos permanecem para conferência em uso.
