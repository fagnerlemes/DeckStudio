# Validação — Deck Studio 1.2.1

08/11/2026.

- Build frontend e release Tauri sem bundle aprovados. Aviso conhecido de JavaScript acima de 500 kB permanece.
- Vitest: 80 aprovados. Rust: 92 aprovados, 10 integrações específicas ignoradas; a primeira execução restrita falhou no acesso à fixture de recuperação, e a suíte passou integralmente fora da restrição, sem alteração para contornar o teste.
- Playwright: 11 cenários aprovados nesta rodada: header-storage-121, game-mode, display-power, rollback-120 e fixes-120-3. Cabeçalho conferido em 1920, 1440, 800 e 480 px; busca sem mudança de largura do campo, painel começando abaixo da faixa superior, edição/cancelamento preservando a configuração, menu acessível sem transbordamento horizontal.
- Armazenamento: três unidades em fixture de 250 × 260 px; uma unidade em 250 × 160 px, alternância a cada 10 s por relógio controlado, pausa, avanço manual e retorno ao automático. Fixture não substitui avaliação visual na escala física do usuário.
- Recuperação nativa: test-results/rollback121-1794144164881/report.json. Helper real restaurou os bytes arquivados do Fix 5, conservou trabalho recente importável, pausou sincronização e não abriu a versão antiga.
- Patch aplicado e validado em todas as bases abaixo; preservação de dados, navegador, desinstalador, auxiliares, serviço e instalação pessoal verificada. Bases adulteradas/incompatíveis, reaplicação, arquivo bloqueado e backup existente recusados com segurança.

- 1.2.0-fix5: test-results/patch121-1794144285264/report.json
- 1.2.0: test-results/patch121-1794144295865/report.json
- 1.2.0-fix1: test-results/patch121-1794144303949/report.json
- 1.2.0-fix2: test-results/patch121-1794144312148/report.json
- 1.2.0-fix3: test-results/patch121-1794144320460/report.json
- 1.2.0-fix4: test-results/patch121-1794144329382/report.json

Candidata SHA-256: 253BE5C976C2950AFD4D979375F6CAB35B3FC224ED6435C68869AE05B1CDA966
Patch SHA-256: 85DA70063ECB478B629366BB9F2FDAFBC9D2DDD0CE3E5617F72863BBD1603A24
Tamanho do patch: 2043216 bytes.

A interface foi validada no navegador isolado; o instalador foi testado em pastas temporárias. Uso físico de toque/monitor após instalação da 1.2.1 ainda não confirmado. Instalação pessoal e Drive não foram alterados. Sem publicação no GitHub.
