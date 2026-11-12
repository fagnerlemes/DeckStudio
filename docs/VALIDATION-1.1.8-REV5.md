# Validação — Deck Studio 1.1.8 Revisão 5

Data: 05/11/2026. Escopo: regressão do estado visual durante a sincronização periódica.

## Código

- Frontend: 74 testes unitários aprovados; TypeScript/Vite aprovado (aviso conhecido de chunk acima de 500 KB).
- Rust: 10 testes de sincronização aprovados. Novo cenário confirma que status identifica alterações locais/remotas sem publicar ou substituir o painel; confirma ausência de pendência quando atualizado/pausado e conflitos sem aplicação automática. Testes existentes cobrem duas instalações, ambientes, recuperação de journal, configuração concorrente, arquivos incompletos e conflitos off-line.
- Recursos de bundle foram substituídos por lista vazia somente no processo dos testes Rust, para preservar auxiliares em uso. Build de distribuição usa os recursos normais. A primeira tentativa com mapa vazio conservava entradas por merge e encontrou arquivo bloqueado; foi corrigida para lista vazia sem encerrar processos.
- Playwright: nove cenários de sincronização e seis de edição. Os testes novos falharam antes da correção com transições de opacidade 1 → 0,45 → 1; depois confirmaram controles estáveis durante duas consultas de cinco segundos, tanto com sincronização ativa quanto desativada. Demora de 300 ms simulada no IPC; mesmos nós DOM preservados.
- Consulta lenta não aplica atualização por cima de Organizar iniciado durante a espera. Mudança remota real é aplicada uma única vez e consultas seguintes voltam a ser passivas. O cenário de recebimento foi corrigido para procurar a página por seu papel real de tab, não button.
- Regressões de edição: rascunho, desfazer/refazer, cancelamento, salvamento, conflitos, travas, cópia e geometria.

## Limites

Testes de interface usam IPC simulado e Edge isolado. Sincronização real entre dois PCs pelo Google Drive e confirmação visual no monitor portátil dependem do usuário. Nenhum teste moveu o ponteiro físico, arrastou arquivos na Área de Trabalho ou instalou na pasta real do programa.

A aparência de controles desabilitados não foi alterada para esconder o sintoma. O bloqueio continua existindo durante uma transação real de sincronização; a consulta sem alterações não o ativa.

A reprodução original (`test-results/diagnose-sync-flicker.mjs`) foi reexecutada após a correção: duas consultas de status com 250 ms de demora, zero transições visuais e nós DOM preservados. Na versão anterior havia 60 transições nos mesmos controles. Relatório em `test-results/sync-flicker/report.json`.

## Pacote

- Build de distribuição Tauri sem bundle concluído, com recursos normais.
- Patch: 2.040.910 bytes; SHA256 C9F0CC315E71E9FCE9F0CEE3D8A6F762969B6E44BDE2D866D4DA5A651B07AFBD.
- Executável resultante: SHA256 6BC2F0398023ADA32C29543795F0BAB4393D05DEC05078BB23E6E1F638C71A0F.
- Sete bases aprovadas: 1.1.5, 1.1.6, 1.1.7, 1.1.8 original e Revisões 2, 3 e 4. Testes verificaram delta exato, preservação dos dados, recusa de bases incompatíveis/adulteradas, backup preexistente, executável bloqueado e reaplicação.
- Instalação real permaneceu com hash A7D38EBA2B073B85A99B5F9914AA06CEF7752D09BF02FBB0F057A44FEBA923BC; processos e serviço de sensores preservados. Encerramento e reinício da instalação real não foram repetidos.

Relatórios isolados:
- patch118-rev5-1793913387373/report.json — 1.1.8-rev4
- patch118-rev5-1793913400535/report.json — 1.1.8-rev3
- patch118-rev5-1793913412760/report.json — 1.1.8-rev2
- patch118-rev5-1793913424761/report.json — 1.1.8
- patch118-rev5-1793913436873/report.json — 1.1.7
- patch118-rev5-1793913449525/report.json — 1.1.6
- patch118-rev5-1793913461985/report.json — 1.1.5
