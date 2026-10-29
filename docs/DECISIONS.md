# Decisões técnicas — 0.3.0

1. **Manter Tauri 2 + React + TypeScript + Rust.** Combina interface customizável com execução nativa pequena e usa o WebView2 do Windows. Electron carregaria um Chromium próprio; WPF seria uma alternativa válida exclusivamente Windows, mas não oferece ganho suficiente para abandonar a stack solicitada e a direção visual CSS.
2. **JSON com gravação atômica, não banco de dados no MVP.** O conjunto de dados é pequeno e editado por uma única instância. Um esquema versionado torna futuras migrações e backup explícitos. SQLite poderá entrar quando histórico e telemetria realmente exigirem consultas.
3. **Comandos Rust restritos, sem plugin de shell genérico no frontend.** Execução por ID persistido, enum de tipos e validação em profundidade. Argumentos de executáveis são adiados com macros/scripts para evitar um editor de comandos prematuro.
4. **NSIS por usuário.** Entrega `.exe`, atualiza os arquivos de instalação e mantém configurações em Local AppData. Nenhum serviço. A inicialização automática é opcional a partir de 0.2.0. A chave `identifier` permanece estável.
5. **Imagem incorporada e limitada.** PNG/JPG/WebP em data URL elimina dependência do caminho original. SVG enviado pelo usuário não é aceito. Imagens grandes devem ser reduzidas antes de importadas.
6. **Arrastar nativo do HTML com alternativa por teclado.** Sem biblioteca extra para uma lista ordenada. `dragDropEnabled: false` no Tauri permite os eventos HTML. Arrastar só no modo Organizar, evitando reorganização acidental ao abrir programas; a busca precisa estar limpa.
7. **Direção visual das referências do usuário.** Azul profundo, transparência, bordas luminosas discretas e ícones coloridos. `design-taste-frontend` foi consultada, respeitando sua exclusão de aplicativos; as restrições de websites não se sobrepõem às referências. `emil-design-eng` orienta foco, estados, movimento reduzido, feedback breve e consistência. Nenhum widget de desempenho ou mídia simulado.
8. **Git independente.** A pasta pai contém junctions para TelaSync. Deck Studio não modifica nem reutiliza o repositório desse aplicativo.

9. **Widgets opcionais e composição com 12 atalhos.** CPU/GPU/RAM + relógio/calendário na faixa superior; música/controles/tarefas na inferior. Em telas compactas, elementos se adaptam à altura disponível e as opções de música ficam em diálogo. Organização e composições mais densas usam fluxo com rolagem.
10. **APIs Windows, sem comandos livres.** GetSystemTimes, GlobalMemoryStatusEx, PDH GPU Engine, Core Audio, Windows.Devices.Radios e GSMTC. A GPU mostra o motor mais ocupado e pode ficar indisponível conforme o driver. Desligamento exige confirmação nativa e usa somente o executável do diretório de sistema com argumentos fixos.
11. **Música com compatibilidade explícita.** Neste YouTube Music, GSMTC informa metadados, mas o transporte nativo pode aceitar comandos sem executá-los. Três teclas multimídia fixas resolveram próxima/pausa/retomada no teste real. Novos widgets usam esse modo, que exige a sessão selecionada como ativa. A conexão com o broker é renovada para evitar metadados antigos. Confirmação de sucesso verifica a mudança do player; não há repetição automática que possa pular duas faixas.
12. **Tray e autostart restritos ao usuário.** A preferência de fechar é reversível. `auto-launch` é configurado explicitamente para HKCU, com caminho entre aspas e argumento fixo `--autostart`. Usar a biblioteca diretamente evita aceitar uma montagem de comando sem aspas em caminhos com espaços. Atualizações mantêm os dados; esquema v1 recebe backup antes de migrar.

13. **WebView2 filha, não iframe.** Permite navegar sites que bloqueiam incorporação. O perfil remoto fica separado da interface, sem capacidades IPC. Tauri 2.12.5 fica fixado por usar a API multiwebview ainda marcada `unstable`; atualizações devem repetir a integração nativa. Nenhuma dependência de navegador adicional foi introduzida.
14. **Vídeo 16:9 e atalhos 1:1.** O navegador ocupa parte da faixa central, ao lado dos 12 atalhos. Música, controles e tarefas continuam juntos na faixa inferior. A geometria preserva proporções, em vez de esticar todos os cards. O calendário usa apenas as semanas necessárias e tem limite de altura e células mínimas, inclusive em meses de seis semanas.
15. **Barra própria e desfoque estático.** A barra nativa de outra cor foi substituída por controles Windows dentro da identidade do app. Fundo atmosférico CSS sem download de imagens, superfícies desfocadas e texto nítido. A estrutura da janela permanece nativa para monitores, arraste, minimizar, maximizar e fechamento com a preferência existente.

Fontes oficiais consultadas em 26/10/2026:

- [Pré-requisitos Tauri](https://v2.tauri.app/start/prerequisites/)
- [Instalador Windows e WebView2](https://v2.tauri.app/distribute/windows-installer/)
- [API nativa de janelas/monitores](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindow.html)
- [Automação WebView2 com Playwright](https://playwright.dev/docs/webview2)
- [Bandeja Tauri](https://v2.tauri.app/learn/system-tray/)
- [Sessões de mídia Windows](https://learn.microsoft.com/en-us/uwp/api/windows.media.control)
- [KEYBDINPUT](https://learn.microsoft.com/windows/win32/api/winuser/ns-winuser-keybdinput)
- [Controles de rádio](https://learn.microsoft.com/en-us/uwp/api/windows.devices.radios.radio)
- [WebviewBuilder / child webviews](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewBuilder.html)
- [Capacidades Tauri](https://v2.tauri.app/security/capabilities/)
- [Segurança WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/security)

16. **Fullscreen do conteúdo não altera a janela que contém o painel.** Corrigir o evento do runtime para diferenciar WindowContent de Child evita redimensionamento transitório e restauração incorreta. Não interceptar requestFullscreen nos sites nem simular fullscreen com CSS. Manter a dependência local fixada, com licenças e teste de integração Windows.
17. **Encaixe explícito e prévia.** Reduzir o player não deve mover o layout inteiro durante uma atualização. O comando Ajustar espaços, aplicado pelo usuário, recompõe faixas completas e preserva conteúdo. Arraste continua livre; espaço reservado a atalhos ainda não criados permanece disponível.
18. **Desfoque é uma preferência de aparência.** Valor validado de 0 a 60 px, salvo junto ao tema e exportado no backup. Texto e ícones não são desfocados.

## 19. Tema inicial apenas sem dados e bloqueio por página (0.4.3)

O layout solicitado é um padrão de primeira instalação, não uma migração que sobrescreve personalizações. Os ícones do subconjunto Simple Icons/CC0 são incorporados em PNG e seguem no backup; sem dependência de rede na abertura. Tipos de widget são únicos por página para novas inclusões. Duplicatas legadas continuam acessíveis, porque rejeitar toda configuração antiga perderia a possibilidade de editar/remover cópias. O navegador padrão passa a 9 × 6 sem redimensionar instâncias existentes. Ajustar espaços explicita o novo tamanho na prévia e exige a aplicação já prevista no fluxo.

## 20. Vidro aprovado e referência do novo monitor (0.4.4)

O componente CSS aprovado é a referência para atalhos e widgets, com a cor individual existente. Bordas e reflexos são decoração sem eventos de ponteiro; seu desenho não altera células nem produz reorganização automática. Manter controles de cor, intensidade e desfoque evita perder a personalização. Os arcos do fundo são CSS local estático, sem imagens adicionais ou serviços.

O usuário substituiu a referência de monitor por um anúncio UPERFECT 4K 16:9. A abertura em modo janela usa essa proporção, cabendo no monitor atual para avaliar os espaços; não trava o redimensionamento nem substitui a preferência por tela cheia. A comprovação de toque no hardware novo fica para quando estiver disponível.

## 21. Redimensionamento somente em espaço livre (0.5.0)

Widgets podem mudar de tamanho pelas bordas; atalhos permanecem 3 × 3. Meia célula é o limiar de encaixe. A colisão limita o gesto, sem rearranjar outros blocos. Mínimos por tipo protegem a legibilidade; a revisão visual elevou o mínimo de armazenamento para 4 × 4. Consultas CSS por contêiner adaptam Rede, calendário, música e controles, sem inferir a forma apenas pela largura da janela.

## 22. Leitor integrado independente do TURZX

Windows não oferece uma temperatura de CPU universal e confiável pela mesma API de uso de CPU. Integrar LibreHardwareMonitorLib em um helper próprio torna o recurso transportável para outros PCs suportados. PawnIO é instalado explicitamente, uma vez por computador, quando necessário. Elevar só o leitor sob pedido evita executar toda a interface ou o navegador com privilégios. Não se cria serviço permanente do Deck. GPU NVIDIA tenta primeiro NVML, sem exigir PawnIO para essa rota. Falta de suporte resulta em leitura indisponível, nunca estimativa. Fontes: [Libre Hardware Monitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor), [PawnIO](https://github.com/namazso/PawnIO), [NVML](https://developer.nvidia.com/management-library-nvml).

## 23. Não deixar o vídeo tomar o comando da música

Teclas multimídia globais seguem a sessão ativa do Windows, que pode ser a WebView do vídeo. A PWA instalada neste computador também aceita SMTC sem efetivar alguns comandos. A rota direcionada usa identidade exata da janela e UI Automation, só no YouTube Music reconhecido, confirmando o resultado. Não se intercepta teclado global nem se desativa a mídia dos sites. A dependência dos controles acessíveis PT/EN fica documentada; outras versões/idiomas exigem validação.
