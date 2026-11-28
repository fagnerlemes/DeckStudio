# Melhorias pendentes — Deck Studio

## Estudo: repensar a grade para encaixar tudo — registrado em 12/11/2026 (alvo: patch 1.2.3)

- **Atualização (12/11/2026): implementado na 1.2.3.** O usuário aprovou widgets em meias células e altura de página de 13/15/18 linhas, e testou o resultado. Veja `RELEASE-1.2.3.md` e `VALIDATION-1.2.3.md`. Ficou fora: atalho de tamanho intermediário e editor de tamanho do navegador em meias células. O registro original abaixo é preservado.
- **Estado no momento do registro:** somente anotação, a pedido do usuário. Veio de uma conversa anterior com o ChatGPT (Codex); o usuário trouxe o contexto para o Claude.
- **Problema:** não é possível encaixar os widgets até preencher o espaço disponível. Num exemplo da altura do painel, um widget só pode ser 6 × 3 ou 6 × 4, sem a opção intermediária (6 × 3,5, por exemplo), e sobra uma faixa vazia. Na coluna vertical de atalhos, o usuário deveria conseguir encaixar **6 ícones**, mas ficam 5 normais e 1 compacto. O mesmo vale na horizontal: faixas vazias entre widgets que não dá para preencher.
- **Direção definida pelo usuário:** "o grande problema foi dar liberdade nos widgets". A solução não é liberdade total de tamanho, e sim **tamanhos compatíveis entre si**, para que widgets e ícones se encaixem na mesma grade sem sobras difíceis de preencher. A liberdade fica em organizar o painel, com tamanhos que façam sentido para cada conteúdo. O usuário deve conseguir manipular o painel até encaixar tudo.
- **Pontos a avaliar** (sem decisão):
  - Tamanhos intermediários de widgets além dos inteiros, como 6 × 3,5, e o posicionamento em meia célula.
  - Aproveitar melhor a altura para acomodar os seis ícones do exemplo.
  - Rever o encaixe horizontal e as faixas vazias entre widgets.
  - Preservar legibilidade, controles internos e os layouts salvos (sem rearranjar nem reduzir itens existentes).
- **Estado atual do código, para quem for estudar** (conferido em 12/11/2026): `src/layout.ts` usa `BASE_ROWS = 13` (opção de 15) e `MAX_COLS = 48`. A posição aceita meias células (arredondamento a 0,5), mas as dimensões de widgets continuam inteiras e os atalhos só têm 3 × 3 ou 1,5 × 1,5 (`AGENTS.md`, 1.1.8). Já existem Ajustar espaços (Compactar espaços e Preencher grade, 1.1.9), a área inferior utilizável em meias células (1.2.1 Rev. 2) e `arrangeLayout.ts`. O estudo deve partir deles, e não os duplicar.
- **Capturas de referência** enviadas na conversa de 12/11/2026 (não salvas no repositório): widget Rede com faixas vazias abaixo; coluna de atalhos com cinco grandes e um compacto; coluna de widgets (Relógio, Iluminação, Armazenamento, Música) com uma faixa vazia entre Iluminação e Armazenamento.
- **Antes de implementar:** o usuário precisa aprovar as medidas. Um patch 1.2.3 exigiria base `releases/1.2.2` (copiar de `Documents\ChatGPT\Eng Reverse\DeckStudio`) e atenção ao esquema de dados 18, para não quebrar painéis salvos nem a sincronização entre PCs.

## Correções após teste da 1.2.1 — 08/11/2026

**Atualização:** implementação autorizada posteriormente e realizada na 1.2.1 Revisão 2. Registro original abaixo preservado; consultar `RELEASE-1.2.1-REV2.md` e `VALIDATION-1.2.1-REV2.md` para escopo e resultados.

- **Estado:** registrar para outro momento, por solicitação explícita do usuário. Não implementar nem gerar novo patch nesta rodada. A validação automatizada da 1.2.1 não comprovou o aproveitamento da faixa inferior para arraste.
- **Referência:** captura `codex-clipboard-d434749c-c017-4745-81a8-6d4bcb24b013.png`, enviada após instalar/testar a 1.2.1.

### Faixa inferior deve ser área utilizável da grade

- O cabeçalho compacto deixou espaço visível no rodapé, mas o usuário não consegue arrastar elementos para ele. O requisito anterior ficou incompleto: liberar espaço visual não basta.
- Evidência no código: `fitCanvasViewport` amplia colunas disponíveis, mas devolve `rows` sem aproveitar a altura excedente; `DeckCanvas` calcula limites verticais a partir de `gridRows` e dos itens existentes.
- Fazer a área liberada participar da grade, da guia visual, dos limites de arraste/redimensionamento e da validação de inclusão/posicionamento. Não reduzir os blocos nem rearranjar os itens existentes para simular o ganho. Não exigir que a folga corresponda a uma linha inteira de atalhos; aproveitar o espaço conforme os incrementos de posicionamento suportados.
- Validar arraste e soltura de um elemento que caiba na faixa inferior, persistência após salvar/reabrir, inclusão de widgets e consistência entre visualização e modo Organizar, em diferentes escalas e resoluções.

### Armazenamento: quantidade proporcional ao tamanho

- **Pequeno:** somente uma unidade, alternando entre as selecionadas em carrossel a cada 10 segundos.
- **Tamanho mostrado na captura atual:** aproximadamente duas unidades simultâneas, com informações legíveis. Três ficaram excessivamente comprimidas; esta orientação substitui o pedido anterior de três nesse tamanho.
- Mostrar três ou mais apenas quando o usuário ampliar o widget e houver área suficiente. Rever os limites de largura/altura e a densidade, sem simplesmente diminuir fontes e medidores para acomodar mais unidades.
- Preservar pausa, avanço manual, seleção e comportamento de unidades desconectadas. Conferir a apresentação na escala real do painel, além das fixtures isoladas.

### Clique individual nas unidades

- Investigar e implementar futuramente a abertura da raiz da unidade clicada no Explorador (por exemplo, C: ou D:), inclusive a unidade atualmente exibida no carrossel.
- Hoje existe um botão sobre o widget inteiro com ação `openComputer`, que abre Este Computador; isso não identifica a unidade escolhida. Separar os alvos por unidade, sem disparar essa ação geral ao clicar nelas.
- Manter os controles do carrossel e o menu de opções independentes da abertura; durante organização, arrastar/redimensionar não deve abrir unidades. Tratar unidade desconectada com mensagem adequada. Viabilidade de interação por unidade é compatível com a estrutura atual, mas a abertura e seus casos de erro ainda precisam de implementação e teste.

## Espaço reservado como janela de aplicativo — 07/11/2026

- **Estado:** ideia registrada para melhoria futura, sem versão definida. O usuário pediu apenas anotação; não implementar nesta etapa.
- **Pedido:** permitir escolher um aplicativo para exibir sua janela dentro da área do widget Espaço reservado. Exemplos prioritários: WhatsApp e Discord, inclusive em uma área vertical.
- **Dimensionamento:** acompanhar a posição e o tamanho do widget, respeitando um tamanho mínimo adequado ao aplicativo. Uma janela vertical não implica interface de celular ou adaptação automática a qualquer largura.
- **Proposta a validar:** manter o modo vazio e oferecer um modo de aplicativo; permitir soltar a janela e restaurar seu estado anterior. Definir comportamento ao trocar de página, recolher/fechar o Deck e encerrar o aplicativo incorporado.
- **Compatibilidade:** não prometer suporte universal. Testar incorporação nativa, escalas de tela, redimensionamento, foco, digitação, menus e janelas auxiliares primeiro com WhatsApp e Discord, em protótipo isolado. A alternativa pelas versões web pode aproveitar o widget Navegador, mas não substitui automaticamente o pedido de aplicativos instalados.
- **Referência técnica:** [SetParent — Microsoft](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setparent). A API permite mudar a janela pai, com limitações de estilos e DPI; não comprova compatibilidade dos aplicativos citados.

## Atualização do estado — 1.1.5, 02/11/2026

O usuário autorizou implementar os itens abaixo e definiu **1.1.5, sem Fix**, para a entrega local e a futura publicação no GitHub. As anotações originais ficam como histórico; seus estados “pendente” descrevem o momento do registro.

- **Clima:** busca de cidade/estado e espaçamento implementados; Santiago/RS encontrado em consulta real, inclusive com “Santiago no Rio Grande do Sul”.
- **Steam:** a janela principal identificada tem prioridade sobre auxiliares sem título, inclusive na bandeja. Comportamento coberto por regressão; confirmar no Steam real depois de instalar.
- **Ctrl+Alt+D:** implementado um auxiliar de teclado por usuário para iniciar o Deck totalmente encerrado e encaminhar a alternância à instância aberta. Combinação personalizável, conflitos tratados e opção de desativar. A experiência física após login do Windows ainda precisa de confirmação.
- **FPS:** monitoramento automático por padrão quando existe widget de jogos; preferência persistente. No modo Automático acompanha o jogo em foco. O coletor pode continuar solicitando autorização do Windows.

Guia e limites: [RELEASE-1.1.5.md](RELEASE-1.1.5.md). Evidências: [VALIDATION-1.1.5.md](VALIDATION-1.1.5.md). A entrega local não significa publicação nem instalação automática.

## Ctrl+Alt+D também iniciar o programa

- **Registro:** 02/11/2026.
- **Estado:** pendente, sem versão definida; somente anotação, sem implementação.
- **Pedido:** usar o mesmo atalho para iniciar, recolher e restaurar o Deck Studio.

Comportamento esperado:

| Estado antes do atalho | Resultado |
| --- | --- |
| Programa fechado, sem processo em execução | Iniciar e mostrar o Deck Studio. |
| Programa aberto e visível | Recolher/ocultar a janela. |
| Programa aberto e oculto | Restaurar a janela. |

Manter **Ctrl+Alt+D** como padrão e preservar a possibilidade de configurar outra combinação. Uma ativação deve produzir uma única ação, sem criar outra instância do aplicativo.

### Viabilidade e evidência

Hoje o registro via `RegisterHotKey` e a chamada a `docking::toggle` ficam na thread de atalhos do próprio Deck, iniciada no setup; por isso esse caminho depende do processo em execução. O callback de instância única atualmente ignora os argumentos e apenas restaura a janela. Fontes: [shortcuts.rs](../src-tauri/src/shortcuts.rs) e [lib.rs](../src-tauri/src/lib.rs).

Há um caminho candidato a validar: associar a combinação a um atalho do Windows Shell que acione um comando capaz de iniciar o programa ou encaminhar a alternância à instância existente. A Microsoft documenta que [IShellLinkW::SetHotkey](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nf-shobjidl_core-ishelllinkw-sethotkey) permite ativar o objeto de um link por uma combinação de teclas. Isso fundamenta a possibilidade, mas não comprova o comportamento completo no Deck.

### Validação antes de implementar e entregar

- Confirmar os três estados, inclusive após sair pela bandeja e após reiniciar o Windows.
- Definir o encaminhamento de iniciar/alternar sem duplicar processos ou ações; distinguir esse comando da abertura normal do aplicativo.
- Resolver a titularidade do atalho entre Shell e registro interno, sem presumir convivência: [RegisterHotKey](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-registerhotkey) normalmente falha quando a combinação já está registrada.
- Validar troca da combinação, conflitos com outros programas e persistência/remoção do atalho na instalação, atualização e desinstalação, preservando as preferências do usuário.

Nenhum mecanismo foi escolhido ou testado em runtime neste registro; não há decisão de adicionar serviço residente.

## Clima no relógio — alinhamento e busca de cidade

- **Registro:** 02/11/2026.
- **Estado:** pendente, sem versão definida; pedido de anotação, sem implementação ou novo patch.
- **Referência:** captura `C:\Users\FAGNER~1\AppData\Local\Temp\codex-clipboard-ba695783-3132-40cd-8050-b1fd2bdcecf2.png`, janela **Relógio · Opções**.

### Alinhamento e espaçamento

O usuário relatou botões desalinhados e grudados. Na captura, o botão **Buscar cidade** está abaixo do alinhamento do campo **Cidade**. Os botões **Organizar widget** e **Concluir** estão encostados entre si e muito próximos do texto de atribuição do clima.

Corrigir alinhamento, espaçamento e disposição desses controles, mantendo o padrão visual do Deck. Conferir a janela em tamanhos diferentes, com mouse e toque, incluindo os estados de busca, resultados, ausência de resultados e erro.

### Busca de Santiago, Rio Grande do Sul, Brasil

O usuário tentou localizar **Santiago — RS, Brasil** e não encontrou. A consulta visível na captura é **`Santiago -RS`**, com a resposta **“Nenhuma cidade encontrada. Tente o nome e o estado.”**

Investigar o tratamento de nome, sigla do estado, separadores e país, além da resposta do provedor. A causa ainda não foi diagnosticada; não atribuir antecipadamente a falha à ausência da cidade na base.

Na futura correção, validar buscas por **`Santiago`**, **`Santiago -RS`** e **`Santiago, RS, Brasil`**, permitindo identificar e selecionar a cidade correta no Rio Grande do Sul sem confundi-la com cidades homônimas. Conferir também a persistência da escolha e a consulta do clima após a seleção.

## Atalhos de aplicativos — identificação automática e alternância

- **Registro:** 02/11/2026.
- **Estado:** implementado e validado localmente em 02/11/2026; entregue no Patch 1.1.4 Fix 3, exclusivo para a base Fix 2. Sem instalação automática ou publicação. Ciclo no Steam real e retirada definitiva das opções ainda dependem de validação. Ver [validação de atalhos](VALIDATION-ATALHOS-APLICATIVOS.md) e [validação do patch](VALIDATION-1.1.4-FIX3.md).
- **Referência:** captura `C:\Users\FAGNER~1\AppData\Local\Temp\codex-clipboard-8e68c70a-862c-450f-9414-0f0aef9bb6e2.png`, opção **Alternar · abrir, restaurar ou minimizar**.

O usuário relatou inicialmente que o Steam não iniciava; em novo teste, **abriu mesmo estando fechado**. Depois informou precisar usar **Identificar por uma janela aberta** em cada novo atalho para o controle funcionar completamente. Em teste posterior, após fechar o Steam, **a abertura voltou a falhar**, com a mensagem registrada abaixo.

**Esclarecimento posterior do usuário (02/11/2026):** havia arrastado o atalho errado; o destino precisava ser exatamente o **`steam.exe`**. Esse esclarecimento substitui a atribuição anterior do caso a uma falha confirmada do Deck. O retorno de erro existe no código, mas os testes anteriores não demonstram falha com o executável correto. O ciclo completo de abrir, alternar, encerrar e reabrir com o destino corrigido ainda não foi documentado como validado. Não generalizar a necessidade de identificação manual a todos os aplicativos com base nesse caso.

Comportamento desejado, sem exigir identificação manual no fluxo normal:

- Aplicativo fechado: executar o destino original do atalho, preservando argumentos e diretório de trabalho.
- Aplicativo minimizado ou atrás de outra janela: restaurar ou trazer à frente.
- Aplicativo em primeiro plano antes do clique no Deck: minimizar.
- Aplicativo somente na bandeja: resolver a abertura da interface pelo mecanismo compatível com o aplicativo; a existência de um processo não equivale a uma janela controlável.

### Evidência inicial e direção da melhoria

Em `src-tauri/src/applications.rs`, `matches` associa pelo caminho do executável e, quando configurada, pela identidade da janela. Em `src/components/ButtonEditor.tsx`, a identificação manual grava `target: w.path` e `appId: w.appId`. O modo Alternar já é o padrão de novos botões de aplicativo; a identificação manual não é uma exigência universal do código. A dificuldade de reconhecimento inicial ainda precisa de reprodução com os destinos originais e as janelas reais.

**Bloqueio de reabertura identificado:** a captura `C:\Users\FAGNER~1\AppData\Local\Temp\codex-clipboard-42c8494d-cc6f-4fa1-aa49-28da82b6336b.png` mostra: **“Nenhuma janela dessa identidade foi encontrada. Abra o aplicativo pelo atalho do Windows e tente novamente.”** Esse texto corresponde ao retorno em `applications.rs`: sem janela correspondente, com `app_id` configurado e modo diferente de `Launch`, a função retorna erro antes de `actions::execute`. Portanto, nesse caminho o próprio Deck impede tentar iniciar o aplicativo. A captura não confirma se todos os processos do Steam foram encerrados nem qual executável foi salvo no botão.

Antes de alterar a guarda, validar o ciclo com `steam.exe` como destino: criar atalho → identificar/associar, se necessário → alternar → fechar o aplicativo → reabrir pelo Deck. Se uma falha persistir com destino válido, investigar a separação entre comando de abertura e identidade de janela. Preservar argumentos e distinguir aplicativos comuns de aplicativos web com identidade própria; simplesmente apagar a guarda pode abrir o destino errado.

Investigar identificação automática ao importar/criar o atalho e após a primeira abertura. Separar o destino de execução da identidade usada para controlar a janela, considerando lançadores e processos auxiliares. Preservar os vínculos existentes e evitar associar janelas somente pelo título. Manter identificação manual como alternativa para casos ambíguos.

### Validação e simplificação condicionada

Validar Steam e outros aplicativos representativos, desde fechados até minimizados, em segundo plano, em primeiro plano e na bandeja; incluir inicialização lenta, cliques repetidos, múltiplas janelas e atalhos com argumentos. Não iniciar processos duplicados nem controlar outra janela por engano. Conferir persistência da associação após reiniciar o Deck e o aplicativo.

O usuário propôs **remover o seletor “Ao clicar” e tornar a alternância padrão se o funcionamento for validado**. O fluxo principal foi simplificado: modos antigos e identificação manual ficam recolhidos em **Compatibilidade e identificação**, preservando configurações existentes. A retirada definitiva fica condicionada à validação com aplicativos reais.

### Resultado da implementação local

Após o esclarecimento sobre o executável, o usuário confirmou que os problemas de identificação e reabertura pela bandeja persistiam e autorizou o ajuste. Foram reproduzidos o bloqueio de abertura com identidade vinculada e a substituição do destino no editor. A implementação separa comando de abertura e caminho da janela, preserva parâmetros de `.lnk`, reconhece o auxiliar do cliente Steam dentro da mesma instalação e restaura janelas principais ocultas elegíveis. Esquema 17 com backup exato da configuração anterior.

Aprovados: 60 testes frontend, 64 Rust, três cenários de interface e um teste nativo isolado de abrir, restaurar da bandeja, restaurar minimizado, encerrar/reabrir e evitar abertura duplicada imediata. O Patch 1.1.4 Fix 3 foi gerado e validado em cópias isoladas, incluindo reinício automático e preservação dos dados. O Steam real ainda precisa ser confirmado; a instalação real não foi alterada. As evidências e limitações estão nos relatórios vinculados acima.


## Faixa de células visível sem encaixe de widgets — retorno após 1.2.1 Revisão 2

- **Registro:** 08/11/2026.
- **Estado:** pendente para correção futura, a pedido do usuário. Somente anotação; sem implementação ou novo pacote.
- **Relato:** no modo de organização aparece uma linha estreita de células livres abaixo do player de Música, mas o usuário não consegue colocar widgets nessa faixa.
- **Evidência:** primeira captura mostra a faixa abaixo do player; a segunda mostra a prévia de arraste “Soltar · 6 × 3” e a faixa ainda abaixo dela. Referências: `codex-clipboard-9c8b8a6b-f564-4295-b6be-072c654b43f4.png` e `codex-clipboard-0c4677eb-f144-4556-8d3c-5e3359c0e65d.png`, anexadas à conversa.
- **Investigar futuramente:** correspondência entre células desenhadas, limites reais de encaixe, altura disponível e tamanho mínimo dos widgets. As imagens e o relato não confirmam a causa; não considerar toda faixa desenhada como espaço suficiente para um widget 6 × 3.
- **Resultado esperado:** a grade deve representar fielmente a área utilizável; permitir ocupar os espaços onde o elemento realmente cabe e evitar indicar como disponível uma faixa que não aceita o encaixe. Preservar posições e dimensões existentes. Validar arraste, redimensionamento, conclusão da edição e persistência após reabrir, incluindo o cenário abaixo do player.

### Complemento do teste do usuário — 08/11/2026

O usuário conseguiu colocar o widget de Controles rápidos na faixa estreita. Os demais widgets pulam esse pequeno espaço ao arrastar. Portanto, a faixa não está totalmente bloqueada: o comportamento varia por widget. Na investigação futura, comparar os tamanhos mínimos e os passos de encaixe de Controles rápidos com os demais, sem assumir a causa antes da reprodução. Conferir se cada widget cabe com seu tamanho atual e se a prévia de arraste comunica corretamente as posições válidas. Continua sendo apenas registro para correção futura.

## Armazenamento — conteúdo maior e carrossel prioritário

- **Registro:** 08/11/2026, após teste da 1.2.1 Revisão 2.
- **Estado:** pendente para o próximo patch; somente anotação, sem implementação nesta etapa.
- **Decisão atual do usuário:** substitui a orientação anterior de mostrar duas unidades no tamanho intermediário. Manter uma unidade por vez nos tamanhos pequenos e até 9 × 4; mostrar duas somente em tamanho superior a 9 × 4. Conferir o limiar em dimensões da grade na implementação, sem voltar a escolher a quantidade apenas pela altura disponível em pixels.
- **Imagem 1:** manter uma unidade, ampliando gráfico circular, valores e disposição do conteúdo para aproveitar melhor a área do widget, hoje com muita sobra.
- **Imagem 2:** duas unidades no widget pequeno ficam pequenas demais; esse tamanho deve usar uma unidade por vez em carrossel.
- **Imagem 3:** referência de tamanho 9 × 4 fornecida pelo usuário. Mesmo no modo com duas unidades, ampliar os gráficos e textos proporcionalmente ao espaço disponível, sem deixar os dois conjuntos minúsculos no centro de grandes áreas vazias.
- **Imagem 4:** widget de Armazenamento do DownloadPilot como referência do carrossel que apresenta uma unidade por vez, com navegação e indicação da posição. Referência fornecida pelo usuário; não alterar o DownloadPilot.
- Preservar a alternância a cada 10 segundos previamente solicitada e o clique individual para abrir a unidade correspondente. Na validação futura, conferir tamanhos pequeno, intermediário, 9 × 4 e superiores, redimensionamento e legibilidade.
- **Anexos da conversa:** `codex-clipboard-d4583506-bc6d-4dc9-a9fb-d8498e90ab58.png`, `codex-clipboard-6147044b-21bf-4c19-89cc-120dce7b4ba0.png`, `codex-clipboard-2195cd3d-2305-4d08-96ee-7a5cfefbf5d7.png` e `codex-clipboard-3a541b4a-3d3d-4e09-b4e1-ed5badd75a25.png`.

## Organizar — quadro Adicionar botão sobreposto à grade

- **Registro:** 08/11/2026, retorno do usuário após a 1.2.1 Revisão 2.
- **Estado:** pendente para o próximo patch; apenas anotação nesta etapa.
- **Relato e evidência:** durante a edição do painel, a grade mostra os locais disponíveis, mas o quadro tracejado “Adicionar botão ou arrastar atalho” permanece por cima dessas marcações. A captura mostra o quadro atravessando diferentes células visíveis, confundindo a leitura do espaço livre.
- **Referência:** `codex-clipboard-1661730d-e1f2-4fa1-ace0-5766854cf85b.png`, anexada à conversa.
- **Resultado esperado para a futura correção:** evitar que esse convite de inclusão cubra as posições indicadas pela grade no modo Organizar, mantendo clara a área disponível e preservando uma forma acessível de adicionar botões. Conferir entrada e saída da edição e o comportamento durante arraste. A captura confirma a sobreposição visual; eventual bloqueio de eventos de arraste ainda precisa ser verificado.

### Novo exemplo — faixa aceita ícones, mas não o widget CPU

- **Registro:** 08/11/2026; somente anotação para investigação futura, conforme pedido do usuário.
- **Referência:** `codex-clipboard-98062ea2-9253-4ec6-9bd4-9e281b66b60c.png`, anexada à conversa. A captura mostra a prévia de arraste do widget CPU, “Soltar · 4 × 4”, e uma faixa estreita de células logo abaixo.
- **Relato:** o usuário consegue arrastar ícones para esse pequeno espaço, mas não consegue deslocar o widget para aproveitá-lo. Complementa o caso anterior, em que Controles rápidos encaixou e outros widgets pulavam a faixa.
- **Pergunta a investigar:** por que os ícones conseguem aproveitar essa faixa e os widgets não? Há diferença no passo de posicionamento (células inteiras/meias células), no cálculo dos limites ou colisões, ou uma restrição de tamanho mínimo? São hipóteses a conferir no código e por reprodução, não causas confirmadas.
- Distinguir mover um widget existente um pequeno incremento para dentro da área disponível de tentar colocar o widget inteiro apenas na faixa estreita. Conferir se a grade desenhada, a prévia e as posições aceitas seguem as mesmas regras. Nenhuma investigação ou alteração funcional realizada neste registro.

## Possibilidade futura — troca de um widget grande por vários itens

- **Registro:** 08/11/2026.
- **Estado:** ideia solicitada pelo usuário para anotação; sem implementação ou versão definida.
- **Proposta:** ao arrastar um widget grande sobre uma região ocupada por vários ícones e/ou widgets menores, permitir que o widget ocupe a região de destino e que os itens afetados sejam acomodados no espaço que ele ocupava originalmente. Facilitar a troca de lado e o remanejamento do painel sem mover cada item manualmente.
- **Prévia solicitada:** antes de soltar, indicar visualmente quais itens serão deslocados e como ficarão distribuídos no espaço de origem do widget grande. Soltar confirma a distribuição apresentada.
- **Critérios a estudar futuramente:** verificar se todos os itens afetados cabem na área de origem, respeitando dimensões, limites, colisões e bloqueios de posição. Quando não houver uma distribuição válida, não indicar que a troca é possível nem deslocar itens silenciosamente para outras regiões. Preservar os tamanhos dos elementos na proposta inicial; redução automática não foi solicitada.
- **Exemplo:** mover um widget grande da esquerda para uma área à direita ocupada por vários atalhos e widgets; esses elementos passam para a área liberada à esquerda, com prévia antes da confirmação.

## Menu de inclusão — adicionar widget junto de adicionar botão

- **Registro:** 08/11/2026.
- **Estado:** pendente para melhoria futura; apenas anotação neste momento.
- **Pedido:** no menu mostrado ao clicar na área de inclusão, que atualmente oferece somente “Adicionar botão”, oferecer também “Adicionar widget”. A nova opção deve abrir a seleção de widgets pelo mesmo ponto de acesso.
- **Referência:** `codex-clipboard-7570596c-3834-4bbd-aa42-1cc90220267d.png`, anexada à conversa, mostrando o menu com uma única opção.
- Preservar a opção de adicionar botão e o arraste de atalhos existentes. Não confundir esta melhoria de acesso com a pendência separada do quadro de inclusão sobreposto à grade no modo Organizar.

### Mini menu — rótulo + Widget

- **Registro:** 08/11/2026; pendente, somente anotação.
- No mini menu que reúne “Widget”, “Organizar” e “+ Botão”, substituir o ícone de grade da ação Widget por um sinal de mais e apresentar “+ Widget”, seguindo o padrão de “+ Botão”. Preservar sua ação de abrir a seleção para adicionar widgets.
- Referência: `codex-clipboard-e321d69c-af15-4e5f-b6e2-bf091ad45c05.png`, anexada à conversa.

## Execução autorizada — 09/11/2026, patch 1.2.2

Em preparação: encaixe fracionário da grade, troca de grupo com prévia, armazenamento com carrossel prioritário e conteúdo maior, remoção do convite sobre a grade em edição, + Widget nos menus, Organizar Painel com Ajustar espaços/histórico externos durante edição, ações Explorer/menu de contexto por pasta e integração opcional de abas do Edge. Consultar RELEASE-1.2.2.md para validação e limites.

O usuário confirmou explicitamente que o aplicativo dentro de Espaço reservado fica apenas anotado: nenhum protótipo deve ser feito nesta rodada. Autorizou preparar a extensão auxiliar do Edge. Instalação no navegador pessoal permanece manual.


### Entrega local concluída — 10/11/2026

Patch 1.2.2 gerado e validado nas oito bases suportadas. Escopo e limites em RELEASE-1.2.2.md e VALIDATION-1.2.2.md. Extensão auxiliar do Edge preparada para instalação manual; não instalada no perfil pessoal. Aplicativos dentro do Espaço reservado continuam somente anotados, sem protótipo.

## Extensão do Edge — RESOLVIDO: funciona (confirmado pelo usuário em 14/11/2026)

- **Atualização 14/11/2026:** o usuário informou que a extensão **funcionou**. A falha relatada em 10/11 foi um teste feito de forma incorreta; depois de testar do jeito certo (instalação conforme `edge-extension/LEIA-ME.md`), a ativação da aba existente funciona no Edge real. **Não há falha pendente; não investigar nem alterar.** O texto abaixo é só o registro histórico do relato original.
- **Ideias opcionais, sem urgência (não feitas):** normalizar o endereço na comparação (ignorar `#` e `/` final) e reconectar o auxiliar sozinho se a ligação cair.
- **Registro original:** 10/11/2026, após entrega da 1.2.2 e orientação de instalação.
- **Estado na época:** correção adiada por solicitação explícita do usuário.
- **Relato:** o usuário testou a extensão e informou que não funcionou. Ainda não especificou se houve duplicação da aba, falha na conexão, instalação ou outro comportamento; não presumir a causa.
- **Limite da validação anterior:** os testes com APIs e navegador simulados passaram, mas não comprovaram funcionamento no perfil real do Edge. A integração não está confirmada no ambiente do usuário.
- **Retomada futura:** identificar o resultado exato observado, conferir registro do auxiliar e conexão da extensão, comparar o endereço do atalho com a aba existente e reproduzir a ativação sem duplicação. Preservar abas, perfis e dados pessoais.

## Organização dos controles — 1.2.2 Revisão 2, 10/11/2026

Concluída a revisão local restrita aos três ajustes solicitados: Organizar antes de Widget no menu inicial; remoção de Ferramentas e de Concluir duplicado durante edição; ordem final Desfazer, Refazer, Ajustar espaços, + Widget, + Botão, Cancelar edição, Concluir. Prévia mostrada e ordem corrigida conforme retorno do usuário. Build e atualização sobre 1.2.2 validados em cópia isolada. Relatórios: RELEASE-1.2.2-REV2.md e VALIDATION-1.2.2-REV2.md. A falha da extensão Edge continua adiada e não foi alterada.

## Armazenamento — limites de tamanho e proporção do círculo

- **Registro:** 10/11/2026, após a 1.2.2 Revisão 2.
- **Estado:** apenas anotação para correção futura, conforme pedido explícito. Sem implementação ou novo pacote nesta etapa.
- **Tamanhos solicitados:** mínimo 4 × 4 e limite superior 10 × 4; no tamanho 10 × 4, mostrar duas unidades por vez. Manter registrados os tamanhos intermediários 7 × 4 e 9 × 4 citados pelo usuário, com uma unidade por vez. Esta orientação substitui os limites anteriores para o widget Armazenamento.
- **Proporções em 7 × 4 e 9 × 4:** aumentar um pouco o círculo e distribuir melhor o conteúdo para aproveitar o espaço vazio à direita. Evitar aumentar somente o número dentro do círculo sem acompanhar o diâmetro.
- **Defeito observado na referência:** o percentual “80%” fica quase cortado/encostado nas bordas internas do círculo na apresentação larga. Garantir percentual centralizado, totalmente legível e com folga interna; conferir também valores de três dígitos, como 100%.
- Preservar carrossel, pausa e abertura individual das unidades. Validar os quatro tamanhos citados e a apresentação com duas unidades no 10 × 4 antes de uma entrega futura.
- **Referências:** `codex-clipboard-d68dfb8b-f31f-4872-a5b2-a96a5ff5c5bc.png` e `codex-clipboard-f1c0134b-5e5e-41a9-aae9-1b2c3cb28e81.png`, anexadas à conversa.

## Organização — troca direta entre dois ícones não funciona

- **Registro:** 10/11/2026, após a 1.2.2 Revisão 2.
- **Estado:** pendente para investigação futura; anotação seguindo a rodada atual de relatos, sem alteração funcional agora.
- **Relato do usuário:** consegue trocar a posição de um widget com outro widget ou com ícones, mas não consegue pegar um ícone e trocar de lugar com outro ícone.
- **Comportamento esperado:** arrastar um atalho sobre outro deve permitir a troca de posições quando ambos puderem ocupar os destinos, respeitando bloqueios e limites. A prévia deve indicar corretamente o resultado antes de soltar.
- **A investigar:** comparar os caminhos de prévia e confirmação de arraste de atalhos com os de widgets; reproduzir com ícones de mesmo tamanho e de tamanhos diferentes, sem presumir quais tamanhos estavam no teste do usuário. Conferir persistência após concluir a edição e reabrir. A causa ainda não foi diagnosticada.

## Estudo futuro — grade, tamanhos fracionários e aproveitamento do painel

- **Registro:** 10/11/2026, após teste da 1.2.2 Revisão 2.
- **Estado:** somente anotação de estudo para uma melhoria/patch futuro. O usuário pediu explicitamente não implementar nem investigar agora.
- **Problema relatado:** permitir mover widgets para posições de meia célula não resolveu o preenchimento das faixas restantes. No exemplo, o widget Rede alterna entre 6 × 3 e 6 × 4, mas não pode assumir 6 × 3,5 para ocupar a faixa livre.
- **Distinção a estudar:** precisão do posicionamento e precisão do redimensionamento são requisitos diferentes. Avaliar dimensões fracionárias, como 6 × 3,5, sem pressupor que somente mudar o passo de arraste resolve o problema.
- **Ícones:** na segunda captura o usuário espera conseguir acomodar seis ícones na vertical, aproveitando a altura disponível de maneira mais uniforme. Estudar a relação entre tamanho dos atalhos, espaçamentos, escala e área útil; o pedido não se limita a mover o ícone compacto para a faixa restante.
- **Ambos os eixos:** permitir ajustar e encaixar melhor widgets e ícones tanto na vertical quanto na horizontal, evitando pequenas faixas livres que não podem ser preenchidas pelos tamanhos disponíveis. A terceira captura exemplifica essas sobras entre widgets.
- **Objetivo do estudo:** repensar a coerência entre grade desenhada, posições aceitas, passos de redimensionamento, tamanhos mínimos e área útil, para que os elementos possam ocupar o espaço de forma previsível. Não escolher a solução apenas pelas capturas nem prometer que qualquer conjunto caberá sem limites de legibilidade.
- **Critérios para a futura proposta:** preservar layouts salvos e bloqueios; manter conteúdo legível e controles utilizáveis; conferir prévia, colisões, troca de posições, desfazer/refazer, salvar/reabrir, escalas e resoluções diferentes. Conciliar com os limites específicos de Armazenamento já solicitados (mínimo 4 × 4, máximo 10 × 4), sem alterá-los silenciosamente por causa de uma regra geral.
- **Referências:** `codex-clipboard-ec81395c-4d53-4d55-a344-9586b0dcd704.png`, `codex-clipboard-f5e87645-d7ce-493e-adc3-7591897b8b39.png` e `codex-clipboard-82168f64-4f9d-414b-b9df-5757a0f15a30.png`, anexadas à conversa.

### Esclarecimento do estudo da grade — encaixe inteiro como possibilidade

- **Registro:** 10/11/2026.
- O usuário esclareceu que 6 × 3,5 era um exemplo da limitação atual, não uma exigência de implementar dimensões fracionárias.
- Ao repensar a distribuição dos espaços, avaliar ajustar as dimensões da grade, dos ícones e dos widgets para que a área útil da tela comporte uma quantidade exata de células/elementos, com medidas inteiras e sem faixas residuais. Uma solução assim pode eliminar a necessidade de tamanhos como 3,5.
- O objetivo prioritário é aproveitar a tela com encaixe previsível e boa legibilidade; comparar essa alternativa com tamanhos fracionários antes de escolher uma solução. Não tratar o fracionamento como decisão já tomada.
- Permanece somente anotação para estudo futuro, sem redimensionar ou reorganizar o painel atual.

### Direção do estudo — widgets com tamanhos compatíveis entre si

- **Registro:** 10/11/2026; somente anotação.
- O usuário identifica a liberdade de dimensionamento dos widgets como o principal problema percebido e pede repensar o sistema para que eles sejam encaixáveis.
- Avaliar um conjunto de tamanhos compatíveis com uma mesma grade, em vez de liberdade de dimensões que produza combinações difíceis de acomodar. Ícones e widgets devem compartilhar regras coerentes de encaixe e espaçamento.
- A liberdade desejada é reorganizar o painel com facilidade; não há exigência de redimensionamento arbitrário. Estudar quais tamanhos oferecer para cada widget conforme seu conteúdo, preservando legibilidade e aproveitamento da área útil.
- Não fixar ainda medidas, quantidade de variações ou solução técnica. Conciliar com o esclarecimento anterior: tamanhos fracionários não são obrigatórios. Nenhuma alteração no painel atual nesta etapa.

## Navegador: manter as abas ao trocar de perfil ou de página

- **Registro:** 15/11/2026; somente anotação, sem implementar. Pedido do usuário.
- **Problema:** ao trocar de perfil (ou de página do painel) e voltar, as abas do mini navegador "voltam ao estado original": o que estava aberto é perdido. Os sites recarregam, e o que não foi salvo (vídeo no ponto em que estava, texto digitado, conversa em andamento, rolagem) some.
- **Causa:** o `BrowserWidget.tsx` chama `browser_close` quando o widget sai da tela (efeito de limpeza em `[widget.id, retry]`), e o backend (`browser.rs`) fecha **todas** as janelas nativas das abas (`close_all_tabs`). Só os endereços ficam em `browser-tabs.json`; com "Restaurar a última página" desmarcado, nem as abas voltam.
- **Desejado pelo usuário:** manter tudo como estava, sem reset. Só ao **fechar o Deck** ou **desligar o computador** o navegador pode voltar ao normal (ou seja, a sessão vive só na memória do programa, não precisa ir para o disco).
- **Direção sugerida:** ao sair da tela, **esconder** as janelas das abas em vez de fechá-las, e reaproveitá-las quando o widget voltar. O backend hoje tem **uma única sessão** (`BrowserState`/`Session` com um `widget_id` ativo); seria preciso guardar uma sessão por widget (mapa por `widget_id`) e ligar/desligar a visibilidade conforme a página ativa. O fechamento real fica para sair do Deck, apagar o widget ou "Reverter última atualização".
- **Decisões do usuário (15/11/2026):**
  - **Som e vídeo:** ao esconder as abas (troca de perfil ou de página), **pausar o que estiver rodando**. Ideia técnica: suspender a página escondida (`TrySuspend` do WebView2) e retomá-la ao voltar, o que também libera recursos; alternativa mais simples: pausar os elementos de vídeo e áudio por script.
  - **Memória:** pode limitar. Proposta: um teto global de abas escondidas (por exemplo 12 no total) e, ao passar dele, fechar primeiro as abas da sessão escondida mais antiga; opcionalmente fechar abas escondidas há muitas horas.
- **Ainda a definir:** o que fazer quando o **quadro do navegador** é apagado do painel (ou a página ou o perfil que o contém é excluído): a sessão escondida desse quadro deve ser **fechada e liberada** na hora, para não ficar ocupando memória sem nenhum quadro para mostrá-la. Fechar o Deck "para a bandeja" não encerra o programa, então as abas continuam (esperado).- **Cuidado:** ao ocultar em vez de fechar, as janelas escondidas não podem aparecer por cima de outros widgets (usar o mesmo `apply_tabs`/ocultação de hoje) e o teste nativo `scripts/native-tabs.mjs` precisa ganhar um cenário de troca de página.
## Navegador: configurações de privacidade (limpar logins, cache e histórico; senhas salvas)

- **Registro:** 15/11/2026; somente anotação, sem implementar. Pedido do usuário.
- **Situação hoje:** o navegador do Deck guarda a sessão no perfil `browser-data` (cookies e dados dos sites): quem entra no YouTube, por exemplo, continua logado. **Não existe nenhum lugar para apagar logins, cache ou histórico**, nem para gerir senhas.
- **Requisitos do usuário:**
  1. Uma forma de **apagar todos os logins** (reset da sessão do navegador).
  2. **Limpar cache e histórico** de navegação.
  3. Se um site oferecer **salvar senha/login**, a senha deve ficar guardada **em local seguro** e poder ser **apagada** pelo mesmo painel de limpeza.
- **Direção técnica sugerida (a confirmar na implementação):** nova seção "Navegador" nas Configurações, com botões grandes para toque:
  - **Limpar dados**, por tipo: logins e cookies, cache, histórico, dados dos sites, senhas salvas, preenchimento automático, permissões de microfone/câmera lembradas, "mais visitados" e ícones guardados; e **Apagar tudo** com confirmação. O WebView2 tem a chamada `ClearBrowsingData` (perfil, tipos de dado) para quase tudo isso; alternativa mais bruta: fechar o navegador e apagar a pasta `browser-data`.
  - **Sair de um site só** (apagar os cookies de um domínio), pelo gerenciador de cookies do WebView2.
  - **Salvar senhas:** chave "Oferecer salvar senhas neste navegador" (ligar `IsPasswordAutosaveEnabled`, hoje desligado). As senhas ficam no perfil `browser-data`, protegidas pela conta do Windows (o WebView2 as criptografa para o usuário atual). **Preenchimento de endereços e cartões continua desligado.**
  - **Limitação provável:** o WebView2 **não oferece listar** as senhas salvas por site; apagar **todas** é possível. Confirmar antes de prometer a lista.
  - Opcional: "Limpar ao fechar o Deck".
- **Observação:** o backup do painel **não** inclui logins nem senhas (continua só a configuração). Isso é intencional por segurança.
- Relacionado: "manter as abas ao trocar de perfil" (acima) e os pedidos de importar favoritos do Edge.
## Atualização de 16/11/2026: o que das melhorias do navegador foi feito

- **Manter as abas ao trocar de perfil/página:** feito na 1.2.7 (janelas escondidas e suspensas, teto de 12 abas escondidas, fechadas ao apagar o quadro). Testado pelo usuário na 1.2.8.
- **Privacidade do navegador (logins, cache, histórico, senhas):** feito na 1.2.7 em Configurações > Navegador; sem lista de senhas, por escolha do usuário.
- **Nova aba com sites padrão:** feito na 1.2.8 (12 sites, reset único dos navegadores existentes).
- **Ainda aberto:** botão "Privacidade e dados do navegador" nas opções do quadro (atalho); importar favoritos do Edge; aviso de permissão de microfone/câmera próprio e maior para toque; rodar o teste nativo das abas (scripts/native-tabs.mjs) com o Deck fechado; ajustar os scripts nativos antigos ao navegador de várias abas.

## Rodada de 18/11/2026 (antes de publicar a v1.2.9), a pedido do usuário

- **Feito — botão "Privacidade e dados do navegador"** nas Opções do navegador: abre Configurações > Navegador (evento `deck:open-settings` em `src/settingsEvents.ts`, tratado no `App.tsx`).
- **Feito — "Abrir pasta de dados"** em Configurações > Backup e dados: comando `open_data_folder`, que abre só a pasta de dados do próprio app (não recebe caminho da interface).
- **Feito — aviso próprio de microfone e câmera** (`PermissionPrompt.tsx` + `permission_prompt` em `browser.rs`): o pedido do site fica em espera (deferral do `PermissionRequested` do WebView2) e o Deck mostra um diálogo grande, para toque (Bloquear/Permitir, "Lembrar para este site" marcado por padrão). Lembrar = decisão salva no perfil do navegador (apagada por Configurações > Navegador > Permissões). Fechar o aviso = bloquear sem lembrar. Pedidos do mesmo site (microfone e câmera) são respondidos juntos. Decisões já salvas não perguntam de novo. Teste nativo: o site recebe `NotAllowedError` ao bloquear, sem abrir o microfone real.
- **Feito — saídas de áudio em ordem alfabética** (pedido extra): a saída em uso fica no próprio lugar, marcada, sem subir para o topo (`audio_outputs.rs`).
- **Correção — lista Bluetooth lenta:** a consulta WinRT de endpoints de associação levava ~30 s (tempo-limite do Windows). Trocada pela API Win32 `BluetoothFindFirstDevice` sem varredura: ~40 ms. Associação com o filtro de áudio pelo endereço Bluetooth. **Limitação:** aparelhos só Bluetooth LE não aparecem. Saíram `Devices_Enumeration` e a dependência direta `windows-collections`; entrou `Win32_Devices_Bluetooth`.
- **Descartado pelo usuário:** backup automático do painel (a sincronização por pasta já atende; um histórico de cópias não compensa).
- **Removido a pedido do usuário (18/11/2026), depois de testar:** importar favoritos do Edge (`não ficou legal e não faz sentido fixar todos os favoritos`). Registro original: **importar favoritos do Edge:** em Nova aba > Adicionar > **Importar favoritos do Edge**. Comando edge_bookmarks (edge_bookmarks.rs) só lê Local State e o Bookmarks de cada perfil do Edge (somente http/https, até 2000 por perfil, pastas de perfil validadas). Diálogo com perfil, busca, caixas de seleção de 48 px, contador até o limite de 24 fixados, e sites já fixados aparecem marcados e travados. Teste nativo: 292 favoritos listados, 1 fixado (12 → 13), sem alterar o Edge.
- **Feito — teste nativo das abas e scripts antigos:** `native-tabs.mjs` usava o exe de **release**, que ignora `DECK_STUDIO_TEST_DATA_DIR` (só o build de depuração isola dados e instância): por isso exigia o Deck fechado e, com ele fechado, abriria os dados reais. Agora usa `target/debug` (Vite em 1420), roda **com o Deck do usuário aberto**, ganhou o cenário 'trocar de página e voltar mantém as mesmas abas' e passou por completo. `native-browser.mjs` ajustado ao navegador de abas (nova aba do Deck, link `_blank` abre aba, troca de página mantém abas, backup na seção Backup e dados, guia rápido oculto): 10 casos passam; os casos de layout da era 1.0.x (esquema 6, navegador 16:9 ao lado de 12 atalhos) ficam atrás de `DECK_STUDIO_LEGACY_BROWSER_LAYOUT=1`. Os três scripts limpam a pasta `com.fagnerlemes.deckstudio.test…` que criam em %LOCALAPPDATA%.
- **Playwright antigos (parcial):** `tests/panel-tools.ts` abre o menu Organizar Painel; o teste do brilho do clique voltou a passar. Ainda falham, por regras de layout antigas e não por esta rodada: altura mínima do navegador num viewport pequeno (`browser.spec`), posição da busca x botões do topo (`stage-two`). **Divergência a decidir:** novos botões de aplicativo nascem com modo **Ativar** (`ButtonEditor.tsx`), mas a documentação (1.1.4 Fix 3) e o teste dizem **Alternar**; o código já era assim na 1.2.3.

## Onde ficam os dados do usuário (avaliação de 16/11/2026: manter como está por ora)

- **Registro:** somente anotação, a pedido do usuário, para rever depois. Veio de uma dúvida sobre as pastas do Deck em `%LOCALAPPDATA%`.
- **Estado atual das pastas** (`%LOCALAPPDATA%`):
  - `com.fagnerlemes.deckstudio`: **dados do usuário** (painel `config.json` e cópias, perfis, abas e fixados do navegador, `browser-data` com logins, `update-recovery`, ícones). Apagar faz perder o painel.
  - `Deck Studio`: o programa instalado (`deck-studio.exe`, desinstalador e os backups dos patches).
  - `DeckStudioEdge`: a ponte da extensão do Edge, preparada pelo app (Configurações > Integração com o Edge).
  - `com.fagnerlemes.deckstudio.test…`: sobras vazias de testes antigos (03 a 12/11); foram apagadas por outro chat.
- **Pergunta:** vale levar os dados para junto da pasta do programa (ou para outro lugar)? **Conclusão: não compensa agora.** Motivos:
  1. **Segurança dos dados:** o desinstalador e a reinstalação apagam a pasta do programa. Com os dados dentro dela, desinstalar ou reinstalar levaria o painel junto. Separados, eles sobrevivem (decisão original do projeto).
  2. **"Reverter última atualização" e versões antigas** procuram os dados no lugar atual; mover exigiria migração e quebraria a volta para versões anteriores.
  3. **Padrão do Windows:** dados por usuário ficam em `AppData`; a pasta do programa pode não aceitar gravação em outras instalações.
  4. **Não muda desempenho nem segurança:** é o mesmo disco; o painel já tem backup manual completo, cópias automáticas (`config.backup.json` e `config.vN.backup.json`) e sincronização por pasta.
- **Ideias que dariam ganho real (a avaliar):** (a) botão **"Abrir pasta de dados"** em Backup e dados (o caminho já aparece lá); (b) **backup automático** do painel para uma pasta escolhida (por exemplo no Drive), em vez de depender só do backup manual; (c) modo portátil opcional, só se o usuário quiser levar o Deck em pen drive.
- **Observação sobre o alerta do outro chat** ("Git parou na 1.1.4 Fix 2, 382 alterações sem commit, cópia de fontes no Drive na 1.2.0"): **não se aplica à pasta de trabalho atual** (`Documents\PROJETOS - CLAUDE\Deck Studio`): o git local está commitado até a 1.2.8 e o zip do Drive (`Código-fonte atual`) é da 1.2.8. O alerta descreve a pasta antiga do Codex (`Documents\ChatGPT\Eng Reverse\DeckStudio`), que é só backup e guarda a chave de assinatura: **não apagar**.

## Ideia (20/11/2026, NÃO implementar por ora): interruptor das luzes do SignalRGB no Google Home
- **Pedido do usuário:** só um botão de **ligar/apagar** as luzes do PC no app Google Home do celular, ao lado dos dispositivos que ele já usa (tomada "Computador", "Setup", ar-condicionado, TV). Nada além disso (sem cores, efeitos ou perfis). Decisão: **registrar como ideia, sem colocar em prática de momento**.
- **Descartados:** controle remoto web do próprio SignalRGB (o usuário testou e achou ruim); página/app próprio no celular (o foco é o Google Home); **Matter** (o usuário só tem um Chromecast 2, que não é hub Matter); integração própria com o Google (Smart Home Action com servidor e OAuth: trabalho demais para um botão).
- **Caminho sugerido:** **Sinric Pro** como ponte na nuvem. O usuário cria ali um dispositivo "interruptor" e vincula a conta ao Google Home; o Deck mantém uma conexão de saída com o Sinric e, ao receber ligar/desligar, usa a mesma função de energia do widget Iluminação (REST local 16038). Também funciona por voz e em rotinas, fora de casa, sem hub nem portas abertas.
- **Pontos a conferir antes:** condições atuais do plano gratuito do Sinric; chave guardada só no PC (fora do backup e da sincronização), com opção para ligar/desligar a integração nas Configurações; com o PC desligado o botão aparece off-line (aceitável: as luzes já estão apagadas).

## Navegador: vídeo em tela cheia passa da borda arredondada do quadro (relato de 20/11/2026)
- **Feito no código em 20/11/2026.** Reproduzido primeiro com um elemento de vídeo em página local dentro do WebView2 de depuração. Com o raio individual do quadro em 36 px, a tela cheia do player usava 20 px, calculados pelo raio global. A superfície tem recuo de 3 px e agora usa 33 px nesse caso. A comparação também incluiu o modo normal e o botão de expansão do Deck. Evidências locais: `test-results/native-corners-1795220483417/` (relatório de geometria e capturas da janela isolada antes/depois). DPI do teste: 100%. A confirmação no monitor e no site do usuário é manual.
- **Relato do usuário:** com um vídeo em tela cheia no navegador do painel, a imagem **sai um pouco para fora** do quadro nas bordas. Captura: [relato-2026-11-20.png](concepts/navegador-bordas/relato-2026-11-20.png). No canto superior esquerdo o vídeo aparece além da borda clara arredondada.
- **Hipótese (não confirmada):** a área do site é uma janela nativa WebView2 **retangular** sobreposta ao quadro HTML, que tem cantos arredondados e borda; o vídeo cobre os cantos e a borda. Caminhos a avaliar: recortar a janela nativa com região arredondada (`SetWindowRgn`/`CreateRoundRectRgn`, considerando DPI), recuar a janela pela espessura da borda, ou tirar o arredondamento do quadro enquanto estiver em tela cheia.
- **A confirmar antes de corrigir:** se é a tela cheia do próprio site (botão do player) ou o botão de **tela cheia no painel** do Deck; se acontece nos quatro cantos; e em qual escala de DPI. Validar com captura no app nativo, sem mexer na instalação real.

## Aparência do widget: botões do rodapé escondidos (relato de 20/11/2026)
- **Feito no código em 20/11/2026.** O diálogo compartilhado por todos os widgets tem prévia e cor compactas, controles responsivos e rodapé com restaurar tema, cancelar e aplicar. Em janela baixa, a prévia fica ao lado dos controles. O teste de interface abriu o diálogo da CPU e mediu o corpo e o diálogo sem rolagem em 1440 × 900, 1024 × 576, 800 × 500, 640 × 512 e 640 × 360. Aplicar e restaurar também passaram.
- **Relato do usuário:** em "Aparência · <widget>" (ex.: RAM), os dois botões do rodapé (Cancelar/Salvar) ficam abaixo da área visível e é preciso rolar para alcançá-los. Vale para todos os widgets. Captura: [relato-2026-11-20.webp](concepts/aparencia-widget/relato-2026-11-20.webp).
- **Objetivo:** tudo visível sem rolar, com os botões sempre à vista.
- **Caminhos a avaliar:** rodapé fixo no diálogo (só o conteúdo rola, se precisar); prévia mais baixa (hoje ocupa muito espaço); "Cor do widget" mais compacta (o seletor de cor ocupa uma linha inteira com a barra vermelha); botão "Usar aparência do tema" na mesma linha dos botões do rodapé. Componentes: `SurfaceControls.tsx` e o diálogo que o usa. Conferir em telas baixas e com zoom/DPI do monitor do painel.

## Organizar Painel: selecionar vários ícones e copiar para outro perfil (pedido de 20/11/2026)
- **Concluído e aprovado após teste do usuário na candidata 1.2.9 - v2.** O cabeçalho final agrupa os comandos nos menus Adicionar e Ações. A versão intermediária com rolagem dos comandos foi substituída. Detalhes em [RELEASE-1.2.9-V2.md](RELEASE-1.2.9-V2.md).
- **Correção após teste do usuário (20/11/2026).** A barra de seleção ocupava 48 px adicionais no teste a 1920 × 1080. O ajuste proporcional transformava a folga horizontal em mais duas colunas (33,5 → 35,5), embora a altura continuasse em 18 linhas. As ferramentas de edição e seleção agora dividem o espaço do cabeçalho e permitem rolagem horizontal dos comandos quando necessário. Nos atalhos compactos, o seletor fica no canto superior esquerdo, alinhado ao cadeado à direita, com o centro livre. Playwright comparou a grade e o tamanho do canvas nos dois modos em 1920 × 1080, 1280 × 720 e 1024 × 720 e verificou o destino dos cliques sem simular arraste. Toque e movimentação física dependem do teste do usuário.
- **Feito no código em 20/11/2026.** Caixas de seleção nos atalhos, com seleção de todos, limpar e copiar para perfil/página. O diálogo calcula quantos cabem antes de confirmar. Usa a ordem visual da origem e a grade livre do destino, mantém selecionados os que sobraram e aplica o lote em um único passo do rascunho. Testes cobrem desfazer/refazer, concluir, cancelar, destino cheio e um atalho compacto que ainda cabe depois de um normal sem espaço. Toque físico depende de confirmação manual.
- **Pedido do usuário:** no modo Organizar Painel, uma **caixa de seleção** em cada ícone (só botões/atalhos, **não widgets**) para marcar quantos quiser e copiá-los de uma vez para outro perfil. Captura do modo atual: [organizar-2026-11-20.webp](concepts/copiar-varios/organizar-2026-11-20.webp).
- **O que já existe:** "Copiar para outra página" de **um** elemento por vez (`CopyItemDialog.tsx`, `copyItem` em `editing.ts`), com destino agrupado por perfil e posição escolhida em espaço livre.
- **Ideia de fluxo:** caixas de seleção aparecem só nos botões durante a edição; barra com "N selecionados", "Selecionar todos", "Limpar" e **Copiar para…** (perfil e página de destino). A cópia reaproveita `copyItem` em sequência, preservando a ordem relativa, e avisa se faltar espaço livre na página de destino (quantos couberam e quantos não). Alvos de toque de 48 px; a seleção não pode atrapalhar arrastar/reordenar.

## Armazenamento: corrigir e limitar o tamanho do widget (pedido de 25/11/2026)
- **Relato do usuário:** o widget ainda está ruim. Em 6 × 3 o nome da unidade (`C:\ SSD M2`) fica **cortado** pelo anel e pelos números: [6x3-cortado-2026-11-25.png](concepts/armazenamento-tamanho/6x3-cortado-2026-11-25.png). Ampliado, fica um **vazio** enorme com duas unidades no meio: [ampliado-vazio-2026-11-25.webp](concepts/armazenamento-tamanho/ampliado-vazio-2026-11-25.webp).
- **Pedido:** limitar a um tamanho bem menor. **Padrão 6 × 3**, pode ser reduzido a **4 × 4**, **máximo 6 × 4**.
- **Hoje no código (`src/layout.ts`):** `widgetMinimum` do storage = 4 × 3; `widgetMaximum` não tem regra própria (cai em `COLS × 80`); o Organizar usa 6 × 4 para o storage.
- **Regra confirmada pelo usuário (25/11/2026):** largura **4 a 6** e altura **3 a 4** (aceita 4 × 3, 4 × 4, 6 × 3 e 6 × 4); padrão 6 × 3; máximo 6 × 4.
- **Junto com o limite:** corrigir o corte do nome em 6 × 3 (o título da unidade não pode ficar sob o anel/valores) e conferir 4 × 3, 4 × 4, 6 × 3 e 6 × 4, inclusive o carrossel ("1 de 4", Pausar, próxima). Painéis salvos maiores que 6 × 4 precisam ser reduzidos na migração/normalização sem sobrepor vizinhos.
- **IMPLEMENTADO em 28/11/2026 na branch local `melhorias/armazenamento-download` (commit `e0e6095`), aguardando teste do usuário.** Detalhes em [RELEASE-1.2.10-candidata.md](RELEASE-1.2.10-candidata.md). Depois: [tamanhos-depois.png](concepts/armazenamento-tamanho/tamanhos-depois.png) e [uma-unidade-depois.png](concepts/armazenamento-tamanho/uma-unidade-depois.png).

## Navegador: baixar arquivos (pedido de 25/11/2026)
- **Pedido do usuário:** permitir download de arquivos pelo navegador do painel, indo **direto para a pasta Downloads** do Windows.
- **Alternativa se for complexo:** ao iniciar um download, o Deck abre o link no **navegador padrão** do Windows para baixar por lá.
- **Pontos a avaliar:** o WebView2 tem evento de download (`DownloadStarting`) que permite definir o caminho e aceitar sem diálogo; mostrar aviso discreto de "baixando/concluído" com "Abrir pasta"; tratar nomes repetidos (sufixo (1), (2)); downloads de abas escondidas/suspensas; não executar nada automaticamente. Hoje conferir o que acontece ao clicar num link de download (se é bloqueado, ignorado ou abre o diálogo padrão do WebView2).
- **Antes:** o download era recusado com a mensagem "Para baixar arquivos, use Abrir no navegador."
- **IMPLEMENTADO em 28/11/2026 na branch local `melhorias/armazenamento-download` (commit `c51144f`), aguardando teste do usuário.** Primeira opção (direto para Downloads); a alternativa do navegador padrão ficou só como reserva, se a pasta Downloads não existir. Detalhes e limites em [RELEASE-1.2.10-candidata.md](RELEASE-1.2.10-candidata.md).

## Bluetooth: dispositivos conectados e seleção em lista

- **Registro:** 17/11/2026, a pedido do usuário; somente anotação, sem implementação.
- **Referência:** captura enviada pelo usuário nesta conversa. O diálogo mostra o adaptador ligado e o botão Desligar, mas não identifica os dispositivos conectados.
- **Comportamento solicitado:** ao clicar no Bluetooth, mostrar qual dispositivo está conectado no momento (ou quais, se houver mais de um) e abrir uma lista de dispositivos para selecionar/conectar outro, seguindo a referência da lista de seleção de saída de áudio do Deck.
- **Estado:** pendente para uma entrega futura; não implementado nem testado.
- **Atualização 17/11/2026: implementado no código (ainda sem patch).** O diálogo Bluetooth (botão Bluetooth em Controles rápidos/Central de controles) ganhou a seção **Dispositivos**: linha "Conectado: …" com o(s) dispositivo(s) conectado(s) e a lista de todos os pareados (conectados primeiro), com ícone por tipo e estado. Fones e caixas de som Bluetooth têm o botão **Conectar/Desconectar**; os demais mostram "conecte pelo Windows" e usam o botão **Abrir no Windows** que já existia. A lista é atualizada a cada 3 s enquanto o diálogo está aberto.
  - **Backend** (`src-tauri/src/bluetooth.rs`): `bluetooth_devices` faz uma consulta só de leitura (`DeviceInformation`, endpoints de associação Bluetooth Clássico e LE pareados, propriedades `IsConnected`, `ContainerId` e classe do dispositivo) e junta as entradas Clássico/LE do mesmo aparelho pelo `ContainerId`. `bluetooth_connect` aceita só um GUID de container e só age se existir um **filtro de áudio Bluetooth** do mesmo container: envia `KSPROPSETID_BtAudio` / `KSPROPERTY_ONESHOT_RECONNECT` ou `_DISCONNECT` pelo `IKsControl` do filtro (o mesmo pedido do botão Conectar das Configurações do Windows). Não pareia, não despareia, não mexe em registro nem em drivers. Novos recursos do crate `windows`: `Devices_Enumeration` e `Win32_Media_KernelStreaming`; nova dependência direta `windows-collections 0.3` (já estava no `Cargo.lock` como dependência indireta).
  - **Limitações reais (investigadas):** (1) o Windows **não tem API pública** para conectar/desconectar um dispositivo pareado qualquer (mouse, teclado, controle, celular); esses conectam sozinhos quando ligados, e o Deck só mostra o estado e abre as Configurações. (2) Para áudio, a reconexão direta só existe enquanto o Windows mantém o filtro de áudio Bluetooth do aparelho. No teste desta máquina, o fone pareado e desconectado (PMCELL HP-43) tinha os endpoints em estado "não presente", sem filtro, e por isso ficou com "conecte pelo Windows" em vez do botão. (3) `BluetoothSetServiceState` foi descartado de propósito: ele reinstala os serviços do driver e pode deixar o aparelho em estado ruim.
  - **Testes:** unidade (junção Clássico/LE, tipos, validação de GUID, incluindo os ids gerados pela listagem); leitura real nesta máquina (`native_lists_paired_devices_read_only`: DualSense conectado, PMCELL HP-43 desconectado); diagnóstico só de leitura dos endpoints de áudio (`native_audio_endpoint_diagnostic`); app nativo isolado (`scripts/native-atalhos-bluetooth.mjs`): seção renderizada com os dois aparelhos. **Não testado:** o clique em Conectar/Desconectar num fone real (nenhum fone com filtro ativo disponível no teste, e a regra é não mexer no áudio pessoal); precisa de confirmação física do usuário.
  - **Observação (não alterada):** no app de teste isolado, o adaptador apareceu como "Desligado" enquanto o DualSense estava conectado. É a leitura de `Windows.Devices.Radios`, que já existia; no app instalado o usuário vê o adaptador ligado. Por isso o botão Conectar não depende desse estado.
## Navegador: largura incorreta ao adicionar o widget em perfil novo

- **Atualização 17/11/2026: corrigido no código (ainda sem patch).** Causa confirmada: a área do site (`.deck-canvas .browser-surface`, `canvas.css`) fica presa a 16:9 (`width: min(100cqw, 100cqh * 16/9)`), e só a classe `browser-fill` (opção `browser.fill`) desfaz isso. O navegador novo nascia sem `fill` (igual ao preset "Vídeo"), e o "Ajustar tamanho do quadro" resolvia porque os presets Compacto, Horizontal e Amplo gravam `fill`. Reprodução na prévia web (dados isolados no `localStorage`), perfil vazio, quadro 9 × 6: área do site com 341 px num quadro de 531 px; com `fill`, 415 de 415 px. Correção: `newWidget("browser")` (`src/model.ts`) cria o quadro com `fill: true`. `defaultBrowser()`, a migração e o padrão do Rust não mudaram, então quadros já salvos mantêm a escolha deles (teste em `model.test.ts`). Validado: vitest e `tsc`, mais a prévia web (quadro novo com `browser-fill` e área igual à largura). **Falta:** confirmação no app nativo (a janela WebView2 segue o retângulo da área do site, então deve acompanhar). Efeito colateral aceito: o quadro novo 9 × 6 com `fill` não marca nenhum preset no editor de tamanho. O teste Playwright `tests/browser.spec.ts` já falhava antes desta mudança (procura um botão "Organizar" que não está mais visível na barra), sem relação com a correção.

- **Registro:** 17/11/2026; correção pendente relatada pelo usuário, sem implementação nesta anotação.
- **Como ocorreu:** criar um perfil/painel novo e adicionar o widget Navegador.
- **Problema observado:** no primeiro print, a área do site fica mais estreita que a área disponível do widget, deixando faixas laterais grandes; o conteúdo não acompanha corretamente as dimensões do quadro.
- **Comparação:** no segundo print, do painel já existente, a área do site ocupa corretamente a largura interna do navegador.
- **Resultado esperado:** o navegador recém-adicionado deve acompanhar as dimensões úteis do widget, como no painel existente, sem sobras laterais indevidas.
- **Evidência:** duas capturas enviadas pelo usuário nesta conversa (perfil novo com problema e painel existente correto). Causa ainda não investigada; não atribuir a DPI, proporção fixa ou cálculo de geometria sem reprodução.
- **Validação futura:** reproduzir a criação de perfil e inclusão do navegador em dados isolados, comparar com um perfil existente e solicitar confirmação do usuário no cenário real. Nenhum teste executado nesta anotação.
- **Complemento do usuário (17/11/2026):** abrir Opções do navegador > Ajustar tamanho do quadro e concluir o ajuste faz o site preencher as laterais corretamente. É uma solução manual observada pelo usuário, não uma correção do defeito.
- **Critério de correção:** preencher corretamente a área interna desde a criação do widget no perfil novo, sem exigir abrir as opções ou ajustar o quadro. Comparar o estado inicial com o estado após esse ajuste na investigação; a causa permanece não confirmada.

## Atalhos: fechar aplicativo e tornar o estado mais visível

- **Atualização 17/11/2026: fechamento implementado no código (ainda sem patch).** Novo item **"Fechar aplicativo"** (ou **"Fechar pasta"**) no menu do atalho, logo abaixo de "Editar botão", separado de abrir/restaurar. Comando nativo `close_application` → `applications::close`:
  - Envia só `WM_SYSCOMMAND/SC_CLOSE` (o mesmo X da janela) a cada janela visível e com título ligada ao atalho (mesma identificação de `matches`), revalidando o token da janela antes de enviar. **Nunca encerra processo.** Diálogos de salvar continuam com o aplicativo.
  - Várias janelas: fecha todas as do atalho e o menu mostra "(N janelas)".
  - Bandeja: se a janela some mas o processo continua, avisa "Janela fechada. O aplicativo continua em execução (por exemplo, na bandeja)". Aplicativo só na bandeja, sem janela: ação desativada (dica: fechar pelo ícone da bandeja).
  - Navegador compartilhado (Edge/Chrome/Brave/Firefox) sem identidade salva: recusa, para não fechar a janela de um app web. Com identidade (PWA vinculado), fecha só as janelas dela.
  - Atalho de `explorer.exe`: só janelas `CabinetWClass`. Classes do shell (`Progman`, `WorkerW`, barras de tarefas) nunca recebem o pedido.
  - Pasta: fecha a janela do Explorador que mostra só essa pasta. Se a pasta for uma aba numa janela com outras pastas (Windows 11), não fecha e orienta a fechar a aba no Explorador.
  - Sites (`url`) e arquivos: a ação não aparece. Sem estado identificado, fechado ou ambíguo: desativada, com dica.
  - **Testes:** unidade (alvos só do aplicativo e com título, janela da bandeja ignorada, navegador compartilhado recusado e PWA aceito, `url` recusado) e nativo isolado com a fixture WPF de bandeja (`native_close_sends_a_normal_close_and_reports_a_tray_application`: a janela recebe o pedido normal e se esconde, o processo não é encerrado e a segunda tentativa informa a bandeja). Prévia web: item presente e desativado para aplicativo, ausente para site. **Falta:** confirmação física do usuário com aplicativos reais (um com diálogo de salvar, um de bandeja como Steam/Discord, uma pasta e um app web do Edge).
- **Atualização 17/11/2026: estados visuais implementados no código (ainda sem patch).** As bolinhas foram substituídas. Mapeamento aprovado: `active`/`running` = luz percorrendo a borda; `minimized`/`background` = segmento fixo no centro da base; `closed`/`ambiguous`/`unavailable` = borda original (sem elemento). O estado continua no `aria-description` do botão.
  - Estrutura: `span.application-indicator` como **irmão** do botão em `DeckCanvas.tsx` (o botão tem `overflow: hidden` e cortaria o brilho), com o arredondamento do material (`--surface-radius`, e o mínimo de 16 px nos compactos). Aberto: dois anéis com máscara (`.app-ring` nítido, de 3 px, e uma cópia desfocada `.app-glow` como halo), cada um com um gradiente cônico que **gira só com `transform`** (7 s por volta, linear, sem piscar nem pulsar). Minimizado: barra estática com brilho. Cor: a `--tile-color` do botão, misturada com branco na ponta. Estilos em `material.css` e ajuste dos compactos em `canvas.css`.
  - Movimento reduzido (`prefers-reduced-motion`) ou movimento desligado no Deck: as regras globais existentes zeram a animação e a luz fica parada no canto superior direito (conferido por estilo calculado). No modo Organizar, a luz pausa.
  - **Desempenho (Edge sem interface, via CDP, 4 s):** com 30 e 60 atalhos acesos, **0 layouts e 0 recálculos de estilo**, e thread principal em 25–27 ms contra 20 ms em repouso. A animação roda no compositor. O custo de GPU do halo desfocado não é medido sem interface; conferir no monitor real.
  - Capturas da implementação: `docs/concepts/atalhos-estados/implementacao-2026-11-17.png` e `...-movimento-reduzido.png` (mostruário com as mesmas classes; legendas só ilustrativas).
  - **Falta:** confirmação física do usuário no app (aplicativos reais abertos, minimizados e fechados; atalhos grandes e compactos; cores diferentes). A luz ficou mais discreta que a prévia; a intensidade pode ser ajustada (`--app-ring`, `--app-halo`, paradas do gradiente).
- **Registro:** 17/11/2026; ideias solicitadas pelo usuário, sem implementação.
- **Fechamento:** avaliar uma ação para fechar o aplicativo aberto associado ao atalho. Proposta ainda não aprovada: ação explícita no menu do atalho, separada de abrir/restaurar; fechamento normal da janela, preservando eventuais diálogos de salvar. Investigar associação correta, múltiplas janelas e aplicativos que recolhem para a bandeja; não presumir que fechar janela encerra o processo.
- **Estado atual relatado:** bolinha verde para aberto, azul para minimizado e cinza para fechado.
- **Pedido visual:** melhorar a percepção do estado, possivelmente modificando o botão inteiro.
- **Proposta anterior descartada:** não mudar o fundo ou a borda para verde/azul/cinza conforme o estado. Isso competiria com as cores escolhidas pelo usuário na personalização.
- **Direção visual aprovada pelo usuário (17/11/2026):** preservar fundo, ícone, material e borda personalizados. Aberto: um trecho curto de luz com cauda suave percorre lentamente o contorno do botão, na cor personalizada da borda. Minimizado: um segmento luminoso curto fica parado no centro da base, na mesma cor personalizada. Fechado: apenas a borda original, sem efeito adicional. O efeito contorna o botão, não o logotipo interno. Deve funcionar também nos atalhos compactos, sem exigir texto adicional.
- **Referência aprovada:** [prévia conceitual](concepts/atalhos-estados/previa-aprovada-2026-11-17.png). ChatGPT ilustra aberto em azul, Claude minimizado em dourado e SignalRGB fechado com borda azul original; são estados ilustrativos. A imagem é estática e representa o movimento, não valida sua execução. As legendas externas são explicativas, não elementos a acrescentar ao painel.
- **Cuidados para implementação futura:** movimento lento e localizado, sem piscar ou pulsar; alternativa estática para movimento reduzido; conferir legibilidade em diferentes fundos, cores personalizadas e tamanhos. A aprovação é do conceito visual, não de uma implementação ou pacote.
- **Validação:** nenhuma alteração de código ou teste funcional; viabilidade e compatibilidade de fechamento ainda precisam de investigação.