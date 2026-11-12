# Deck Studio 1.1.5 — publicação de 02/11/2026

O usuário definiu **1.1.5, sem Fix**, tanto localmente quanto no GitHub, e autorizou publicar depois da preparação dos pacotes. A geração e os testes estão em [VALIDATION-1.1.5.md](VALIDATION-1.1.5.md).

## Resultado público

- [Release v1.1.5](https://github.com/fagnerlemes/DeckStudio/releases/tag/v1.1.5), ID **432203753**, marcada como Latest e única Release pública.
- Main e tag `v1.1.5`: **22d2302b2fad264ef2d2006dfc4785c363d41c38**.
- Instalador completo, patch, assinatura, latest.json, guia, hashes e licenças: sete anexos.
- Patch compatível com as bases exatas **1.1.4 oficial e Fixes 1, 2 e 3**. O atualizador usa o instalador completo assinado.
- README e CHANGELOG atualizados. Mockup ambientado preservado antes das sete imagens do guia, todos com bytes conferidos.
- Release e tag 1.1.4 retiradas somente após conferir todos os novos downloads. Pacotes anteriores locais intactos; histórico mantido no CHANGELOG.

## Publicação e verificações

O navegador informou interrupção por Esc; nenhum outro comando de Computer Use foi enviado. A publicação foi concluída pelo conector GitHub e pela tarefa temporária [41565026004](https://github.com/fagnerlemes/DeckStudio/actions/runs/41565026004), conclusão **success**. O conector não oferece mutações de Releases diretamente.

A branch temporária `codex/publication-1.1.5` continha somente os pacotes finais já assinados, documentos públicos, manifesto de hashes e tarefa de distribuição. Foi excluída ao terminar. O commit de main contém apenas README, CHANGELOG e oito imagens, dez arquivos. Fontes proprietárias, chave privada e dados pessoais não foram enviados. Não existe workflow persistente em main.

`scripts/verify-public-release-115.mjs` fez uma segunda verificação independente, com downloads anônimos, às **2026-11-03 02:16:49 UTC** (02/11 às 23:16 no horário local):

- Sete anexos baixados e comparados por SHA256 aos arquivos locais.
- `releases/latest/download/latest.json` idêntico ao feed local 1.1.5.
- Main/tag corretos, somente uma Release e ausência da branch temporária.
- Guia e mockup idênticos, ordem de apresentação preservada e README identificando 1.1.5.

Evidência: `maintenance/github-1.1.5-verification.json`. Manifesto da publicação: `maintenance/github-115-manifest.json`. Scripts `maintenance/publish-release-115.py` e `.yml` são desta execução específica, com ID anterior fixo; não reexecutar como publicador genérico.

| Arquivo | Bytes | SHA256 |
| --- | ---: | --- |
| DeckStudio-1.1.5-x64-setup.exe | 15565683 | `DBC8499BC0F36289C059F4FCA62D231F1336ADA7C17C25BD18AFF6D5C292ABB9` |
| DeckStudio-1.1.5-Patch-x64.exe | 1813511 | `99F24599EE94D41A4422AD2585404F3563431B9D84E78F933A6942CDE9AA9CA6` |

Não houve aplicação sobre a instalação real nem envio ao Google Drive nesta publicação. A consulta diária pode estar em cache: para verificar imediatamente, usar **Configurações → Atualizações → Verificar atualizações**. A 1.1.4 identificou e verificou a 1.1.5 no teste nativo isolado; os downloads públicos agora correspondem ao mesmo instalador testado.
