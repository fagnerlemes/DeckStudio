# Deck Studio — instruções do projeto

Este aplicativo tem repositório próprio nesta pasta. As instruções do diretório pai específicas do TelaSync não mudam a raiz nem os arquivos do Deck Studio.

## LEIA PRIMEIRO (vale para Codex, Claude e qualquer IA)

- **Esta pasta é a pasta de trabalho única** do Deck Studio (`Documents\PROJETOS - CLAUDE\Deck Studio`). A pasta `Documents\ChatGPT\Eng Reverse\DeckStudio` é só backup antigo: não editar lá.
- **Abra primeiro o `CONTEXTO.md`**: resumo do projeto, estado atual (**1.2.3 publicada**, **1.2.8 em uso local**, esquema de dados 21), mapa do código, comandos e regras. O `CLAUDE.md` tem detalhes extras de ambiente e do procedimento de release.
- **Revezamento:** Codex e Claude usam a mesma pasta e o mesmo git, **nunca ao mesmo tempo**. Antes de começar, rode `git status` e `git log -3` para ver o que o outro deixou. Ao terminar, faça commit na branch local `claude/1.2.2` (se algo ficou pela metade, diga isso na mensagem do commit), atualize a seção "Estado atual" do `CONTEXTO.md` e rode `scripts\backup-drive.ps1`.
- **Nunca publicar o código-fonte.** O `origin` é o repositório público de distribuição (`fagnerlemes/DeckStudio`): só README, CHANGELOG e `docs/images` na `main`, instaladores como anexos de release. Nada de push da branch local nem force push. Publicar release, instalar sobre o app real ou gerar instalador só com pedido explícito do usuário.
- **Chave de assinatura:** fica em `Documents\ChatGPT\Eng Reverse\DeckStudio\maintenance\private\signing\`. Nunca copiar, apagar nem mover essa pasta. O mesmo vale para `tools` (SDK dotnet) e os `releases` de base dessa pasta antiga.
- Os registros abaixo são o histórico herdado; a seção "Estado atual — 1.2.0" está **superada** pelo `CONTEXTO.md` (1.2.2 e 1.2.3: veja `docs/RELEASE-1.2.2*.md`, `docs/RELEASE-1.2.3.md`, `docs/HISTORICO-1.1.5-A-1.2.2.md`).

## Estado histórico — 1.2.0, 06/11/2026 (superado, ver acima)

- Para empacotar ou alterar esta versão, consultar `docs/RELEASE-1.2.0.md`, `docs/VALIDATION-1.2.0.md` e `releases/1.2.0/BASE.json`. Preservar as bases 1.1.5–1.1.9 usadas pelo delta. Instalação pessoal e GitHub não foram alterados nesta entrega.
- Shader é WebGL/GLSL em `ShaderBackground.tsx`/`shaders.ts`, separado do CSS. A aparência acompanha o perfil; movimento e lingueta são locais. Ambos os PCs precisam entender os novos campos antes da sincronização. Preservar Cancelar, fallback, pausa oculta e movimento reduzido.
- Mixer em `audio_mixer.rs`: comandos limitados ao endpoint e identificadores exatos das sessões. Testar escrita somente na sessão silenciosa da fixture, nunca no áudio pessoal. `native-120.mjs` usa perfil isolado e não move o ponteiro físico. Captura PNG de animação de teste exige `DECK_STUDIO_CAPTURE_FRAME=1`; não a habilitar para medir tempo.
- `rollback.rs` captura o painel antes de Store::open/migrações, verifica bases conhecidas e troca o executável por último, após dados compatíveis. Preservar cópia importável atual e pausa de sincronização. `native-rollback-120.mjs` usa somente pasta temporária e nunca inicia a versão antiga. Lingueta usa `tab_reveal.rs` (0,8 s/2 s) e largura nativa reduzida; não simular proximidade movendo o ponteiro físico.

## Histórico — 1.1.9, 06/11/2026

- Antes de gerar outro pacote, consultar `docs/RELEASE-1.1.9.md`, `docs/VALIDATION-1.1.9.md` e `releases/1.1.9/BASE.json`. Preservar todas as bases 1.1.8 e anteriores usadas pelo delta. Não substituir executáveis instalados em testes.
- Geometria entre escalas: posicionar na thread da UI antes de aplicar tamanho físico. Atalho distingue cobertura real de foco em outro monitor; nunca mover o Deck ao monitor ativo apenas por restaurá-lo.
- `arrangeLayout.ts` separa compactação sem resize de preenchimento limitado. Cadeados usam o rascunho existente. Texto de interface não selecionável, mas inputs, tarefas e webview conservam interação.
- Preferência `lifecycle.hideTaskbar` é local e opcional, false por padrão. Não reaplicar a integração nativa a cada salvamento quando a preferência não mudou.
- Conforme instrução do usuário de 05/11: não baixar novamente os arquivos enviados ao Drive. Conferir hash local e recibo/metadados do envio; escrita somente na unidade de streaming não prova upload concluído. Fonte atual privado é `DeckStudio-fonte-atual.7z`; consultar `maintenance/source-current-drive.json`.

## Histórico — 1.1.8 Revisão 5, 05/11/2026

- Correção do piscar periódico: a consulta automática usa `sync_panel/status` e o campo `pending`; apenas uma sincronização com trabalho real toma o bloqueio visual/edição e executa `tick`. Revalidar diálogos, rascunho e configuração após a consulta assíncrona. Não reintroduzir `setBusy(true)` em toda consulta a cada 5 s.
- Versão permanece 1.1.8. Preserve as bases até Revisão 4; pacote/candidata em `output/1.1.8-rev5` e `releases/1.1.8-rev5`. Consulte `docs/RELEASE-1.1.8-REV5.md` e `docs/VALIDATION-1.1.8-REV5.md`.

## Histórico — 1.1.8 Revisão 4

- Revisão manual da mesma 1.1.8. Consulte `docs/RELEASE-1.1.8-REV4.md` e `docs/VALIDATION-1.1.8-REV4.md` para empacotamento e evidências. Preserve todas as bases anteriores; candidata e patch ficam em `releases/1.1.8-rev4` e `output/1.1.8-rev4`.
- Sincronização fica em Backup e dados. Confirmações usam Dialog modal nativo sobre as Configurações, mantendo o tema; Escape fecha somente o diálogo superior e devolve foco. Toque de 2 s ativa Organizar em atalhos e áreas livres/cabeçalhos dos widgets; controles internos e menu nativo de Arquivos conservam seus gestos.

## Histórico — 1.1.8 Revisão 3

- Sincronização opcional por pasta local, com ambientes Casa/Trabalho, em `src-tauri/src/sync.rs` e `SyncSettings.tsx`. Consulte `docs/SINCRONIZACAO.md` para contrato e limites. Esquema do painel continua 18; preferências e revisão-base da sincronização são locais e separadas do backup manual.
- Cada instalação escreve um head próprio; ancestralidade detecta conflitos sem escolher por relógio. Receber/resolver preserva recuperação; journal local completa gravações interrompidas antes do carregamento. I/O da pasta roda fora do lock de AppState; commit verifica o snapshot original. Não sincronizar dados de hardware, logins ou preferências de inicialização.
- Preservar bases `releases/1.1.8` e `releases/1.1.8-rev2`. Pacote novo em `output/1.1.8-rev3`, com candidata em `releases/1.1.8-rev3`. Sem publicação GitHub ou instalação real automática.

## Histórico — 1.1.8 Revisão 2

- A correção atual permanece 1.1.8, identificada na interface como Revisão 2. Pacote/candidata em output/1.1.8-rev2 e releases/1.1.8-rev2; preservar releases/1.1.8 como base exata já instalada. Scripts build/test-patch-1.1.8-rev2 aceitam 1.1.5–1.1.8 original por hash. Consulte docs/RELEASE-1.1.8-REV2.md.
- Atalhos têm alças de resize no Organizar, dois tamanhos quadrados (3 ou 1,5), compacto somente ícone com nome acessível. Toque de 2,5 s ativa Organizar; movimento/segundo dedo/cancelamento interrompem; toque curto continua abrindo. Não confundir com toque de 2 s do menu nativo de Arquivos.
- fitCanvasViewport mantém escala uniforme e transforma folgas laterais em colunas úteis (até 48), sem persistir mudanças durante resize da janela. A região transformada não gera rolagem externa. Validação de inclusão usa a área visível calculada sobre a página-base, não a área temporária do widget recém-adicionado. Testes físicos no monitor do usuário permanecem separados dos testes de navegador.

## Histórico — 1.1.8 original

- Patch em output/1.1.8 para as bases exatas 1.1.5, 1.1.6 e 1.1.7. Consulte docs/RELEASE-1.1.8.md e docs/VALIDATION-1.1.8.md. Instalação real e GitHub preservados nesta entrega.
- Esquema 18 aceita meias células sem mudar coordenadas antigas: atalhos 3 × 3 ou 1,5 × 1,5; dimensões de widgets continuam inteiras. Compacto permanece compacto até ação explícita. gridRows opcional amplia de 13 para 15 linhas sem rearranjar. Backup exato da base 17 preservado.
- Arquivos usa FolderLocation/FolderStartup por aba; raízes legadas permanecem favoritas. Navegar não cadastra novas abas. Exportação por mouse usa CF_HDROP/OLE, apenas cópia; toque de dois segundos mantém o menu nativo. Não adicionar integração com avatar.
- Atalho verifica a janela em primeiro plano: atrás -> trazer; ativo -> recolher; lingueta -> restaurar. Ao ocultar, métricas/hardware conservam o último snapshot enquanto pausam consultas; primeiro intervalo dos contadores usa o cache.
- O usuário confirmou arraste de exemplo à Área de Trabalho, mas a fixture receptora automatizada não concluiu. Ele pediu parar os testes de arraste que usam o ponteiro. scripts/native-118.mjs requer --interactive e uma janela de teste combinada com o usuário; não o rode automaticamente.
- Tela definitiva: o usuário testou 1.1.8 e autorizou a revisão de escala/área útil acima; preservar proporções e layout. Monitor portátil físico ainda não validado nesta revisão.
- Atualizar o mesmo ZIP privado de fontes no Drive e registrar leitura de volta em maintenance/source-current-drive.json.

## Histórico — 1.1.7 local, 03/11/2026

- Patch manual para as bases exatas 1.1.5 e 1.1.6, em output/1.1.7. Consulte docs/RELEASE-1.1.7.md e docs/VALIDATION-1.1.7.md ao empacotar ou revisar abertura de atalhos. Sem instalar na máquina real nem publicar GitHub nesta entrega.
- Identificação de janela nunca é requisito para abrir um executável válido. Não reintroduzir can_launch_identity exigindo argumentos por haver appId de navegador. Novos atalhos usam activate; preferências existentes são preservadas. Lançamento passa por ShellExecuteExW com argumentos/diretório originais, sem acrescentar perfil ou flags de navegador.
- Backup atual dos fontes no Drive: arquivo 1WPg5D2yNp4hmRENDzJjmvp1hepbRlthL. Consulte maintenance/source-current-drive.json antes de afirmar envio confirmado.

## Histórico — 1.1.6 local, 03/11/2026

- Patch exclusivo sobre a **1.1.5 oficial** em `output/1.1.6`; candidata/base em `releases/1.1.6`. Consulte `docs/RELEASE-1.1.6.md` para hashes e compatibilidade, e `docs/VALIDATION-1.1.6.md` para evidências e limites. Sem publicação GitHub ou instalação real nesta geração.
- Bandeja oculta exige ativação pelo comando original do app; `SW_RESTORE` fica para janela visível minimizada. Regressão WPF em `scripts/build-wpf-tray-fixture.ps1` e `applications::tests::native_wpf_tray_restores_managed_content`. Não reintroduzir exposição direta de HWND oculto.
- Jogos mínimo 3 × 3/máximo 4 × 5; relógio 8 × 4 mostra hora sem segundos, calendário e clima. Esquema de dados preservado.
- A 1.1.5 foi copiada ao Drive, com sete arquivos verificados, na pasta `17YaomiNBPJns_LkzlS8omUA0_7saI1O9`. Fontes atuais ficam na pasta `Código-fonte atual`, ID `1Cvyzst2tXfS_E1otq9CajGA1xv9pHY5c`; verificar o recibo de manutenção antes de declarar uma nova cópia enviada.

## Patch Fix 2 sobre 1.1.4 Fix 1 — gerado localmente em 01/11/2026

- Mantida **1.1.4**, rótulo **v1.1.4 · Fix 2**. Usuário autorizou menu Windows em Arquivos, toque de 2 s e seletor de saída no lugar do mute de reprodução. Pacote local em `output/1.1.4-fix2`, base em `releases/1.1.4-fix2`; sem instalar automaticamente nem publicar/copiar para GitHub/Drive nesta geração.
- Delta exclusivo para a **1.1.4 Fix 1**, SHA256 `A04B0E31BBCF812A075C17F1DF9E99537856799A5B0F6F5E4D79BD7A67EF90D5`. Candidata `1C49EF930CAFB137F7362AA33BCB1EB7E530382EF26AD01BF928D056D51EF145`. Patch de **1.320.131 bytes**, SHA256 `61A3A0FC1399657F96FBD4B942BBB012F3A02DC5556728314A155265DC2E4A09`. Esquema 16, recursos e desinstalador preservados; apenas par anterior before-fix2 conservado após sucesso.
- Arquivos isola eventos do canvas. Shell IContextMenu permanece no STA, sem mutex de dados; menu aberto bloqueia atualização. Não anunciar renomear inline do Explorer, pois CMF_CANRENAME requer IShellView. Rolagem, segundo dedo e troca de aba cancelam o gesto de toque; soltura não abre arquivo acidentalmente.
- Áudio enumera endpoints Core Audio e usa PolicyConfig interno para console/multimídia, com confirmação, rollback limitado e alternativa Abrir no Windows. Não altera comunicações/microfone. Volume acima de zero retira mute anterior; não reintroduzir mute no botão de saída.
- 60 frontend, 60 Rust, smoke nativo de áudio e 17 cenários UI aprovados; build release, menu/Propriedades nativos, enumeração real e pacote/reinício isolados conferidos. Toque físico e reprodução audível trocando dispositivos não confirmados. Instalação real e serviço preservados. Guia `docs/PATCH-FIX-2-1.1.4.md`; evidências e limites em `docs/VALIDATION-1.1.4-FIX2.md`.

## Patch Fix 1 sobre 1.1.4 — gerado localmente em 01/11/2026

- Usuário pediu o patch fix. Mantida **1.1.4**, rótulo **v1.1.4 · Fix 1**. Pacote manual em `output/1.1.4-fix1`, base em `releases/1.1.4-fix1`. Aceita somente a 1.1.4 oficial de SHA256 `47AC7E672B745DACB18F602017F61CE0F2FDC25F65F1CC2F1AF3E57FFEB66FA4`, conferida com a instalação real e a release pública. Não instalar automaticamente nem publicar/copiar para GitHub/Drive nesta geração local.
- **Pastas → Arquivos**, até três abas por widget, raízes e aba ativa persistidas. Histórico e filtro independentes enquanto o widget permanece montado. O campo legado `source` acompanha a primeira aba. Migração para esquema **16**, com backup exato `config.v15.backup.json`; sem mudar posições, tamanhos ou arquivos do usuário.
- Clima no relógio somente a partir de **8 × 4**, cidade escolhida manualmente nas opções. Open-Meteo por dois domínios HTTPS fixos no CSP, sem geolocalização automática. Cache de 30 minutos compartilhado, falhas com espera e dados antigos identificados; consulta pausada quando a página está oculta. Hora continua sendo a do computador. Documentar a licença/provedor antes de futura distribuição comercial.
- Bluetooth: os estilos de Controles rápidos só atingem seus botões diretos; o diálogo conserva os botões horizontais padrão, altura mínima de 44 px e ícone de 16 px em Abrir no Windows. Testes simulam os adaptadores; não desligar o Bluetooth real como validação.
- Editor de botões usa até 1320 px, três colunas em janelas largas, controles de vidro distribuídos horizontalmente e rodapé fora da rolagem. Campos completos com vidro expandido conferidos em 1920×1080, 1536×864 e 1440×900; janelas pequenas continuam roláveis. Não transformar esse ajuste em redimensionamento global de todos os diálogos.
- Evidências e limites em `docs/VALIDATION-ARQUIVOS-CLIMA-DIALOGOS.md`. Fontes/relatórios privados não devem ser enviados ao repositório público de distribuição.
- Patch final de **1.248.701 bytes**, SHA256 `49085B529B09F530FFF4556BCDCC03C729CC9F0B095D3DF74E80683A0C8A2F6C`. Candidata `A04B0E31BBCF812A075C17F1DF9E99537856799A5B0F6F5E4D79BD7A67EF90D5`; desinstalador oficial preservado byte a byte. Guarda somente o par `1.1.4-before-fix1` após aplicação bem-sucedida.
- Build release `--no-bundle`, pacote final (`patch114-fix1-1793582396756`) e reinício NSIS com dados/debug isolados (`patch114-fix1-restart-1793582290782`) aprovados. Instalação real, seus processos e serviço de sensores PID 5012 preservados. Guia em `docs/PATCH-FIX-1-1.1.4.md`; evidências do pacote em `docs/VALIDATION-1.1.4-FIX1.md`. Versões/bases anteriores preservadas.

## Versão pública 1.1.4 — 01/11/2026

- Usuário aprovou a aba Sobre, confirmou que instalou o patch localmente e está funcional, e autorizou a publicação final no Drive/GitHub. Numeração **1.1.4**, delta exclusivo para a **1.1.3 oficial**. Pacotes completos em `output/1.1.4`, base em `releases/1.1.4`. Não executar novas instalações sobre o Deck real como validação.
- Inclui consulta diária silenciosa, aviso verde de atualização, seletor de monitor no topo compartilhando preferência das Configurações e Sobre com assinatura PNG original/suporte. Sem mudança de esquema ou recursos de sensores/coletor. Fonte da assinatura preservada em `public/branding/by-fagner-lemes.png`.
- Patch SHA256 `D5B9585C89FB9B9C7B123D182B06F4CA8045D6C1B2E404647FEF0D59DCD33C03`, 1.321.574 bytes. Candidata `47AC7E672B745DACB18F602017F61CE0F2FDC25F65F1CC2F1AF3E57FFEB66FA4`. Guarda exata da base 1.1.3; mantém somente o par anterior `1.1.3-before-1.1.4` após sucesso. Arquivos antigos de distribuição preservados.
- Build release/NSIS, 57 testes unitários, cinco UI e nativo com três monitores aprovados. Pacote final validado em `patch114-1793534966910`, frontend/backend nativos em `native114-1793535064872`, reinício NSIS com fixture debug em `patch114-restart-1793535087254`. Instalação real/processos/serviço preservados; touch físico não testado. Ver `docs/VALIDATION-1.1.4.md` e `docs/PATCH-1.1.4.md`.
- Instalador completo promovido sem recompilar: SHA256 `CC12C61F276ACDB957EC897E732DC93731153D69E6AEDA4B0818AA0917E95B22`. Assinatura criptográfica, controle negativo, EXE e recursos extraídos conferidos. Instalador completo não executado nesta publicação.
- Drive: **Oficial - DeckStudio-1.1.4**, pasta `1UprPEruB0UGyrH5kmqWmUihFSkf255Qm`. Sete anexos conferidos por conector e SHA256 da pasta sincronizada. Versões anteriores preservadas; guia da raiz atualizado. Ver `maintenance/drive-1.1.4-verification.json`.
- GitHub: única Release e Latest `v1.1.4`, ID `430570392`; main/tag `e978925e259adb72ffd1ccab7eb361aa15c821cc`. Sete anexos baixados anonimamente e conferidos; feed já é 1.1.4. Tarefa temporária run `41306646344`, job `124848286631`, concluída e branch removida. Release/tag 1.1.3 retiradas somente após validar a nova; arquivos locais e Drive preservados. Não reexecutar os scripts de publicação específicos como publicador genérico.
- README público restaura o mockup original antes das sete imagens do guia, com legenda identificando captura 1.0.2 ilustrativa. Main tem somente dez arquivos públicos, sem fontes proprietárias. Evidências em `maintenance/github-1.1.4-verification.json` e `docs/PUBLICACAO-1.1.4.md`.

## Histórico: publicação 1.1.3 — 01/11/2026

Estado abaixo registrado na publicação anterior. A 1.1.4 substituiu sua Release, tag e feed; bases e pacotes locais foram preservados.

- Usuário autorizou promover a **1.1.0 Fix 3** para **1.1.3**, publicar instalador completo e patch, substituir a apresentação pelo guia aprovado e manter somente a última Release no GitHub. Esta solicitação substitui as restrições históricas de publicação abaixo. Não instalar automaticamente no computador do usuário.
- Versão alterada no frontend, Cargo e Tauri. Pacotes em `output/1.1.3`, base em `releases/1.1.3`; patch aceita as bases exatas **1.1.0 Fix 2 e Fix 3**. Outras versões usam o instalador completo. A candidata é `FB22D322662C8DC0D6EF73352A3E97F2FD4F1AD557286A24C6AFE8263FF30FAF`.
- Patch substitui EXE e desinstalador, atualiza DisplayVersion somente quando a pasta corresponde ao registro e preserva o último par `1.1.0-before-1.1.3`. Limpeza aceita a lista explícita de bases e hash separado do novo desinstalador; interface de seis argumentos dos patches antigos continua válida.
- Publicado `https://github.com/fagnerlemes/DeckStudio/releases/tag/v1.1.3`, ID `430520727`, Latest. Somente essa Release e tag permanecem. Históricos/pacotes locais e do Drive foram preservados. Main público `c2f54a458fc921021f05f4c5d1ce3676f532d14f` contém apenas README, CHANGELOG e sete imagens do guia. Não enviar o Git local ou fontes proprietárias.
- Publicação feita por tarefa temporária do GitHub Actions (run `41299594920`), pois a conexão do navegador retornava desativada. Branch temporária foi excluída depois do sucesso; nenhuma workflow permaneceu em main. Scripts locais em `maintenance/publish-release-113.*` documentam essa execução específica, não são publicador genérico para reexecutar.
- Feed `releases/latest/download/latest.json` aponta para o instalador assinado 1.1.3. Verificação anônima dos sete anexos, SHA256, sete imagens, tag/main e ausência da branch temporária em `maintenance/github-1.1.3-verification.json`. Download e assinatura não equivalem a teste de instalação completa: nesta renumeração o instalador foi extraído/inspecionado, sem executar sobre a instalação do usuário.
- Testes do patch final em `test-results/patch113-1793528703615`, regressão do auxiliar em `backup-cleanup-1793528768944`; assinatura criptográfica e controle negativo aprovados. Recursos e EXE do instalador conferidos por SHA256. Instalação real, processos e serviço preservados. Detalhes em `docs/PUBLICACAO-1.1.3.md`.

## Versão 1.1.0 — 31/10/2026

### Patch Fix 3 — entregue em 31/10/2026

- Geração autorizada pelo usuário; mantém **1.1.0**, rótulo **Fix 3**. Pacote final em `output/1.1.0-fix3`, base em `releases/1.1.0-fix3`. Guia `docs/PATCH-FIX-3-1.1.0.md`, evidências `docs/VALIDATION-1.1.0-FIX3.md`. O documento EM-PREPARACAO conserva o histórico, com indicação da conclusão.
- Corrigida a exceção React ao remover navegador/armazenamento; widget recém-adicionado fora da área fica em organização até encaixar ou cancelar a inclusão. Pastas tem cabeçalho recolhível, busca sempre visível, lista com modificação em largura interna >=520 px e ícones grandes persistidos por widget.
- Esquema **15**, backup exato `config.v14.backup.json`. Base aceita por este patch: **Fix 2**, SHA-256 `43A3CB63831E6443109823073AB7E1D9E832E9F0D2F94CE2DBDFAEC33F9C6F86`. Recursos/desinstalador não mudam. A candidata Fix 3 é `09F3880B42F0A04785D506D3ABAE9BA2971CE8DA72282545E9789359F7006F4B`; futuras atualizações devem distinguir as bases por hash.
- Patches novos devem manter somente o par anterior de EXE/desinstalador na instalação, limpando nomes históricos conhecidos **após sucesso e conferência de hashes**. `packaging/patch-backup-cleanup.cs` não percorre subpastas, não remove sensores/coletor/dados e preserva arquivos em uso. Esta política não limpa bases de releases nem arquivos no Drive. Não executar limpeza manual na instalação real como teste.
- 51 frontend, 57 Rust (um ignorado), seis UI, nativo `native-fix110-3-1793500621649`, limpeza `backup-cleanup-1793500700641`, NSIS/reinício debug `patch110-fix3-restart-1793500816509`: aprovados. Release compilada e **pacote final** aprovado em `patch110-fix3-1793501412985`. Instalação real e PID 4636 dos sensores preservados. Não instalar automaticamente nem publicar no GitHub.
- Patch de 1.208.466 bytes, SHA-256 `52CEFAB0155BCA106435CDE3B1A15F1023C133319A4A2E9476E666A6D5F8EE09`. Entregue no Drive: **Oficial - DeckStudio-1.1.0 / Patch Fix 3**, pasta `1BFcv-Lxy91KXX1QkEc4e8vVYg8rvHI5Y`, EXE `1cAV9wYWdR9OkRMy3utMZBEgL3mqLndsX`. Somente patch, guia e hashes; conferidos pelo conector e SHA-256 da pasta sincronizada. Evidência `maintenance/drive-1.1.0-fix3-verification.json`. Fixes anteriores preservados; nenhuma publicação GitHub.

### Patch Fix 2 — 31/10/2026

- Mantém **1.1.0**, entrega somente delta para **Fix 1** de hash `48665C9A4AD3BC491AE4630FAB6197B473EF50A6F72D71154C2DAAB0E37C98A7`. `output/1.1.0-fix2` e `releases/1.1.0-fix2`; preserve bases anteriores. Não instalar automaticamente nem publicar no GitHub.
- Guia aprovado de sete telas integrado: menor que a janela, backdrop desfocado, Configurações → Guia rápido, preferência global `quick-guide.json` separada do backup. Mostrar uma vez por execução quando o Deck ficar visível; nunca abrir uma inicialização silenciosa. Sem tela “Prévia encerrada”. Arte aprovada em `docs/guia-rapido/v1`; gerador de assets `scripts/prepare-guide-assets.mjs`.
- **Pastas** permite múltiplas instâncias, pasta inicial persistida em `Widget.source`, navegação local com voltar/subir/início/atualizar/filtro e abertura pelas regras existentes do Windows. I/O fora da thread de UI, até quatro operações e timeout, lista limitada a 1.000 itens. Não oferece exclusão/movimentação nem altera arquivos. Teste final nativo em `native-fix110-2-1793498523466`.
- Jogos: FPS principal, LAT secundária, status/seleção/iniciar/parar nos três pontos, máximo e inicial 4 × 5; layouts maiores reduzidos no próprio lugar sem mover vizinhos. Texto dos espaços livres “Adicionar botão ou arrastar atalho”. Coletor e significado de LAT inalterados.
- Esquema **14**, backup exato `config.v13.backup.json`. Corrigido importador que recusava backups acima de 10; agora aceita até 14. Não fazer downgrade manual sobre configuração migrada.
- Validação: 46 testes frontend, 56 Rust (um ignorado que altera LEDs), 12 cenários UI distintos, nativo de pastas/guia/bandeja/backup, patch e reinício isolados. Touch físico/jogos reais permanecem não retestados. `docs/VALIDATION-1.1.0-FIX2.md` e `docs/PATCH-FIX-2-1.1.0.md` detalham evidências.
- `scripts/build-patch-1.1.0-fix2.ps1` usa release `--no-bundle`, marca NSS e mantém desinstalador Fix 1 byte a byte; não há mudança de recursos. Patch SHA-256 `033CAA1DB0E6276BFEB35949583D6DAE8835ECD564DA00B973F08483613B8594`, 3.699.864 bytes. Candidata `43A3CB63831E6443109823073AB7E1D9E832E9F0D2F94CE2DBDFAEC33F9C6F86`.
- Entregue no Drive em **Patch Fix 2**, `1uXR1Yr1_-2rZ1eDvujXY86do2OKf9_4-`, dentro de Oficial - DeckStudio-1.1.0. Apenas patch, guia e hashes, listados pelo conector e conferidos por SHA-256 na pasta sincronizada. Evidência: `maintenance/drive-1.1.0-fix2-verification.json`. Pacotes anteriores preservados; nenhuma publicação GitHub.

### Patch Fix 1 — 31/10/2026

- Mantém **1.1.0**, entrega somente delta para a original `BE1F54397500C15CB365D58B331E02D6405C87031ACBDC3886C30DB6731CFCAB`. Pacote em `output/1.1.0-fix1`, base em `releases/1.1.0-fix1`. Preserve as bases antigas. Não instalar automaticamente nem publicar no GitHub.
- Corrige aparência individual de `spacer` e camada do menu de perfis; reordenação por subir/descer; lateral recolhida com ícones de perfis e Configurações; atalho global configurável **Ctrl+Alt+D**; importação OLE de pastas/arquivos/exes/atalhos; ping; segundos quando couber; widget Jogos opcional. Win+Alt+D foi recusado pelo Windows (1409); nunca afirmar que ficou registrado.
- Esquema **13**, backup exato `config.v12.backup.json`; hotkey é preferência da máquina, preservada na importação de backup. `RegisterHotKey` pertence a thread própria; conflito mantém combinação anterior. Captura de atalho suspende temporariamente sua ação.
- Jogos usa PresentMon 2.6.0 + `DeckGameMonitor.exe` temporário elevado por sessão, sem serviço permanente. LAT é Present→GPU concluída; não equivale necessariamente ao Alt+R ou à latência total. Nunca derivar LAT de 1000/FPS. Recursos `game-monitor-2.6.0` com novo desinstalador. Sensores existentes não são alterados.
- Validado: 45 frontend, 51 Rust (um ignorado que altera LEDs), 9 cenários UI, hotkeys reais, OLE, coletor gráfico com seleção e números visíveis, patch com recusas/rollback e reinício isolado. Relatórios: `native-fix110-1793494093837`, `native-games-1793494561276`, `patch110-fix1-1793494722897`, `patch110-fix1-restart-1793494722369` em `test-results`. Jogos reais/Alt+R, GPUs AMD/Intel e touch físico ainda não confirmados.
- `build-patch-1.1.0-fix1.ps1` usa candidato extraído do NSIS e gera o desinstalador por callback de escrita em pasta de trabalho, encerrando antes das seções de instalação. O instalador completo gerado é intermediário interno, não pacote de entrega. `test-patch-1.1.0-fix1.ps1` usa somente cópias temporárias. Preserve instalação real e serviço.
- Guia: `docs/PATCH-FIX-1-1.1.0.md`. Diagnósticos anteriores ficaram históricos em `docs/FIX-1.1.0-BACKLOG.md`.
- Drive: subpasta **Patch Fix 1** dentro de **Oficial - DeckStudio-1.1.0**, ID `138Hr3MDo9i-cG5VmsdWFsB-oAkSuYs9u`. Somente patch, guia e hashes. Patch SHA-256 `75635518E1F049C6C585A0F4167C807E4AEBA006ACE661E190FC98E467B65396`, 1.774.882 bytes. Arquivos anteriores preservados; nenhuma publicação GitHub nesta entrega.

### Publicação original

- Base verificada: 1.0.2 Patch Atual. Entrega nova **1.1.0**, instalador completo e patch delta compatível com a original, Fixes 1–6 e Patch Atual da 1.0.2. Preserve as oito bases antigas e a candidata nova. Não instalar automaticamente nem publicar no GitHub sem nova solicitação; a autorização anterior cobriu somente o Patch Atual 1.0.2.
- Painel lateral recolhido libera área efetivamente utilizável: canvas passa de 24 para pelo menos 30 colunas, com limite persistível de 48. Interface aceita até 120 botões por página. Teste preencheu a área antiga e adicionou o 13º botão nas colunas novas. Abrir o menu sobreposto não altera o canvas; WebView nativa é ocultada enquanto houver sobreposição.
- Widget `spacer`, nome **Espaço reservado**, é recurso normal, sem rótulo experimental. Permite múltiplas instâncias, bloqueia ocupação/troca por vizinhos e mantém posição no ajuste automático. Não integrar avatar, ChatGPT ou API. Posicionamento físico do robozinho ainda depende do teste manual do usuário.
- Lingueta nativa `return-tab` restaura a janela oculta; seu IPC permite somente `restore_deck`. `docking.rs` preserva geometria/estado e trata restauração durante a transição. `dock_animation.rs` anima uma captura temporária, nunca redimensiona a janela real. Configuração permite desativar e respeita movimento reduzido; captura indisponível usa troca imediata. Fechar a lingueta restaura o Deck, evitando deixar o aplicativo inacessível.
- Esquema 12: `sidebarCollapsed` e `collapseAnimation` globais, defaults false/true. Migração mantém backup exato `config.v11.backup.json`; não aplicar downgrade de executável sobre configuração nova editada. Limite de widgets por página é 24.
- 45 testes frontend e 45 Rust aprovados (um teste que altera iluminação foi ignorado), build aprovado, 19 cenários distintos de UI, ciclos nativos com/sem animação, tela cheia, toque emulado, geometria, persistência e isolamento de IPC conferidos. Teste físico de touch, avatar e troca física de monitor não realizado. Evidências em `docs/VALIDATION-1.1.0.md`.
- Instalador e atualização assinada validados em `test-results/official110-1793474948818/report.json`; candidata instalada SHA-256 `BE1F54397500C15CB365D58B331E02D6405C87031ACBDC3886C30DB6731CFCAB`. Patch de 7.458.198 bytes, SHA-256 `A39DA43D6EDD8393631AE948103B8F6A2E2BD3C703D7A1BDE34A02549A744936`, validado nas oito bases em `test-results/patch110-1793475168967/report.json`. Instalação real preservada; serviço de sensores não reinstalado nem reiniciado.
- Pacotes em `output/1.1.0`; base instalada em `releases/1.1.0`. Preparação: `scripts/prepare-release-110.mjs`. Para teste nativo isolado, compilar com `npm run tauri -- build --debug --no-bundle`; `cargo build` simples pode usar URL de desenvolvimento. O probe do atualizador exige o manifesto Common Controls v6 de `scripts/build-updater-probe.ps1`.
- Drive: **Oficial - DeckStudio-1.1.0**, pasta `1zeKf9-w5B4Vm3WLc3tiwL1Z4OMF1_SzX`, 11 arquivos lidos pelo conector e conferidos por SHA-256 na pasta sincronizada. Evidência `maintenance/drive-1.1.0-verification.json`. `latest.json` é somente material de publicação futura; 1.1.0 ainda não está no canal GitHub de atualizações.

## Patch Atual 1.0.2 — 31/10/2026

- Usuário escolheu manter **1.0.2**, substituir o pacote atual no Drive e publicar no GitHub. Esta autorização substitui as restrições de publicação dos registros históricos abaixo, somente para esta entrega. Não instalar automaticamente no PC do usuário.
- Pacote cumulativo em `output/1.0.2-atual/DeckStudio-1.0.2-Patch-Atual-x64.exe`, 7.327.741 bytes, SHA-256 `B3A9B69BD05DBE698C9894AD6A902F42095EA8F3FDA731F7AD673235CE1C59E2`. Base em `releases/1.0.2-atual/BASE.json`, candidata `5C46626277E451D30E6C9F00D2E70E2BF480051462EEB98D17D63A610DE5A367`. Aceita original e Fixes 1–6. Preserve as oito bases locais para futuros deltas.
- Os fundos novos já eram gradientes CSS no Fix 6. Agora têm transições mais definidas, desfoque perceptível e intensidade aplicada às cores sobre base estável. Escolher modelo/CSS remove da prévia uma imagem que o cobrisse; Cancelar restaura. CSS personalizado pode usar as três variáveis de cor, inclusive quando iniciado no modelo clássico. Sem imagens raster novas e sem alterar o material dos quadros.
- 11 cenários de interface aprovados e cenário CSS repetido após o último ajuste. Compilação Windows aprovada; patch final testado nas sete bases, backups/recusas conferidos e serviço preservado. Não repetir testes sobre a instalação real. Evidências: `test-results/patch-atual-ui`, `test-results/patch-atual-css-final`, `test-results/patch102-atual-1793459256792/report.json`.
- Drive: a pasta anterior Fix 6 foi renomeada para **Patch Atual**, ID `1u1HSND3RdINZa9pDuCwP_OUGnYJHm-_i`. Os três arquivos foram substituídos mantendo IDs. Hashes locais e download do executável da nuvem conferidos. O Drive Desktop manteve inicialmente o EXE antigo em cache mesmo após renomear; o arquivo exato foi atualizado e verificado novamente. Evidência: `maintenance/drive-1.0.2-atual-verification.json`.
- GitHub: release pública `v1.0.2`, ID `430010473`, com patch, guia e hashes. README atualizado pelo commit público `8c92445429020aebdcba458493aa825a448df901`. Repositório continua apenas de distribuição, sem envio do Git local. Downloads anônimos e hashes conferidos; `v1.0.1` continua Latest com seu feed intacto. O Patch Atual é **manual e exige 1.0.2 instalada**; não afirmar que a busca de atualizações distingue revisões de mesmo número.
- Referências: `docs/PATCH-ATUAL-1.0.2.md`, `docs/PUBLICACAO-PATCH-ATUAL-1.0.2.md`, `scripts/verify-patch-atual-102.mjs` e `maintenance/github-patch-atual-1.0.2-verification.json`.

## Patch Fix 6 sobre 1.0.2 — 31/10/2026

- Somente patch cumulativo, versão **1.0.2**, para original e Fixes 1–5. Pacote em `output/1.0.2-fix6`, base e hashes em `releases/1.0.2-fix6/BASE.json`. Preserve as sete bases. Candidata SHA-256 `C97D0ED6F6B958B8394F9659D63AF4D0BC5EB73751DCB82277D17AE0A2F4ACD7`; patch `6E87DFB71C30CC9448D214DEBF191CC2C5A9CAEE55716CE50C7B63F38003E238`.
- Controles rápidos: ícones centralizados maiores, texto abaixo quando cabe; estados ativos áudio verde, microfone vermelho, Bluetooth azul, desligados/mutados cinza. Iluminação mantém o ícone de lâmpada em 3 × 3.
- Fundo: modelos clássico, aurora, flow e halo; sete paletas existentes preservadas, cores secundária e de luz opcionais. `BackgroundSettings.tsx` concentra as opções. `backgrounds.ts` interpreta somente propriedades de fundo em um elemento isolado; nunca inserir CSS do usuário como stylesheet global. CSS personalizado não busca recursos externos. Modelo/cores/CSS pertencem à aparência do perfil, com defaults compatíveis no Rust, esquema 11. Restaurar tema também limpa esses campos.
- Transparência dos quadros confirmada por teste de pixels e persistência; usuário confirmou que o fundo neutro dificultava perceber. Não houve alteração do material geral nesta entrega.
- Patch usa `patch-process-helper.cs` para fechar somente a instalação-alvo via Restart Manager, sem força e sem registrar serviços. Reabre somente se estava aberto, inclusive na bandeja. Edições anteriores sem protocolo `DeckStudio.UpdateGuard.v1` precisam de confirmação interativa; modo silencioso as recusa se abertas. Fix 6 informa rascunhos/dialog/organização pendentes e recusa encerramento até concluir/cancelar. Backups e rollback preservados.
- Ver `docs/PATCH-FIX-6-1.0.2.md`: 19 cenários distintos de UI, 44 testes nativos e 4 testes de perfis aprovados; WebView2 com perfis isolados, reinício da prévia na bandeja e pacote final nas seis bases conferidos. `scripts/native-patch-restart.mjs` usa binários **debug**, delta de teste e `/D=` sem aspas com `windowsVerbatimArguments`; nunca lançar release com `DECK_STUDIO_TEST_DATA_DIR`, pois release ignora esse ambiente.
- Instalação real preservada. Serviço de sensores não reinstalado nem reiniciado. Não publicar no GitHub nem instalar automaticamente.
- Entrega verificada no Drive em `Oficial - DeckStudio-1.0.2/Patch Fix 6`, pasta `1u1HSND3RdINZa9pDuCwP_OUGnYJHm-_i`: somente patch, guia e hashes. Leitura pelo conector e SHA-256 dos três arquivos conferidos; evidência em `maintenance/drive-1.0.2-fix6-verification.json`.

## Histórico: correção de diálogos incorporada ao Fix 6 — 31/10/2026

- Usuário relatou fechamento intermitente somente de Adicionar botão ao renomear um atalho de pasta. Digitação normal não reproduziu; arrastar a seleção do nome para fora da janela reproduziu a perda do rascunho. Não afirmar que esse foi necessariamente o gesto feito pelo usuário.
- `Dialog.tsx` agora exige início e fim do clique no fundo externo para fechar. Arrastes iniciados dentro, cliques internos e arrastes do fundo para dentro não fecham. Esc, botão X e clique intencional fora continuam funcionando. Proteção compartilhada pelas janelas de diálogo.
- `tests/dialog-interactions.spec.ts`: falha confirmada antes da correção em `test-results/dialog-investigation-b`; após corrigir, 3 cenários novos mais o teste de personalização passaram em `test-results/dialog-correction`.
- Correção incorporada no Patch Fix 6. O Patch Fix 5 e suas bases permanecem intactos.

## Patch Fix 5 sobre 1.0.2 — 31/10/2026

- Somente patch cumulativo, mantendo **1.0.2**, para a base original e Fixes 1–4. Pacote em `output/1.0.2-fix5`, base e hashes em `releases/1.0.2-fix5/BASE.json`. Preserve as seis bases necessárias aos próximos patches.
- Iluminação começa em 6 × 7, máximo 6 × 7, mínimo 3 × 3; controles aparecem progressivamente e o botão de energia fica à esquerda nos formatos compactos. Controles rápidos têm máximo 9 × 4, preservando o modelo inicial 9 × 3 e seus dois espaços livres. Limites aplicam-se a bordas, teclado, ajuste automático e layouts salvos; quadros maiores são reduzidos sem mover vizinhos.
- `Select.tsx` substitui os seletores nativos por listas arredondadas com portal dentro do widget ou diálogo, respeitando a escala do canvas. Mantém o evento nativo de mudança para os formulários controlados. Testes devem selecionar as opções via `tests/select-helper.ts`; consultar o valor do botão por `data-value`.
- Rede em 4/5 células de largura e altura >= 4 mostra gráficos à direita dos valores; 3 × 3 continua sem gráficos. Música aceita 3 × 3; quadros até 4 × 4 usam capa integral, progresso e controles. Não alterar a independência entre Música e mini navegador.
- Ver `docs/PATCH-FIX-5-1.0.2.md`. Validados 45 testes de lógica e 51 cenários de UI (regressão mais reexecuções), incluindo 20 tamanhos de iluminação. Teste nativo WebView2 com SignalRGB somente de leitura em dados isolados. O serviço de sensores não é reinstalado nem reiniciado; a instalação real deve permanecer preservada.
- Não publicar no GitHub nem instalar automaticamente. Entregar no Drive apenas patch, guia e hashes, no padrão das pastas anteriores.
- Entrega verificada em `Oficial - DeckStudio-1.0.2/Patch Fix 5`, pasta `1R8aQEZ-SX9pgHUOHWnEKyA6z00rkPR3f`. Os três arquivos foram lidos pelo conector e conferidos por SHA-256 no Drive. Evidência: `maintenance/drive-1.0.2-fix5-verification.json`. Relatórios de execução: `test-results/native-fix5-1793452409256/report.json` e `test-results/patch102-fix5-1793452845416/report.json`.

## Patch Fix 4 sobre 1.0.2 — 31/10/2026

- Adiciona o widget opcional Iluminação / SignalRGB Pro. Mantém **1.0.2**, somente patch cumulativo para original e Fixes 1–3. Pacote em `output/1.0.2-fix4`, base e hashes em `releases/1.0.2-fix4/BASE.json`. Preserve todas as cinco bases para futuros patches.
- O widget usa REST local em 16038 para estado, energia, brilho e efeitos; cores usam exclusivamente a ferramenta nativa `effect_setproperties` em `127.0.0.1:16037/mcp`. Validado com SignalRGB 2.5.84 Pro. O protocolo `signalrgb://` ignorou parâmetros nesta instalação e não é usado. Não modificar arquivos do SignalRGB nem expor comandos MCP arbitrários ao frontend.
- Cores no Visor mantêm o efeito e os demais parâmetros; desativam cores aleatórias. Selecionar uma cor não troca para Cor fixa. Controles arredondados, amostras maiores e vivas; tamanho inicial 7 × 7, compacto até 3 × 3, demais opções nos três pontos. Não adicionar o widget automaticamente aos perfis existentes.
- 44 testes frontend, 43 nativos, integração real de iluminação, testes de interface e teste nativo WebView2 aprovados. Patch aplicado às quatro bases isoladas, hashes/backup e recusas conferidos. O serviço de sensores não foi reinstalado nem reiniciado. Instalação real preservada.
- Ver `docs/PATCH-FIX-4-1.0.2.md`. Não publicar no GitHub sem solicitação do usuário. Teste físico visual dos LEDs continua a cargo do usuário; confirmação automatizada feita pela API local.
- Copiado ao Drive em `Oficial - DeckStudio-1.0.2/Patch Fix 4`, pasta `1rlrgPyU_F_10bjhmAopqmj5LWupsrN1T`: somente patch, guia e hashes. Leitura do conector e SHA-256 dos três arquivos conferidos. Evidência em `maintenance/drive-1.0.2-fix4-verification.json`.

## Patch Fix 3 sobre 1.0.2 — 30/10/2026

- Somente patch cumulativo sobre 1.0.2 original/Fix 1/Fix 2, mantendo a versão **1.0.2**. Pacote em `output/1.0.2-fix3`; base em `releases/1.0.2-fix3`. Preservar as quatro bases e distinguir pelos hashes em futuras atualizações.
- Arraste de widgets usa `fitWidgetDrop`: prévia do tamanho permitido sob o ponteiro, com mínimos por conteúdo e sem rearranjar vizinhos. Soltar grava tamanho/posição juntos no rascunho; Esc, desfazer e concluir conferidos. Atalhos continuam fixos.
- Leitor agora usa serviço `DeckStudioSensors`, protocolo local somente de leitura `DeckStudioSensors.ReadOnly.v1`. Instalação opcional com UAC uma vez, em Program Files, proprietário Administradores, usuários sem escrita e pipe com acesso de rede negado. Nunca registrar serviço elevado executando código em AppData ou outra pasta gravável por usuário comum.
- Serviço auxiliar 1.0.1 já instalado e validado neste PC; configuração automática, reinício/desinstalação/reinstalação e clientes sem elevação testados. A instalação real do Deck permaneceu intacta. `test-sensor-service-admin.ps1` recusa serviço preexistente; não o altere para contornar essa proteção em testes futuros.
- Recursos do aplicativo agora em `sensors-1.0.1`; o patch preserva `sensors-1.0.0`. `prepare-sensors.ps1` compila leitor e instalador auxiliar; execute antes de compilar o Deck. O serviço tem remoção independente em Aplicativos instalados do Windows. Novos patches comuns não precisam reinstalar o serviço; evolução do protocolo/serviço precisa preservar essa compatibilidade.
- Veja `docs/PATCH-FIX-3-1.0.2.md`. Testes nativos, CPU real em duas aberturas, UI de arraste e deltas das três bases aprovados. Reinício completo do PC, toque e sensores AMD físicos não foram testados neste fix.
- Copiado ao Drive em `Oficial - DeckStudio-1.0.2/Patch Fix 3`, pasta `1IxdBR3Lgh5PBACCbHS2cAGGJAGDVnsvc`: somente patch, guia e hashes, os três conferidos por SHA-256 e leitura do conector. Evidência em `maintenance/drive-1.0.2-fix3-verification.json`. Não publicar no GitHub sem solicitação do usuário.

## Histórico: Patch Fix 2 sobre 1.0.2 — 30/10/2026

- Entrega somente por patch cumulativo, mantendo **1.0.2**, para a base original e a base Fix 1. Pacote em `output/1.0.2-fix2`; base em `releases/1.0.2-fix2`. Preserve as três bases e diferencie por SHA-256 nas futuras atualizações.
- A restauração dos controles do navegador usa agora uma aba HTML centralizada em uma moldura de 28 px, fora dos limites da WebView filha. Substitui o botão flutuante do Fix 1. A WebView local de saída é usada somente para vídeo em tela cheia.
- Rodapé transparente aplicado ao componente compartilhado de diálogos. Ícones selecionáveis ao criar, editar e duplicar perfis, sem mudança no esquema de dados.
- Veja `docs/PATCH-FIX-2-1.0.2.md`, `scripts/build-patch-1.0.2-fix2.ps1` e `scripts/test-patch-1.0.2-fix2.ps1`. Testes nativos e deltas sobre ambas as bases aprovados; instalação real preservada. Não publicar no GitHub sem instrução do usuário.
- Copiado ao Drive em `Oficial - DeckStudio-1.0.2/Patch Fix 2`, pasta `1mNfaoO3MI3iHUwTnvgiUzebUji9bxapy`: somente patch, guia e hashes. Os três arquivos foram conferidos por SHA-256 e leitura do conector; evidência em `maintenance/drive-1.0.2-fix2-verification.json`.

## Histórico: Patch Fix 1 sobre 1.0.2 — 30/10/2026

- A pedido explícito do usuário, entregar **somente patch**, sem novo instalador completo e sem mudar a versão 1.0.2. Corrige o espaço reservado ao recolher o navegador e o menu cortado nas bordas.
- Pacote em `output/1.0.2-fix1`; base corrigida em `releases/1.0.2-fix1`. A base original `releases/1.0.2` e os pacotes anteriores permanecem intactos. Futuras atualizações precisam aceitar/distinguir as bases original e Fix 1 por hash, pois ambas têm versão 1.0.2.
- Ver `docs/PATCH-FIX-1.0.2.md`, scripts `build-patch-1.0.2-fix1.ps1` e `test-patch-1.0.2-fix1.ps1`. A instalação real não foi atualizada. Não publicar no GitHub sem instrução do usuário.
- No Fix 1, o botão restaurar controles reutilizava a WebView local do botão sair de vídeo. O Fix 2 substitui essa abordagem pela aba fora do conteúdo. Não sobrepor apenas HTML ao conteúdo nativo: ele ficaria oculto pela janela filha.
- Copiado ao Drive em `Oficial - DeckStudio-1.0.2/Patch Fix 1`, pasta `1QsK6jEU4XMdeL-xZqXI8keCjB-LZ5I7w`: somente o patch, guia e hashes. Os três arquivos foram conferidos por SHA-256; evidência em `maintenance/drive-1.0.2-fix1-verification.json`.

## Candidata local 1.0.2 — 30/10/2026

- Implementa os nove pontos do backlog do usuário. Código e manifestos em 1.0.2; configuração no esquema 11, com backup exato do esquema 10.
- Aparência agora pode pertencer a cada perfil. A duplicação remapeia todos os identificadores; restaurar tema só afeta o visual padrão do perfil ativo, preservando conteúdo, posições e personalizações individuais.
- O recorte do mini navegador é nativo, na janela filha Wry. Todas as WebViews usam `browser::WEBVIEW_ARGUMENTS` idênticos para não registrar mídia global e para manter compatibilidade com diretórios compartilhados de WebView2.
- Pacotes em `output/1.0.2`, base instalada de teste em `releases/1.0.2`. Instalador e patch da 1.0.1 foram validados em cópias isoladas; a instalação real não foi atualizada.
- Preparação: `scripts/prepare-release-102.mjs`. Evidências: `docs/VALIDATION-1.0.2.md`. Revisão com YouTube/player habituais, Spotify instalado e outras escalas físicas de monitor continua pendente.
- **Copiada ao Drive a pedido do usuário em 30/10/2026:** `G:\Meu Drive\PROGRAMAS\Deck Studio\Oficial - DeckStudio-1.0.2`, pasta `1MFS4KJ-Aj3Dih5hcCbOI33OfOkmB-V9d`, com 11 arquivos conferidos por SHA-256 e leitura do conector. Evidência: `maintenance/drive-1.0.2-verification.json`. O guia da raiz diferencia a candidata 1.0.2 da versão pública 1.0.1. **Ainda não publicada no GitHub.** Preservar os pacotes publicados anteriores enquanto a candidata é revisada.

## Publicação GitHub concluída — 30/10/2026

- `https://github.com/fagnerlemes/DeckStudio` é o repositório público de **distribuição**, com README, capturas e Releases. Não enviar para ele o código proprietário, o histórico Git local, dados pessoais ou chaves privadas.
- As novas versões 1.0.0 e 1.0.1 estão publicadas; 1.0.1 é a Latest estável. O canal `releases/latest/download/latest.json` foi conferido anonimamente e o atualizador apresentado como 1.0.0 baixou a 1.0.1 e validou sua assinatura, sem instalar na máquina do usuário.
- A consulta de atualizações é manual em Configurações → Atualizações → Verificar atualizações. Não afirmar que existe consulta automática na abertura.
- Evidências e continuidade: `docs/PUBLICACAO-GITHUB.md`. Este estado substitui as pendências de publicação mencionadas nos registros históricos abaixo; os pacotes originais continuam intactos.

## Correção 1.0.1 — 30/10/2026

- A versão atual corrige o bloqueio na confirmação de sensores, acrescenta testes de seleção AMD e define a abertura em 1600 × 900 em Full HD/100%, adaptada à área de trabalho. Geometria manual fica em `window-state.json`, fora do backup exportável do painel.
- O painel inicial novo reserva exatamente dois espaços 3 × 3; não rearranjar configurações existentes na atualização.
- Entrega em `output/1.0.1`, base instalada em `releases/1.0.1` e Drive `G:\Meu Drive\PROGRAMAS\Deck Studio\Oficial - DeckStudio-1.0.1`. Preservar a nova 1.0.0 anterior e as bases históricas úteis.
- Instalador completo e patch verdadeiro da **nova** 1.0.0 de 30/10/2026. O hash da base correta está em `scripts/build-patch-1.0.1.ps1`; a edição legada de mesmo número deve ser recusada.
- Validação: `docs/VALIDATION-1.0.1.md`. Preparação: `scripts/prepare-release-101.mjs`. O teste do instalador usa a versão do manifesto e aceita `-BaseVersion`; os scripts da 1.0.0 legada continuam históricos.
- O leitor/sensores não mudou de versão nem de arquivos: o recurso `sensors-1.0.0` permanece intencionalmente. A confirmação de instalação é assíncrona; não reintroduzir `blocking_show` na thread principal.
- AMD físico e o computador Intel/NVIDIA que relatou a falha ainda precisam de validação do usuário. O canal GitHub foi publicado e validado conforme o registro acima.

## Organização atual do Drive — 30/10/2026

- A pedido do usuário, a nova distribuição segue o padrão observado na versão oficial do DownloadPilot: `G:\Meu Drive\PROGRAMAS\Deck Studio\Oficial - DeckStudio-1.0.0`. Esse caminho substitui `G:\Meu Drive\PROGRAMAS\Deck Studio\1.0.0` nas próximas operações sobre esta entrega.
- A raiz do Deck Studio no Drive contém `LEIA-ME.txt` com indicação da versão atual. A pasta oficial reúne instalador, guia de instalação, notas, validação, arquivos do atualizador, licenças e hashes. `SHA256SUMS.txt` confere todos os demais arquivos; `SHA256.json` conserva o manifesto do pacote original.
- A pasta `1.0.0-legado-20261029` permanece preservada integralmente. Não confundir as duas edições que usam o mesmo número. Fontes, dados pessoais e chave de assinatura continuam locais.
- Evidência da organização e dos hashes: `maintenance/drive-organization-20261030.json`. A organização no Drive não significa que a publicação no GitHub foi concluída.

## Lançamento em preparação — decisão de 30/10/2026

Estado ao fim da preparação local: manifestos e binários em 1.0.0, atualizador implementado, instalador final testado em diretório isolado. Ver `docs/RELEASE-OFFICIAL-1.0.0.md` e `docs/VALIDATION-OFFICIAL-1.0.0.md`. A publicação remota ainda depende de acesso; não afirmar que o canal GitHub foi publicado ou validado.

- A chave privada persistente do atualizador fica em `maintenance/private/signing/deck-studio.key`, ignorada pelo Git. Nunca imprimir, publicar, incluir na distribuição nem regenerar essa chave para uma atualização comum. `tauri.conf.json` contém somente a chave pública.
- `scripts/prepare-official-100.mjs` prepara o pacote genérico; `scripts/install-personal-100.ps1` é o procedimento local, iniciado pelo usuário, para instalar e restaurar o painel da prévia. Não executar esse último como teste da instalação real.
- Artefatos antigos de mesmo número estão em `output/1.0.0-legado-20261029`, `releases/1.0.0-legado-20261029` e na pasta homônima do Drive. Os antigos scripts `test-release-1.0.0.ps1`, `build-patch-1.0.0.ps1` e `clean-obsolete-1.0.0.ps1` pertencem à edição anterior: não executá-los sobre a nova distribuição.

- O usuário definiu o produto atual, desenvolvido sob o identificador de prévia `1.1.0-alpha.4.2`, como a nova **1.0.0 oficial**. Manter todas as funcionalidades e o visual atuais; a mudança de número não é retorno ao código da antiga 1.0.0.
- Para este lançamento, entregar **somente instalador completo `.exe`, sem patch**. O usuário instalará do zero. Esta decisão substitui a exigência anterior dos dois pacotes para esta entrega.
- Preservar os dados atuais do usuário na prévia `maintenance/preview-1.1/data` e seus dados de navegador. Antes da instalação final, com a prévia fechada, criar e conferir backup local completo; validar restauração do painel na candidata e transferência local dos dados do navegador. Não presumir que instalar no AppData recuperará automaticamente os dados separados da prévia.
- Dados pessoais, imagens, atalhos, configurações e sessões do usuário ficam em backup local separado, fora do Git, do instalador genérico e dos artefatos públicos do GitHub. Não sobrescrever os dados atuais com o modelo inicial ou com o painel da instalação antiga.
- Implementar e validar o atualizador via GitHub Releases no fechamento, antes de gerar a nova 1.0.0. As etapas 5 e 6 permanecem reunidas, com os testes reais do Spotify adiados conforme o plano.
- Há artefatos de uma 1.0.0 anterior. Antes de gerar os novos, separar e identificar a distribuição anterior como histórica, mantendo hashes e evidências; não sobrescrever silenciosamente `output/1.0.0`, `releases/1.0.0` nem sua cópia no Drive. Revisar os scripts antigos antes de reutilizá-los. Preservar as duas distribuições mais recentes e as bases úteis.
- A renumeração dos manifestos, executáveis e textos visíveis será feita em conjunto na preparação da candidata. Até lá, a prévia e os relatórios históricos conservam seus identificadores, sem serem apresentados como lançamento concluído.

## Histórico da política de pacotes (26/10/2026)

As regras abaixo documentam a política anterior. Para o lançamento em preparação, prevalece a decisão de 30/10/2026 acima, com instalação completa e sem patch.

Por solicitação do usuário em 26/10/2026, toda próxima versão deve incluir **os dois pacotes**:

- **Instalador completo `.exe`**, para uma instalação nova.
- **Patch de atualização `.exe`**, para atualizar uma instalação existente sem exigir desinstalação manual.

O patch deve identificar a instalação e validar a versão de origem suportada antes de modificar arquivos. Indicar claramente as versões de origem e destino no nome e nas instruções. Preservar perfis, atalhos, widgets, tarefas, imagens, preferências e dados do navegador em Local AppData. Encerrar o aplicativo pela bandeja antes de substituir arquivos em uso.

Validar tanto a instalação completa quanto a aplicação do patch sobre uma cópia da versão anterior, incluindo migração e preservação dos dados. Guardar os dois pacotes em `output/<versão>/`, com instruções e hashes SHA-256. Preservar as duas versões mais recentes e suas bases para patches, conforme a política abaixo. Uma entrega futura não está completa se faltar um dos pacotes; não apresentar um instalador completo renomeado como patch.

Esta regra vale para as próximas versões após 0.3.0. Não altera retroativamente os pacotes já entregues.

## Versão oficial, distribuição e retenção (29/10/2026)

- A versão 0.5.0 foi promovida, a pedido do usuário, a **1.0.0 oficial**, sem mudança funcional. A raiz de desenvolvimento continua nesta pasta local.
- Copiar a distribuição oficial para `G:\Meu Drive\PROGRAMAS\Deck Studio\<versão>` e conferir os arquivos por SHA-256. O Drive não é uma segunda raiz de desenvolvimento.
- Manter localmente apenas as duas versões mais recentes em `output` e `releases`; neste marco, **1.0.0 e 0.5.0**. Preservar instaladores, patches, fontes, licenças, manifestos e bases necessárias a futuras atualizações.
- Builds, caches e resultados brutos antigos podem ser removidos depois da validação e da cópia verificada. Manter scripts atuais, relatórios consolidados e o pequeno histórico Git do código.
- Nunca aplicar essa limpeza a dados do usuário em AppData, à instalação ativa ou a outros projetos. Conferir caminhos absolutos e links antes de qualquer exclusão recursiva.
