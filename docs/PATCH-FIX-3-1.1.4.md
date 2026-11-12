# Deck Studio 1.1.4 — Patch Fix 3

**Atualização manual para quem está com a 1.1.4 Fix 2 instalada, Windows x64.**

## O que muda

- Identificar uma janela preserva o destino original do botão, os argumentos e a pasta de trabalho do atalho. O executável da janela passa a ser salvo separadamente.
- Aplicativos nativos com uma janela vinculada podem ser iniciados novamente depois de fechados.
- Janelas principais ocultas na bandeja podem ser restauradas; quando não há janela disponível, o Deck pode chamar o comando original para solicitar a abertura da interface.
- Reconhecimento da interface do cliente Steam hospedada em `steamwebhelper.exe`, dentro da mesma instalação. Atalhos para jogos não usam essa associação.
- Novos botões usam **Alternar**: abrir quando fechado, trazer à frente ou minimizar quando já estava ativo. As opções anteriores e a identificação manual ficam recolhidas em **Compatibilidade e identificação**, preservando as escolhas existentes.

## Como instalar

1. Conclua ou cancele a organização do painel e feche os diálogos e menus do Deck.
2. Execute **DeckStudio-1.1.4-Patch-Fix-3-x64.exe**.
3. Confira a pasta de instalação e avance. O patch confirma a base exata antes de substituir o executável.
4. Se o Deck estiver aberto, inclusive na bandeja, será fechado e reaberto atualizado. Se estiver fechado, abra normalmente depois.

O programa deve mostrar **v1.1.4 · Fix 3**. Não precisa desinstalar nem autorizar novamente os sensores por causa deste patch.

## Teste recomendado com o Steam

Se o botão existente já foi alterado para apontar para `steamwebhelper.exe`, corrija o destino para `steam.exe` ou recrie o botão arrastando o atalho original do Windows (`.lnk`). A correção preserva o comando daqui em diante, mas não consegue reconstruir parâmetros que tenham sido perdidos anteriormente.

1. Confira o destino e use **Alternar** em **Compatibilidade e identificação**, caso o botão antigo esteja em outro modo.
2. Com o Steam encerrado, clique no botão: deve abrir.
3. Com a janela ativa, clique novamente no Deck: deve minimizar. Clique de novo para restaurar.
4. Feche a janela do Steam deixando-o na bandeja e clique no Deck: confira se a interface volta.
5. Encerre o Steam completamente e repita a abertura pelo Deck.

Você pode usar atalhos `.lnk`; não é necessário procurar manualmente o `.exe` em todos os casos. Atalhos web ou de jogos podem precisar dos parâmetros próprios de abertura. Se houver mais de uma janela compatível, o Deck poderá pedir uma escolha.

## Preservação e compatibilidade

O patch aceita somente a **1.1.4 Fix 2** de base conhecida. Outras versões, executáveis modificados e reaplicação são recusados. Não é um instalador completo.

Perfis, botões, widgets, layouts, aparência, tarefas, abas de Arquivos, clima, dados do navegador e sensores são preservados. A configuração passa ao esquema 17 para guardar o executável da janela separadamente. Na primeira leitura da configuração anterior, o Deck conserva uma cópia exata em `config.v16.backup.json`.

O desinstalador e os recursos de sensores/coletor permanecem iguais. Após sucesso, fica somente o par anterior `deck-studio.1.1.4-before-fix3.exe` / `uninstall.1.1.4-before-fix3.exe` entre os backups reconhecidos da instalação. Arquivos desconhecidos não são removidos.

## Limites deste teste

O ciclo de abrir, minimizar/restaurar, ocultar na bandeja e encerrar/reabrir foi validado com uma aplicação Windows isolada. A confirmação com o Steam real será feita por você. Alguns programas não mantêm uma janela restaurável ou não respondem a uma nova execução; o Windows também pode negar a transferência de foco.

Este pacote inclui as correções dos atalhos e da bandeja. A busca/alinhamento do clima e o atalho global para iniciar o Deck quando totalmente fechado continuam como melhorias pendentes.
