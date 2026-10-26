# Validação — Deck Studio 0.3.0

Data: 26/10/2026. Windows x64, Node 24, Rust 1.99/MSVC, Tauri 2.12.5 e WebView2. Testes nativos usam dados e identidade de instância isolados; a instalação 0.2.0 em uso não foi substituída.

## Resultado dos testes

| Verificação | Resultado |
| --- | --- |
| TypeScript + build Vite | Aprovado |
| Vitest | 7 testes aprovados |
| Rust | 13 testes aprovados, incluindo migrações v1/v2 → v3 com backup dos bytes originais |
| Clippy com `-D warnings` / rustfmt | Aprovado |
| Playwright / Edge | 5 cenários aprovados: CRUD, perfis, páginas, responsividade, widgets, tarefas, navegador e preferências |
| Navegador nativo | 8 grupos de verificações aprovados em processo Windows real |
| Regressão nativa de widgets | 9 grupos aprovados: métricas, áudio, enumeração, bandeja, instância única, inicialização e persistência |
| Regressão das ações / monitores | 8 grupos aprovados: destinos, imagem, execução de EXE de teste, validação, monitores, tela cheia e reinício |
| Build release e NSIS x64 | Aprovado: executável 0.3.0 (3.852.800 bytes), instalador 0.3.0 (1.423.051 bytes) |

## Navegador real

`scripts/native-browser.mjs` cria um site local de teste com `X-Frame-Options: DENY`. A página abre como WebView2 filha, comprovando que o recurso não depende de iframe. Digitação, links, voltar/avançar, navegação SPA e links com `target=_blank` foram exercitados. Página inicial e última página são verificadas em três inicializações completas do processo. Desativar a restauração retorna à página inicial. Trocar de página do Deck fecha o filho antigo.

Um vídeo WebM/VP8 gerado pelo teste, sem áudio, foi decodificado e reproduzido; o teste confirma avanço do tempo e dimensões do vídeo. Isso valida o mecanismo de vídeo do widget, mas não estabelece compatibilidade com todos os serviços, autenticação ou DRM. Reprodução e login no YouTube não foram testados nesta entrega.

O site remoto tentou executar `load_config` e recebeu recusa do IPC. Um endereço `file://` enviado ao comando de navegação foi rejeitado. Leitura de métricas/monitores, minimizar, maximizar/restaurar, tela cheia e o diálogo de fechar foram testados enquanto o filho estava aberto.

No executável debug em janela 1280 × 820, a superfície mediu aproximadamente 258 × 145 pixels lógicos (razão 1,778) e os 12 botões tiveram razão 1,000. Não houve rolagem vertical no painel padrão. A barra de endereço não entra na medida 16:9.

## Composição visual

Skills consultadas: `design-taste-frontend` (respeitada a exclusão de dashboards/apps) e `emil-design-eng` (acabamento, estados e legibilidade). Capturas inspecionadas em 1280 × 800 e 2560 × 1600; testes geométricos também em 1707 × 1067, 1920 × 1080 e janela estreita de 600 pixels.

| Before | After | Motivo |
| --- | --- | --- |
| Navegador muito largo e baixo na faixa inferior | Área 16:9 ao lado dos atalhos | Priorizar vídeo e liberar a faixa inferior |
| Botões esticados horizontalmente | 12 botões 1:1 em 6 × 2, com ícones sem compressão | Preservar proporções |
| Calendário comprimido e relógio distante | Semanas reais do mês, células mínimas, altura limitada e distância curta entre os dois | Melhorar leitura em telas compactas e grandes |
| Música, controles e tarefas em abas | Três widgets visíveis juntos abaixo | Aproveitar a largura disponível |
| Pesquisa pouco destacada e barra nativa de outra cor | Pesquisa com contraste maior e barra própria integrada | Unificar a interface e tornar os controles identificáveis |
| Lateral reta | Painel lateral arredondado e superfícies desfocadas sobre fundo azul | Aproximar das referências sem borrar o conteúdo |

O teste do calendário usa agosto de 2026, que ocupa seis semanas. Verifica que a última linha fica dentro do card e que o destaque do dia permanece quadrado. O teste dos atalhos verifica proporção, ícone e nome dentro de cada botão. O navegador permanece 16:9 nas quatro dimensões de desktop testadas. Música, controles e tarefas continuam visíveis.

## Limites da validação

- O monitor UPERFECT não estava disponível; as resoluções e escalas equivalentes foram verificadas por viewport. Os monitores físicos enumerados no teste tinham 3440 × 1440, 1920 × 1080 e 600 × 1024.
- O teste de autostart usa o argumento registrado `--autostart`, sem reiniciar o Windows. A chave temporária de teste foi removida ao final.
- Bluetooth foi apenas consultado e desligamento não foi executado. Os testes de áudio escrevem os mesmos valores lidos, preservando o estado do usuário.
- O transporte do YouTube Music não foi acionado novamente; a validação física de próxima/pausa/retomada da 0.2.0 está registrada no relatório anterior.
- A prévia web exibe aviso e não carrega páginas remotas. Capturas da webview principal via CDP não incluem os pixels da webview filha; o relatório e a captura do conteúdo filho são evidências separadas.
- Testes nativos usam o build debug com isolamento; o instalador release é gerado separadamente e não foi instalado sobre a cópia em uso.

Evidências: `docs/evidence/0.3.0/`. Scripts reproduzíveis: `tests/browser.spec.ts`, `scripts/native-browser.mjs`, `scripts/native-widgets.mjs` e `scripts/native-smoke.mjs`.
