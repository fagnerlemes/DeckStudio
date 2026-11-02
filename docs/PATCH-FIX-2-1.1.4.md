# Deck Studio 1.1.4 — Patch Fix 2

**Atualização manual para a versão 1.1.4 com Fix 1 instalado, Windows x64.**

## Melhorias incluídas

- **Saída de áudio:** nos Controles rápidos, o botão que silenciava o áudio agora abre a lista de dispositivos de reprodução. Clique em **Usar** para selecionar caixas de som, fones ou outra saída conectada. A saída atual aparece como **Em uso**. O volume e o controle do microfone continuam no widget.
- **Menu de Arquivos:** clique com o botão direito em um arquivo ou pasta para abrir o menu tradicional do Windows. No toque, mantenha o dedo parado por **2 segundos**. Arrastar para rolar cancela o gesto; soltar após abrir o menu não abre o arquivo por engano. O menu do Deck para adicionar botão não aparece nessa ação.
- **Teclado:** com um arquivo focado, **Shift + F10** ou a tecla de menu também abre suas opções.

## Como aplicar

1. Conclua ou cancele a organização do painel e feche os diálogos e menus abertos.
2. Execute **DeckStudio-1.1.4-Patch-Fix-2-x64.exe**.
3. Confira a pasta de instalação do Deck e avance.
4. Se estiver aberto, inclusive na bandeja, o Deck será fechado e reaberto atualizado. Se estiver fechado, abra normalmente depois.

O programa passa a mostrar **v1.1.4 · Fix 2**. Não é necessário desinstalar nem autorizar novamente os sensores por causa deste patch.

## Como escolher o áudio

Abra **Controles rápidos → Saída de áudio**, conecte o dispositivo desejado e toque em **Usar**. A lista se atualiza enquanto estiver aberta e também oferece **Atualizar** e **Abrir no Windows**.

A escolha altera a saída padrão de reprodução do Windows. Aplicativos que tenham uma saída própria podem manter sua seleção; configurações de chamadas e microfone não são alteradas. Para silenciar a reprodução, reduza o volume a zero. Aumentá-lo também retira um silenciamento anterior do sistema.

## Compatibilidade e preservação

Este patch aceita somente o executável exato da **1.1.4 Fix 1**. A 1.1.4 original precisa receber primeiro o Fix 1. Versões incompatíveis, executáveis modificados e reaplicação são recusados antes da substituição. Este arquivo não é um instalador completo.

Perfis, botões, widgets, layouts, aparência, tarefas, abas de Arquivos, clima, configurações, dados do mini navegador e sensores existentes são preservados. O esquema de configuração permanece 16. O desinstalador e os recursos de sensores/coletor permanecem iguais.

Após sucesso, o patch conserva somente o par anterior `deck-studio.1.1.4-before-fix2.exe` / `uninstall.1.1.4-before-fix2.exe` entre os backups reconhecidos. Arquivos desconhecidos e dados pessoais não são removidos.

As opções do menu de arquivos dependem do Windows, do tipo de arquivo e dos programas instalados. É o menu tradicional; a edição de nome dentro da lista, como no Explorer, não faz parte deste Fix.

## Integridade

Confira os arquivos em `SHA256SUMS.txt`. Esta entrega local não altera o GitHub, o Drive ou o canal de atualização automática.

By Fagner Lemes · Suporte: fagner.lemes@gmail.com
