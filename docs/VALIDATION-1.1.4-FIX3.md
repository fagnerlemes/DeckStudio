# Deck Studio 1.1.4 Fix 3 — validação do patch

Data: 02/11/2026. Entrega local autorizada após as correções de atalhos, identificação de janelas e restauração da bandeja. Não houve instalação no Deck real nem publicação/cópia para GitHub ou Drive.

## Identificação e base

- Versão numérica: **1.1.4**; rótulo: **v1.1.4 · Fix 3**.
- Pacote: `output/1.1.4-fix3/DeckStudio-1.1.4-Patch-Fix-3-x64.exe`, **1.254.954 bytes**.
- SHA-256 do pacote: `AE399EF68E1F72D83FAE4069E13CEDBE05B8E015393F13C6E4E5AFB6FD492E26`.
- Base exclusiva: **1.1.4 Fix 2**, SHA-256 `1C49EF930CAFB137F7362AA33BCB1EB7E530382EF26AD01BF928D056D51EF145`. Conferida também na instalação real, somente por leitura.
- Executável resultante: `3AFBF99401CB3C13ADA61970B8E1D02AFE9D947EFB59EB181DC3935056980846`.
- Desinstalador preservado: `CACAA67BCC828C92227FEF92B28FD61DA341D225D6F076B699B9CF5C579ADC54`.
- Registro da base: `releases/1.1.4-fix3/BASE.json`.

## Compilação e pacote real

`npm run tauri -- build --no-bundle` e `scripts/build-patch-1.1.4-fix3.ps1` aprovados. O empacotador valida a base e o desinstalador, recusa sobrescrever uma base arquivada e converte o marcador de tipo de pacote Tauri para NSIS antes de gerar o delta. O aviso do Vite sobre um chunk acima de 500 kB não impediu a compilação.

`scripts/test-patch-1.1.4-fix3.ps1` aprovado. Evidência: `test-results/patch114-fix3-1793667513399/report.json`.

- A aplicação do executável de distribuição sobre cópia da Fix 2 produz exatamente o hash da candidata.
- Recusa arquivo em uso, executável alterado, backup preexistente e reaplicação, sem substituir os originais.
- Recusa bases 1.1.4 Fix 1, 1.1.4 original, 1.1.3, 1.1.0 Fix 3, 1.1.0 e 1.0.2 Patch Atual.
- Preserva marcadores de configuração, preferência do guia, navegador, sensores e coletor; o desinstalador permanece igual.
- Limpa apenas backups antigos reconhecidos após sucesso e mantém o par `before-fix3`.
- O hash da instalação real, seus processos e o PID do serviço de sensores permaneceram inalterados.

## Fechamento e reinício automáticos

Compilação de teste atualizada por `npm run tauri -- build --debug --no-bundle`. Fixture criada por `scripts/build-patch114-fix3-restart-fixture.ps1`; teste por `node scripts/native-patch-restart.mjs`.

Evidências: `test-results/patch114-fix3-restart-1793667586686/report.json` e `reopened.png`.

- O mesmo fluxo NSIS de produção foi exercitado com executáveis de teste e dados/WebView em pasta privada. O caminho de dados é confirmado antes das ações.
- Um diálogo de edição aberto impede o fechamento e a aplicação, sem alterar o executável ou os backups.
- Com o Deck de teste oculto na bandeja, o instalador fecha a instância, aplica o delta e reabre a janela visível.
- A configuração antes/depois permanece igual, inclusive seus bytes em disco; o par de recuperação e arquivos desconhecidos são preservados.
- A captura foi inspecionada: a janela reabriu e exibiu **v1.1.4 · Fix 3**.

O teste de reinício usa uma candidata debug com marcador de fixture, não o binário de distribuição. A aplicação e integridade do pacote real foram verificadas separadamente no teste anterior.

## Funcionalidade e limites

As correções têm [relatório próprio](VALIDATION-ATALHOS-APLICATIVOS.md): 60 testes frontend, 64 testes Rust, três cenários de interface e um teste nativo isolado de abertura/alternância/bandeja. A migração do esquema 16 para 17 conserva backup exato e foi testada em dados temporários.

O ciclo completo no Steam real ainda depende do teste do usuário. Um botão que já perdeu o destino ou parâmetros originais precisa ser corrigido ou recriado a partir do atalho original. Não há reparação especulativa desses dados. O roteiro está em [PATCH-FIX-3-1.1.4.md](PATCH-FIX-3-1.1.4.md), entregue também como `LEIA-ME.md` junto ao patch.

A busca/alinhamento do clima e o atalho global para iniciar o Deck totalmente fechado continuam fora deste pacote. Esta entrega é manual; a versão numérica não foi incrementada e não se afirma disponibilidade no canal de atualização automática.
