# Deck Studio 1.2.3 — grade em meias células

12/11/2026. Primeira versão desenvolvida com o Claude. Origem: estudo da grade registrado em `MELHORIAS-PENDENTES.md` ("não consigo encaixar os widgets para preencher o espaço; deveria caber 6 ícones na vertical"). A direção do usuário foi oferecer **tamanhos compatíveis entre si**, sem liberdade total.

## O que mudou

- **Widgets em meias células.** Largura e altura crescem de 0,5 em 0,5 (por exemplo 6 × 3,5). Os mínimos e máximos de cada widget continuam iguais, e as posições já aceitavam meia célula. Arrastar pela borda, soltar um widget e a guia de encaixe usam o mesmo passo de 0,5.
- **Preencher grade** passa a tentar um crescimento de meia célula depois do de uma célula, absorvendo as faixas estreitas que sobravam.
- **Altura da página: 13, 15 ou 18 linhas** (antes só 13 ou 15). O menu da página mostra as **três opções sempre visíveis**, com a atual marcada ("· atual"); as alturas menores do que a área ocupada ficam desativadas com o motivo ("os itens ocupam 17,5 linhas"), sem mover nem cortar itens. Com 18 linhas cabem seis atalhos 3 × 3 em coluna. (A primeira versão desta função era um botão único que girava entre as alturas e mostrava um rótulo que nem sempre correspondia ao clique; foi substituída ainda na 1.2.3, como Revisão 2.) O Rust já aceitava de 13 a 24.
- **Teclado:** Shift + setas muda uma célula; Shift + Ctrl + setas muda meia célula. Os tamanhos aparecem com vírgula (3,5).
- **Atalhos não mudaram:** continuam 3 × 3 e 1,5 × 1,5. O editor de tamanho do navegador continua em números inteiros.

## Dados e compatibilidade

- **Esquema de dados 19** (antes 18). A migração acontece sozinha na primeira abertura, e uma cópia exata do arquivo anterior fica em `config.v18.backup.json`.
- Uma 1.2.2 **recusa** um painel de esquema 19 sem sobrescrever os dados, em vez de lê-lo errado. Se os dois PCs usam a sincronização por pasta, **atualize ambos** para a 1.2.3. O painel sincronizado de uma 1.2.2 (esquema 18) continua sendo lido e passa a 19.
- **Reverter última atualização** continua valendo: o painel anterior é restaurado a partir da cópia feita antes da atualização.
- Rust: o campo de widgets deixou de exigir dimensões inteiras (`model.rs`); `storage.rs`, `assets.rs` (importar backup) e `sync.rs` aceitam o esquema 19.

## Distribuição

Gerados em 12/11/2026, **sem publicação no GitHub**:

- **Instalador completo** `DeckStudio-1.2.3-x64-setup.exe` (+ `.sig`, `latest.json`, `SHA256SUMS.txt`, `TERCEIROS.zip`): `output/1.2.3-full` e pasta `Candidata - DeckStudio-1.2.3` no Drive.
- **Patch Revisão 2** `DeckStudio-1.2.3-Patch-Rev2-x64.exe` (1,56 MB, delta binário): `output/1.2.3-rev2-patch` e a mesma pasta do Drive, com `LEIA-ME-PATCH.md`. Continua na versão 1.2.3. **Aceita duas bases exatas, por SHA-256:** o `deck-studio.exe` do instalador completo 1.2.2 de 12/11/2026 (`02AF55F2…A9A18`, em `releases/1.2.2-installer`) e o primeiro build da 1.2.3, instalado pelo primeiro patch (`A8D01270…5101C`, em `releases/1.2.3`). Qualquer outro executável (inclusive os 1.2.2 do Codex) é recusado sem alterações. Candidata: `8D8AAE59…95A91` (`releases/1.2.3-rev2`, idêntica ao executável de dentro do instalador). Scripts: `scripts/build-patch-1.2.3-rev2.ps1`, `scripts/test-patch-1.2.3-rev2.ps1`, `packaging/patch-1.2.3-rev2.nsi`.
- O primeiro patch (`DeckStudio-1.2.2-para-1.2.3-Patch-x64.exe`, só para a base 1.2.2) foi substituído e está na subpasta `anterior` do Drive. Seus scripts (`*-1.2.3.ps1`, `patch-1.2.3.nsi`) ficam como histórico.
- Para atualizar pelo botão do app a partir da 1.2.2, é preciso publicar a release `v1.2.3` com o instalador completo (o atualizador não usa o patch).

## Recuperação ("Reverter última atualização")

`rollback.rs` passou a reconhecer como bases o executável do instalador 1.2.2 (cópia `deck-studio.1.2.2-before-1.2.3.exe`) e o primeiro build da 1.2.3 (cópia `deck-studio.1.2.3-before-1.2.3-rev2.exe`), e o desinstalador desse instalador (SHA-256 `7671C9E0…F69E4`), além dos antigos. Também foi corrigida uma regra que desligava a reversão em painéis 1.2.x que já tinham fundos animados ou movimento (a regra só deve valer para bases anteriores à 1.2.0).

## Validação

Consulte `VALIDATION-1.2.3.md`.
