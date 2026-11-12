# Validação 1.1.6 — 03/11/2026

## Regressões reproduzidas

- `games-layout.test.ts`: antes, redimensionar Jogos para 3 × 3 retornava indefinido. Depois, redimensionamento e reabertura conservam 3 × 3; abaixo do mínimo continua recusado.
- `files-weather.spec.ts`: antes, calendário ficava oculto em 8 × 4; depois, hora >=56 px, calendário e clima aparecem sem segundos e sem overflow.
- `native_wpf_tray_restores_managed_content`: antes, janela visível no Win32 mas `Window.IsVisible`/conteúdo WPF falsos. Depois, mesma janela/PID com conteúdo visível através da ativação da própria aplicação. Nenhum nome DownloadPilot é usado na correção.

## Nexus e DownloadPilot

Nexus instalado 26.09.1287. Leitura de `HKCU\Software\WinSTEP2000\NeXuS\Docks` encontrou o item DownloadPilot apontando ao executável instalado e à sua pasta de trabalho. `NoMultipleInstances=True` e indicadores de aplicativos ativos habilitados. Nenhuma configuração do Nexus foi modificada.

O [manual oficial](https://www.winstep.net/help/Nx/nexus.htm), seções 4.3 e Behavior, documenta destino, argumentos, pasta de trabalho e associação com instâncias em execução. Isso não prova qual API interna é usada em cada clique. A barra não apareceu como janela controlável na enumeração da automação; não houve captura de uma chamada interna nem comparação de cliques automatizados no Nexus.

O código do DownloadPilot mostra que uma segunda invocação sinaliza um evento de ativação e `ShowFromTray()` chama o `Show()` gerenciado. O Deck anterior chamava `ShowWindowAsync(SW_RESTORE)` diretamente sobre HWND oculto. O teste WPF reproduziu essa divergência antes de alterar o fluxo.

## Checks

- Vitest: 67 aprovados. Build TypeScript/Vite aprovado (aviso de chunk >500 kB já existente).
- Rust: 66 aprovados, quatro testes explícitos ignorados na suíte normal. Os dois testes nativos de aplicação foram executados separadamente e aprovados; áudio e LEDs reais não foram modificados.
- Edge/Playwright: 15 cenários aprovados na execução ampla e o cenário de personalização aprovado após atualizar a expectativa antiga de sete para onze fundos. Inclui FPS 3 × 3, relógio 8 × 4, clima, arquivos, toque simulado, mini player e rede.
- Cenário legado `widgets.spec.ts: optional widgets...` permanece desatualizado: adiciona sete widgets e tenta usá-los sem alocar os itens pendentes na organização. Não foi flexibilizada a proteção de alocação para fazê-lo passar. A cobertura específica desta alteração passou; este cenário amplo não é declarado aprovado.
- Release 1.1.6 compilada. Pacote final em `test-results/patch116-1793756661309/report.json`: base correta produz SHA exato; lock, reaplicação, base alterada/incompatível e backup existente recusados; dados marcadores e auxiliar preservados. Instalação real manteve SHA da 1.1.5; serviço PID 2884 e processos preservados.
- Reinício em `test-results/patch116-restart-1793756727538/report.json`: NSIS bloqueia edição aberta, fecha o Deck de teste oculto, aplica delta, preserva dados/backup e reabre visível. Executáveis de diagnóstico e diretório de dados isolado; guarda de versão-base adaptada somente na cópia do NSIS de teste.

## Limites e entrega

Não foram realizados teste físico de toque, captura em jogo real, clique real no Nexus ou instalação sobre o Deck em uso. O teste nativo valida Win32/WPF isolados, sem prometer compatibilidade universal com todos os modelos de aplicativo.

O comando auxiliar `tauri bundle --no-sign --no-binary-patching` foi usado para restaurar o NSIS oficial ausente no cache. O instalador completo temporário resultante não é um artefato publicado nem entregue; a entrega desta versão é o patch validado.

1.1.5 original enviada ao Drive em `Oficial - DeckStudio-1.1.5` (ID `17YaomiNBPJns_LkzlS8omUA0_7saI1O9`), sete arquivos e tamanhos confirmados pelo conector após upload. SHA256 local conferido contra o manifesto original.
