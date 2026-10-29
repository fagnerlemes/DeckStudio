# Arquitetura

## Fluxo

`React → API tipada → IPC local Tauri → Rust → validação → Windows / armazenamento`

- `src/model.ts`: tipos, criação de perfis, ordenação e validações rápidas de formulário.
- `src/api.ts`: fronteira única com IPC. O adaptador web é explicitamente uma prévia sem execução nativa.
- `src/App.tsx`: seleção de perfil/página, ações de edição, busca e transações de estado.
- `src/components/`: editor de botão, configurações, diálogos com foco nativo e ícones.
- `src/styles.css` / `tokens.css`: direção visual azul escura, superfícies translúcidas, cores por ação e tamanhos responsivos.
- `src-tauri/src/model.rs`: contrato persistido e validação de esquema, tamanhos, tipos e identificadores.
- `actions.rs`: validação de destinos e execução independente da interface.
- `storage.rs`: JSON versionado, exclusão mútua, escrita temporária, flush e substituição atômica Windows.
- `display.rs`: enumeração, escolha, tamanho/posição, tela cheia e recuperação de monitor.
- `lifecycle.rs`: bandeja, escolhas de fechamento e inicialização por usuário.
- `metrics.rs`: coletor de CPU/RAM e contadores GPU Engine do PDH, a cada 2 segundos enquanto necessário.
- `media.rs`: worker MTA com fila limitada para leitura e transporte GSMTC; compatibilidade com três teclas de mídia fixas. A conexão com o broker é renovada para evitar informação antiga após transições do player.
- `system.rs`: áudio Core Audio, rádios Bluetooth, destinos restritos de configurações e desligamento confirmado.
- `src/devices.ts`: IPC de dispositivos, consultas sem sobreposição, falhas independentes e pausa com janela oculta.
- `Widgets.tsx`, `SystemActions.tsx` e `widgets.css`: widgets opcionais, composição 6 × 2 e estados indisponíveis.
- `BrowserWidget.tsx` / `browser.rs`: superfície WebView2 filha, navegação HTTP/HTTPS, geometria, zoom e persistência de último endereço.
- `TitleBar.tsx` / `glass.css`: barra de título própria, superfícies translúcidas e composição com navegador 16:9 ao lado dos 12 atalhos quadrados.
- `lib.rs`: composição, comandos e instância única.

## Dados e integridade

O `schemaVersion: 3` inclui perfis → páginas → botões e widgets, ordem, faixa superior/inferior, tarefas, fonte/modo de mídia, preferências de ciclo de vida e navegador (homeUrl, restoreLast, zoom). A migração de v1/v2 acrescenta valores padrão e preserva os bytes originais em `config.v1.backup.json` ou `config.v2.backup.json`. Imagens pequenas são incorporadas como data URLs. Limites: 30 perfis, 20 páginas por perfil, 120 botões legados por página, 12 widgets, um navegador por página, 100 tarefas por widget, aproximadamente 1 MB por imagem e 32 MB por configuração. A interface limita novos atalhos a 12 por página para manter a composição solicitada.

O frontend espera a confirmação da gravação antes de atualizar seu estado. Um mutex serializa as gravações nativas. `MoveFileExW(REPLACE_EXISTING | WRITE_THROUGH)` substitui o arquivo completo; a gravação anterior é mantida em `config.backup.json`. Se o arquivo principal estiver corrompido, um backup validado é recuperado e o original é preservado com timestamp. Esquemas futuros são recusados sem sobrescrever os dados.

## Segurança da execução

O comando de execução recebe somente o ID de um botão já salvo. Não existe um comando IPC genérico para executar texto, scripts ou shell. A ação Aplicativo usa `Command::new` com o caminho absoluto e nenhum argumento. Arquivos, pastas e URLs usam `ShellExecuteW` com o verbo `open`; URLs aceitam apenas HTTP/HTTPS sem credenciais. Extensões comuns de scripts e atalhos são bloqueadas na ação Arquivo. Não há elevação automática. Caminhos são verificados ao configurar e novamente ao executar.

O usuário continua responsável por escolher aplicativos e documentos de sua confiança; validação de caminho não é sandbox do programa aberto. A CSP da interface local impede scripts remotos, frames, objetos e navegação por formulários. Somente a webview local `main` tem capacidades; não se usa uma capacidade atribuída à janela inteira, pois ela também contém o navegador remoto. Um bloqueio no handler recusa todos os comandos do aplicativo recebidos de outra webview. Plugins de shell ou de acesso livre ao filesystem não são expostos à interface.

## Navegador nativo

Tauri está fixado em 2.12.5, com `unstable` para `Window.add_child`. A criação acontece em comando assíncrono, evitando bloqueio da thread de UI. Operações de janela usam `Window`, não `WebviewWindow`: após adicionar um filho, a janela não é mais uma janela de webview única. Isso mantém monitores, bandeja e métricas funcionais.

Somente um filho `browser-surface` existe de cada vez. `ResizeObserver`, rolagem e redimensionamento sincronizam o retângulo em coordenadas lógicas, incluindo a barra de título. Diálogos, menus e organização ocultam a superfície nativa. A fila no frontend serializa criação/fechamento durante troca de página, tentativas e StrictMode. Remover ou sair da página fecha a superfície, liberando a reprodução.

URLs são validadas na configuração, nos comandos e em toda navegação. Apenas HTTP/HTTPS sem credenciais, caracteres de controle ou origens internas (`tauri.localhost`, `ipc.localhost`). Voltar/avançar usam JavaScript constante, nunca código recebido do usuário. Downloads e permissões são negados; novas janelas navegam no mesmo widget. A página remota não recebe APIs nativas do Deck.

Cookies/cache usam `browser-data`, separados da webview de controle, mas compartilhados entre os navegadores das páginas do Deck. Últimos endereços são mantidos por ID de widget em `browser-sessions.json`, com gravação atômica somente quando mudam. Separar esse arquivo impede que o salvamento de um formulário sobrescreva uma navegação recente. A consulta a cada 800 ms captura também URLs alteradas por SPA. Na reabertura, `restoreLast` escolhe o último endereço válido ou a página inicial; zoom é reaplicado.

## Monitores

Posição e tamanho são aplicados em pixels físicos com ajuste pela escala do monitor. A configuração guarda o nome lógico da tela retornado pelo Windows/Tauri. Se a preferência estiver ausente, usa o principal. Uma verificação a cada dois segundos compara a topologia; só reposiciona ao detectar alteração e com a janela visível. Na bandeja o processo continua, mas a coleta de desempenho e as consultas de dispositivos pausam. Encerrar termina o processo. A preferência original permanece para reconexão.

Identidade EDID estável entre portas, restauração de posições arbitrárias e atalhos personalizados para aplicativos específicos são evoluções futuras. A compatibilidade musical usa somente três teclas multimídia fixas e exige que o player escolhido seja a sessão ativa. Não muda o foco nem aceita códigos de tecla arbitrários.

## Ciclo de vida

O evento de fechar consulta a preferência persistida: perguntar em diálogo React, esconder na bandeja ou sair. O tray existe antes de esconder a janela. A inicialização automática usa `auto-launch` em HKCU, com caminho do executável entre aspas e argumento fixo `--autostart`. Só esse argumento ativa a preferência de iniciar oculto. A segunda instância restaura a primeira. O salvamento reverte uma alteração de registro se a gravação de configuração falhar. Debug isolado usa o nome de registro `Deck Studio Test`.

## Testes nativos

Builds debug aceitam `DECK_STUDIO_TEST_DATA_DIR` para usar dados isolados e derivam uma identidade de instância única por diretório de teste. Assim os testes não fecham nem restauram a instalação em uso. Essa variável é removida por compilação no release. A automação WebView2 usa CDP somente quando o processo de teste o habilita; nenhuma porta de depuração é configurada no produto. `scripts/native-browser.mjs` serve uma página local com X-Frame-Options DENY, testa navegação, isolamento de IPC, vídeo WebM, geometria e reinícios reais.

## Evolução 0.4.0

`schemaVersion: 4` acrescenta posições `{x,y,w,h}` por ID em cada página, origem do ícone e cor/intensidade de fundo. A migração conserva o JSON original em `config.v3.backup.json`; os esquemas 1 e 2 continuam aceitos. A validação rejeita sobreposições, limites inválidos e atalhos não quadrados.

`layout.ts` calcula posições iniciais, espaços livres e trocas de blocos. `DeckCanvas.tsx` aplica uma única transformação de escala à composição, sem alternar estruturas entre uso e edição. O ResizeObserver mede o espaço disponível. Pointer Events com captura permitem arrastar o quadro completo. A superfície WebView2 é escondida durante edição/diálogos e acompanha o retângulo final transformado; restauração recria o canvas para restabelecer a sessão nativa.

`assets.rs` separa verificação de destinos, extração de ícones por IShellItemImageFactory/GetDIBits, codificação PNG e backup. Trabalho de extração/checagem roda fora da thread de UI. Backup usa envelope identificado, versão e limite de 34 MB, seguido de validação estrutural do Config; restauração não executa destinos e conserva preferências de inicialização e monitor do computador. Antes de restaurar, o estado atual é salvo separadamente.

`IconSearch.tsx` consulta somente api.iconify.design, permitido explicitamente na CSP. SVG externo é validado e decodificado como imagem para PNG; nunca é inserido como marcação no DOM. Imagens do catálogo, arquivos locais e ícones de executáveis usam o mesmo armazenamento embutido no JSON e o mesmo fluxo de backup.

`canvas.css` concentra os ajustes atuais de composição, iluminação, tipografia e superfícies. `themes.ts` contém sete predefinições, além da cor livre. Paisagens são recursos locais do aplicativo; não há consulta de clima ou localização.

`packaging/patch-0.5.0-1.0.0.nsi` aplica um delta VPatch, validando versão e checksum da base. O resultado é gerado em arquivo temporário na mesma pasta, conferido e substituído com rollback em caso de falha. O executável e o desinstalador 0.5.0 ficam guardados para recuperação. Registro de versão só é alterado quando a pasta corresponde à instalação registrada. `scripts/build-patch-1.0.0.ps1` verifica SHA-256 da base arquivada antes de gerar o delta. O leitor e seus recursos usam a pasta `sensors-1.0.0`; sua versão anterior continua disponível para rollback.

## Evolução 0.4.1

O esquema 5 acrescenta WidgetKind::Network e browser.fill, com falso como padrão. Esquemas 1 a 4 continuam aceitos; o JSON anterior fica preservado antes da migração. Backups incluem o novo widget e a geometria do navegador.

network.rs lê contadores InOctets/OutOctets por LUID com GetIfTable2 e libera a tabela com FreeMibTable. Somente interfaces de hardware ativas, sem filtros, loopback ou túneis, entram na soma. O delta usa Instant e o intervalo real, desconsidera novas interfaces e reinicializações dos contadores. Não faz requisições de teste nem persiste histórico de tráfego. Reutiliza o coletor de métricas de 2 s, ativado apenas enquanto a página com métricas está visível. A UI consulta o snapshot a cada 2,5 s. O widget mostra bytes por segundo com unidades decimais, incluindo tráfego LAN.

Fontes: https://learn.microsoft.com/en-us/windows/win32/api/netioapi/nf-netioapi-getiftable2 e https://learn.microsoft.com/en-us/windows/win32/api/netioapi/ns-netioapi-mib_if_row2.

BrowserSizeEditor altera apenas o retângulo do navegador, com validação de colisão. ResizeObserver atualiza a superfície nativa sem recriar a sessão. Um contêiner CSS de tamanho limita a área 16:9 tanto pela largura quanto pela altura disponível; fill ocupa a área inteira. shortcutSlot é compartilhado pelo botão Adicionar e pela atribuição de posição, evitando destinos diferentes.

O pacote desta versão usa scripts/build-patch-0.4.1.ps1 e packaging/patch-0.4.0-0.4.1.nsi. A base 0.4.0 distribuída já corresponde ao payload NSIS instalado; não requer duas variantes de delta. scripts/test-release-0.4.1.ps1 valida instalação e atualização em cópias isoladas e restaura o registro original.


## Evolução 0.4.2

O esquema 6 acrescenta appearance.blur (0..60, padrão 32). A mesma preferência alimenta os filtros das luzes e o backdrop-filter dos quadros/lateral/pesquisa; não aplica filter ao conteúdo. A migração Rust e a prévia TypeScript reduzem somente o retângulo antigo 8 × 4 da música para 6 × 3, conservando x/y e vizinhos. Leitura e restauração de backups chamam a mesma migração nativa; o JSON original continua preservado.

fitLayout em layout.ts é uma ação explícita com prévia em FitLayoutDialog. Recompõe o topo, reserva os 12 atalhos 3 × 3 e o navegador 6 × 6 ao lado, e distribui os widgets inferiores em fileiras de três células de altura. Música e Rede mantêm seis células de largura; Controles e Tarefas recebem a largura livre até doze. Com quatro widgets inferiores, cada um usa seis células. O canvas tem mínimo de treze linhas; layouts maiores determinam a própria extensão. O modo Organizar não chama o encaixe nem troca a geometria.

Settings usa corpo rolável com duas colunas e ações fora da rolagem, voltando a uma coluna abaixo de 850 px. O menu de perfil fica na lateral. SystemActions compartilha o diálogo Bluetooth existente com Controles, mantendo somente desligamento no topo.

Tauri 2.12.5 usa tauri-runtime-wry 2.12.3 via patch local reproduzível em src-tauri/vendor. A mudança restringe o handler Windows ContainsFullScreenElementChanged a WebviewKind::WindowContent. O runtime original chamava SetFullscreen na janela pai também para Child. A WebView2 filha continua usando HTML fullscreen normal, preenchendo seu próprio viewport; não há alteração das APIs do site, dos logins, de capacidades ou comandos IPC. O patch deve ser reavaliado em atualização do Tauri. Fontes e licenças MIT/Apache originais estão incluídos.

Referências oficiais: [ContainsFullScreenElement](https://learn.microsoft.com/en-us/dotnet/api/microsoft.web.webview2.core.corewebview2.containsfullscreenelement?view=webview2-dotnet-1.0.2045.28) e [ICoreWebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2?view=webview2-1.0.3856.49).

A distribuição usa scripts/build-patch-0.4.2.ps1, packaging/patch-0.4.1-0.4.2.nsi e scripts/test-release-0.4.2.ps1. O delta parte do executável instalado oficial 0.4.1 e produz o payload instalado 0.4.2. Os scripts conservam as versões anteriores e verificam preservação da instalação e configuração do usuário.

## Tema inicial e widgets únicos (0.4.3)

`initialConfig()` aplica `starterPage()` somente quando `load_config` retorna ausência de configuração. O modelo inclui imagens PNG em data URLs, posições explícitas e widgets vazios de dados pessoais. Migração e novos perfis não executam o seed. O catálogo recebe os tipos presentes; `addWidget` valida a inclusão no estado da interface e `validate_widget_additions` valida a transição de configuração na IPC antes de alterar o autostart. A leitura/restauração permanece compatível com duplicatas legadas, sem apagá-las. A validação permite manter/reduzir contagens legadas, mas não aumentá-las. Não há mudança de schema. Novos navegadores usam 9 × 6; posições explícitas preservam tamanhos anteriores.

## Material de vidro e abertura 16:9 (0.4.4)

`material.css`, importado depois dos estilos existentes, concentra o acabamento aprovado. Atalhos e prévia recebem `--glass-color` da cor salva; widgets usam a cor do catálogo. Pseudoelementos desenham bordas e reflexos sem hit testing, alterações no fluxo ou filtros sobre texto. A paisagem do relógio continua independente. Arcos CSS estáticos seguem as preferências existentes; sem recursos remotos, animação contínua ou novas dependências.

`display::reference_size` usa múltiplos inteiros 16 × 9, limitados a 3840 × 2160 e à área útil do monitor menos a margem. `Monitor::work_area` considera a posição da barra de tarefas. A seleção de monitor, recuperação e tela cheia reutilizam o fluxo existente. A preferência por tela cheia não é sobrescrita. Schema permanece 6.

## Sensores, resize e mídia direcionada (0.5.0)

Schema 7 acrescenta tipos `cputemp`, `gputemp`, `storage` e a unidade opcional do widget. A migração não muda retângulos. A validação nativa da unidade aceita apenas letras de volume no formato `X:\`, sem caminhos ou comandos livres.

`layout.ts` concentra encaixe e colisões. `DeckCanvas` usa captura de ponteiro nas oito áreas invisíveis, prévia durante o arraste e persistência ao soltar. Esc/cancelamento perde apenas a prévia. A borda oposta fica ancorada e uma expansão bloqueada recua até o último retângulo válido; vizinhos não são deslocados. `resize.css`, após `material.css`, usa consultas ao tamanho do contêiner para adaptar o conteúdo à dimensão lógica, independentemente da escala do canvas.

`hardware.rs` coleta somente na página visível, a cada cinco segundos. NVIDIA usa NVML de System32; discos usam APIs Windows de volumes. A biblioteca de sensores roda em `sensors-0.5.0/DeckSensors.exe`, um processo C# net472, com bibliotecas NuGet fixadas. O protocolo stdin/stdout aceita `sample` e `close`; EOF fecha o leitor. Amostras retornam apenas sensores de temperatura. Não há controle de ventoinha/tensão.

Se o usuário pedir autorização, o leitor sem privilégios abre uma segunda instância de si com RunAs. A comunicação usa pipe local com nome aleatório, segredo de 256 bits e ACL do usuário/Administrators. O cliente elevado usa identificação, sem permitir impersonação de administrador pelo servidor. Comandos continuam limitados ao protocolo de sensores. O processo principal e WebViews não são elevados. Na bandeja o leitor autorizado permanece ocioso; encerrar o app fecha os pipes e os sensores. Sem autorização, a interface permanece utilizável e mostra a indisponibilidade.

O instalador oficial PawnIO acompanha os recursos, com SHA-256 e assinatura verificados no empacotamento. Apenas uma ação explícita abre esse instalador. O Deck não instala nem remove silenciosamente o driver compartilhado. A distribuição inclui avisos e fontes de terceiros, inclusive PawnPP e módulos PawnIO correspondentes.

`media_target.rs` procura uma única janela visível com AppUserModelID exatamente igual à sessão YouTube Music selecionada. UI Automation localiza o botão âncora do player, seu toolbar e uma ação de nome reconhecido. Não muda foco nem usa clique/teclas globais nessa rota. Na ausência de alvo inequívoco, usa a rota SMTC existente; teclas globais só são emitidas se a sessão escolhida for a atual. O resultado é confirmado por mudança de estado/metadados, sem repetição automática que pule duas faixas.

`useDevices` separa requisições em curso por canal, permitindo áudio, mídia, sensores e métricas progredirem independentemente. Conteúdo remoto do mini navegador continua sem acesso aos comandos nativos.

O patch 0.4.4 → 0.5.0 aplica delta ao executável e adiciona a pasta versionada de sensores. Também substitui o desinstalador, preservando cópia anterior e revertendo em caso de falha. O teste de release confere todos os recursos e a preservação do registro/dados reais em instalação isolada.
