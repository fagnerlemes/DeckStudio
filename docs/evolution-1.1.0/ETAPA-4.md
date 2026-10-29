# Deck Studio 1.1 — temas e vidro personalizável

Prévia **1.1.0-alpha.4**, 29/10/2026, branch `codex/evolution-1.1.0`.

A etapa 4 aplica o acabamento aos componentes reais. Liquid Glass segue a direção aprovada; Dark Minimal e Neon Glass oferecem alternativas. A oficial 1.0.0 e seus dados continuam separados da prévia.

## Como experimentar

1. Abra **Configurações → Tema e aparência**. Escolha Liquid Glass, Dark Minimal ou Neon Glass e a cor principal. As mudanças aparecem no painel; **Aplicar configurações** grava e **Cancelar** restaura a aparência anterior.
2. Em **Material dos quadros**, ajuste opacidade, desfoque, arredondamento, sombras, reflexos e brilho das bordas. Opacidade menor deixa o fundo mais visível; o desfoque do vidro é independente do desfoque das luzes do fundo.
3. Em **Fundo e iluminação**, mantenha os modelos de luz existentes ou use **Escolher imagem de fundo**. A imagem aceita PNG, JPG e WebP de até 8 MB, é otimizada para até 2560 × 1600 preservando sua proporção e acompanha o backup. Remover a imagem devolve somente as luzes do painel.
4. Para um atalho, abra sua edição e expanda **Personalizar vidro e bordas**. Para qualquer widget, entre em **Organizar**, abra suas opções e escolha **Personalizar aparência**. Widgets com menu próprio também oferecem esse acesso fora da edição. A cor do widget pode ser personalizada.
5. **Usar aparência do tema** remove os ajustes daquele elemento. Um campo não personalizado acompanha o tema/global; um ajuste próprio continua valendo quando o tema muda. **Restaurar material do tema** remove somente os ajustes globais. Escolher outro tema restaura os valores globais desse tema, preservando os ajustes individuais.

Os atalhos mantêm seus tamanhos atuais. Os widgets continuam redimensionáveis. Personalizar um elemento em Organizar altera o rascunho: participa de Desfazer/Refazer, Concluir/Cancelar e cópia para outra página.

## Revisão visual

| Antes | Depois | Motivo |
| --- | --- | --- |
| Fundo escuro com camadas que disfarçavam a transparência | Camada de cor com alpha e desfoque do que está atrás | O fundo participa da cor e iluminação do vidro |
| Reflexos e brilhos fixos | Valores compartilhados pelo tema e ajustes individuais | Coerência entre atalhos, widgets e sua prévia |
| Uma apresentação de vidro | Liquid Glass, Dark Minimal e Neon Glass | Escolha entre a referência luminosa e alternativas mais discretas/intensas |
| Iluminação de fundo sem imagem pessoal | Imagem otimizada, prévia, remoção e backup | Personalização transportável sem depender do arquivo original |
| Opções de aparência misturadas aos demais controles | Configurações em duas colunas, grupos e prévia reversível | Encontrar e experimentar ajustes sem gravar a cada movimento |

Lateral, topo, botões principais, menus, campos e diálogos usam a cor principal e acabamento coerente. Textos e ícones não recebem opacidade ou desfoque. Diálogos conservam uma base mais opaca para leitura; fotos do relógio, logos e o conteúdo dos sites mantêm sua própria opacidade. No mini navegador, a transparência se aplica à moldura, não ao documento carregado pelo site.

As capturas `liquid-etapa-4.png`, `minimal-etapa-4.png`, `neon-etapa-4.png` e `settings-etapa-4.png` vêm do executável WebView2, com a mesma composição. São registros de aparência com dados locais; leituras ausentes aparecem como indisponíveis, sem números inventados. Logos já salvos não são recoloridos automaticamente: a pesquisa de ícones coloridos permanece disponível na edição do botão.

## Dados e implementação

- `appearance.ts` centraliza temas, campos limitados, resolução global → individual e conversão de imagem. `SurfaceControls` e `SurfaceDialog` compartilham a interface de personalização.
- O CSS existente foi ajustado, mantendo geometria e tratamento de ponteiros em seus módulos próprios. As camadas decorativas não recebem cliques. O efeito de clique e os indicadores de execução permanecem independentes do material.
- O esquema passa de **9 para 10**, com preservação dos bytes anteriores em `config.v9.backup.json`. A migração conserva perfis, imagens, tarefas, posições e preferências. Backups anteriores continuam importáveis; retornar ao executável antigo exige restaurar também dados compatíveis.
- Rust valida cor, tema, intervalos numéricos e formato/tamanho da imagem; o formato não aceita CSS arbitrário nas propriedades de superfície. Zero é um valor válido para blur, sombra, reflexos e brilho.
- Quando o runtime informa preferência por reduzir transparência, o vidro fica mais opaco e sem blur, sem alterar os valores salvos. A redução de movimento mantém o comportamento existente.
- Nenhuma biblioteca, serviço residente ou rotina de coleta de sensores foi acrescentada.

## Verificação e limites

`checks-etapa-4.json` registra totais e hash; `native-stage-four.json` registra a validação nativa.

- **32 testes TypeScript e 30 Rust**: herança de tema, sobrescritas, valor zero, migração, limites, backup original, histórico/cópia e contratos existentes.
- **33 cenários de interface distintos aprovados**: 32 na execução completa, mais um novo cenário de toque emulado/teclado/acessibilidade; os seis cenários de aparência foram repetidos após o ajuste final de redução de transparência.
- Prova por pixels: ao trocar vermelho por azul atrás de um atalho e de CPU, os pixels interiores mudam com o fundo, enquanto o texto mantém opacidade 1.
- Os três temas foram conferidos em 1280 × 720, 1920 × 1080, 2560 × 1600 e 3840 × 2160, sem rolagem na composição de referência e sem alteração de geometria ao entrar em Organizar. A suíte existente também cobre o painel com 12 atalhos.
- No Windows: compilação debug, prévia/Cancelar, salvar/recarregar, imagem sob a política de segurança real, estilo individual e exportar/ler/restaurar backup usando IPC e arquivos reais, em dados isolados.
- Mouse e teclado foram exercitados no Edge. Um cenário usa toque emulado; **toque físico e DPI nativo de 150%/200% ainda não foram validados**. A conferência nativa aciona controles DOM renderizados porque o envio remoto de ponteiros no WebView2 fica inconsistente após recarga.
- Coleta de sensores, disputa de players e desempenho comparativo com a oficial não foram revalidados nesta etapa. Permanecem parte da regressão da candidata final.

## Próxima etapa

A etapa 5 completa os dados da referência, especialmente a capa real de música e suas variações de tamanho, além da revisão dos gráficos de rede e armazenamento já implementados. O instalador completo, o patch real **1.0.0 → 1.1.0** e a publicação no Drive continuam previstos para a etapa 6; esta prévia não é uma distribuição oficial.
