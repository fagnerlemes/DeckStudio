# Validação — 1.1.8 Revisão 3

## Código e interface

- Frontend: 74 testes Vitest aprovados; build TypeScript/Vite aprovado. Permanece o aviso conhecido de chunk JavaScript acima de 500 KB.
- Rust: 77 aprovados, 5 ignorados que dependem de fixtures nativas, áudio ou iluminação. Recursos de bundle foram desativados somente no processo do teste, para preservar auxiliares em uso; o build de distribuição inclui os recursos normais.
- Sincronização: nove testes Rust com pastas temporárias e duas instalações simuladas: troca de painel, caminhos por ambiente, preferências locais, pausa e reabertura, desconexão, conflitos simultâneos/off-line, arquivo incompleto, configuração concorrente, troca de tipo de atalho e recuperação após interrupção entre gravações.
- Playwright: 20 cenários distintos aprovados (quatro de sincronização, seis de edição, dez de dimensionamento da 1.1.8). Confirmações, seleção de ambiente, pausa/reabertura, conflito, rascunho protegido, Escape/foco, dimensões de alvos touch, layouts 16:9/4K e modo compacto. O transporte IPC foi simulado nos testes de interface; as operações de arquivos foram exercitadas nos testes Rust.
- Captura visual revisada: `test-results/sync-settings-118-rev3.png`.

## Limites

O Google Drive real entre dois PCs, mudanças em dispositivos físicos e touch físico não foram exercitados. Testes headless não moveram o ponteiro nem arrastaram arquivos na área de trabalho. A instalação e os dados reais do usuário não são os destinos dos testes de patch.

## Empacotamento

Build de distribuição aprovado, com recursos normais. Patch de **1.830.075 bytes**.

- Patch SHA256: `5EFE9E6ED6BE433AF187689230122BBC973BEA1A3B89F315391E6C4FBA9E5B62`.
- Candidata SHA256: `A7D38EBA2B073B85A99B5F9914AA06CEF7752D09BF02FBB0F057A44FEBA923BC`.
- As cinco bases geraram exatamente a candidata. Foram verificadas recusas de executável bloqueado/adulterado, versão incompatível, reaplicação e backup preexistente; preservação dos dados marcadores, recursos e desinstalador; limpeza dos backups antigos somente após sucesso.
- Relatórios `report.json` em `test-results/patch118-rev3-1793902135875` (1.1.8 original), `1793902147755` (Revisão 2), `1793902159230` (1.1.7), `1793902171886` (1.1.6) e `1793902184208` (1.1.5), todos com o mesmo prefixo `patch118-rev3-`.
- Instalação real permaneceu com hash `8BB0C65D5D49163403CB5FC7EC8C5558B078DFAF92FDF74B810021EAFF4CB5E6`; processos e serviço de sensores (PID 5192) foram preservados durante todos os testes.
- Reinício de uma instância real em uso não foi repetido nesta revisão: o auxiliar de encerramento/reabertura é o mesmo das versões anteriores.
