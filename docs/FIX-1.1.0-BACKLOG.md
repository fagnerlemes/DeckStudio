# Fix da 1.1.0 — implementação autorizada

Implementação e validação concluídas no **1.1.0 · Patch Fix 1**. Consulte [a documentação da entrega](PATCH-FIX-1-1.1.0.md) para o comportamento final. Os diagnósticos abaixo são históricos e registram o estado anterior à implementação; as indicações de pendência nessa seção não representam o estado atual.

Acrescentados durante a implementação:

- Atalho global configurável para recolher/restaurar: **Ctrl + Alt + D**, escolhido pelo usuário. Win + Alt + D foi testado e recusado pelo Windows com erro 1409 (já registrado). Campo nas Configurações permite trocar ou desativar, validando conflito e preservando o atalho anterior se falhar.
- Barra lateral recolhida com somente ícones dos perfis e Configurações embaixo. Nome em tooltip, perfil ativo indicado, área útil liberada e menu expandido sobreposto mantidos.
- Relógio mostra segundos quando há largura suficiente; formatos menores mantêm HH:mm.

Preservar a instalação real, serviço de sensores e dados. Entregar Fix da base 1.1.0 identificada por hash, sem publicar no GitHub nesta entrega.

## 1. Aparência individual do Espaço reservado

Confirmado em 31/10/2026, na prévia isolada do código 1.1.0. A configuração individual é salva e permanece após recarregar, mas as regras de `.widget-spacer` em `src/docking.css:55` forçam fundo transparente, ausência de sombra e desfoque, borda tracejada fixa e ocultam os pseudo-elementos de reflexo e brilho. A folha é importada depois de `material.css`.

No teste, opacidade 95%, blur 30 px, sombras/reflexos/brilho 100% e cor #ff3366 foram salvos corretamente. A prévia respondeu; o widget continuou com fundo transparente, blur `none` e sombra `none`. Arredondamento foi a exceção: o valor de 36 px apareceu no widget.

| Antes | Depois previsto para o Fix | Motivo |
| --- | --- | --- |
| O estilo especial transparente sobrepõe a personalização salva. | A aparência individual deve controlar o material do widget e coincidir com a prévia. | Uma reserva de espaço também precisa respeitar os ajustes oferecidos no editor. |

Correção ainda não aplicada. Ao implementar, manter a função de reserva e validar aparência individual, persistência e restauração do padrão. Não alterar o material dos demais widgets.

Evidência local: `test-results/spacer-appearance-diagnosis.json`. O teste usou um perfil temporário do navegador; não alterou a instalação ou os dados reais.

## 2. Menu de ações do perfil atrás do painel lateral sobreposto

Relatado pelo usuário com o print `codex-clipboard-b0f7d680-1196-46f1-b0e0-45ae9aeab202.png`. A imagem mostra o menu de ações com Duplicar perfil, Editar perfil e Excluir perfil parcialmente encoberto pela lateral. Ela não mostra o formulário de duplicação já aberto; validar esses dois momentos separadamente ao corrigir.

Inspeção do código identificou o conflito: `.sidebar-overlay` tem `z-index: 90`, a camada externa que fecha a lateral tem 89 e `.context-menu` permanece em 10. O menu é irmão da lateral, fora da workspace com `inert`. Assim, a lateral e a camada de fechamento ficam acima dele, podendo encobrir o menu e interceptar os cliques. Os formulários usam `dialog.showModal()`; não concluir somente por esse print que o formulário também fica atrás.

| Antes | Depois previsto para o Fix | Motivo |
| --- | --- | --- |
| Menu Duplicar/Editar/Excluir fica abaixo da lateral e da camada de fechamento. | Menu deve aparecer e receber cliques acima da lateral; formulário acionado deve abrir corretamente. | As ações do perfil precisam continuar acessíveis no modo de painel sobreposto. |

Correção ainda não aplicada. Validar mouse, toque, teclado/Esc, clique fora, menu dentro das bordas da janela e ações de perfil com a lateral fixa e sobreposta. Diagnóstico atual baseado no print e na leitura do código; reprodução automatizada específica ainda pendente.

## 3. Alterar a ordem dos perfis

O usuário pediu uma opção para reorganizar os perfis, com o exemplo de colocar Gamer em segundo na lista. Incluir essa melhoria no mesmo Fix, após ele concluir os testes.

A ordem escolhida deve ser salva e recuperada ao reabrir o programa, tanto com o painel fixo quanto no painel sobreposto. Reordenar deve preservar a identidade dos perfis, o perfil ativo e todos os seus conteúdos, layouts e aparências. O mecanismo de interação será definido na implementação; não foi combinado ainda arraste ou comandos de subir/descer.

Ainda não implementado. Validar movimentação para a segunda posição, primeira/última posição, persistência e ausência de alterações nos conteúdos dos perfis.

## 4. Latência no widget Rede

Adicionar latência de rede em milissegundos junto aos três pontos do cabeçalho. Pedido explícito: ocultar o indicador no tamanho compacto. Preservar download/upload e gráficos existentes.

O coletor atual (`src-tauri/src/network.rs`, `metrics.rs` e `src/devices.ts`) só fornece tipo de conexão e taxas de transferência, sem latência. Será necessária uma medição de ida e volta até um destino definido, com timeout e execução fora da interface. Identificar o destino da medição; não apresentar esse valor como ping do servidor de um jogo sem medir esse servidor. Destino padrão/configuração ainda a definir. Sem resposta deve aparecer como indisponível, sem inventar 0 ms.

Ainda não implementado. Validar a visibilidade por tamanho, unidade ms, falta de resposta e preservação dos gráficos e do botão de opções.

## 5. Widget próprio de jogos: FPS e LAT

O usuário quer FPS e latência do jogo, tomando como referência os dados do Alt+R da NVIDIA. Confirmou por resposta em 31/10/2026 que prefere **um widget próprio de jogos**, separado do widget GPU. Nome final e composição ainda a definir; não ampliar para outras métricas sem necessidade.

Pesquisa inicial em documentação oficial: PresentMon captura métricas de apresentação e tempos por processo. É uma fonte candidata para a integração, ainda sem protótipo ou teste de captura nesta entrega. O código atual do Deck não possui FPS/latência de jogo. Não foi confirmada uma interface pública para ler diretamente os números do overlay NVIDIA; não prometer que basta consultar o driver ou que os valores serão idênticos.

LAT precisa ter definição explícita. A NVIDIA distingue latência de renderização de latência do PC (PCL). Esta última depende de instrumentação compatível no jogo. A documentação atual do PresentMon diferencia, entre outras, `MsGPULatency`, `MsRenderPresentLatency`, `DisplayLatency` e `MsPCLatency`; elas não são intercambiáveis. Comparar com o indicador exato que o usuário vê no Alt+R antes de declarar equivalência. Não calcular LAT como 1000/FPS e não substituir uma métrica ausente por outra sob o mesmo rótulo.

Ao implementar, identificar o processo do jogo monitorado, manter a seleção ao interagir com o Deck, evitar medir o próprio Deck ou o mini navegador e mostrar indisponibilidade quando não houver dados. Validar FPS, tipo de latência, saída do jogo, múltiplos processos e impacto do coletor em jogos reais. Compatibilidade por GPU/API deve ser verificada, sem assumir exclusividade NVIDIA ou suporte universal.

Fontes consultadas em 31/10/2026:

- [PresentMon — captura por processo e definições das métricas](https://github.com/GameTechDev/PresentMon/blob/main/README-ConsoleApplication.md).
- [NVIDIA — medição de PC Latency e requisitos de instrumentação](https://developer.nvidia.com/blog/understanding-and-measuring-pc-latency/).
- [NVIDIA — definição de Render Latency e outras latências](https://www.nvidia.com/en-us/geforce/news/reflex-latency-analyzer-360hz-g-sync-monitors/).
- [NVIDIA — overlay de estatísticas Alt+R](https://nvidia.custhelp.com/app/answers/detail/a_id/5084/kw/device%20settings/related/1).

Os dois recursos foram registrados para o Fix. A implementação permanece aguardando o usuário concluir a rodada de testes, conforme combinado; nenhum patch novo foi gerado.

## Ideia em avaliação — criar botão ao arrastar um atalho do Windows

O usuário perguntou sobre a viabilidade de arrastar um atalho da área de trabalho para o Deck e criar automaticamente um botão, identificando aplicativo ou pasta. Trata-se de consulta de possibilidade; inclusão no escopo de implementação ainda não foi confirmada.

A arquitetura comporta o recurso. Hoje `dragDropEnabled` está false no manifesto, não há importador `.lnk` e `actions.rs` aceita aplicativo `.exe` sem argumentos; `.lnk` e `.url` são recusados como arquivos comuns. Não basta habilitar o evento ou salvar o caminho recebido.

Proposta: resolver atalhos comuns do Windows, identificar destino, aproveitar nome e ícone e criar o botão no espaço livre indicado, mantendo o item original na área de trabalho. Pastas reais e executáveis também podem ser classificados. Casos sem destino reconhecido devem encaminhar ao editor com o que for identificado, sem inventar destino. Atalhos com argumentos/diretório de trabalho, jogos por URI (ex.: Steam), Apps da Store e atalhos MSI precisam de tratamento específico; não descartar parâmetros nem ampliar genericamente a execução de arquivos ou protocolos. A importação só cria a configuração; a abertura do destino ocorre quando o usuário aciona o botão.

Fontes: [Tauri — evento nativo de arrastar e soltar](https://v2.tauri.app/reference/javascript/api/namespacewebview/) e [Microsoft — IShellLinkW, destino, argumentos, ícone e diretório de trabalho](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nn-shobjidl_core-ishelllinkw). Nenhuma implementação ou teste de drag/drop externo realizado nesta análise.
