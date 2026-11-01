# Validação — Deck Studio 1.1.0 · Fix 3

Entrega autorizada em 31/10/2026. Versão de produto 1.1.0, rótulo da interface `v1.1.0 · Fix 3`.

Base do patch: **1.1.0 · Fix 2**, SHA-256 `43A3CB63831E6443109823073AB7E1D9E832E9F0D2F94CE2DBDFAEC33F9C6F86`, confirmada no arquivo de releases e na instalação do usuário. O desinstalador permanece byte a byte igual ao Fix 2; não há alterações nos recursos dos sensores ou do coletor de jogos.

## Validação da implementação

- 51 testes frontend aprovados; 57 testes Rust aprovados e um ignorado, que altera LEDs.
- Seis cenários de interface em `tests/widget-removal.spec.ts` e `tests/widget-placement.spec.ts`: remoção de Navegador/Armazenamento/CPU, conclusão bloqueada, cancelamento apenas da inclusão, persistência, arraste até a área original e adição normal quando existe espaço.
- A falha original de remoção foi reproduzida no frontend como acesso a layout/widget já excluído. A consulta do menu pelo ID atual elimina essa condição sem alterar o fechamento nativo da WebView.
- Nativo: `test-results/native-fix110-3-1793500621649/report.json`, aprovado sem erros JavaScript. Datas reais de arquivos temporários; lista e ícones; preferências após reload; navegação/filtro; cabeçalho recolhido com pesquisa; 4×4 sem cortes; exportação/importação 15; remoção de WebView nativa visível; cancelamento de inclusão e salvar ao fechar.
- Migração para o esquema 15 validada com backup exato dos bytes anteriores em `config.v14.backup.json`.
- Compilações frontend e Windows debug aprovadas durante a implementação. Nesta entrega, somente o rótulo foi promovido de Fix 2 para Fix 3; o pacote usa uma compilação release separada.

## Limpeza e reinício

- Limpeza isolada: `test-results/backup-cleanup-1793500700641/report.json`. Mantém o par de recuperação; remove apenas nomes históricos conhecidos no diretório da instalação, sem recursão. Hash inválido, caminho de backup fora da raiz e par incompleto impedem qualquer limpeza. Arquivo bloqueado permanece intacto. Arquivos não relacionados e marcadores de dados/recursos são preservados.
- Reinício: `test-results/patch110-fix3-restart-1793500816509/report.json`. O NSIS do Fix 3 com binários debug isolados recusa edição aberta sem limpar backups. Após fechar o editor, atualiza pela bandeja, remove os backups antigos, preserva o par anterior e os dados, e reabre a candidata visível.
- O teste de reinício usa binários debug com diretório de dados privado e marcador PE. Não executa a candidata release contra os dados reais. O teste do pacote final comprova separadamente o delta exato sobre a base arquivada.

## Revisão visual e limites

Capturas de Pastas em lista, ícones, topo recolhido e formato compacto foram conferidas no teste nativo. A [revisão da implementação](FIX-3-1.1.0-EM-PREPARACAO.md) registra a consulta às skills de design e a comparação Antes/Depois/Motivo. Mantidos o vidro, cores e demais componentes do Deck.

Touch físico, reprodução longa de vídeos e teste em outros computadores não foram realizados nesta rodada. Não há nova validação de sensores físicos ou métricas de jogos, pois esses componentes não mudaram.

## Artefato final

- Release compilada com `npm run tauri -- build --no-bundle`, sem erros; marcador NSS aplicado pelo empacotador.
- Patch: `output/1.1.0-fix3/DeckStudio-1.1.0-Patch-Fix-3-x64.exe`, **1.208.466 bytes**.
- SHA-256 do patch: `52CEFAB0155BCA106435CDE3B1A15F1023C133319A4A2E9476E666A6D5F8EE09`.
- SHA-256 da candidata instalada pelo patch: `09F3880B42F0A04785D506D3ABAE9BA2971CE8DA72282545E9789359F7006F4B`.
- Base/candidata arquivadas separadamente em `releases/1.1.0-fix2` e `releases/1.1.0-fix3`, manifesto `BASE.json` preservado.
- `test-results/patch110-fix3-1793501412985/report.json`: aprovado sobre o pacote final. Execução bloqueada recusada sem alterar originais; Fix 2 produz exatamente a candidata; limpeza só após sucesso; par anterior, dados, guia, navegador, sensores e coletor preservados. Reaplicação, base Fix 1/original 1.1.0/1.0.2, executável adulterado e backup já existente recusados.
- Instalação real permanece no hash do Fix 2; processos reais inalterados; serviço `DeckStudioSensors` manteve PID 4636. Nenhuma instalação automática foi executada.

## Distribuição

Entregue em **Oficial - DeckStudio-1.1.0 / Patch Fix 3**, pasta Drive `1BFcv-Lxy91KXX1QkEc4e8vVYg8rvHI5Y`. Apenas o patch, `LEIA-ME-PATCH-FIX-3.md` e `SHA256SUMS.txt`. Os três foram relidos pelo conector e seus bytes sincronizados conferidos por SHA-256 contra os originais locais. Evidência: `maintenance/drive-1.1.0-fix3-verification.json`. Distribuições anteriores preservadas; nenhuma publicação no GitHub.
