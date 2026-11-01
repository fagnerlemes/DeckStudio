# Deck Studio 1.1.3 — publicação de 01/11/2026

O usuário autorizou renumerar a 1.1.0 Fix 3 como 1.1.3, publicar instalador completo e patch, trocar as imagens pelas sete telas aprovadas do guia e consolidar o histórico. Não houve alteração funcional do aplicativo além da identificação da versão. O empacotamento foi adaptado para a nova versão e para duas bases.

## Pacotes

| Arquivo | Bytes | SHA-256 |
| --- | ---: | --- |
| DeckStudio-1.1.3-x64-setup.exe | 15520201 | 91F43491538133FE29141C26BB2BC1E40BDCEF8DA46820052A9BC1934550EEE4 |
| DeckStudio-1.1.3-Patch-x64.exe | 1483972 | 87B9C9CA44EEEC79FADEE7E21044E426FC6F4BE45FB22CA63D84CC29CA03FCB6 |

Base e desinstalador em `releases/1.1.3`; anexos finais em `output/1.1.3`. O patch aceita somente os EXEs oficiais 1.1.0 Fix 2 e Fix 3. Ambas produzem o mesmo executável extraído do instalador completo. Outras bases devem usar o instalador completo.

O patch atualiza EXE, desinstalador e versão no registro da instalação correspondente. Preserva o último par de recuperação e limpa apenas nomes conhecidos de backups antigos após verificar os hashes. Recursos de sensores e jogos não mudaram; seus arquivos presentes no instalador foram conferidos contra os fontes de distribuição por SHA256.

## Validação

- `npm run package`: build de produção e instalador NSIS aprovados; assinatura gerada com a chave existente.
- Assinatura Minisign do instalador verificada criptograficamente com a chave pública configurada, incluindo comentário assinado e controle negativo de conteúdo alterado.
- `test-results/patch113-1793528703615/report.json`: patch final aplicado em cópias de Fix 2 e Fix 3; igualdade exata de EXE/desinstalador, versão 1.1.3, rollback com arquivos bloqueados, limpeza delimitada e preservação do par anterior. Bases incompatíveis, alteradas e reaplicação recusadas.
- `test-results/backup-cleanup-1793528768944/report.json`: regressão da interface antiga de seis argumentos do auxiliar de limpeza aprovada.
- Instalador completo extraído em `test-results/installer113-extracted`; EXE e todos os recursos de sensores/coletor comparados por SHA256. Não foi executado o instalador completo nesta renumeração. A instalação real e os sensores permaneceram intactos.
- Os testes funcionais do Fix 3 permanecem registrados em `docs/VALIDATION-1.1.0-FIX3.md`; não foram apresentados como uma nova execução. Touch físico e jogos reais não foram retestados.

## GitHub

- Release única e Latest: https://github.com/fagnerlemes/DeckStudio/releases/tag/v1.1.3 — ID `430520727`.
- Main/tag públicos: `c2f54a458fc921021f05f4c5d1ce3676f532d14f`.
- Apenas README, CHANGELOG e sete PNGs aprovados em `docs/images`. Sem fontes proprietárias, chaves, dados de usuário ou pacotes no branch principal.
- Dois executáveis e cinco anexos de suporte: assinatura, latest.json, instruções, hashes e licenças. O atualizador utiliza o instalador completo assinado.
- Releases e tags v1.0.0, v1.0.1 e v1.0.2 removidas somente após publicação e verificação dos novos downloads. Histórico consolidado em CHANGELOG; notas originais arquivadas em `maintenance/github-releases-before-113.json`. Arquivos locais e Drive não foram removidos.
- A conexão de navegador informou estar desativada. Foi usado o conector GitHub para criar blobs/commits e uma branch temporária com tarefa de publicação de permissões restritas a contents. Run `41299594920`, job `124827597095`: sucesso. A própria tarefa removeu sua branch após concluir; main não contém workflow ou área de preparação.
- `scripts/verify-public-release-113.mjs` fez uma segunda verificação anônima de todos os downloads e imagens. Evidência: `maintenance/github-1.1.3-verification.json`, concluída em 01/11/2026 10:56 UTC. Há exatamente uma Release; feed, tag/main, hashes e ausência da branch temporária conferidos.
