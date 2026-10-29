# Deck Studio 0.5.0

## O que mudou

- O vidro de atalhos e widgets ficou translúcido: as luzes do fundo atravessam a superfície. Cor, brilho e desfoque continuam ajustáveis; textos e ícones permanecem nítidos.
- Em **Organizar**, arraste as bordas ou os cantos de um widget para redimensioná-lo. O tamanho encaixa em células inteiras ao cruzar a metade da célula. A expansão para ao encontrar outro bloco ou a borda do painel. Os atalhos permanecem quadrados e os vizinhos não se movem.
- Rede aceita uma coluna de **3 × 6 células**, equivalente a dois atalhos empilhados, e passa download/upload para a vertical. Controles rápidos reduzidos mostram os ícones com dicas, mantendo o volume. Calendário e música também se adaptam ao formato.
- Novos widgets opcionais: **Temp. CPU**, **Temp. GPU** e **Armazenamento**, com escolha da unidade e espaço livre, usado e total. Nenhum deles é inserido automaticamente sobre seu layout.
- O controle de música preserva o player selecionado quando o vídeo do mini navegador toma a sessão ativa do Windows. Para o YouTube Music instalado, a compatibilidade pode acionar os controles acessíveis da janela correta, sem enviar teclas ao vídeo.
- A coleta de mídia, áudio e sensores usa solicitações independentes para que a espera de um canal não bloqueie os demais.

## Atualizar sem desinstalar

1. Encerre o Deck Studio pelo ícone da bandeja.
2. Se estiver na **0.4.4**, execute `DeckStudio-Patch-0.4.4-para-0.5.0-x64.exe`.
3. Para primeira instalação ou outra versão, execute `Deck Studio_0.5.0_x64-setup.exe`. O instalador completo também atualiza sem desinstalação manual.

O patch contém o delta do executável e os novos componentes de sensores. Preserva uma cópia do executável e do desinstalador anteriores. Só aceita a base oficial 0.4.4; bases diferentes, arquivo em uso e reaplicação são recusados.

Para executar sem instalar, extraia **todo** `DeckStudio-0.5.0-portable-x64.zip`. Mantenha `sensors-0.5.0` ao lado de `DeckStudio.exe`; o executável sozinho não contém o leitor da CPU. Essa edição também usa a pasta de dados do Deck no perfil do Windows, não um perfil portátil dentro do ZIP.

Perfis, imagens, tarefas, caminhos e posições são preservados. A migração para o esquema 7 salva a configuração original em `config.v6.backup.json` antes da mudança. Também é possível exportar um backup pela interface.

**Esta entrega não atualizou automaticamente a instalação em uso.** O instalador e o patch foram executados apenas em cópias isoladas durante a validação.

## Temperaturas em outro computador

O leitor integrado usa LibreHardwareMonitorLib; não exige o aplicativo gráfico Libre Hardware Monitor, TURZX ou HWiNFO aberto.

- **CPU:** instale o driver PawnIO uma vez em cada PC, caso ainda não exista. Use **Ativar sensores** no widget para abrir o instalador oficial incluído. A instalação é uma escolha explícita e pode pedir autorização do Windows. Não é necessário selecionar a edição irrestrita de desenvolvedor nem informações de depuração.
- Com o driver instalado, se a leitura exigir elevação, use **Autorizar leitura**. Apenas o processo do leitor recebe autorização de administrador, válida para aquela sessão. A interface e o mini navegador continuam sem elevação. Encerrar o Deck encerra o leitor; uma nova abertura pode pedir autorização novamente.
- **GPU NVIDIA:** tenta primeiro a API NVML do driver instalado. Neste PC, a RTX 4070 Ti funcionou por essa via. Para outros fabricantes, tenta o leitor integrado; a disponibilidade depende do hardware, driver e permissões.
- CPU prioriza Package/Tctl/Tdie e, na ausência deles, o sensor de CPU mais quente disponível. GPU prioriza o núcleo; com várias GPUs NVIDIA, exibe a maior temperatura e identifica o dispositivo. Não é temperatura ambiente nem uma estimativa derivada do uso.
- Sensores indisponíveis ou dados antigos aparecem como traço. O aplicativo não inventa leituras nem garante compatibilidade com todo computador.

As leituras de temperatura e armazenamento são atualizadas a cada cinco segundos enquanto a página está visível. Na bandeja, o leitor autorizado pode permanecer ocioso, sem novas amostras. Não é criado um serviço permanente adicional do Deck. O PawnIO é um driver do sistema compartilhável por outros leitores e não é removido ao desinstalar o Deck.

Armazenamento mostra volumes lógicos que o Windows apresenta como locais/removíveis. Partições de um mesmo SSD aparecem separadas; algumas unidades virtuais também podem aparecer. Capacidade é exibida em GiB/TiB. A seleção é salva; se a unidade sumir, o widget informa sua indisponibilidade.

## Organizar e adaptar

O modo de edição mantém as mesmas posições e dimensões. Arraste o centro para mover e as bordas para dimensionar. **Esc** cancela o arraste atual. Com o widget em foco, **Alt + setas** move e **Alt + Shift + setas** altera largura/altura.

Cada widget tem um mínimo que protege seu conteúdo: armazenamento 4 × 4; temperaturas 3 × 4; Rede em retrato 3 × 4; calendário em retrato 6 × 7; navegador 6 × 4. Outros limites variam com a largura. Os números são células da grade fina, não quantidades de atalhos. Um atalho ocupa 3 × 3.

O painel continua abrindo em 16:9, proporcional ao monitor atual, e não redistribui seu layout ao atualizar. O modelo inicial coube sem rolagem nos cinco tamanhos testados, de 1280 × 720 a 3840 × 2160. Páginas personalizadas maiores podem precisar de mais espaço ou outra página.

## Música e limites de validação

Use **Opções de música → Aplicativo de música** para fixar o YouTube Music. A preferência automática mantém a sessão escolhida enquanto ela existir. O modo de compatibilidade usa teclas multimídia apenas quando o player escolhido é a sessão ativa; se outro player estiver ativo, tenta o controle direcionado e depois o transporte nativo, sem enviar teclas globais a ele.

O teste real confirmou pausar/retomar o YouTube Music instalado enquanto uma sessão de vídeo WebView2 era a ativa, preservando o estado do vídeo e restaurando o estado original da música. A compatibilidade direcionada depende dos controles de acessibilidade da PWA, atualmente reconhecidos em português/inglês. Não equivale a suporte garantido a todo player, versão ou idioma. Próxima/anterior nesse cenário de disputa não foram validadas fisicamente nesta entrega.

CPU e GPU foram verificadas neste computador; outros processadores/GPU e o novo monitor touchscreen físico ainda não foram testados. Veja [validação](VALIDATION-0.5.0.md) e [possibilidades futuras inspiradas no XENEON EDGE](XENEON-IDEAS.md).
