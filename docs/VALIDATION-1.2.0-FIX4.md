# Validação — 1.2.0 · Fix 4

## Escopo e revisão

Três solicitações posteriores ao Fix 3: importação de atalhos registrados no Windows, distribuição/compactação de Tela e inicialização e identificação das duas ações de adicionar. Sem alteração de esquema, tamanho real da lingueta, hardware, jogos ou TelaSync.

Consultadas `codebase-design` e `diagnosing-bugs` para o fluxo de importação; `design-taste-frontend` (respeitando a exclusão de telas de aplicativos) e `emil-design-eng` para composição, controles e foco. Revisão proporcional ao escopo, sem reestruturar o projeto ou reintroduzir efeitos.

| Antes | Depois | Motivo |
| --- | --- | --- |
| Fechamento e lingueta abaixo da coluna já longa | Na coluna de atalho e recolhimento | Aproveitar a lateral disponível |
| Prévia de 190 px, com controles espaçados | Prévia de 150 px e controles compactos ao lado | Reduzir a área ocupada sem mudar o valor salvo |
| Dois sinais de adicionar sem rótulo na barra compacta | Grade + Widget e sinal de adicionar + Botão | Diferenciar as ações também por texto |

## Testes concluídos

- `npm run build` e build desktop: TypeScript/Vite aprovados; permanece o aviso conhecido do chunk principal acima de 500 kB.
- `npm test`: 80 testes aprovados.
- `cargo test --lib`: 90 aprovados, 10 testes específicos ignorados na execução geral. Os dois testes nativos novos foram executados separadamente.
- O teste de regressão `registered_app_shortcut_imports_without_launching` falhou inicialmente com o `ChatGPT.lnk` real: “Este atalho não informa um destino local”. Após a correção, passou com `shell:AppsFolder\\OpenAI.Codex_2p2nqsd0c76g0!App`, ícone preservado, serialização/releitura e validação do destino; bytes do atalho original intactos.
- `native_registered_calculator_launches_through_windows`: ação real aprovada. Confirmado processo CalculatorApp novo (PID 10156); encerrado somente o processo criado no teste. ChatGPT não foi iniciado pela importação.
- Testes cobrem destino ausente, rejeição de parâmetros e destinos Shell arbitrários, identidade de janela estável após mudança de caminho versionado e preservação dos atalhos tradicionais.
- Playwright: 3 cenários em 1440, 1100 e 800 px aprovados, verificando rótulos visíveis, comandos distintos, Escape/foco, isolamento das abas, contenção dos sliders, prévia local, Cancelar e Aplicar/reabrir. Quatro cenários anteriores do Fix 3 também passaram (Arquivos, armazenamento e ausência de Genie).
- Capturas `test-results/system-fix4-*.png` e `test-results/tab-fix4-*.png` revisadas. Uma regra CSS que sobrepunha `[hidden]` foi corrigida e recebeu cobertura antes do pacote final.
- Reversão real por auxiliar: `test-results/rollback120-fix4-1794006872541/report.json`, aprovada; restaurou bytes do Fix 3 e painel anterior, guardou alterações recentes, pausou sincronização e não iniciou a versão antiga.
- Importação pelo IPC real do Deck, salvamento em perfil privado, encerramento e reabertura: `test-results/native-app-shortcut-fix4-1794007220405/report.json`, aprovado. Destino e PNG mantidos após reinício, verificação de disponibilidade sem erros e atalho original inalterado. Sem iniciar o ChatGPT.
- Instalador com aplicativo aberto: `test-results/patch120-fix4-restart-1794007003327/report.json`, aprovado. Edições pendentes bloqueiam a atualização; janela oculta fecha por Restart Manager, recebe o delta e reabre; dados e par anterior preservados. A primeira tentativa não iniciou a fixture por ausência do servidor local debug; a repetição com o ambiente disponível passou.

## Implementação Windows

`imports.rs` lê o IDList quando `IShellLinkW::GetPath` não fornece caminho. `registered_apps.rs` reconhece e valida apenas identidades de AppsFolder; não aceita comandos ou destinos Shell genéricos. Consulta de disponibilidade e abertura permanecem separadas. O comando de abertura existente usa ShellExecuteExW, sem interpretador de comandos; a correspondência de janelas utiliza o identificador exato do aplicativo.

Referência primária: [Microsoft — Shell Links e IDList](https://github.com/MicrosoftDocs/win32/blob/docs/desktop-src/shell/links.md).

## Limites

O teste automatizado exercitou o importador real e a abertura Windows, mas não simulou o ponteiro físico arrastando o atalho na instalação pessoal. Toque físico e monitor portátil continuam dependentes da confirmação do usuário. AppsFolder sem um arquivo `.lnk` no arraste não faz parte deste escopo. Testes usam dados e instalações isolados.

## Pacote final

- EXE: DeckStudio-1.2.0-Patch-Fix-4-x64.exe, 1803603 bytes.
- SHA256 patch: `450FCCFA8D660D2981B124F33EAD3BE3C6AA654C1693144B369B81476F61A435`.
- SHA256 candidata: `1269855E2D53CF9428B022A5CEE881CF873C95B5A222E48409E60CBE646A97A2`.
- Quatro bases aprovadas: 1.2.0-fix3 — `test-results/patch120-fix4-1794007298810/report.json`; 1.2.0-fix2 — `test-results/patch120-fix4-1794007309346/report.json`; 1.2.0-fix1 — `test-results/patch120-fix4-1794007319301/report.json`; 1.2.0 — `test-results/patch120-fix4-1794007328355/report.json`.
- Cada base produziu os bytes exatos da candidata. Executável bloqueado, base adulterada/incompatível, reaplicação e backup preexistente recusados sem alterações. Dados, auxiliares, instalação pessoal e serviço de sensores preservados (PID 4692).
