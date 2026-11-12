# Acompanhamento das melhorias — 1.2.0

## Rodada atual após Fix 4 — telas e entrada

O usuário reuniu as pendências nesta rodada. Ver `RELEASE-1.2.0-FIX5.md`: botão de apagar todas as telas ao lado de desligar e Modo jogo opcional implementados. O teste físico com Crimson Desert confirmou continuidade do controle apenas no modo sem ativação. Standby físico e outros jogos ainda a confirmar. Fixes anteriores e instalação pessoal preservados.

## Entrega para teste — 1.2.0 · Fix 2 — 06/11/2026

Os relatos do Fix 1 abaixo foram tratados no Fix 2: sobreposição de animações Genie, catálogo horizontal em duas colunas, contenção da Central, ícones reais no mixer, cartões/prévia compactos, cores no topo da segunda coluna, editores GLSL/CSS agrupados e espaço vazio de Personalizar lingueta. A seção da lingueta agora acompanha a coluna Tela e inicialização e sua orientação só ocupa espaço quando expandida.

O auxiliar de teclado ganhou consulta de estado e reativação em Aplicar configurações; salvamentos comuns não tentam registrar novamente um atalho indisponível. O fluxo externo passou em instalação privada, mas a falha intermitente relatada e a fluidez no monitor portátil ainda dependem do teste do usuário. Ver `RELEASE-1.2.0-FIX2.md` e `VALIDATION-1.2.0-FIX2.md`.

As anotações a seguir preservam o estado histórico da coleta, anterior às implementações.

## Pendências relatadas no teste do Fix 1 — 06/11/2026

- **Adicionar widget — duas colunas:** tornar o diálogo mais largo, em formato horizontal, distribuindo a lista em duas colunas para apresentar mais opções simultaneamente e reduzir a rolagem. Preservar ícones, nomes, descrições, ação de adicionar e indicação de widget já adicionado. Em janelas estreitas, adaptar sem cortes ou perda de acesso às opções. Pedido registrado durante a coleta, sem implementação agora. Referência: `C:/Users/Fagner Lemes/.codex/attachments/b20bd0e4-cb0b-4f1c-91d6-6487f904e388/codex-clipboard-29f96c88-442f-4857-80cd-7082829fbdf2.png`.
- **Central de controles — limites e acabamento:** usuário relata problemas na nova disposição horizontal. Os prints mostram a barra de volume geral, percentual e seletor de dispositivo ultrapassando o quadro Som, além de desalinhamentos/espaçamentos nos controles superiores e ícones próximos ou fora dos limites. Revisar contenção, largura das colunas, espaçamento interno, alinhamento de ícones/textos e adaptação a nomes longos e diferentes tamanhos/escalas. Preservar o formato horizontal quando houver espaço e as funções existentes. Não tratar apenas com corte visual que esconda os controles. Causa ainda não investigada.
- **Mixer — ícones reais dos aplicativos:** apresentar o ícone correspondente à aplicação/sessão de áudio ao lado do nome (ex.: CapCut, Edge), em vez de usar somente iniciais. Usar alternativa visual consistente quando não for possível obter um ícone, incluindo sessões do sistema. Não confundir a lista de sessões de áudio com uma lista de todos os processos em execução. Solicitação registrada, sem implementação nesta coleta.
- **Referências da Central:** `C:/Users/Fagner Lemes/.codex/attachments/6647d0ee-4c5a-48a3-8085-97e04fdf868a/codex-clipboard-606c64d5-e974-4548-9801-e5d0ef1b17a4.png`, `C:/Users/Fagner Lemes/.codex/attachments/757e1d04-5ea3-4ba2-b355-9d60ff178041/codex-clipboard-3f13c892-8b07-491d-864d-04a8ff2480d5.png` e `C:/Users/Fagner Lemes/.codex/attachments/3b378a28-cf58-4ae5-8198-062b19ffb6a4/codex-clipboard-6d79857b-8260-4ea8-ba79-2eb6eacc3fa8.png`.
- **Fundo — compactar a seção de shaders:** reduzir os cartões dos modelos (Aurora, Ondas líquidas, Iridescente e Névoa), a altura da prévia e os espaçamentos dos controles de movimento, tamanho das formas e qualidade, aproveitando melhor a janela e reduzindo rolagem. O pedido se refere à seção mostrada, não a reduzir globalmente os widgets do painel. Preservar legibilidade, identificação do modelo selecionado e áreas adequadas ao toque. Registrar para a próxima correção junto dos ajustes de colunas; sem implementação nesta coleta. Referência: `C:/Users/Fagner Lemes/.codex/attachments/db25414d-1f10-4552-82f9-f006e351b37f/codex-clipboard-026eddbe-2a06-4641-9364-bb26ac1e1e86.png`.
- **Fundo — distribuição e ordem:** usuário aponta grande área vazia na coluna esquerda, acima dos editores GLSL/CSS. Na próxima correção, eliminar esse espaço desnecessário e colocar os controles de cores (principal, secundária e luz) no início da segunda coluna, como antes. Preservar o agrupamento dos editores GLSL e CSS. Esta orientação atualiza a ordem visual anterior do Fix 1; causa do espaço ainda não investigada. Referência: `C:/Users/Fagner Lemes/.codex/attachments/cef5dcc3-e90d-4b5c-93ab-9b934e2099b9/codex-clipboard-9d2d21e9-f3b9-4417-b0ac-4c995f9e3323.png`.
- **Estado:** usuário pediu somente para anotar enquanto testa. Não corrigir, gerar novo patch ou promover o Fix 1 como versão final nesta etapa.
- **Animações:** os efeitos estão acontecendo, mas apresentam falhas visuais e piscadas. No print de Organizar Controles rápidos, a janela aparece deformada em faixas separadas, com texto fragmentado e sobreposição ao painel. A imagem registra um instante da animação; não confirma que o estado permaneça preso. Causa ainda não investigada.
- **Atalho global:** usuário relata que o atalho deixou de funcionar (Ctrl + Alt + D, conforme o atalho definido nesta conversa). Ainda não confirmado em quais estados ocorre: aberto, encoberto, recolhido ou encerrado. Não atribuir a falha ao efeito ou ao Windows sem diagnóstico.
- **Na futura correção:** reproduzir abertura e fechamento dos diálogos, inclusive interrupção/repetição da animação e escalas de tela; verificar faixas, piscadas, limpeza da sobreposição e foco. Conferir registro do atalho e seu auxiliar, além do recolhimento/restauração, preservando monitor, posição e layout.
- **Referência:** `C:/Users/Fagner Lemes/.codex/attachments/f043142b-565f-4b3f-a914-1cf9667af230/codex-clipboard-25c88b6d-3761-4a89-b0af-bfd887a4c61f.png`.

## Atualização de estado — 1.2.0 · Fix 1 — 06/11/2026

As seis solicitações abaixo (prévia da lingueta, colunas, shaders, editores, sincronização e Central/Genie) foram posteriormente autorizadas e implementadas no Fix 1. Os estados de coleta permanecem abaixo como histórico, não como bloqueio atual. Acrescentada também a grade visual de encaixe durante Organizar, autorizada após a referência em vídeo. Ver RELEASE-1.2.0-FIX1.md e VALIDATION-1.2.0-FIX1.md. Aguardar validação do usuário antes de promover como distribuição final; nenhuma publicação GitHub nesta entrega.

## Pendente — prévia dos ajustes da lingueta nas Configurações — 06/11/2026

- **Estado:** registrado durante os testes da 1.2.0; não implementar nem gerar patch nesta solicitação.
- **Relato:** ao manipular o slider da lingueta, a janela de Configurações some, impedindo acompanhar o ajuste. A lingueta real só é apresentada com o Deck oculto. Causa técnica ainda não investigada.
- **Comportamento solicitado:** nesta seção, atualizar e animar a lingueta diretamente na caixa de prévia acima dos sliders. Manter Configurações e o Deck visíveis durante o ajuste, sem recolher a janela para demonstrar o resultado.
- **Validar na futura correção:** tamanho, posição e opacidade refletidos na prévia durante mouse e touch; Aplicar confirma e Cancelar preserva os valores anteriores. Preservar o comportamento da lingueta real quando o Deck for recolhido normalmente.
- **Referência:** `C:/Users/Fagner Lemes/.codex/attachments/5b5c51b7-6e62-41e4-9898-73a21a4bbe61/codex-clipboard-4a4600c3-41fe-49d9-9c34-f0efc9700ef9.png`.

## Pendente — distribuição das colunas nas Configurações — 06/11/2026

- **Estado:** registrado durante os testes da 1.2.0; somente anotação, sem implementação ou novo patch agora.
- **Relato:** em Tela e inicialização, os controles da coluna direita continuam abaixo enquanto a esquerda fica vazia. Em Fundo, os grupos de shader e paleta prolongam a coluna esquerda enquanto a direita fica vazia. Isso exige rolagem desnecessária. Causa técnica ainda não investigada.
- **Comportamento solicitado:** redistribuir os grupos de informações e controles entre as duas colunas nas duas seções, aproveitando o espaço disponível e reduzindo a rolagem evitável. Preservar agrupamento lógico, funções e identidade visual; não apenas comprimir textos e controles.
- **Validar na futura correção:** equilíbrio das colunas com grupos expandidos e recolhidos, espaçamentos, ordem de leitura e navegação por teclado, uso com touch e adaptação a janelas menores e escalas diferentes. Não exigir ausência total de rolagem em qualquer tamanho de tela.
- **Referências:** `C:/Users/Fagner Lemes/.codex/attachments/fb149514-087f-49c9-a10a-b821569aaebe/codex-clipboard-25d391e4-c4d9-447d-a1d2-be0c1eeddf2b.png` e `C:/Users/Fagner Lemes/.codex/attachments/aaaafa70-abb6-4cf2-bd29-fa2433cc3570/codex-clipboard-e00f48a7-401b-4368-a681-b7d076591f54.png`.

## Pendente — shaders em destaque e modelos de fundo compactos — 06/11/2026

- **Estado:** orientação visual registrada durante os testes da 1.2.0, junto das correções pendentes; sem implementação ou patch agora.
- **Hierarquia solicitada:** levar a seção de shaders para o topo de Fundo, como apresentação principal do novo padrão visual. Incluir nessa área a prévia e os controles de movimento, tamanho das formas e qualidade mostrados no primeiro print.
- **Paleta de cores:** manter a apresentação do segundo print.
- **Modelos de fundo:** reduzir os quatro quadros de Luzes clássicas, Aurora difusa, Ondas suaves e Encontro de luzes mostrados no terceiro print; posicionar esse grupo próximo à Paleta de cores, aproveitando melhor as colunas.
- **Preservação:** esta orientação de hierarquia visual não autoriza sobrescrever os fundos já escolhidos nos perfis nem define um preset específico como padrão de novas instalações. Preservar as opções existentes e a usabilidade por toque ao compactar os quadros.
- **Referências:** `C:/Users/Fagner Lemes/.codex/attachments/ea8a8c70-60f3-4873-ac19-62d319f1f8c3/codex-clipboard-8145de13-8d9c-4f47-b3cb-72467c0715a6.png`, `C:/Users/Fagner Lemes/.codex/attachments/85f2c545-aacb-4060-a3e1-76d9188fd130/codex-clipboard-869c322e-7dd4-4089-bbf8-9a3eed02afa3.png` e `C:/Users/Fagner Lemes/.codex/attachments/6374d2e2-3b1e-4bc5-a54a-1ab604144093/codex-clipboard-39bbc68f-dbf4-403a-9666-5e8fd9e9164a.png`.

## Pendente — espaçamento e agrupamento dos editores GLSL e CSS — 06/11/2026

- **Estado:** acrescentado à revisão visual pendente durante os testes da 1.2.0; sem implementação ou patch nesta etapa de coleta.
- **Relato:** a seção expandida Shader GLSL personalizado apresenta descrição, editor, botões e nota explicativa muito próximos entre si.
- **Ajuste solicitado:** corrigir os espaçamentos entre título expansível, descrição, campo de código, ações Carregar exemplo/Testar shader no painel e texto de orientação. Colocar essa seção junto de CSS personalizado, atualmente na outra coluna, mantendo editores e funções distintos.
- **Validar na futura correção:** agrupamento coerente com a nova distribuição de Fundo; estados expandidos e recolhidos dos dois editores, leitura das mensagens de erro, ações acessíveis por mouse, teclado e touch e adaptação a janelas menores.
- **Referência:** `C:/Users/Fagner Lemes/.codex/attachments/3108de0a-3234-43ba-8f81-64904bc825c6/codex-clipboard-fbd256e2-0637-444a-bef8-6c4fbd5cf54a.png`.

## Pendente — espaçamentos da seção Sincronização — 06/11/2026

- **Estado:** registrado durante a coleta de correções visuais da 1.2.0; sem implementação ou patch agora.
- **Relato:** espaçamento inadequado em Sincronização · Casa e Trabalho, na área do seletor Ambiente deste computador.
- **Ajuste solicitado:** revisar as distâncias entre título, descrição da sincronização, rótulo Ambiente deste computador, seletor e texto explicativo abaixo. Harmonizar com os demais grupos de Backup e dados, evitando tanto elementos colados quanto espaços excessivos. Preservar o comportamento da sincronização e a seleção local de ambiente.
- **Referência:** `C:/Users/Fagner Lemes/.codex/attachments/09967c98-90f1-498c-a32e-4c0e268d42d2/codex-clipboard-f271aefd-9637-4376-ae47-a6c28524b102.png`.

## Pendente — central horizontal e efeito Gênio (Genie) — 06/11/2026

- **Estado:** solicitação acrescentada à revisão pendente durante testes da 1.2.0; sem implementação ou novo patch agora.
- **Central de controles:** apresentar em formato horizontal, distribuindo controles gerais, som/saída e mixer para aproveitar a largura e reduzir a rolagem, preservando adaptação a janelas pequenas e listas longas de aplicativos.
- **Referência de movimento confirmada pelo usuário:** efeito Gênio (Genie), com deformação/estreitamento progressivo em direção à origem; não apenas uma redução uniforme de escala ou fade.
- **Referência de fonte examinada:** MacOS Minimize Animation do Windhawk 3.2.0, revisão `f6935fd18ae8941fe2ad6da3803b1329433aee0f`; análise, links e limites em [ANALISE-GENIE-WINDHAWK.md](ANALISE-GENIE-WINDHAWK.md). A matemática da malha Modern é uma candidata para adaptação, com orientação para a lingueta lateral e renderer distinto para diálogos HTML. Não incorporar hooks globais nem tratar a inspeção estática como validação em 4K.
- **Janelas sobrepostas do Deck:** ao abrir, emergir do botão/ponto acionado até a posição da janela; ao fechar, retornar à mesma origem. Aplicar o comportamento compartilhado às janelas sobrepostas do próprio programa. Definir alternativa coerente quando a origem não existir mais ou a abertura ocorrer sem clique, preservando foco e navegação por teclado.
- **Recolhimento/restauração:** aplicar a referência Genie entre o Deck e a lingueta, incluindo Ctrl + Alt + D. Preservar monitor, posição, tamanho e layout; não mover o Deck para o monitor do mouse. A solicitação explícita de animar o atalho prevalece sobre a recomendação genérica de evitar animação em ações de teclado.
- **Relato e evidência no fonte (06/11):** com Animar ao recolher e restaurar o Deck marcado, o usuário não percebe qualquer efeito pelo atalho. A leitura de `src-tauri/src/shortcuts.rs` (activate e evento global) confirma chamadas a `docking::toggle`; em `src-tauri/src/docking.rs:107–117`, toggle força `restore_with_motion(app, false)` ou `collapse(app, false)`, ignorando a animação nesse caminho. `dock_animation.rs` atualmente interpola um retângulo e usa StretchBlt, sem a deformação Genie. Diagnóstico estático do fonte atual, sem teste na instalação pessoal nem correção aplicada. Movimento reduzido, falhas de captura e demais caminhos devem continuar sendo considerados na futura validação.
- **Configurações:** permitir desativar os efeitos. Distinguir claramente animações das janelas sobrepostas e recolhimento/restauração, mantendo consistência com os controles de movimento existentes e respeitando movimento reduzido do Windows.
- **Controles adicionais confirmados (06/11):** duração da animação em milissegundos e chave Animar ao restaurar/abrir, permitindo desligar a animação de retorno independentemente da de recolhimento/fechamento. Manter opção geral para desativar todos esses efeitos em PCs mais fracos. O print de referência mostra duração de 450 ms e faixa de 50–2000 ms; são valores da referência, ainda não definição do padrão do Deck. Evitar conflito ou duplicidade entre duração em ms e o controle de velocidade existente.
- **Ausência de capacidade/falha de efeito:** a transição funcional deve continuar sem animação se não houver suporte ou ocorrer falha na captura/renderização; não impedir abrir, recolher ou restaurar. Validar desempenho antes de definir qualquer detecção automática de PC fraco; não presumir capacidade somente pela marca da GPU.
- **Referência dos controles:** `C:/Users/Fagner Lemes/.codex/attachments/060ba46d-ec16-4671-9aaa-a70f652214f2/codex-clipboard-8367d536-b3f6-42f6-a6cd-01ee655219d4.png`.
- **Validação futura:** abertura e fechamento reversíveis, inclusive interrupção rápida, Escape, foco restaurado, mouse/touch/atalho, desempenho em 4K com DPI distintos e ausência de quadros vazios ou áreas invisíveis interceptando cliques. Definir e testar o efeito visual antes de prometer equivalência exata ao macOS.
- **Skills consultadas nesta anotação:** design-taste-frontend (exclui telas de aplicativos; sem aplicar fluxo de sites) e emil-design-eng (fluidez, interrupção, acessibilidade e desempenho), subordinadas à referência Genie solicitada.
- **Referências:** `C:/Users/Fagner Lemes/.codex/attachments/5061465a-15c0-473a-97bf-b391e303a8e5/codex-clipboard-816bae87-4404-4d7c-8ee8-33f14a5d2b0b.png` e `C:/Users/Fagner Lemes/.codex/attachments/afc3e89b-e1eb-4279-8ade-fdd23d038a72/codex-clipboard-c1693406-d008-46c4-a4bf-cae7bc1ee65d.png`.

## Histórico da entrega 1.2.0

As propostas de central/mixer, shaders, espaçamentos e personalização de movimento/lingueta foram implementadas na 1.2.0. Consulte `RELEASE-1.2.0.md` para o escopo final e `VALIDATION-1.2.0.md` para evidências e limites. Os relatos abaixo preservam a origem das solicitações; os estados de discussão e “sem patch” são históricos. A prateleira temporária de arquivos permanece como avaliação futura, sem compromisso de implementação nesta versão.

## Central de controles e mixer por aplicativo — referência em 06/11/2026

- **Estado:** possibilidade em discussão, sem implementação ou patch. Usuário apresentou a central do Mac Island & Dock e destacou o mixer por aplicativo.
- **Proposta:** evoluir Controles rápidos com acesso a uma central sobreposta, reunindo saída de áudio, volume, microfone, Bluetooth e outros controles que forem aprovados. Manter o widget compacto; não exigir aumentar seu tamanho para acessar tudo.
- **Mixer:** listar aplicativos com sessões de áudio no dispositivo consultado, com nome/ícone, volume independente e silenciar por aplicativo, além do volume geral e seleção de saída. Aplicativos sem sessão não aparecem necessariamente; várias abas/sessões de um mesmo programa podem ser agrupadas. Não prometer lista de todos os programas instalados nem medidor de intensidade instantânea sem implementação específica.
- **Evidência no fonte público 3.0.0:** MixerApp agrupa ISimpleAudioVolume por programa (L41181); ReadMixerApps consulta sessões e controles escrevem volume individual. Referência fixa: https://github.com/ramensoftware/windhawk-mods/blob/11347634795228e9aff5efcb89f39c9f758113bc/mods/mac-island-dock.wh.cpp#L41181-L41203 . Confirmar comportamento por dispositivo, atualizações e toque antes da entrega.
- **Referência visual:** `codex-clipboard-503183f3-8007-4005-8601-28a3567d7efd.png`, anexado à conversa.

## Fundo: alinhamento da seção Imagem de fundo — relatado em 06/11/2026

- **Estado:** anotado para a próxima correção em conjunto; usuário ainda está testando. Sem implementação ou patch agora.
- **Relato:** desalinhamento/espaçamento inadequado na mesma área de personalização de fundos, abaixo de CSS personalizado. O print mostra a descrição muito próxima do botão Escolher imagem de fundo.
- **Revisar na correção:** alinhamento e distâncias entre título, descrição, botão e nota sobre formatos/tamanho; coerência com os outros grupos de Configurações. Confirmar a causa no código antes de alterar; preservar a função de escolher imagem e o visual existente.
- **Referência:** print `codex-clipboard-ab23919e-9795-40b1-acd3-e61f3df3ccf6.png`, anexado à conversa, em `C:/Users/Fagner Lemes/.codex/attachments/e5487d7e-c16d-4ebc-8b38-7076602f6873/`.

## Fundos com shaders e personalização — proposta em 06/11/2026

- **Estado:** planejamento durante os testes da 1.1.9; sem implementação ou novo patch.
- **Intenção do usuário:** fundos gerados por shaders, com exemplos atualizados e personalização por código, usando como referência os efeitos orgânicos/luminosos do print `codex-clipboard-c5eab58a-74cf-4801-aeeb-6ef54ffc57d4.png` anexado à conversa.
- **Distinção técnica:** manter CSS personalizado para gradientes e estilos. Shaders reais exigem renderizador (por exemplo, WebGL/GLSL); colar GLSL no campo CSS não funciona. Proposta: seleção de fundos prontos com controles e seção avançada separando CSS e shader GLSL compatível com o renderizador. Não prometer aceitar qualquer snippet externo sem adaptação.
- **Proposta visual a confirmar:** exemplos de aurora, ondas líquidas, iridescência e névoa; prévia do efeito real, ajustes de cores, intensidade, escala e velocidade, inclusive modo estático. Preservar fundos existentes e imagens pessoais.
- **Validar antes da entrega:** composição atrás do vidro/transparência dos widgets, legibilidade, custo de GPU na tela 4K, pausa quando recolhido, qualidade ajustável e fallback caso WebGL falhe. Não confundir fundo procedural com refração real do vidro.
- **Referência técnica:** https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/Tutorial/Getting_started_with_WebGL

## Backup e dados: espaços verticais excessivos — relatado em 06/11/2026

- **Estado:** anotado durante os testes da 1.1.9 para a próxima correção em conjunto. Não implementar nem gerar patch agora.
- **Relato:** há espaços desnecessários entre Backup do painel e Sincronização · Casa e Trabalho, inclusive uma faixa vazia entre duas linhas divisórias. Também há distância excessiva entre o seletor Ambiente deste computador e sua descrição.
- **Ajuste solicitado:** reduzir esses vazios e uniformizar a separação dos grupos, mantendo legibilidade, controles e funções existentes.
- **Referência:** print `codex-clipboard-ab64b1ca-8093-4bfa-8469-84d756c3c1de.png`, anexado à conversa; arquivo em `C:/Users/Fagner Lemes/.codex/attachments/13a67308-0dc2-4e94-9991-2ca6c45e9917/`.
- **Validação futura:** conferir os grupos em diferentes tamanhos de janela e escalas, incluindo a tela portátil 4K. Causa técnica ainda não investigada.

## Tela e inicialização: equilíbrio das colunas e espaçamento — 06/11/2026

- **Estado atual:** implementado na 1.1.9. Evidências e limites em [VALIDATION-1.1.9.md](VALIDATION-1.1.9.md); os relatos e inspeções abaixo são o histórico anterior à correção.
- **Referências:** prints `codex-clipboard-716fe062-cd2b-4cbd-a1d3-2f377aeba95d.png` e `codex-clipboard-5ba9215f-356c-48f4-8882-89ea015e0747.png`, anexados à conversa.
- **Distribuição:** a tela já possui duas colunas, mas Tela do painel ocupa só a parte superior esquerda, enquanto Inicialização e fechamento concentra os controles à direita e exige rolagem. Redistribuir os grupos de configurações pelas duas colunas, aproveitando a área vazia e tornando as opções principais visíveis juntas quando houver área útil suficiente. Incluir a opção pendente Mostrar o Deck na barra de tarefas nessa organização.
- **Espaçamento:** corrigir a separação entre o rótulo Ao fechar a janela e seu seletor; conferir também o texto explicativo e os grupos vizinhos para manter distância consistente entre rótulos, campos e descrições.
- **Preservar:** estilo atual, funções, legibilidade, áreas de toque, ordem lógica de foco e botões Cancelar/Aplicar acessíveis. Em janelas estreitas ou com pouca altura útil, adaptar a distribuição e permitir rolagem necessária, sem cortar controles nem diminuir excessivamente os textos para prometer ausência de rolagem em qualquer tela.
- **Validar:** janela normal e tela cheia, largura/altura úteis e escalas diferentes (inclusive portátil 4K a 300%), navegação por teclado e touch, descrições maiores e todos os controles de inicialização visíveis/acessíveis.

## Ajustar espaços: compactar lacunas ou preencher a grade — 06/11/2026

- **Estado atual:** implementado na 1.1.9. Evidências e limites em [VALIDATION-1.1.9.md](VALIDATION-1.1.9.md); os relatos e inspeções abaixo são o histórico anterior à correção.
- **Relato:** alternar as opções em Composição do painel não muda a prévia/distribuição percebida. Referência: print `codex-clipboard-c8382636-38bc-41e0-a00a-bc138fc894a9.png` anexado à conversa.
- **Duas ações desejadas:** (1) Compactar espaços: reorganizar itens livres para reduzir lacunas, mantendo os tamanhos atuais; (2) Preencher grade: redistribuir e redimensionar os itens livres para aproveitar toda a área útil da grade. Respeitar dimensões permitidas por item, proporções dos atalhos, colisões e bloqueios de posição/tamanho; não deformar conteúdo ou ultrapassar máximos só para preencher uma sobra.
- **Prévia e aplicação:** mostrar o resultado correspondente à opção selecionada antes de aplicar; manter Cancelar e a recuperação via Desfazer. Conservar conteúdos, configurações e todos os itens. Se bloqueios/limites impedirem alteração ou preenchimento integral, explicar a limitação em vez de aparentar que o seletor não funciona.
- **Inspeção inicial:** `FitLayoutDialog.tsx` alterna entre `referenceLayout(page)` e `fitLayout(page)`; começa em reference. A prévia usa o limite dos itens e mínimo fixo de 13 linhas, sem receber diretamente a área útil atual calculada no canvas. Isso precisa ser alinhado ao painel efetivo (incluindo linhas selecionadas, colunas aproveitadas e lateral recolhida). A causa específica de não mudar na instalação do usuário ainda não foi reproduzida; não atribuir automaticamente aos bloqueios.
- **Validar:** troca de opção com resultados distinguíveis, itens livres/mistos/todos bloqueados, atalhos compactos, widgets com mínimos/máximos, 13/15 linhas e layouts que ultrapassem esse mínimo, grade em proporção 16:9/4K com escala 300%, salvar/reabrir e desfazer. Não alterar o layout automaticamente ao redimensionar a janela.

## Cadeado direto em todos os itens no modo Organizar — aprovado em 06/11/2026

- **Estado atual:** implementado na 1.1.9. Evidências e limites em [VALIDATION-1.1.9.md](VALIDATION-1.1.9.md); os relatos e inspeções abaixo são o histórico anterior à correção.
- **Escopo:** todos os widgets e atalhos existentes no painel, inclusive atalhos compactos e Espaço reservado, exibem um botão de cadeado durante o modo Organizar.
- **Interação:** cadeado aberto indica item livre; um clique/toque bloqueia posição e tamanho e mostra cadeado fechado. Outro clique/toque desbloqueia diretamente, sem abrir o menu do item ou exigir a caixa de seleção.
- **Apresentação:** controle no canto do item, com área de toque confortável, distinguível e separado das alças de redimensionamento. Ao concluir Organizar, o botão deixa de aparecer. Preservar o visual atual do Deck.
- **Semântica:** o bloqueio protege somente posição e tamanho; não desativa as funções internas do widget nem a execução dos atalhos fora da organização. Reutilizar o estado de bloqueio existente e manter coerência com a opção atual do menu.
- **Validar:** todos os tipos e tamanhos, mouse/touch/teclado, nome acessível Bloquear/Desbloquear posição e tamanho, ausência de arraste ou abertura acidental ao tocar no cadeado, persistência e comportamento de Concluir/Cancelar/desfazer/refazer conforme o rascunho da organização.

## Ícone de maximizar/restaurar conforme o estado da janela — 06/11/2026

- **Estado atual:** implementado na 1.1.9. Evidências e limites em [VALIDATION-1.1.9.md](VALIDATION-1.1.9.md); os relatos e inspeções abaixo são o histórico anterior à correção.
- **Relato:** o botão mantém o mesmo ícone na janela normal e maximizada. Referências: prints `codex-clipboard-c96ee123-8535-4f1f-a893-c9be12ac99e3.png` e `codex-clipboard-45c31acf-3938-4a6a-b43d-7893b3c1f9ee.png` anexados à conversa.
- **Esperado:** janela normal mostra um quadrado e ação Maximizar; maximizada mostra dois quadrados sobrepostos e ação Restaurar, conforme o padrão do Windows. Atualizar também tooltip e nome acessível.
- **Validar:** refletir o estado real do Windows desde a abertura e após maximizar/restaurar pelo botão, duplo clique na barra de título e comandos do Windows. Preservar o controle separado de tela cheia, sem confundir tela cheia com maximização; manter monitor e geometria de restauração.

## Opção de exibir na barra de tarefas — 06/11/2026

- **Estado atual:** implementado na 1.1.9. Evidências e limites em [VALIDATION-1.1.9.md](VALIDATION-1.1.9.md); os relatos e inspeções abaixo são o histórico anterior à correção.
- **Opção proposta:** Mostrar o Deck na barra de tarefas, em Configurações → Tela e inicialização.
- **Comportamento:** quando desativada, o painel pode permanecer aberto e visível na tela, com o ícone disponível somente na bandeja do Windows. Manter o acesso pela bandeja, pelo atalho configurado (Ctrl+Alt+D por padrão) e pela lingueta quando recolhido.
- **Persistência:** salvar a preferência por computador, junto às opções locais de tela/inicialização, sem propagá-la pela sincronização do layout. Preservar o comportamento atual nas instalações existentes até escolha explícita do usuário.
- **Validar na implementação:** ativar/desativar e reabrir o programa; painel visível, recolhido e restaurado; tela cheia; acesso pela bandeja e pelo atalho; preservação do monitor, posição e tamanho. Ocultar da barra de tarefas não deve ocultar o painel nem encerrar o programa.

## Atalho global preservando o monitor do Deck — 05/11/2026

- **Estado atual:** implementado na 1.1.9. Evidências e limites em [VALIDATION-1.1.9.md](VALIDATION-1.1.9.md); os relatos e inspeções abaixo são o histórico anterior à correção.
- **Regra:** Ctrl+Alt+D deve funcionar independentemente de o usuário estar interagindo com o Deck ou com uma pasta/aplicativo em outro monitor. O foco em outra tela não deve, sozinho, ser interpretado como Deck encoberto.
- **Preservação obrigatória:** recolher/restaurar não deve transferir o Deck para o monitor do cursor, da janela ativa ou para o principal. Preservar o monitor onde foi colocado, posição, tamanho e estado de tela cheia. Quando configurado para a tela portátil, mantê-lo nela enquanto estiver disponível; a lingueta também pertence a esse monitor.
- **Comportamento a validar:** Deck visível e desobstruído na portátil recolhe mesmo com outra janela ativa em outro monitor; recolhido restaura na portátil. Preservar o pedido anterior de trazer à frente quando estiver realmente encoberto, distinguindo isso de simples ausência de foco. Não usar somente GetForegroundWindow para inferir obstrução.
- **Cenários:** mouse/foco em cada monitor, janela maximizada em outro monitor versus sobre o Deck, ciclos repetidos, tela cheia, escalas diferentes e primeira ativação. Monitor desconectado requer recuperação acessível, sem apagar a preferência do usuário.

## Alternância 13/15 linhas sem diferença perceptível — 05/11/2026

- **Estado atual:** implementado na 1.1.9. Evidências e limites em [VALIDATION-1.1.9.md](VALIDATION-1.1.9.md); os relatos e inspeções abaixo são o histórico anterior à correção.
- **Relato:** em tela cheia no monitor 4 (3840 × 2160), escolher Expandir área (15 linhas) ou Área padrão (13 linhas) não produz mudança visível. Referência: print `codex-clipboard-9f7c8bc2-1bfe-498e-b225-936f308dbda4.png` anexado à conversa.
- **Achados:** o menu em `App.tsx` alterna e envia `page.gridRows` por commit. Em `DeckCanvas.tsx`, as linhas efetivas são o máximo entre gridRows e a borda inferior dos itens (y+h). Logo, itens que já alcancem 15 ou mais linhas tornam as duas opções equivalentes. Além disso, `fitCanvasViewport` pode continuar limitado pela largura, mantendo o tamanho dos itens mesmo quando a área disponível aumenta. Não há condição específica de fullscreen nessa alternância.
- **Limite:** esses caminhos foram identificados no fonte, mas ainda não se confirmou qual explica o painel do usuário. A configuração encontrada no caminho legado local data de 26/10 e não corresponde ao painel atual; não foi usada como prova do layout ativo. Falta reproduzir com a geometria atual e confirmar persistência/estado após o clique.
- **Correção a avaliar:** a interface deve comunicar a área efetiva e quando o conteúdo impede reduzir as linhas, sem apresentar uma alternância aparentemente inoperante. A opção de 15 linhas deve disponibilizar espaço utilizável quando possível, preservando posições, proporção e dados. Não reduzir/cortar widgets nem reorganizar automaticamente para forçar 13 linhas.
- **Validar:** layouts com borda inferior abaixo de 13, entre 13 e 15 e acima de 15; área limitada por largura ou altura; janela normal e tela cheia, barra lateral aberta/recolhida, salvar/reabrir e escala 300% do monitor 4K.

## Espaçamento em Compatibilidade e identificação — 05/11/2026

- **Estado atual:** implementado na 1.1.9. Evidências e limites em [VALIDATION-1.1.9.md](VALIDATION-1.1.9.md); os relatos e inspeções abaixo são o histórico anterior à correção.
- **Local:** formulário de criar/editar botão, seção expandida Compatibilidade e identificação.
- **Sintoma visual:** o seletor Ao clicar fica encostado no botão Identificar por uma janela aberta, sem separação vertical. Referência: print `codex-clipboard-d5b421da-06a8-4847-9332-69ee9b6ee925.png` anexado à conversa.
- **Esperado:** separar seletor e botão e conferir o espaçamento do texto explicativo e do próximo campo Nome do botão, seguindo o padrão do formulário. Manter funções e estado desabilitado do botão. Validar em escala de 300% e em larguras menores.

## Toque prolongado: seleção de texto e menu de área vazia — 05/11/2026

- **Complemento aprovado em 06/11/2026:** impedir seleção de textos da interface em geral também ao clicar e arrastar com o mouse, não apenas durante o toque prolongado. Inclui títulos, rótulos, valores dos widgets, calendário, instruções e mensagens da interface. Exceções: conteúdo dentro do mini navegador, links/conteúdo de anotações e campos editáveis onde selecionar/copiar faz parte da edição. Não bloquear links nem controles; distinguir o conteúdo navegável do título e das mensagens do próprio widget Navegador. Referência adicional: `codex-clipboard-df1056e6-c636-4489-9c01-0620e6d4528a.png`, anexado à conversa. Cobrir o arraste entre widgets e seleção que atravessa áreas da interface; preservar as exceções sem impedir arraste/resize do Organizar.
- **Estado atual:** implementado na 1.1.9. Evidências e limites em [VALIDATION-1.1.9.md](VALIDATION-1.1.9.md); os relatos e inspeções abaixo são o histórico anterior à correção.
- **Sintoma:** ao segurar um item para entrar em Organizar, textos estáticos do widget ficam selecionados (alças e menu Copiar do Windows/WebView); aparece também o menu Adicionar botão sobre uma área já ocupada. Exemplo no widget Iluminação.
- **Esperado:** segurar por 2 segundos em superfície elegível ativa Organizar sem selecionar rótulos/títulos/valores do widget e sem abrir o menu de área vazia. Adicionar botão por contexto só deve aparecer em espaço efetivamente vazio.
- **Achados no fonte:** `DeckCanvas.tsx` encaminha todo contextmenu que chega a `.canvas-viewport` para `context(e)`, sem verificar se o alvo pertence a um item. O bloqueio em `.widget-item` depende de `hold.current` ou `suppressTouchClick.current`; `pointerup`, `pointercancel` e `pointerleave` cancelam o hold. Essa combinação deixa um caminho para eventos de contexto que cheguem após o cancelamento. Confirmar a ordem real dos eventos touch no WebView antes da correção. Em `styles.css`, user-select:none cobre botões, mas não genericamente os textos estáticos dos widgets.
- **Limites da revisão:** o print comprova os sintomas; a sequência específica de eventos que os dispara ainda não foi capturada. Não foi executado teste físico nem alterado o código de produção nesta anotação.
- **Cuidados na correção:** impedir seleção nos textos estáticos do painel, preservando seleção/edição em inputs, textareas e campos editáveis. Isolar contextmenu de itens ocupados mesmo após cancelamento do gesto; preservar os menus próprios dos itens, o menu nativo dos arquivos e a interação dentro do mini navegador. Não deixar o clique residual acionar controles ao soltar o dedo após Organizar.
- **Validação futura:** segurar e soltar antes/depois dos 2 segundos, pointercancel, pequeno movimento, rolagem, múltiplos dedos, mouse com botão direito, área vazia versus preenchida, controles internos e itens de Arquivos, inclusive na tela 4K a 300%.

## Lingueta ampliada no primeiro Ctrl+Alt+D — pedido em 05/11/2026

- **Estado atual:** implementado na 1.1.9. Evidências e limites em [VALIDATION-1.1.9.md](VALIDATION-1.1.9.md); os relatos e inspeções abaixo são o histórico anterior à correção.
- **Relato:** ao usar Ctrl+Alt+D, às vezes o Deck recolhe para uma lingueta muito grande, ocupando uma área extensa da lateral em vez de uma pequena aba. O usuário percebe principalmente na primeira utilização do atalho depois de abrir o programa.
- **Ambiente confirmado no teste:** monitor 4K a 300%, principal a 100%. A lingueta recebe o tamanho físico do destino antes de mudar de monitor; a mudança de DPI aplica escala novamente. Primeira exibição 342 × 1008 px, segunda 114 × 336 px (correto). O relato ocorre após a entrega da 1.1.8 Revisão 5; não foi alterada a instalação pessoal.
- **Referência:** print enviado pelo usuário, `C:/Users/FAGNER~1/AppData/Local/Temp/codex-clipboard-d4714daa-9d0d-47cc-9fb6-a389731227d6.png` (arquivo temporário; imagem também anexada à conversa).
- **Investigar:** dimensões e posição da lingueta na primeira ativação, inicialização da geometria e conversão entre pixels físicos/lógicos no monitor atual; comparar primeira e demais ativações e troca entre monitores com escalas diferentes.
- **Resultado esperado:** lingueta estreita e inteiramente acessível na borda correta desde a primeira ativação; restaurar o Deck sem alterar tamanho, posição ou layout salvo. Validar em 4K com a escala real do usuário, além de ciclos repetidos de recolher/restaurar.

## Indicador de pasta aberta — pedido em 05/11/2026

Identificar quando uma pasta representada por um atalho no Deck está aberta no Explorador de Arquivos e mostrar um indicador no botão, como nos atalhos de aplicativos. Considerar janelas e abas do Explorador e atualizar o indicador quando a pasta fechar ou mudar. Implementado na 1.1.9 e validado com pasta temporária; abas não enumeradas pelo Windows continuam uma limitação.

## Aproveitamento da tela definitiva

O usuário relatou sobras laterais e rolagem usando a versão 1.1.7 no monitor definitivo e, após testar 1.1.8, autorizou corrigir. Implementado na 1.1.8 Revisão 2: escala uniforme, colunas laterais utilizáveis e ausência de rolagem externa. A confirmação física no monitor definitivo depende do novo teste do usuário.






## Tela e inicialização: redistribuição e compactação — 06/11/2026, após Fix 3

- Estado: implementado no Fix 4 da 1.2.0. Ver `RELEASE-1.2.0-FIX4.md` e `VALIDATION-1.2.0-FIX4.md`; confirmação física no monitor do usuário permanece pendente.
- Reposicionar o bloco “Ao fechar a janela” e a seção “Personalizar lingueta” para aproveitar o espaço vazio na coluna lateral da mesma aba.
- Reduzir os espaçamentos excessivos entre títulos, explicações, campos e controles dessa área.
- Compactar o quadro de prévia da lingueta e a área de personalização, que hoje ocupam espaço demais. O pedido é reduzir a apresentação nas Configurações, não alterar automaticamente o tamanho da lingueta real salvo pelo usuário.
- Manter os controles de tamanho, posição vertical e opacidade, bem como a prévia local e o comportamento Aplicar/Cancelar.
- Referências: prints anexados `codex-clipboard-6f8a1fd1-57aa-491b-bafb-67e4cbbdea2d.png` e `codex-clipboard-4ecd90d3-d9b0-47c9-8eb5-a3dbb036bcbe.png`.

## Dois botões “+” ambíguos no modo Organizar — 06/11/2026, após Fix 3

- Estado: implementado no Fix 4 da 1.2.0, com rótulos Widget/Botão e ícones distintos; comandos e foco validados em três larguras.
- Na barra do modo Organizar, aparecem dois botões somente com “+”, um de cada lado de “Concluir”. A diferença de cor não esclarece a finalidade de cada ação.
- Tornar distinguíveis as ações de adicionar widget e adicionar botão, inclusive quando a barra estiver compacta e no uso por toque. Conferir os comandos vinculados antes de definir o ajuste visual; não depender apenas de tooltip ou cor.
- Referência: print anexado `codex-clipboard-0dc5e64e-a7bd-4d39-84c1-d3f01d67947b.png`.

## Arrastar atalhos de aplicativos registrados no Windows — 06/11/2026, próximo patch fix

- Estado: implementado no Fix 4 da 1.2.0 para arquivos de atalho `.lnk`. Importação do ChatGPT, ícone, persistência/reabertura do Deck e abertura nativa de aplicativo validadas; gesto físico de arrastar a confirmar pelo usuário.
- Permitir arrastar para o Deck atalhos de aplicativos registrados no Windows, inclusive aplicativos empacotados/da Microsoft Store cujo destino é uma identidade de aplicativo, sem caminho direto de executável. Caso relatado: atalho ChatGPT com destino `OpenAI.Codex_…!App` e local “Applications”.
- Evidência no código: `src-tauri/src/imports.rs`, função `link`, consulta `IShellLinkW::GetPath` e rejeita destino vazio. A inspeção confirma essa limitação; o arraste específico ainda precisa de reprodução controlada.
- Resultado esperado: criar o botão com nome e ícone do aplicativo e permitir sua abertura pelo mecanismo de ativação do Windows. Preservar a identidade do aplicativo, sem depender de caminho interno versionado em WindowsApps.
- Importar não deve executar o aplicativo nem modificar o atalho original. Preservar a importação de atalhos tradicionais, argumentos, pastas e links de internet.
- Validar importação, abertura e persistência após reiniciar o Deck; tratar aplicativo removido/indisponível com mensagem clara. Separar testes automatizados da confirmação manual do arraste, sem mover o ponteiro físico automaticamente.
- Referência: print `codex-clipboard-07cc1c89-dcb2-4ed0-a51c-ea1f4b4adda8.png` anexado à conversa.
