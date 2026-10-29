# Deck Studio 1.1 — primeira etapa executável

Data: 29/10/2026. Compilação de desenvolvimento: **1.1.0-alpha.1**. Branch: `codex/evolution-1.1.0`. Base oficial: `aaf55240c2e880b42272b6ffd7539aa4b666c384`.

Esta é a primeira etapa do [plano 1.1.0](../PLAN-1.1.0.md), destinada à avaliação no aplicativo real. A versão oficial continua sendo 1.0.0. Não é a entrega final de todas as funções propostas.

## O que mudou

- Material de vidro, contraste, bordas luminosas, tipografia, lateral e fundo com faixas de luz aproximados da referência aprovada. Pesquisa centralizada e controles da janela integrados ao topo, liberando a antiga faixa de título.
- Composição inicial com CPU, GPU, RAM, relógio/calendário, seis sites, tarefas, música, controles, armazenamento, rede e navegador. O modelo inicial só é criado quando não há dados; um painel existente só muda de posição mediante **Ajustar espaços**.
- **Studio 1.1:** distribuições completas de 24 × 14 células para seis ou doze atalhos, e para seis mais um sensor de temperatura. O espaço estreito marcado na referência foi absorvido pelos widgets vizinhos. O botão de adicionar permanece no topo; não se cria um bloco decorativo fora da área disponível.
- **Encaixe compacto:** considera somente os atalhos presentes, tenta diferentes ordens de encaixe e amplia widgets para absorver sobras adjacentes, dentro dos limites de tamanho e sem sobreposição. Não reserva uma fileira invisível para chegar a doze atalhos. Outras combinações usam esse encaixe, inclusive páginas antigas com widgets repetidos. Páginas acima de doze atalhos aproveitam oito atalhos por fileira.
- **Desfazer ajuste:** restaura posições e tamanhos anteriores. Guarda até dez ajustes por página enquanto o aplicativo está aberto. Preserva tarefas e outras propriedades modificadas depois. Falha de gravação mantém o layout e a oportunidade de desfazer. Aplicar a mesma distribuição informa que o painel já está ajustado, sem criar um passo vazio no histórico.
- Arrastar, redimensionar, adicionar ou remover quadros após um ajuste invalida aquele desfazer quando a geometria muda. Isso evita recuperar posições incompatíveis com os novos itens. O histórico completo do editor, com Refazer e Cancelar, pertence à etapa 3.
- Gráficos preenchidos de CPU/GPU/RAM e duas séries de rede usam amostras reais coletadas durante a sessão. O gráfico circular de armazenamento representa a proporção usada da unidade selecionada. Sem leitura, o aplicativo mantém o estado indisponível; não cria números para imitar a referência.
- Os gráficos da rede e o indicador de armazenamento se adaptam aos cartões menores.
- **Vídeo ampliado no mini navegador:** o conteúdo ocupa toda a área interna do widget, cobrindo cabeçalho, endereço e botões. Um ícone de retorno aparece no canto superior direito, desaparece após alguns segundos e reaparece ao clicar no vídeo. O ícone ou **Esc** restaura o navegador. A janela do Deck e os demais quadros mantêm o tamanho, inclusive quando o próprio Deck já está em tela cheia.

O fullscreen é observado pela API nativa do WebView2. O retorno usa uma pequena superfície local sobre o vídeo; funciona com contêineres de player, vídeo direto e iframe de outra origem. A página remota só pode pedir para revelar o ícone, nunca executar comandos do Deck. Os controles próprios de cada site continuam funcionando; portanto, clicar no vídeo também pode pausar/retomar a reprodução conforme o player. Referências: [WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2) e [Fullscreen API](https://developer.mozilla.org/en-US/docs/Web/API/Fullscreen_API).

O encaixe compacto é uma busca limitada para manter a prévia rápida. Ele procura uma distribuição menor e absorve sobras, mas não promete preencher toda célula de qualquer combinação arbitrária. Espaços intencionais salvos permanecem até a ação explícita de ajuste. Os atalhos continuam quadrados.

## Como abrir sem instalar

Na raiz do projeto, abra **Abrir prévia 1.1.cmd**. Ele inicia `src-tauri/target/debug/deck-studio.exe` com dados e perfil de navegação em `maintenance/preview-1.1/`. O painel oficial e seus logins permanecem separados. Essa prévia começa com o modelo novo e dados próprios; não importa automaticamente os atalhos pessoais da instalação oficial.

Se o executável ainda não existir no computador de desenvolvimento:

```powershell
npm ci
npm run tauri -- build --debug --no-bundle
```

Os pré-requisitos nativos e os recursos de sensores seguem o README. O isolamento por variável de ambiente só é aceito na compilação de desenvolvimento. O lançador nunca deve apontar para um executável de release.

## Compatibilidade e distribuição

O esquema permanece **7**, sem migração de dados. Os coletores e recursos de sensores da 1.0.0 são reutilizados. A integração de fullscreen usa diretamente `webview2-com` na mesma versão já utilizada pelo Tauri, sem acrescentar outro runtime ou instalador. A instalação ativa, o registro de autostart e os pacotes oficiais não foram atualizados durante os testes.

Os pacotes completos e patches preservados de 1.0.0 e 0.5.0 não foram substituídos. O instalador completo, patch real 1.0.0 → 1.1.0, hashes e cópia no Drive serão produzidos na etapa de candidata, após concluir o escopo e validar a atualização. Esta compilação de desenvolvimento não foi publicada como release.

## Verificação desta etapa

- **19 testes unitários:** persistência/modelo, layout, limites, colisões, perfis iniciais, preenchimento de todas as células dos modelos de seis/doze atalhos e sensor adicional, páginas parciais, duplicatas legadas e limite de 120 atalhos.
- **22 testes Rust:** validações nativas de ações, navegador, configuração, backup e armazenamento.
- **15 testes de interface no Edge:** CRUD, navegação, personalização, backup, resize, persistência, widgets, encaixe, cancelamento da prévia, desfazer após editar tarefas, troca de perfil, erro de gravação, reaplicação sem mudança e sinal de retorno do fullscreen sem substituir APIs das páginas.
- **Tamanhos de viewport:** 1280 × 720, 1672 × 941, 1920 × 1080, 2560 × 1600 e 3840 × 2160; seis/doze atalhos e sensor adicional. Sem sobreposição ou rolagem nessas composições; Organizar mantém a geometria; atalhos permanecem 1:1.
- **Compilação Windows:** frontend TypeScript/Vite e executável Tauri de desenvolvimento compilados.
- **Aplicativo nativo com dados isolados:** CPU/GPU/RAM, rede e armazenamento reais; minimizar, maximizar/restaurar e confirmação ao fechar; ajuste e desfazer com persistência real do Rust; janela 16:9 sem rolagem. Fullscreen de contêiner, vídeo e iframe de outra origem: barra coberta, ícone ocultado/revelado, saída pelo ícone e Esc, restauração da geometria e independência da tela cheia do Deck. Foram recusadas tentativas de executar comandos do Deck pela superfície local de retorno e de sair por mensagem remota. Relatório em [native-validation.json](native-validation.json).

A captura [dashboard-nativo.png](dashboard-nativo.png) mostra o aplicativo Windows com medições reais. Está em Organizar, por isso o navegador está intencionalmente oculto. O endereço local na imagem pertence à página de teste de fullscreen. A captura [dashboard-12-atalhos.png](dashboard-12-atalhos.png) mostra a composição com doze atalhos na prévia de interface, com dados de teste explícitos.

Os testes de vídeo usaram páginas locais com reprodução real, inclusive iframe de origem diferente. Não são uma confirmação do player atual do YouTube autenticado. Esses testes não comprovam DPI nativo de 150%/200%, interação no monitor físico touchscreen, ganho de desempenho ou regressão completa de mídia/sensores. A coleta de temperatura não foi revalidada nesta etapa: no ambiente da conferência as temperaturas estavam indisponíveis, sem instalação de driver ou nova autorização de sensores.

## Continuidade

A prova de composição está implementada; a comparação visual com a referência continua antes do acabamento completo. Os ícones iniciais ainda usam os recursos monocromáticos atuais. Capa real do player, indicadores de estado dos aplicativos, alternância inteligente de janelas, editor com rascunho/Refazer/Cancelar, bloqueios, temas completos e propriedades individuais continuam nas próximas etapas. Nenhum indicador decorativo é apresentado como estado real de um aplicativo.

Arquivos centrais: `src/material.css`, `src/referenceLayout.ts`, `src/layout.ts`, `src/App.tsx`, `src/components/Widgets.tsx` e `src/components/Sparkline.tsx`. Validação reproduzível: `npm test`, `npm run test:ui -- --workers=1` e, depois da compilação de desenvolvimento, `node scripts/native-110.mjs`.
