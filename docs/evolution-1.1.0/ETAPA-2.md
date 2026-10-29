# Deck Studio 1.1 — segunda etapa executável

29/10/2026 · **1.1.0-alpha.2** · branch `codex/evolution-1.1.0` · evolução da prévia `09495ac`.

A versão oficial continua sendo **1.0.0**. Esta etapa é uma compilação de desenvolvimento com dados separados, destinada à avaliação do controle de aplicativos e dos adicionais pedidos pelo usuário. O [plano completo](../PLAN-1.1.0.md) ainda inclui editor ampliado, acabamento e candidata de distribuição.

## CPU e GPU: uso e temperatura no mesmo quadro

CPU e GPU mostram o percentual de utilização, o gráfico e uma linha de temperatura. Clicar na temperatura abre os detalhes da fonte e as opções de leitura já existentes. RAM permanece com suas próprias medições.

Os cartões exclusivos de temperatura saíram da lista de inclusão. Ao ler uma configuração antiga:

- Se já existe CPU/GPU, a leitura passa a esse quadro; o cartão de temperatura correspondente é removido, liberando suas células.
- Se só existe o cartão de temperatura, ele é convertido em CPU/GPU na mesma posição.
- Os demais blocos não são reorganizados. **Ajustar espaços** continua disponível para aproveitar a área liberada, com a opção de desfazer da etapa anterior.

Sensores ausentes ou amostras com mais de 15 segundos aparecem como indisponíveis. No teste nativo desta etapa houve leitura real de GPU NVIDIA; a CPU não retornou leitura. Não foi solicitada uma nova elevação nem instalado um driver durante esta validação. A integração anterior com Libre Hardware Monitor/PawnIO permanece disponível no diálogo da temperatura da CPU.

## Clique e informação de monitor

O clique ou toque em um atalho produz brilho lateral na cor do botão, que desaparece em dois segundos. A ação ocorre imediatamente. Um novo clique reinicia a animação; não há acúmulo de timers. Organizar não dispara esse brilho. A preferência de movimento reduzido usa somente uma breve mudança de opacidade; ativação por teclado conserva o foco visível sem o efeito decorativo.

O nome e a resolução do monitor configurado voltaram ao topo. Pesquisa, indicador e controles da janela foram conferidos em diferentes tamanhos, sem sobreposição.

## Controle dos aplicativos

O editor de um botão de aplicativo oferece três comportamentos:

| Modo | Resultado |
| --- | --- |
| Alternar | Abre quando fechado; restaura se minimizado; minimiza a última janela externa ativa; traz à frente nos demais casos. |
| Abrir ou trazer à frente | Abre quando fechado e ativa a janela existente, sem minimizá-la. |
| Sempre executar o arquivo .exe | Preserva o comportamento anterior de executar o destino configurado. |

Botões existentes conservam **Sempre executar**. Novos botões de aplicativos sugerem **Alternar**. Várias janelas compatíveis abrem uma seleção explícita. Janela fechada ou identidade alterada entre seleção e execução é recusada. Um processo sem janela utilizável é informado como executando em segundo plano; não se inventa uma restauração da bandeja.

Os indicadores mostram estado observado: verde para aberto, verde mais luminoso para último ativo, azul para minimizado, âmbar para segundo plano/identidade ambígua e cinza para não identificado ou indisponível. Eles não pulsam e não dependem do brilho do clique. URLs não recebem um indicador fictício apenas porque um navegador está aberto.

**Identificar por uma janela aberta** permite associar o caminho real e, quando exposto, o AppUserModelID explícito. Isso distingue aplicativos web hospedados pelo mesmo executável. Sem identidade segura, o Deck oferece seleção de janela. Se uma identidade vinculada não tem janela aberta, os modos inteligentes orientam abrir o atalho original do Windows: esta etapa não reconstrói argumentos de launchers/PWAs nem usa cookies para reconhecer sites.

## Arquitetura e limites

- `src-tauri/src/applications.rs`: catálogo de janelas e processos, comparação por caminho completo e identidade, tokens com HWND/PID/data de criação do processo e revalidação antes da ação.
- Hook de primeiro plano fora do processo preserva a última janela externa antes do foco do Deck. Não injeta DLL, simula teclas ou eleva o aplicativo.
- Um único polling por página visível, com cache curto e sem temporizador por botão. A consulta é suspensa quando o painel está oculto/minimizado ou não há botões de aplicativos na página.
- Lançamento inicial em andamento é protegido contra uma segunda abertura. Minimizar nunca encerra processos.
- Se o Windows negar foco, a janela é sinalizada na barra de tarefas e o resultado é explicado, sem tentar contornar a restrição. [SetForegroundWindow](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setforegroundwindow), [FlashWindowEx](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-flashwindowex), [SetWinEventHook](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwineventhook).
- Os comandos continuam restritos à WebView principal; páginas do mini navegador não podem controlar aplicativos do computador.

## Persistência e prévia

O esquema passa a **8**. O original de esquema 7 é preservado como `config.v7.backup.json`, independentemente do backup rotativo. A migração foi testada com bytes originais, posições de widgets, comportamento legado dos aplicativos e reabertura. A 1.0.0 não deve receber um arquivo já salvo em esquema 8; um retorno de versão exige recuperar o backup anterior.

Abra **Abrir prévia 1.1.cmd**, na raiz do projeto. O lançador usa `maintenance/preview-1.1/data` e um perfil WebView separado, reaproveitando somente os dados da prévia anterior. A instalação oficial e seu AppData não são substituídos. Não há alteração automática de autostart para a prévia.

Instalador completo, patch real 1.0.0 → 1.1.0, hashes e cópia no Drive pertencem à etapa de candidata. Os pacotes oficiais 1.0.0 e 0.5.0 permanecem preservados; alpha.2 não foi publicada como release oficial.

## Verificação

- **21 testes de modelo/layout**, **26 testes Rust** e **18 cenários de interface no Edge** passaram.
- Regressão visual: brilho e reinício sem acúmulo, movimento reduzido, teclado, modo Organizar, monitor visível, detalhes dos sensores, migração dos cartões antigos, comportamento por botão e persistência. Composições de seis/doze atalhos foram verificadas de 1280 × 720 a 3840 × 2160, incluindo 16:10.
- Compilação TypeScript/Vite e executável Windows de desenvolvimento concluídos.
- Teste nativo com processo WinForms próprio: fechado/ativo/minimizado/segundo plano, abertura repetida, escolha de múltiplas janelas, token fechado recusado, duas identidades explícitas no mesmo executável e modo legado preservado. O foco precisa ser concedido à janela de teste pelo Windows; interferência de outro aplicativo pode invalidar esse cenário.
- Relatório nativo e captura ficam em `native-stage-two.json` e `dashboard-etapa-2.png`, nesta pasta. Captura em Organizar, com o navegador intencionalmente oculto, sem valores inventados.

Os testes de identidade usam janelas próprias com AppUserModelIDs explícitos. Não certificam todos os PWAs, launchers ou aplicativos elevados de terceiros. DPI nativo de 150%/200%, toque no monitor físico e a temperatura da CPU continuam sem nova validação nesta etapa.

Para reproduzir: `npm test`, `cargo test --manifest-path src-tauri/Cargo.toml`, `npm run test:ui -- --workers=1`, `npm run tauri -- build --debug --no-bundle` e `node scripts/native-stage-two.mjs`. O último compila seu próprio pequeno aplicativo de teste com o compilador .NET Framework do Windows. Quando mostrar `READY_FOR_NATIVE_FOCUS`, ative **Deck Test One** se o Windows não conceder foco automaticamente. O script usa pasta de dados própria e encerra somente os processos que criou.
