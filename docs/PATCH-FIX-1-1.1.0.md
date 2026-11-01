# Deck Studio 1.1.0 · Patch Fix 1

By Fagner Lemes · 31/10/2026

## Atualizar

Execute **DeckStudio-1.1.0-Patch-Fix-1-x64.exe** sobre a **1.1.0 original**. Não precisa desinstalar. O pacote verifica a base pelo conteúdo do executável; versões 1.0.x e arquivos já corrigidos não são aceitos. A identificação do aplicativo passa a mostrar **v1.1.0 · Fix 1**.

Conclua ou cancele as edições antes de atualizar. Se o Deck estiver aberto, inclusive na bandeja, o patch fecha somente a instalação escolhida e a reabre atualizada. Uma edição pendente impede a aplicação até ser resolvida. Se estava fechado, continua fechado.

Perfis, botões, widgets, layouts, configurações, dados do navegador e sensores existentes são preservados. Não é necessário autorizar novamente o serviço de temperaturas. O patch guarda cópias dos executáveis anteriores; a primeira abertura cria o backup exato `config.v12.backup.json` antes da migração para o esquema 13. Não substitua apenas o executável por uma versão antiga depois de editar a configuração nova.

Esta é uma entrega manual pelo Drive. Não altera o canal de atualizações do GitHub.

## O que mudou

- **Espaço reservado:** agora respeita opacidade, desfoque, sombras, reflexos e brilho escolhidos na personalização individual, mantendo sua área reservada.
- **Perfis:** o menu aparece acima da lateral sobreposta. Nos três pontos de cada perfil, use **Mover para cima** ou **Mover para baixo** para reorganizar a lista.
- **Lateral recolhida:** mostra apenas os ícones dos perfis e o ícone de Configurações na parte inferior. Continua liberando espaço útil; abrir o painel sobrepõe os itens sem deslocá-los.
- **Recolher/restaurar o Deck:** padrão **Ctrl + Alt + D**, configurável em **Configurações → Tela e inicialização**. É possível trocar ou desativar. Atalhos ocupados são recusados sem perder o anterior. Um botão extra do mouse pode enviar essa combinação pelo software do próprio mouse.
- **Arraste do Windows:** solte uma pasta, arquivo, executável ou atalho `.lnk` sobre espaço livre no Deck para criar o botão. A silhueta indica o encaixe e respeita áreas reservadas. Atalhos comuns preservam destino, argumentos e pasta de execução; os arquivos originais permanecem intactos. Links `.url` aceitam HTTP/HTTPS. Atalhos especiais de lojas ou protocolos sem destino local podem não ser reconhecidos e mostram um aviso.
- **Rede:** latência em ms junto aos três pontos, oculta no formato compacto. Mede ICMP para **1.1.1.1**, aproximadamente a cada cinco segundos; não é o ping do servidor do jogo. Se a medição não responder, mostra um traço.
- **Relógio:** mostra segundos menores ao lado da hora quando a área do relógio tem largura suficiente. Formatos menores continuam em HH:mm.
- **Jogos:** novo widget opcional com FPS e LAT de renderização, seleção automática pelo programa em foco ou escolha manual.

## Monitor de jogos

Adicione **Jogos** em **Adicionar widget** e clique em **Ativar monitoramento**. O Windows solicita autorização para iniciar um coletor temporário nesta sessão. Isso é separado da autorização permanente do serviço de temperaturas. Use **Parar monitoramento** para encerrá-lo; fechar o Deck também encerra o coletor. Remover todos os widgets Jogos interrompe a captura.

O coletor usa **Intel PresentMon 2.6.0**, incluído no pacote, e não depende do overlay ou do atalho Alt+R da NVIDIA. A seleção automática acompanha o aplicativo renderizado em foco e mantém a última seleção ao voltar para o Deck. Se houver dúvida, escolha o executável na lista.

**FPS** é a taxa de apresentações de quadros da cadeia principal. **LAT** é o intervalo entre a apresentação do quadro e sua conclusão na GPU, em milissegundos. Não representa latência total do PC, resposta do mouse nem ping; pode diferir da métrica escolhida no Alt+R. Dados ausentes não são estimados a partir do FPS.

A captura e a exibição foram validadas com uma janela gráfica Direct3D de teste. A comparação com jogos reais, seus modos de exibição e os indicadores da NVIDIA ainda precisa do teste em jogo. A disponibilidade dos dados varia conforme o jogo e a API gráfica. A licença do PresentMon fica na pasta `game-monitor-2.6.0` da instalação.

## Validação desta entrega

Passaram 45 testes frontend, 51 testes nativos e 9 cenários de interface. Um teste que altera a iluminação real permaneceu ignorado. Foram conferidos: relógio e recorte, personalização da reserva, sobreposição e ordem dos perfis, área útil, toque emulado, atalhos globais reais, conflito de registro no Windows, importação por arraste OLE, seleção e valores reais do coletor gráfico.

O patch foi aplicado em cópias isoladas: conteúdo final e backups conferidos por SHA-256, recusa de bases incompatíveis/alteradas, reaplicação, arquivos em uso e colisões de recursos; uma falha na substituição do desinstalador restaurou os arquivos anteriores. O fluxo de atualização com o aplicativo oculto foi validado em uma cópia debug isolada, incluindo reabertura com dados preservados. A instalação real e o serviço de sensores permaneceram preservados.

Ainda dependem de teste físico: jogos reais, comparação com Alt+R, touch físico, GPUs AMD/Intel e o posicionamento manual do robozinho sobre a reserva.

Confira os dois arquivos de entrega usando **SHA256SUMS.txt**.
