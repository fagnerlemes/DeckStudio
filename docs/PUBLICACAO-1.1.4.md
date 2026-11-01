# Deck Studio 1.1.4 — publicação final de 01/11/2026

Após confirmar que instalou o patch localmente e o programa está funcional, o usuário autorizou disponibilizar a versão final e o patch atual no Google Drive e GitHub. Durante a publicação, pediu também restaurar a imagem ambientada antes do guia. Foi reutilizado o mockup original, sem alteração de pixels e com legenda de captura ilustrativa da 1.0.2.

## Pacotes

| Arquivo | Bytes | SHA256 |
| --- | ---: | --- |
| DeckStudio-1.1.4-x64-setup.exe | 15528440 | CC12C61F276ACDB957EC897E732DC93731153D69E6AEDA4B0818AA0917E95B22 |
| DeckStudio-1.1.4-Patch-x64.exe | 1321574 | D5B9585C89FB9B9C7B123D182B06F4CA8045D6C1B2E404647FEF0D59DCD33C03 |

O patch é exclusivo da **1.1.3 oficial**, base `FB22D322662C8DC0D6EF73352A3E97F2FD4F1AD557286A24C6AFE8263FF30FAF`. As outras bases usam o instalador completo. Ambos entregam a candidata `47AC7E672B745DACB18F602017F61CE0F2FDC25F65F1CC2F1AF3E57FFEB66FA4`. Artefatos em `output/1.1.4`, base em `releases/1.1.4`.

Além dos dois executáveis, a distribuição contém assinatura `.sig`, `latest.json`, `LEIA-ME.md`, `SHA256SUMS.txt` e `TERCEIROS.zip`. O atualizador usa o instalador completo assinado; o patch é uma alternativa manual menor. Não houve recompilação nem mudança funcional nesta publicação.

## Drive

- [Oficial - DeckStudio-1.1.4](https://drive.google.com/drive/folders/1UprPEruB0UGyrH5kmqWmUihFSkf255Qm), dentro de PROGRAMAS / Deck Studio.
- Sete arquivos enviados pelo conector; nomes e tamanhos lidos novamente e SHA256 de todos os arquivos sincronizados comparados aos originais.
- Guia da raiz atualizado para a 1.1.4; guia antigo 1.1.0 identificado como histórico. Pacotes anteriores e backup pessoal não foram alterados.
- Evidência: `maintenance/drive-1.1.4-verification.json`. Não foi validado download anônimo dos arquivos privados do Drive.

## GitHub

- [Release v1.1.4](https://github.com/fagnerlemes/DeckStudio/releases/tag/v1.1.4), ID `430570392`, única Release pública e Latest.
- Main e tag: `e978925e259adb72ffd1ccab7eb361aa15c821cc`.
- [Tarefa de publicação](https://github.com/fagnerlemes/DeckStudio/actions/runs/41306646344), job `124848286631`, concluída com sucesso. A branch temporária `publication/1.1.4` foi excluída; nenhuma workflow permaneceu em main.
- Conector GitHub não oferece publicação de Releases, por isso a tarefa temporária realizou essa operação com permissão `contents: write`. Apenas documentos públicos e pacotes finais foram preparados nessa branch; fontes proprietárias, dados do usuário e chaves privadas ficaram locais.
- Main contém README, CHANGELOG, sete imagens do guia e o mockup: dez arquivos. O mockup está antes do guia e tem SHA256 `40BD8274923A45D57D74F310E52059F0E150FDF56AB025DBA884A22FEA268F52`.
- Release e tag v1.1.3 retiradas somente depois da publicação e verificação dos sete novos downloads. Seus sete pacotes locais foram comparados aos digests públicos antes da retirada; arquivos de distribuição anteriores preservados. Histórico consolidado em CHANGELOG; metadados arquivados em `maintenance/github-releases-before-114.json`.

## Verificação

- Assinatura Minisign e identidade da chave pública verificadas criptograficamente, inclusive comentário assinado `version:1.1.4` e controle negativo com conteúdo alterado.
- Instalador completo extraído em `test-results/installer114-extracted`: EXE e recursos de sensores/coletor conferidos por SHA256. O instalador completo não foi executado nesta publicação.
- Validações anteriores do patch, aplicação nativa e reinício permanecem em [VALIDATION-1.1.4.md](VALIDATION-1.1.4.md). O usuário informou instalação real funcional; isso é confirmação dele, não um novo teste automático nosso.
- `scripts/verify-public-release-114.mjs` fez verificação independente em 01/11/2026 às 12:31 UTC: sete downloads anônimos com SHA256 exato, feed atual, Release única, main/tag corretos, oito imagens idênticas e ausência da branch temporária. Evidência: `maintenance/github-1.1.4-verification.json`.
- Nenhuma reinstalação ou alteração de processos, serviços ou dados do Deck real foi feita durante a publicação.
