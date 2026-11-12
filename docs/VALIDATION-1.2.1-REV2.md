# Validação — 1.2.1 Revisão 2

08/11/2026.

- Build frontend e release Tauri sem bundle aprovados; aviso conhecido de bundle JS acima de 500 kB.
- 82 testes Vitest aprovados. Regressão reproduzida antes da mudança: viewport devolvia 15 linhas quando havia espaço para 16,5; agora o arraste aceita a faixa adicional mantendo escala. Validação de inclusão aceita apenas a área medida e recusa a área de espera além dela.
- Rust: 93 aprovados, 10 integrações específicas ignoradas. Restrição inicial de arquivos temporários afetou a fixture de recuperação; suíte completa passou fora da restrição. Novo teste aceita somente raízes de unidades e rejeita URLs, argumentos e caminhos arbitrários.
- 10 cenários Playwright aprovados (header-storage-121, fixes-120-3, viewport-storage-121-rev2). Arraste de widget além das 15 linhas originais, Concluir, recarga e preservação de tamanho/escala; inclusão real de Tarefas na faixa inferior sem bloqueio falso; widget real com uma unidade em 3×3 e duas em 4×4; fixture ampliada com três; alternância de 10 s, pausa, clique nas unidades C e D enviado ao comando correto; regressões de arquivos, configurações e cabeçalho.
- Os cliques no teste capturam o comando nativo e o destino sem abrir janelas do Explorador. O comando Windows usa ShellExecute existente após validar a raiz e sua disponibilidade. Abertura física no computador do usuário e teste de toque após instalar ainda não confirmados.
- Recuperação real: test-results/rollback121-rev2-1794179714807/report.json. Restaurou os bytes da 1.2.1 original, preservou o painel recente em cópia importável e pausou sincronização, sem abrir a versão antiga.
- Primeiro pacote de teste revelou que o limpador não reconhecia sufixos revN. Regex corrigida e cobertura adicionada para backup de revisão anterior. Pacote de teste preservado fora da pasta de entrega; pacote final validado nas sete bases abaixo.

- 1.2.1: test-results/patch121-rev2-1794179903828/report.json
- 1.2.0-fix5: test-results/patch121-rev2-1794179915227/report.json
- 1.2.0: test-results/patch121-rev2-1794179924840/report.json
- 1.2.0-fix1: test-results/patch121-rev2-1794179934300/report.json
- 1.2.0-fix2: test-results/patch121-rev2-1794179943753/report.json
- 1.2.0-fix3: test-results/patch121-rev2-1794179953120/report.json
- 1.2.0-fix4: test-results/patch121-rev2-1794179962500/report.json

Todas as bases geraram a candidata exata. Verificados bloqueio do executável, base adulterada/incompatível, reaplicação e backup preexistente; dados, navegador, auxiliares, serviço de sensores e instalação pessoal preservados.

Candidata SHA-256: E3D06773AD681E21BDA7506FDA1B995256470AEDDAF1EC25D1A75A780CD95FE7
Patch SHA-256: 45ED791DEACB6C1AB9A2F628B57EE92BDC789CC0858405B5C110F3915B119F2F
Tamanho: 2165246 bytes.

Sem instalação pessoal automática, publicação GitHub ou cópia ao Drive, conforme solicitado.
