# Validação 0.4.4

## Código e comportamento

- TypeScript e Vite: compilação de produção concluída.
- Vitest: 15 testes aprovados.
- Rust: 19 testes aprovados, incluindo abertura proporcional em monitores ultrawide, 1080p, 4K e retrato, respeitando a área útil.
- Clippy: sem avisos no código do aplicativo. O cache incremental do runtime avisou que copiou arquivos em vez de criar hard links; compilação concluída.
- Playwright/Edge: 11 cenários aprovados. Cobrem edição, imagens, persistência, 12 atalhos, widgets, organização, calendário, redimensionamento do navegador, texto auxiliar, configurações e migração.
- `scripts/preview-glass.mjs`: cinco tamanhos 16:9 (1280 × 720, 1600 × 900, 1920 × 1080, 2560 × 1440 e 3840 × 2160) com o layout inicial inteiro sem rolagem. Mesma geometria antes/depois de Organizar. Interação real com tarefas, calendário, opções de música e navegador, editor e sete temas. Intensidade zero e desfoque 0/60 persistem. Foco visível e redução de movimento verificados.
- `scripts/native-glass.mjs`: aplicativo Windows/WebView2 real, dados isolados. Abertura e reabertura em 2304 × 1296; JSON idêntico após reinício. Cor/desfoque salvos pela interface nativa sem alterar perfis, imagens ou posições. Leitura real de CPU confirmada.

O primeiro roteiro visual precisou corrigir o seletor “Editar” para o nome existente “Editar botão”. A primeira conexão nativa foi feita antes de a WebView carregar; o roteiro agora aguarda sua navegação. As duas verificações passaram depois dessas correções do roteiro.

## Revisão visual

Skills: design-taste-frontend (exclusão de apps respeitada) e emil-design-eng (material, legibilidade, estados e acessibilidade). Referência principal: botão CSS aprovado pelo usuário; o fundo segue os arcos luminosos enviados depois.

| Before | After | Why |
| --- | --- | --- |
| Preenchimento colorido e placa atrás do ícone | Centro escuro, reflexo diagonal, luz na borda e ícone livre | Aproximar o material do botão aprovado |
| Superfícies distintas entre atalhos e widgets | Material compartilhado em `material.css`, importado por último | Manter coerência e editar o acabamento em um só lugar |
| Manchas difusas de fundo | Arcos com centro escuro, halos e amostras de tema correspondentes | Tornar a iluminação mais definida |
| Abertura baseada em 2560 × 1600 | Janela 16:9 ajustada à área útil | Representar o novo monitor sem sair da tela atual |
| Efeito decorativo poderia capturar eventos | Pseudoelementos com `pointer-events: none`, sem interferir no layout | Preservar arraste, cliques e controles |

Prévias do painel, editor, cores e integração nativa foram inspecionadas. A captura via CDP da interface nativa não inclui os pixels da WebView filha do navegador; isso não demonstra falha de carregamento do site. Os dados nativos não foram simulados. Não houve avaliação no monitor comprado nem benchmark de consumo de GPU.

## Pacotes

Roteiro: `npm run package`, `scripts/test-release-0.4.4.ps1 -StageOnly`, `scripts/build-patch-0.4.4.ps1`, `scripts/test-release-0.4.4.ps1`. A entrega inclui relatório com o resultado efetivo desses testes.

Os testes executam os instaladores e o patch em cópias isoladas, restauram o registro e conferem hashes da instalação e configuração do usuário. Verificam igualdade entre binários produzidos pelo instalador e patch, backup para recuperação, recusa de base adulterada, arquivo bloqueado e reaplicação. As entregas anteriores são conferidas por SHA-256 ao finalizar.

Resultado final: instalador e patch aprovados em `release-1793153547651`; cinco verificações do relatório passaram. Os hashes de 121 arquivos das entregas anteriores permaneceram idênticos. A instalação real e seu config.json também permaneceram idênticos. O editor foi ajustado após a revisão visual para prevalecer sobre o preenchimento antigo; o roteiro visual passou novamente e os dois pacotes finais foram reconstruídos e retestados.
