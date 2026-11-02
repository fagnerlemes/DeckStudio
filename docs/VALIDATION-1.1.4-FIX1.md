# Deck Studio 1.1.4 · Fix 1 — pacote local

01/11/2026. Usuário solicitou gerar o patch fix para as melhorias já implementadas. Mantida a versão 1.1.4, com rótulo visível **v1.1.4 · Fix 1**. Entrega local, sem instalação automática e sem publicação no GitHub/Drive.

## Base e pacote

Consulta ao vivo da API pública do GitHub confirmou `v1.1.4` como Latest. O executável instalado corresponde por SHA256 à base arquivada; não foi alterado. O patch aceita somente essa base. Não muda recursos de sensores/coletor nem o desinstalador; por isso foi usado o fluxo de delta sem bundle já adotado nos fixes anteriores.

| Artefato | SHA256 |
| --- | --- |
| Base 1.1.4 oficial | `47AC7E672B745DACB18F602017F61CE0F2FDC25F65F1CC2F1AF3E57FFEB66FA4` |
| Executável Fix 1 | `A04B0E31BBCF812A075C17F1DF9E99537856799A5B0F6F5E4D79BD7A67EF90D5` |
| Desinstalador preservado | `CACAA67BCC828C92227FEF92B28FD61DA341D225D6F076B699B9CF5C579ADC54` |
| Patch final | `49085B529B09F530FFF4556BCDCC03C729CC9F0B095D3DF74E80683A0C8A2F6C` |

`output/1.1.4-fix1/DeckStudio-1.1.4-Patch-Fix-1-x64.exe`: **1.248.701 bytes**. A pasta contém também `LEIA-ME.md` e `SHA256SUMS.txt`. Candidata e manifesto preservados em `releases/1.1.4-fix1`; pacotes anteriores intactos.

## Validação do arquivo entregue

Build `npm run tauri -- build --no-bundle` aprovado. `scripts/build-patch-1.1.4-fix1.ps1` verifica a base, versão, data de compilação e desinstalador, aplica somente o marcador NSS ao executável e gera o delta NSIS. As ferramentas NSIS de 32 bits precisaram executar fora do sandbox; nenhum comando de instalação foi direcionado à instalação real.

`scripts/test-patch-1.1.4-fix1.ps1` executou **o patch final** exclusivamente em cópias sob `test-results/patch114-fix1-1793582396756`. Relatório `passed: true`:

- Base correta produziu byte a byte a candidata esperada.
- Executável bloqueado recusado sem modificar originais; backups antigos não foram limpos após falha.
- Reaplicação, base já corrigida sem backup, versões 1.1.3/1.1.0/1.0.2 e executável adulterado recusados.
- Backup preexistente preservado e atualização recusada.
- Par anterior `1.1.4-before-fix1` preservado; somente backups históricos reconhecidos removidos após sucesso.
- Marcadores de dados, preferência do guia, WebView, sensores e coletor intactos; desinstalador inalterado.
- Hash da instalação real, processos do Deck e PID 5012 do serviço de sensores iguais antes/depois.

## Fechamento e retorno do programa

`test-results/patch114-fix1-restart-1793582290782/report.json`: `passed: true`. Mesmo script NSIS de produção, delta de teste e executável debug com dados/WebView isolados:

- Janela de edição aberta fez o auxiliar e o patch recusarem a atualização; programa continuou aberto, dados e EXE intactos.
- Com o Deck na bandeja, auxiliar identificou prontidão; patch encerrou a instância de teste sem encerramento forçado, aplicou o delta e reabriu a versão de teste atualizada visivelmente.
- Configuração preservada byte a byte; par anterior e arquivo desconhecido preservados; limpeza ocorreu somente após sucesso.

Esse teste de reinício não executou a candidata release contra os dados reais. O delta final foi conferido separadamente acima.

## Funcionalidades e limites

Validações anteriores continuam em [VALIDATION-ARQUIVOS-CLIMA-DIALOGOS.md](VALIDATION-ARQUIVOS-CLIMA-DIALOGOS.md): 60 testes frontend, 59 Rust aprovados (um teste que altera LEDs ignorado), 11 cenários de interface, navegação real em três pastas, consulta real de clima no WebView2 e migração exata do esquema 15 para 16. Esses testes não foram apresentados como uma nova execução integral no empacotamento; a única mudança funcional entre eles e o pacote foi o rótulo de identificação do Fix.

Toque físico permanece não testado. Bluetooth real não foi desligado. O programa publicado e instalado continua na edição original da 1.1.4 até o usuário aplicar o arquivo. Não foi gerado novo instalador completo nem atualizado o feed automático.
