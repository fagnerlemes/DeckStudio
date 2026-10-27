# Deck Studio 0.4.2

- **Desfoque ajustável:** Configurações → Fundo e iluminação → Desfoque do fundo. De 0 a 60 px, com 32 px como padrão. Afeta as luzes e o vidro do painel; textos e ícones permanecem nítidos. A escolha é salva e entra no backup.
- **Ajustar espaços:** botão no topo do painel, com prévia antes de aplicar. Reorganiza a página em faixas alinhadas. Música fica com dois espaços de atalho, Controles e Tarefas aproveitam a largura livre; com Rede, os quatro widgets ocupam a mesma fileira. Os 12 atalhos continuam quadrados. A ação reorganiza posições e dimensões, preservando todo o conteúdo e as preferências. O navegador fica ao lado dos atalhos no formato de vídeo 6 × 6; pode ser redimensionado depois.
- **Player compacto:** Música passa de 8 × 4 para 6 × 3 células, ou dois atalhos lado a lado. Na atualização, seu canto superior esquerdo e os vizinhos permanecem no lugar. Use Ajustar espaços para preencher as sobras entre widgets. Organizar continua permitindo o arraste livre.
- **Vídeo dentro do widget:** a tela cheia do vídeo agora preenche apenas a área do mini navegador. A janela do Deck mantém tamanho, posição e estado. Esc funciona quando o vídeo está em foco. Verificado em WebView2 real, com o Deck em janela e em tela cheia.
- **Topo e lateral:** busca centralizada, título repetido removido, opções de renomear/excluir ao lado do perfil selecionado. Páginas e ações compartilham uma faixa compacta.
- **Configurações:** duas colunas em telas largas, uma coluna em janelas estreitas, textos maiores e botões de aplicar/cancelar sempre acessíveis.
- **Controles rápidos:** Bluetooth substitui Configurar tela no widget e deixa o topo. Volume, áudio e microfone continuam disponíveis. Desligamento permanece no topo, com confirmação.

## Atualizar sem desinstalar

Na versão **0.4.1**, encerre o Deck Studio pelo ícone da bandeja e execute **DeckStudio-Patch-0.4.1-para-0.4.2-x64.exe**. O patch valida a base original, aplica um delta e mantém `deck-studio.0.4.1.backup.exe` para recuperação do executável.

Para uma instalação nova ou outra versão, use **Deck Studio_0.4.2_x64-setup.exe**. O instalador completo também atualiza sem exigir desinstalação manual. Perfis, atalhos, ícones, tarefas, layout e dados do navegador ficam na mesma pasta local. Os pacotes não têm assinatura digital de distribuição.

O desenvolvimento não substituiu a instalação em uso. Instalador e patch foram conferidos em cópias isoladas; hashes e relatórios acompanham a entrega.

## Dados e compatibilidade

O esquema passa a 6. Configurações antigas recebem o desfoque padrão e o novo tamanho do player; o arquivo original é preservado em `config.v<origem>.backup.json`. Backups dos esquemas 1 a 6 podem ser restaurados. Versões anteriores do programa não devem abrir o arquivo já migrado. Login dos sites continua separado do backup do painel.

O encaixe preserva posições reservadas aos 12 atalhos mesmo que alguns ainda não tenham sido criados. Páginas com poucos widgets podem continuar tendo área livre; páginas com muitos widgets ou atalhos legados podem ocupar mais linhas. O ajuste não adiciona nem exclui conteúdo e só acontece quando você aplica a distribuição.
