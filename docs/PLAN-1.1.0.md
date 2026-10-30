# Deck Studio — plano da nova versão oficial 1.0.0

Estado em 30/10/2026: nova edição **1.0.0** compilada, atualizador integrado e instalador validado em isolamento. Backup e transferência do painel/navegador conferidos. **Publicação no GitHub pendente de acesso.** Veja [entrega](RELEASE-OFFICIAL-1.0.0.md) e [validação e limites](VALIDATION-OFFICIAL-1.0.0.md). O texto abaixo preserva o roteiro e os marcos históricos.

**Revisão do roteiro, 30/10/2026:** por decisão do usuário, o restante das etapas 5 e 6 passa a uma única fase de validação e lançamento. O produto atual será lançado como **1.0.0**, com **instalador completo e sem patch**, para instalação do zero preservando o painel salvo na prévia. A atualização pelo próprio aplicativo, usando GitHub Releases para distribuir as versões, entra no fechamento antes de gerar a nova 1.0.0 oficial. O teste com Spotify instalado foi adiado pelo usuário. Esta revisão altera o planejamento; não executa a fase final nem publica pacotes.

O nome deste arquivo e os relatórios `evolution-1.1.0` permanecem como histórico do desenvolvimento. A nova numeração não desfaz as mudanças entregues. A prévia conserva seu identificador técnico até a preparação da candidata; manifestos e textos visíveis serão renumerados juntos. Referências à 1.0.0 inspecionada em 29/10/2026 descrevem a distribuição anterior, que será arquivada e distinguida da nova antes do empacotamento.

Data: 29/10/2026. Base inspecionada: versão oficial 1.0.0, commit `aaf55240c2e880b42272b6ffd7539aa4b666c384`.

A evolução é viável na arquitetura existente. O lançamento reúne o novo visual aprovado, controle inteligente de aplicativos, editor mais completo e personalização global/individual. A lógica nativa, os sensores, a persistência e o navegador são reaproveitados. Este documento preserva a auditoria inicial e o plano atualizado; não representa uma distribuição final já testada e publicada.

O [brief original](evolution-1.1.0/brief-original.txt) e a [referência visual](evolution-1.1.0/referencia-visual.png) ficam no projeto para continuidade em outro computador. A instrução posterior do usuário é seguir de perto o novo visual, e não apenas recolorir os componentes atuais.

**Progresso de implementação, 29/10/2026:** a prévia atual é `1.1.0-alpha.4.2`. A [etapa 4](evolution-1.1.0/ETAPA-4.md) entrega acabamento, três temas, transparência real, propriedades globais/individuais e imagem de fundo com backup. A [etapa 1](evolution-1.1.0/ETAPA-1.md) entregou composição inicial, encaixe de itens reais, desfazer ajuste, gráficos de rede e armazenamento circular. A [etapa 2](evolution-1.1.0/ETAPA-2.md) implementa catálogo/alternância de janelas e indicadores; inclui ainda brilho de clique, retorno do monitor no topo e temperatura integrada à CPU/GPU. A [etapa 3](evolution-1.1.0/ETAPA-3.md) entrega rascunho, Concluir/Cancelar, Desfazer/Refazer, bloqueios, cópia e encaixe dos espaços restantes. A [busca de logos coloridos](evolution-1.1.0/ICONES-COLORIDOS.md) permanece disponível. Os limites da validação estão nos relatórios de cada etapa; a auditoria abaixo descreve a base 1.0.0, não a prévia. Os [ajustes posteriores da etapa 4](evolution-1.1.0/AJUSTES-ETAPA-4.md) incluem variantes compactas, configurações com navegação lateral e prévia isolada dos sliders. Antecipam a capa nativa de música e a preferência por Spotify. Pela revisão de 30/10/2026, as etapas 5 e 6 agora formam uma fase única: validação restante, integração do atualizador no fechamento e preparação da distribuição oficial.

## Decisões consolidadas

- **Referência visual obrigatória:** reproduzir composição, proporções, tipografia, material, bordas, reflexos, cores e apresentação interna dos widgets. O acabamento luminoso da imagem prevalece sobre interpretações genéricas de “menos neon” do brief. Os temas alternativos continuam opcionais.
- **Versão:** nova **1.0.0**, por decisão do usuário em 30/10/2026. A numeração substitui o alvo anterior 1.1.0; mantém o código, visual, funcionalidades e painel da prévia em desenvolvimento. A distribuição antiga de mesmo número será identificada como histórica para evitar mistura de pacotes e evidências.
- **Tela principal de referência:** a compra mais recente informada pelo usuário é UPERFECT 4K, 16:9, com toque. O trecho do brief sobre 2560 × 1600 sem toque está desatualizado. A compatibilidade 16:10 permanece.
- **Dados reais:** cores de estado, capas, medições, capacidade de disco e controles precisam corresponder ao estado do Windows ou do player. A arte não autoriza valores fictícios nem controles sem função.
- **Adicionais confirmados na etapa 2:** brilho lateral de clique com desaparecimento em dois segundos, independente do indicador de execução; monitor configurado no topo; uso e temperatura combinados em CPU e GPU, retirando os widgets exclusivos de temperatura. Leituras ausentes continuam explicitamente indisponíveis.
- **Compatibilidade:** conservar perfis, imagens, tarefas, posições, logins do navegador e preferências. O modelo visual de seis sites não substitui automaticamente um painel pessoal.
- **Distribuição:** ao concluir a versão, entregar instalador completo `.exe` da nova 1.0.0, sem patch, com cópia verificada no Drive. Preservar os pacotes existentes até separar a distribuição histórica e validar a nova. O backup pessoal do painel será local e separado do instalador genérico e dos arquivos públicos.
- **Atualizações pelo aplicativo:** incluir na preparação final da nova 1.0.0 a consulta e instalação de futuras versões distribuídas pelo GitHub Releases. O repositório será destinado à distribuição; esta decisão não autoriza publicar o código-fonte. A integração será implementada no fechamento, conforme solicitado, e não está disponível na prévia atual.

## Diagnóstico do código atual

O fluxo já está separado em React/TypeScript → API tipada → comandos Tauri → Rust → Windows/armazenamento. A interface usa React 19, Vite e Lucide. O desktop usa Tauri 2.12.5, WebView2 e bindings Windows; o leitor de sensores C# usa Libre Hardware Monitor/PawnIO. Não há motivo identificado para trocar de stack ou acrescentar um servidor.

| Área | Existe na 1.0.0 | Trabalho necessário |
| --- | --- | --- |
| Atalhos | Aplicativos `.exe`, arquivos, pastas e URLs; validação de destino | Identidade de aplicativo, estado aberto/ativo/minimizado e seleção de janela |
| Ícones | Extração do `.exe`, imagens locais e busca Iconify; imagens entram no backup | Melhor escolha automática e resolução; `.lnk` ainda exige resolução/validação específica |
| Layout | Grade lógica de 24 colunas; posições por ID; arraste, troca entre blocos iguais e encaixe | Transação de edição, desfazer/refazer, bloqueio, cópia entre perfis e reorganização opcional |
| Redimensionamento | Oito bordas/cantos, encaixe na metade da célula, colisões e mínimos por widget | Formalizar variantes pequeno/médio/grande e ampliar a adaptação do conteúdo |
| Botões | Tamanho fixo 3 × 3 validado também no Rust | Seletor de tamanhos compatíveis; não basta mudar CSS |
| Aparência | Vidro translúcido, reflexos, cor por botão; sete cores de fundo, iluminação e blur | Três temas completos, tokens abrangentes e propriedades individuais herdadas do tema |
| Relógio | Horário, calendário navegável e paisagem local dia/noite | Refinar a composição da referência e permitir variantes menores sem calendário |
| CPU/GPU/RAM | Percentuais reais e até 30 amostras no gráfico | Gráficos preenchidos, hierarquia da referência e variantes de tamanho |
| Temperaturas/discos | CPU/GPU, leitor integrado e escolha de unidade | Reapresentar disco com indicador circular; VRAM e histórico longo são expansões |
| Rede | Download/upload reais, incluindo variante vertical | Histórico curto por sentido e gráficos separados, como na imagem |
| Música | Título, artista, progresso, seleção de sessão e transporte; controle direcionado do YouTube Music | Capa, variantes e controles adicionais somente quando suportados |
| Controles | Volume geral, mute, microfone e Bluetooth | Redesenhar; mixer por aplicativo é um módulo novo |
| Navegador | WebView2 filha real, endereço/home/última página, zoom e modo de vídeo | Novo cabeçalho e estado de edição; favoritos da imagem precisam de implementação própria |
| Perfis/páginas | Perfis independentes e páginas, com seed inicial de seis sites | Botões de navegação interna, subpáginas e cópia entre perfis |
| Macros | Não existem; não há execução de shell livre | Executor de etapas tipadas, cancelamento, progresso e tratamento de falhas |
| Persistência | Esquema 7, escrita atômica, cópias de segurança, importação/exportação validada | Próxima migração versionada e testes de ida/recuperação |

Pontos de reaproveitamento: `src/layout.ts`, `components/DeckCanvas.tsx`, `components/Widgets.tsx`, `devices.ts`, `api.ts`, `src-tauri/src/actions.rs`, `assets.rs`, `storage.rs`, `media.rs`, `media_target.rs`, `system.rs`, `hardware.rs` e `browser.rs`.

O modo Organizar salva hoje a cada movimento concluído. Não existe uma sessão completa de edição que permita cancelar todas as alterações. `App.commit` grava a configuração inteira e só confirma o estado depois do sucesso. O novo editor precisa respeitar esse contrato e não sobrescrever alterações de outras páginas, tarefas ou configurações.

O CSS atual possui camadas acumuladas: `styles.css`, `glass.css`, `canvas.css`, `material.css` e `resize.css`. O redesign deve substituir regras de cada componente progressivamente, evitando uma nova folha de correções sobre todas as anteriores. `tokens.css` é pequeno e ainda não representa um sistema de temas completo.

Há proteção de movimento reduzido, regras de hover para mouse e captura de ponteiro. O suporte físico a toque não está comprovado; o estado de arraste atual também precisa guardar/validar o ponteiro ativo para ignorar um segundo dedo.

## Especificação do novo visual

![Referência aprovada pelo usuário](evolution-1.1.0/referencia-visual.png)

Essa imagem é o alvo de comparação. As mudanças vão além do material de vidro.

| Antes (Before) | Depois (After) | Motivo |
| --- | --- | --- |
| Lateral atual mais estreita | Lateral com proporção e margem da referência, marca maior, perfil ativo em azul, grupos e assinatura alinhados | Reproduzir a identidade aprovada |
| Barra de título separada | Controles de janela integrados à faixa superior, mantendo áreas de arraste fora de botões e busca | Obter a composição da imagem sem interferir nos comandos |
| Luzes em arcos do tema atual | Fundo azul profundo, faixas de luz e curvas próximas da referência | O fundo novo tem desenho e distribuição diferentes |
| Mesmo tratamento luminoso aplicado amplamente | Vidro escuro translúcido com contorno colorido, reflexo e luz calibrados por componente | Preservar a aparência aprovada e a legibilidade |
| Gráficos de hardware apenas em linha | Área preenchida discreta, linha definida e valor central dominante | Seguir a hierarquia do exemplo |
| Ícone de música e controles básicos | Capa proporcional, informações à direita e controles na faixa inferior | Reproduzir a estrutura do novo player |
| Disco com barra linear | Seletor de unidade, arco circular e espaço livre destacado | Reproduzir o widget de armazenamento da referência |
| Rede somente com valores | Download/upload em colunas ou empilhados, cada um com histórico | Reproduzir o conteúdo visual e manter variante vertical |
| Navegador com barra funcional simples | Cabeçalho identificado, navegação e endereço agrupados, superfície de conteúdo bem delimitada | Reproduzir a apresentação sem alterar o isolamento nativo |
| Aparência definida por constantes dispersas | Tokens para superfície, opacidade, blur, borda, raio, sombra, reflexo, brilho, texto e espaçamento | Permitir temas coerentes e ajustes individuais |

Usar a fonte local já adotada, Segoe UI Variable/Segoe UI, ajustando pesos e medidas por comparação. Preservar ícones de marcas e usar uma família consistente nos controles. Os números dinâmicos terão largura estável. A capa virá dos metadados da sessão, com alternativa visual honesta quando ausente; o Windows fornece uma propriedade de thumbnail para esse fim. [Thumbnail de mídia](https://learn.microsoft.com/en-us/uwp/api/windows.media.control.globalsystemmediatransportcontrolssessionmediaproperties.thumbnail?view=winrt-26100)

Liquid Glass será o tema da referência. Dark Minimal reduz transparência/luz; Neon Glass intensifica os acentos. Preferências globais e sobrescritas individuais serão separadas: um valor individual ausente herda o tema; Restaurar padrão remove apenas a sobrescrita. Campos terão limites e tipos definidos, sem aceitar CSS arbitrário no backup.

### Corrigir o espaço sem uso marcado pelo usuário

A sobra aparece entre Armazenamento, Tarefas e o topo do Navegador. Ela não deve virar um pequeno quadro decorativo ou um falso espaço de inclusão.

Para o modelo da referência, a proposta é:

1. Fazer Tarefas terminar na mesma linha inferior dos seis atalhos.
2. Usar a versão compacta da lista de tarefas, com rolagem interna quando as linhas excederem sua área; não reduzir o texto até ficar ilegível.
3. Subir o Navegador até a mesma linha superior de Música e Armazenamento, mantendo sua base na linha final dos widgets inferiores.
4. Preservar a proporção 16:9 do conteúdo de vídeo; altura do quadro e altura do vídeo são medidas distintas.
5. Remover a pequena cápsula vazia desenhada na referência e manter somente o espaçamento padrão entre quadros.

No editor geral, diferenciar três situações: margem entre componentes, espaço intencional e região livre onde nenhum tamanho permitido cabe. O algoritmo de Ajustar espaços deve procurar regiões livres retangulares e verificar se algum componente disponível pode ocupá-las. Sobras inutilizáveis podem ser absorvidas por um vizinho responsivo ou corrigidas por uma redistribuição com prévia. Não deslocar blocos bloqueados; caso não haja solução válida, explicar a restrição em vez de deformar um componente.

O arraste manual conserva espaços intencionais. A reorganização automática será um modo opcional, determinístico e reversível, com prévia antes de soltar. Entrar em Organizar jamais muda a geometria.

A arte mostra **seis atalhos**. Essa composição será o modelo de referência, mantendo a capacidade de **12 atalhos**. Um modelo expandido deverá acomodar os 12 com os widgets e tamanhos adequados. Acrescentar seis botões ao desenho de seis não pode prometer manter todos os demais retângulos idênticos. Validar os dois cenários, sem sobreposição, ícones achatados ou sobras isoladas.

## Controle inteligente de aplicativos

Criar um módulo nativo de catálogo de janelas, reutilizando os bindings Windows e os trechos úteis de identidade já presentes em `media_target.rs`. O resultado será compartilhado entre os botões e um futuro widget de aplicativos abertos.

Enumeração de janelas e processos são informações diferentes: filtrar janelas de topo utilizáveis, identificar o executável e, quando disponível, o AppUserModelID explícito. Não associar somente pelo título ou nome do `.exe`: navegador, PWA e aplicativos com vários processos exigem identidade mais precisa. IDs atribuídos internamente pelo sistema nem sempre são recuperáveis. [EnumWindows](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-enumwindows), [AppUserModelIDs](https://learn.microsoft.com/en-us/windows/win32/shell/appids)

Um observador de eventos de primeiro plano deve registrar a última janela externa ativa **antes de o Deck receber foco**. Usar hook fora do processo e loop de mensagens dedicado, sem injetar DLL, combinado com reconciliação limitada do catálogo. Notificações e estados são temporários, não dados de layout. [SetWinEventHook](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwineventhook)

Fluxo de clique: abrir se fechado; restaurar se minimizado; minimizar se era a janela externa ativa; caso contrário, trazer à frente. Com várias janelas, apresentar seleção. Validar novamente a identidade ao executar porque uma janela pode fechar e seu identificador ser reutilizado. Impedir uma segunda abertura enquanto o primeiro lançamento aguarda sua janela.

O Windows pode negar a mudança de foco. Tratar esse resultado com feedback e indicação na barra de tarefas, sem simular Alt ou elevar o Deck para contornar a restrição. Aplicativo rodando apenas na bandeja não tem necessariamente uma janela restaurável: mostrar esse estado e usar somente ativação documentada ou uma ação explícita de reabrir. [SetForegroundWindow](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setforegroundwindow)

Os botões terão modos Alternar, Abrir/trazer à frente e Sempre executar. Ações personalizadas entrarão junto do executor de macros, sem opção inoperante antes disso. Botões existentes conservarão seu comportamento inicial durante a migração; o modo Alternar será recomendado na edição e nos novos botões de aplicativos. Os pontos luminosos da arte só indicam estado comprovado; uma URL não será marcada como aberta apenas porque o navegador está em execução.

Critérios: testar aplicativo fechado, ativo, em segundo plano e minimizado; duas janelas; fechamento durante o clique; caminhos alterados; aplicativo com privilégios diferentes; PWA e launchers. Nenhuma minimização encerra processos. Não depender da leitura de cookies ou do conteúdo privado das abas.

## Editor, variantes e persistência

Manter o motor próprio inicialmente. Ele já conhece as coordenadas salvas, o canvas escalado, as colisões e a geometria da WebView2. `react-grid-layout` oferece resize, packing e layouts responsivos; dnd kit oferece arraste/ordenação extensíveis. Ambos são opções reais, mas introduzi-los agora não resolve por si só histórico de edição, migração e integração nativa. A recomendação é ampliar as funções puras atuais e rever a troca apenas se um protótipo demonstrar limitação concreta. [React Grid Layout](https://github.com/react-grid-layout/react-grid-layout), [dnd kit](https://dndkit.com/)

Proposta de estrutura:

- Registro de widgets com tamanho mínimo, variantes, conteúdo por variante e política de duplicação.
- Estado de edição separado da configuração persistida, com histórico limitado de comandos e botões Desfazer, Refazer, Concluir e Cancelar.
- Alterar somente a página/propriedades editadas no momento de salvar, preservando mudanças externas à sessão de edição. Falha na gravação mantém o rascunho.
- Copiar elementos entre perfis gerando IDs novos. Respeitar widgets únicos por página, especialmente o navegador. Não revogar silenciosamente o bloqueio de duplicatas pedido anteriormente.
- Bloqueio de posição/tamanho respeitado por arraste, resize, atalhos de teclado e ajuste automático.
- Widgets pequenos mudam composição: relógio apenas com hora, métricas sem gráfico, controles somente com ícones e rede vertical. Não usar apenas uma escala menor de todo o conteúdo.
- Tamanhos de botão predefinidos e quadrados, com validação correspondente no Rust; manter o tamanho existente na migração.
- Medir a referência antes de alterar a grade: as 24 colunas e o tamanho fixo atual podem limitar a fidelidade. Se necessário, acrescentar granularidade de encaixe com conversão exata e testada das coordenadas, mantendo o motor. Não rearranjar posições antigas como efeito colateral.

O contrato é validado em TypeScript e Rust. A etapa 2 introduziu o esquema **8**, com backup 7 → 8. A etapa 3 introduziu o esquema **9** para os bloqueios e preserva `config.v8.backup.json`. A etapa 4 usa o esquema **10**, acrescentando tema, material e imagem de fundo; preserva `config.v9.backup.json`, sem mover os itens existentes. A leitura dos esquemas anteriores continua disponível. Uma versão antiga não lê automaticamente o esquema novo: o retorno exige restaurar também o backup compatível, mediante ação explícita.

Imagens de fundo devem ser otimizadas e incluídas no backup, respeitando os limites atuais. Capas de música são cache temporário; não devem multiplicar o tamanho da configuração nem do histórico de desfazer.

## Etapas e escopo recomendado

| Etapa | Entrega | Dependências e aceitação |
| --- | --- | --- |
| 0 — auditoria | Este diagnóstico e referência preservada | Fontes/contratos comparados; oficial 1.0.0 intacta |
| 1 — prova visual | Dashboard real de comparação com a imagem, incluindo a correção do espaço marcado | Fixar medidas/tokens e variantes com dados de teste explícitos; apresentar captura da interface executável, não uma nova imagem conceitual |
| 2 — aplicativos | Catálogo de janelas, comportamento por botão e indicadores | Testes nativos dos estados e de foco; fallback claro para aplicativos não identificáveis |
| 3 — edição | Rascunho, concluir/cancelar, undo/redo, bloqueio, cópia, encaixe e sobras | Funções puras e testes de colisão/migração antes de ligar à persistência |
| 4 — acabamento completo | Redesign de lateral, topo, botões, widgets, menus e configurações; três temas e propriedades individuais | Comparação visual por componente; mouse, teclado e toque; compatibilidade com WebView2 |
| 5 + 6 — validação e lançamento da nova 1.0.0 | Consolidar dados/mídia já adiantados, preservação do painel, regressão, atualização pelo aplicativo e instalador final | Validar múltiplos players, instalação nova e restauração do painel atual; implementar e testar atualização via GitHub no fechamento; validar instalador completo sem produzir patch |

### Fase final consolidada — etapas 5 e 6

Capa nativa, gráficos de rede e armazenamento circular já foram antecipados. Reaproveitar essas entregas e fechar as verificações pendentes, sem recriar os widgets.

1. **Mídia e dados:** verificar YouTube Music junto de vídeo no mini navegador, troca de faixas, perda/recriação de sessão, capa ausente, preferência de player e variantes dos widgets. Revisar os gráficos e os estados de leitura indisponível.
2. **Regressão e preservação dos dados:** executar os testes apropriados na candidata. Com a prévia fechada, criar e conferir backup local completo do painel atual e dos diretórios de navegador; o launcher usa `maintenance/preview-1.1/data` e `maintenance/preview-1.1/webview`, além do `browser-data` do mini navegador. Validar instalação nova em ambiente isolado e restauração de perfis, páginas, posições, tarefas, imagens e preferências; verificar separadamente a transferência local das sessões do navegador. Não substituir o painel atual pelo painel antigo ou pelo modelo inicial. Manter a cobertura de importação/migração dos formatos anteriores sem exigir um patch de binários. Conferir estabilidade e desempenho, além dos cenários nativos pendentes. A instalação ativa e seus dados permanecem preservados até a instalação solicitada pelo usuário.
3. **Atualização pelo Deck, no fechamento:** configurar GitHub Releases como origem das versões e implementar consulta, apresentação da nova versão e instalação iniciada pelo usuário. Definir o repositório/canal e os artefatos de atualização; verificar autenticidade dos pacotes e preservar dados. Testar em instalação isolada o percurso completo entre duas versões, incluindo ausência de atualização, falha de rede/download e pacote inválido. Só então considerar o mecanismo pronto.
4. **Entrega oficial:** separar e identificar os artefatos da 1.0.0 antiga antes de reutilizar o número e seus diretórios; preservar hashes e evidências, sem sobrescrever pacotes silenciosamente. Renumerar manifestos, executáveis e textos visíveis de forma consistente e gerar/validar o **instalador completo da nova 1.0.0, sem patch**. Documentar instalação, restauração do painel, atualizações futuras e limites de validação; produzir hashes e publicar os artefatos genéricos de distribuição no GitHub. Manter a cópia verificada no Drive e a retenção das duas distribuições mais recentes com bases úteis. O backup pessoal e as sessões não entram no instalador, no Git nem na publicação.

O atualizador precisa estar incluído na **nova 1.0.0 oficial** para que ela receba as próximas versões pelo próprio aplicativo. O usuário instalará esta versão do zero, mantendo seu painel por restauração local validada. A exigência anterior de patch foi dispensada expressamente para este lançamento.

**Spotify:** a seleção da preferência, a apresentação da capa e o envio de comando à sessão escolhida foram exercitados com dados/sessão simulados, conforme [ajustes da etapa 4](evolution-1.1.0/AJUSTES-ETAPA-4.md) e `tests/compact-widgets.spec.ts`. A capa real foi confirmada no YouTube Music. Spotify instalado, seus controles, reconexão e concorrência com outros players continuam **sem validação real**; o usuário fará esse teste depois de instalar o aplicativo. Registrar essa pendência nas notas da candidata, sem apresentar a simulação como certificação do Spotify real.

As pendências de Steam totalmente recolhida à bandeja, observação do ícone na bandeja real, toque físico e DPI nativo de 150%/200% permanecem identificadas nos relatórios da etapa 4. Documentar o que foi efetivamente confirmado ao fechar a versão.

Embora o controle de aplicativos continue como prioridade funcional, a prova visual vem primeiro para fixar o resultado que o usuário aprovou. A implementação será incremental, sem misturar alteração de coleta/execução com cada ajuste de CSS.

O recorte do lançamento inclui as etapas acima. A expansão seguinte pode reunir mixer por aplicativo, widget de aplicativos abertos, subpáginas e macros. Para o mixer, há APIs nativas de sessões e volume, mas isso é diferente do volume geral já existente. [IAudioSessionManager2](https://learn.microsoft.com/en-us/windows/win32/api/audiopolicy/nn-audiopolicy-iaudiosessionmanager2), [Volume por sessão](https://learn.microsoft.com/en-us/windows/win32/coreaudio/volume-controls)

Macros devem começar com as ações tipadas atuais e intervalos limitados. Cancelar interrompe etapas futuras, não fecha aplicativos já abertos. Perfis importados não podem autorizar scripts automaticamente. Miniaturas de janelas, organização externa de janelas, VRAM, histórico prolongado, Pomodoro, slideshow, GIFs, notificações, compromissos e widgets de terceiros permanecem no roteiro posterior. Controle de transmissão continua fora da prioridade informada pelo usuário.

## Validação e riscos

1. **Fidelidade visual:** comparar lado a lado e por sobreposição na proporção da imagem, aproximadamente 1672 × 941, com fixtures determinísticas. Conferir largura da lateral, topo, cartões, gráficos, contraste e espaços. No uso normal, dados e datas vêm das fontes reais.
2. **Densidade:** validar seis e doze atalhos em 1280 × 720, 1920 × 1080 e 3840 × 2160, além de 2560 × 1600. DPI 100%, 150% e 200% precisam de teste nativo; redimensionar um navegador de teste não prova DPI do Windows.
3. **Edição:** nenhuma mudança de geometria ao entrar/sair; um arraste corresponde a uma ação no histórico; Esc cancela o gesto; Cancelar descarta a sessão; falha no salvamento preserva o rascunho. Blocos bloqueados e espaços intencionais permanecem.
4. **Toque:** diferenciar toque/arraste, ignorar ponteiros adicionais, oferecer alvos confortáveis, menus sem dependência de hover e bordas redimensionáveis utilizáveis. Validar no monitor físico quando disponível.
5. **WebView2:** mover a barra superior muda coordenadas da superfície filha. Revalidar recorte, DPI, ocultação em menus/edição e fullscreen restrito ao vídeo. Preservar o patch local do runtime Tauri; atualizar esse runtime é uma tarefa separada.
6. **Mídia:** testar seleção de player, perda/recriação de sessão, capa ausente e vídeo simultâneo no mini navegador. Shuffle, repetição, seek e volume da sessão só aparecem como controles ativos quando implementados e suportados.
7. **Sensores:** manter indisponibilidade explícita e consentimentos existentes. A imagem não altera a necessidade de driver/autorização para determinados sensores.
8. **Desempenho:** medir 1.0.0 e candidata no mesmo painel, escala e hardware, com e sem vídeo e na bandeja. Hoje métricas coletam a cada 2 s, hardware a cada 5 s, a interface consulta a cada 2,5 s e o navegador acompanha estado a cada 800 ms. Preservar pausa de coleta oculta e evitar timers por botão; reduzir consultas Bluetooth quando não há controles que o utilizem. Testar repetidas trocas de perfil/edição e estabilidade de memória depois do aquecimento.
9. **Dados:** backups 1.0.0, migração, imagens, IDs, coordenadas, duplicatas legadas, falha de gravação e retorno documentado à versão anterior. O tema inicial só nasce para uma configuração nova ou aplicação explícita de um modelo.
10. **Entrega:** conjunto unitário/UI/nativo apropriado, instalação completa em diretório de teste, restauração validada do painel atual, hash dos pacotes e preservação da instalação em uso. Esta entrega não inclui patch. Separar a distribuição antiga de mesmo número; só depois copiar a nova distribuição ao Drive e aplicar a retenção de duas distribuições.

### Evidência e limites desta auditoria

A análise desta etapa foi feita sobre o código atual e os relatórios preservados. `output/1.0.0/checks.json` registra 17 testes TypeScript, 22 Rust e 12 de interface aprovados na oficialização. `output/0.5.0/native-validation.json` contém a validação anterior de sensores, mídia e resize nativo. Esses registros não são novos testes da 1.1.0 nem medições atuais de desempenho. Não houve alteração de código funcional, instalação, dados do usuário ou pacotes da 1.0.0 nesta etapa.

As skills `design-taste-frontend` e `emil-design-eng` foram consultadas. A primeira exclui telas de aplicativos de seu fluxo de sites; a segunda orienta estados, acessibilidade, interação e acabamento. A referência e as instruções explícitas do usuário determinam a direção visual.
