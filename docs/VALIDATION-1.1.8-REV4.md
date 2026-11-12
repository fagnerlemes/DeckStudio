# Validação — Deck Studio 1.1.8 Revisão 4

Data: 05/11/2026. Revisão de interface; contratos nativos, esquema 18 e mecanismo de sincronização da Revisão 3 preservados.

## Interface e lógica

- `npm test`: 74 testes aprovados em 16 arquivos.
- Playwright/Edge isolado: 35 cenários distintos aprovados, nos arquivos `sync-panel.spec.ts` (5), `compact-sizing-118.spec.ts` (11), `files-weather.spec.ts` (13) e `editing.spec.ts` (6).
- Sincronização dentro de Backup e dados: enviar/receber, conflitos, pausa/reconexão, proteção do rascunho e janela estreita. Confirmação central testada em 900 × 650 após rolagem; foco inicial em Cancelar; Escape mantém as Configurações abertas e devolve foco ao comando de origem.
- Caminho UNC longo, inclusive segmentos sem espaços: diálogo sem overflow horizontal em 600, 900 e 1440 px de largura. Caminho continua completo e botão clicável.
- Toque emulado: 2 segundos em atalhos, cabeçalho e área livre do widget Tarefas; campo de texto não ativa Organizar. Movimento e segundo dedo cancelam; toque curto abre normalmente. Menu de arquivos continua separado, com 2 segundos e proteção contra abertura na soltura.
- Regressões: escala/grade em 1920 × 1080, 1280 × 720 e 3840 × 2160, atalhos compactos, resize/desfazer, abas de Arquivos, clima, conflitos de edição, cancelamento e persistência. Arraste externo testado somente por mocks de IPC; nenhum movimento do ponteiro físico.
- Capturas conferidas: `test-results/sync-confirm-118-rev4.png`, `test-results/files-long-path-rev4.png` e `test-results/sync-settings-118-rev4.png`.

## Limites

Toque físico no monitor portátil e sincronização entre dois PCs pelo Google Drive dependem da confirmação do usuário. Testes usam dados isolados; nenhuma instalação sobre o Deck real, edição de seu painel ou teste físico de arraste foi realizado.

O backend não mudou nesta revisão; a suíte Rust e os testes de intercâmbio entre instâncias da Revisão 3 não foram repetidos. O build desktop recompila o executável com a interface atual.

## Empacotamento

Build TypeScript/Vite e Tauri release --no-bundle aprovados. Permanece o aviso conhecido de chunk JavaScript acima de 500 KB. Patch de 1.915.474 bytes, sem instalá-lo na máquina real.

- Patch SHA256: `4DD43AA8DD54FEB2DC0681D9F3D2C6112664358C40B06D99343ADAAAD04BF38C`.
- Candidata SHA256: `085762E039BB8A1348915DA9625164B9C83E29D8F327DEC69CE4C2DF61B8A0D7`.
- Seis bases geraram exatamente a candidata. Conferidas recusas de arquivo bloqueado/adulterado, base incompatível, reaplicação e backup preexistente. Marcadores de dados, recursos e desinstalador preservados; limpeza de backups antigos somente após sucesso.
- Instalação real manteve SHA256 `A7D38EBA2B073B85A99B5F9914AA06CEF7752D09BF02FBB0F057A44FEBA923BC`, seus processos e serviço de sensores PID 5192. Reinício de instância real não repetido: auxiliares de encerramento/reabertura não mudaram.

Relatórios em test-results:
- Base 1.1.8-rev3: patch118-rev4-1793905271067/report.json — aprovado.
- Base 1.1.8-rev2: patch118-rev4-1793905283824/report.json — aprovado.
- Base 1.1.8: patch118-rev4-1793905295643/report.json — aprovado.
- Base 1.1.7: patch118-rev4-1793905307556/report.json — aprovado.
- Base 1.1.6: patch118-rev4-1793905319890/report.json — aprovado.
- Base 1.1.5: patch118-rev4-1793905332197/report.json — aprovado.
