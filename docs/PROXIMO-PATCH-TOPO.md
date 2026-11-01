# Melhorias do topo — preparadas em 01/11/2026

Implementadas nos fontes após a publicação 1.1.3. Não integram os executáveis já publicados. Nenhum novo número de versão, instalador ou patch foi gerado nesta etapa.

## Atualizações

A 1.1.3 publicada consulta atualizações manualmente. A implementação nova consulta o atualizador existente 2,5 segundos após iniciar, uma vez por dia local quando a consulta é bem-sucedida. O cache local `deck-studio-update-check` é separado dos perfis; uma versão instalada diferente invalida esse cache. Falhas de rede são silenciosas e permitem nova tentativa na próxima execução. Não há consulta periódica caso o processo permaneça aberto durante a virada do dia.

Uma versão mais recente mostra um pequeno botão de seta com gradiente verde e brilho circulante. Clicar abre Configurações → Atualizações e revalida a candidata quando necessário. O usuário continua escolhendo baixar e instalar. Downloads/instalações em andamento não são substituídos pela consulta de início. Uma consulta manual bem-sucedida também atualiza o cache diário.

## Monitor

O indicador de monitor agora abre o seletor existente do aplicativo, com opção automática pelo monitor principal e lista dos monitores disponíveis. A escolha usa a mesma preferência das Configurações: aplica a mudança de tela e salva onde abrir nas próximas execuções. Em caso de falha, mantém a escolha anterior. Fica desabilitado durante organização; um monitor salvo desconectado é identificado na lista. O menu é reconhecido como sobreposição pelo mini navegador nativo.

## Revisão visual

| Antes | Depois | Motivo |
| --- | --- | --- |
| Atualização acessível apenas nas Configurações | Aviso verde somente quando existe versão nova | Tornar a atualização perceptível sem abrir mensagens automaticamente |
| Texto estático do monitor | Seletor discreto com o mesmo acabamento do Deck | Acesso direto à preferência existente |
| Sem novo indicador | Seta fixa, luz circulante na borda e foco visível | Manter o símbolo legível; movimento desativado com preferência de movimento reduzido |

Alvos do aviso e do seletor têm pelo menos 44 px em dispositivos de ponteiro grosso. Capturas revisadas: `test-results/topbar-update-notice.png` e `test-results/topbar-monitor-picker.png`.

## Validação

- TypeScript e build Vite aprovados.
- 57 testes unitários aprovados, incluindo seis casos da consulta diária/cache/falha/concorrência.
- Dez cenários Playwright aprovados entre `topbar-updates.spec.ts`, `topbar-native-adapter.spec.ts` e `fix110.spec.ts`. A regressão de aparência do espaço reservado foi atualizada para iniciar com widget salvo, separando personalização do fluxo de alocação já coberto por `widget-placement.spec.ts`; passou na repetição isolada.
- Mouse, teclado, toque emulado, movimento reduzido, persistência, falha de troca de monitor e reabertura do aplicativo cobertos. Comunicação Tauri e monitores simulados nos testes do adaptador; isso não comprova troca física de monitor nem touch físico.
- Sem alterações no backend Rust, no esquema dos perfis, na instalação real ou nos pacotes públicos/Drive.
