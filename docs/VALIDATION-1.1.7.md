# Validação 1.1.7 — 03/11/2026

## Regressão confirmada

O botão real do Edge tinha destino msedge.exe e appId MSEdge, sem argumentos. O bloqueio can_launch_identity confundia essa identidade com um aplicativo web que precisaria de parâmetros.

Antes da correção, native_edge_shortcut_without_arguments_opens_despite_saved_window_identity falhou com a mensagem: Este aplicativo web precisa dos parâmetros de abertura. Arraste o atalho original do Windows para criar o botão.

Após a correção, a mesma chamada pública execute abre uma fixture WPF isolada renomeada para msedge.exe e produz sua janela real sem argumentos. Não executa o Edge pessoal. A identidade é uma pista para ativação, não uma precondição de lançamento. Execução delegada a ShellExecuteExW, COM STA, SEE_MASK_NOASYNC, com destino/argumentos/diretório separados e normalização do prefixo de caminho estendido.

## Testes concluídos

- npm test: 67 testes / 14 arquivos aprovados.
- cargo test --manifest-path src-tauri/Cargo.toml --lib: 66 aprovados; 5 testes nativos/hardware ignorados no conjunto padrão.
- Filtro nativo executado separadamente: três testes de aplicativos aprovados (Win32, WPF e regressão Edge sem parâmetros), além do teste de contrato de áudio que reaplica somente as rotas já existentes. SignalRGB não executado.
- Playwright application-binding.spec.ts: dois cenários aprovados. Um botão novo salva sem identificação nem argumentos, com padrão activate, e respeita a escolha posterior toggle. Identificar uma janela mantém destino, argumentos e diretório originais após salvar/reabrir.
- Importação .lnk: teste via Shell Link real preserva argumentos com espaços e pasta de trabalho, define activate e não exige appId.
- Build TypeScript/Vite e Tauri release --no-bundle aprovados. Aviso de tamanho de chunk Vite existente, sem erro de compilação.

## Pacote

Patch: output/1.1.7/DeckStudio-1.1.7-Patch-x64.exe, 1.488.061 bytes.
SHA256: 194C73B748516BB733AA965DB2A1D75137FBEEBB6F9E0A0649BACA25E24050F8.
Candidata: 9418DAADF4CB2C5307DF876B6A754D40243FFCC21E1F52BFF565A410F0B4D044.

Scripts test-patch-1.1.7.ps1 executados para ambas as bases:
- test-results/patch117-1793758528361/report.json — 1.1.5 aprovada.
- test-results/patch117-1793758570687/report.json — 1.1.6 aprovada.

Ambas produzem exatamente a candidata; preservam desinstalador, marcadores de dados/auxiliares e par anterior. Recusam executável bloqueado, bytes adulterados, versões antigas incompatíveis, reaplicação e backup existente. A instalação real continuou com hash 34CB27F08562C28181784D51F148038307856878EE85CF4207E611C356741A2C; processos reais e serviço de sensores preservados.

Reinício: test-results/patch117-restart-1793758539699/report.json aprovado. Fixture debug com dados/WebView privados e overlay de identificação, usando o fluxo NSIS com guarda adaptada somente no script temporário à versão debug. Edição em andamento impede aplicação; o Deck isolado oculto fecha, recebe o delta e reabre visível, com config idêntica byte a byte. Não instala candidata em AppData real.

## Limites e dados pessoais

Sem confirmação física do usuário com Edge/Steam/DownloadPilot após instalar 1.1.7. Não se afirma que todo aplicativo de terceiros suporta a mesma política de instância/foco. A investigação do Edge leu somente metadados de perfis/extensões e comando dos processos; perfil Pessoal/Default preexistente, pastas de extensões presentes, pedido de login ainda sem causa determinada. Nenhuma limpeza, redefinição ou escrita nos perfis do Edge foi feita.

Não houve publicação GitHub. O teste antigo widgets.spec.ts com alocação pendente, documentado em VALIDATION-1.1.6.md, não foi reexecutado nem declarado aprovado nesta alteração.

## Investigação adicional após reinício

Usuário identificou a ação Abrir no navegador externo do widget como gatilho e depois informou que o Edge voltou ao normal, suspeitando do navegador. Não confirmou se o Edge já estava aberto no momento da falha.

- Código browser_action/external valida a URL HTTP(S) e delega apenas a URL a shell_open; nenhuma pasta de perfil ou flag de extensão é passada. WebView interno mantém browser-data separado.
- Associação HTTPS observada: MSEdgeHTM, comando msedge.exe --single-argument %1; nenhuma política UserDataDir nem variável WEBVIEW2_* de usuário/máquina encontrada.
- Após reinício, leitura restrita às variáveis de pastas do ambiente dos processos Deck e Edge mostrou as mesmas pastas normais do usuário, sem WEBVIEW2_* nos processos. Não foram lidos cookies, tokens ou senhas pessoais.
- scripts/test-edge-profile-paths.mjs criou perfil temporário, cookie fictício persistente, localStorage e extensão MV3 de teste. Três aberturas (caminho normal, prefixo estendido e normal novamente) preservaram os três marcadores: test-results/edge-profile-1793759117772/report.json.
- O teste não usa uma conta Microsoft real nem reproduz toda a associação HTTPS no perfil pessoal. Portanto não comprova a causa do relato e não sustenta afirmar que redefinição/sincronização do Edge foi corrigida. A correção comprovada do bloqueio de atalhos permanece independente.

## Entrega e verificação de segurança

Google Drive recebeu o patch (arquivo 1c1f1X5tIfwmYERo52HGhOr7UHrpxtsPe, 1.488.061 bytes), mas a tentativa de download retornou 403 cannotDownloadAbusiveFile. Não declarar o download do pacote confirmado no Drive. Windows Defender local, assinaturas 1.463.115.0 e proteção ativa, verificou somente o arquivo com MpCmdRun -Scan -ScanType 3 -DisableRemediation e retornou found no threats (código 0). Isso não determina a razão da classificação do Google nem substitui a revisão do provedor. O binário local continua com o SHA256 registrado.
