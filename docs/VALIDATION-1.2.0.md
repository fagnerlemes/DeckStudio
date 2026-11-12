# Validação da 1.2.0 — 06/11/2026

## Aplicação

- `npm run build`: passou. Permanece o aviso de chunk principal maior que 500 kB.
- `npm test`: 77 testes passaram.
- `cargo test --lib`: 85 passaram; testes nativos específicos e a leitura da base arquivada são executados separadamente.
- Mixer nativo `own_audio_session_roundtrip --ignored`: passou, criando uma sessão silenciosa não iniciada. Alterou e consultou somente volume/mudo dessa sessão. Saída padrão preservada, identificador de sessão inexistente recusado.
- Playwright: 18 cenários passaram para shaders, mixer, movimento, espaçamentos, organização e sincronização. Mais 8 cenários anteriores de áudio/widgets compactos passaram na primeira rodada. Reexecução final dos 5 cenários novos passou após acabamento visual e recuperação do contexto WebGL.
- Erros encontrados e corrigidos durante os testes: botão de preset que submetia o formulário; espaçamento duplicado do grupo; teste de leitura de configuração que procurava o shader global em vez da aparência do perfil. Nenhuma falha pendente nesses fluxos.

## Windows e monitor

`scripts/native-120.mjs`, perfil e WebView isolados, sem ponteiro físico: relatório `test-results/native120-1793987014378/report.json`.

- Enumerou cinco dispositivos de reprodução e sessões válidas, somente leitura.
- Shader ativo no WebView2 nativo.
- Monitores 3440 × 1440 a 100% e 3840 × 2160 a 300%: lingueta a 130%, posição vertical 80% e opacidade 70% corretas desde a primeira exibição. Tamanho/posição da janela preservados ao retornar.
- Movimento desligado evita captura/snapshot; preferência persistida.
- Medição pontual, sem benchmark comparativo: chamada de recolhimento completa em 401 ms e 322 ms; restauração via atalho em 22 ms e 25 ms. Inclui captura/IPC e não é medição de FPS. A gravação de PNG diagnóstico do build de teste foi retirada da medição e passou a exigir `DECK_STUDIO_CAPTURE_FRAME=1`; esse custo não existia em produção.
- Execuções preliminares sem servidor Vite não carregaram a página de teste; foram descartadas. A execução acima concluiu com o servidor privado disponível.

## Distribuição

### Adições finais: lingueta e recuperação

- Dois testes determinísticos de proximidade: 800 ms contínuos para revelar, 2.000 ms para recuar; saída/reentrada cancela a transição pendente.
- Relatório final de lingueta `test-results/native120-1793988233875/report.json`: 26 verificações aprovadas em 100%/300%, incluindo janela estreita, abertura com espera, tolerância de saída, recuo e geometria do Deck preservada. Proximidade simulada apenas no build de teste, sem mover o mouse físico. Uma execução anterior com limite fixo de espera falhou no último check de largura durante carga; a execução seguinte registrou largura final de 11 px lógicos e concluiu os dois monitores. Tempos determinísticos são cobertos separadamente.
- Três testes de recuperação: retorno exato do painel anterior e cópia importável do atual; sincronização pausada; executável bloqueado restaura todos os dados alterados; recuperação desconhecida/adulterada recusada.
- Teste explícito `captures_before_migration_and_refreshes_only_after_completed_rollback --ignored`: base 1.1.9 arquivada reconhecida, captura inicial preservada ao reabrir, captura renovada após reversão concluída/reinstalação e base adulterada recusada. Nenhum executável antigo iniciado.
- Auxiliar real em pasta isolada: `test-results/rollback120-1793988740393/report.json`. Sinaliza prontidão, não altera nada antes do processo de origem terminar, restaura bytes oficiais da 1.1.9, mantém trabalho recente e pausa sincronização. Transfere o par de recuperação consumido para o histórico da reversão, liberando a reaplicação do patch. A reinicialização do aplicativo antigo foi intencionalmente suprimida por uma opção exclusiva de debug para não acessar dados pessoais. Instalação real e registro correspondente não foram alterados.
- Playwright: confirmação explícita, Cancelar/Escape e foco, salvamento antes da reversão; 4 cenários finais aprovados junto de shaders/movimento/espaçamentos. Toque físico, falha de energia e restauração manual na instalação pessoal não foram executados.

Reabertura: `test-results/patch120-restart-1793988585535/report.json`, aprovada. Edição pendente bloqueia patch; janela oculta é encerrada pelo Restart Manager, delta aplicado, dados e par anterior preservados, histórico reconhecido limpo somente após sucesso e aplicativo de teste reaberto.

Pacote final: 2.299.448 bytes, SHA256 `44DB047F84EDB6228F0F298B9C30BF71B3177CD59024BC981D7B8B151439A65B`. Candidata `1456F6ED9DE5ADE4E733923DCCC62069C5252F2DB17E0F2D10889987F7F86BCD`.

- `test-results/patch120-1793989405294/report.json`: 1.1.9 aprovada, com negativos de executável bloqueado/adulterado, versões incompatíveis, reaplicação e backup preexistente. Arquivos, dados, processos pessoais e sensores preservados.
- `test-results/patch120-bases-1793989417179/report.json`: oito bases restantes aprovadas (1.1.5–1.1.8 Revisão 5), cada uma produzindo exatamente a candidata e preservando seu backup/desinstalador/sentinela. A instalação pessoal conferida é 1.1.8 Revisão 5, hash `6BC2F0398023ADA32C29543795F0BAB4393D05DEC05078BB23E6E1F638C71A0F`.
- O pacote preliminar anterior ao acabamento do diálogo de reversão foi preservado em `test-results/patch120-build-1793988972230/preflight-release`, sem distribuição. A entrega é exclusivamente o hash final acima.
- Entrega e cópia atual dos fontes: recibos em `maintenance/release1.2.0-drive.json` e `maintenance/source-current-drive.json`. A conferência remota usa metadados, sem baixar novamente os arquivos.

Scripts: `build-patch-1.2.0.ps1`, `test-patch-1.2.0.ps1`, `test-patch120-bases.ps1`, `build-patch120-restart-fixture.ps1` e `native-patch-restart.mjs`.

Instalação pessoal, configurações de áudio reais e mod Windhawk preservados. Não houve publicação GitHub. Toque físico e consumo prolongado de GPU não foram medidos.
