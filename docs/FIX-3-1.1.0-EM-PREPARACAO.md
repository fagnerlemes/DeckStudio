# Deck Studio 1.1.0 — histórico de preparação do Fix 3

Solicitações de 31/10/2026, após o usuário instalar o Fix 2. **Geração do pacote final autorizada e concluída:** consulte o [guia da entrega](PATCH-FIX-3-1.1.0.md) e a [validação final](VALIDATION-1.1.0-FIX3.md). O texto abaixo registra o trabalho anterior à geração. O rótulo foi promovido para Fix 3; a instalação real continua intacta.

## Correções implementadas

- **Remover mini navegador:** a tela em branco foi reproduzida mesmo sem site carregado. A causa era uma exceção React: o menu conservava um widget excluído, enquanto seu editor tentava acessar a posição já removida. Armazenamento tinha a mesma condição. O menu agora consulta o ID na página atual e só renderiza enquanto o widget existir. Não houve necessidade de alterar o encerramento nativo da WebView.
- **Alocação obrigatória:** adicionar um widget sem espaço inicia um rascunho de organização. As linhas extras são temporárias. Concluir, Escape e salvar ao fechar exigem encaixar os itens na área original ou cancelar a inclusão. Cancelar remove apenas os novos widgets pendentes, mantendo as outras edições. Desfazer/refazer continua funcionando. Layouts antigos maiores não são reduzidos nem bloqueados retroativamente.
- **Pastas:** voltar/subir/início/atualizar passam para a linha superior. É possível recolher título, navegação e caminho, preservando a pesquisa. Uma aba central, fora da lista, restaura os controles. Em 4×4, início/atualizar ficam nas opções para impedir cortes.
- **Visualização de Pastas:** nos três pontos, escolher **Lista** ou **Ícones grandes**, por widget. A lista mostra **Modificado em**, com data e hora locais, quando a largura interna for de pelo menos 520 px. Usa o horário real de modificação do Windows; indisponível aparece como travessão. Ícones grandes usam uma grade adaptável e nomes em até duas linhas. Filtro e navegação funcionam nos dois modos.
- **Acúmulo de backups dos patches:** o novo empacotador guarda o par anterior (executável e desinstalador) e, somente após a substituição bem-sucedida, verifica os hashes do executável instalado e do par de recuperação. Então remove apenas nomes históricos conhecidos `deck-studio.<versão>.backup.exe`, `deck-studio.<versão>-before-<versão/fix>.exe` e equivalentes de `uninstall`, diretamente na pasta de instalação. Sem recursão, remoção de pastas ou acesso aos dados do painel. Um arquivo bloqueado fica preservado para uma próxima atualização. Falha da limpeza não desfaz uma atualização bem-sucedida.

As pastas `sensors-*` e `game-monitor-*` são recursos separados, não backups de executável. Esta limpeza não as remove nem reinicia serviços. Na instalação atual foram observadas 16 cópias antigas de `deck-studio`; nenhuma foi apagada durante o desenvolvimento.

## Compatibilidade e dados

- Próximo pacote planejado: **1.1.0 · Patch Fix 3**, delta sobre **1.1.0 · Fix 2**.
- Base confirmada no arquivo de releases e na instalação real: SHA-256 `43A3CB63831E6443109823073AB7E1D9E832E9F0D2F94CE2DBDFAEC33F9C6F86`.
- Desinstalador e recursos permanecem os do Fix 2. SHA-256 do desinstalador: `554614D32934F3524526DB61C323C3D681272796BD4C9F6C18ECE18CC0E9F4F3`.
- Esquema de configuração **15**, com `controlsHidden` e `folderView` opcionais/defaults para compatibilidade. A migração preserva os bytes antigos em `config.v14.backup.json`. Exportação/importação aceita até 15. Perfis, botões, tarefas, caminhos, posições e aparência permanecem preservados.
- A cópia anterior do executável não é um mecanismo de downgrade de dados: não orientar troca manual de EXEs sobre configuração migrada.
- Não instalar automaticamente. Preservar as bases/publicações anteriores. A retenção limitada na **instalação** não altera o arquivo de **distribuição** no Drive.

## Validação realizada

| Camada | Evidência e resultado |
| --- | --- |
| Frontend | `npm test -- --run`: 51 testes aprovados, incluindo encaixe, cancelamento parcial, troca de posição sem contornar a exigência, layout existente e undo/redo. |
| Rust | `cargo test --lib --quiet`: 57 aprovados e um ignorado que altera LEDs. Inclui data real de arquivo, migração 14→15, backup exato e preferências de Pastas persistidas. |
| UI | `tests/widget-removal.spec.ts` + `tests/widget-placement.spec.ts`: seis cenários aprovados. Navegador/Armazenamento falhavam antes da correção; agora remoção, reload, mouse, teclado e cancelamento preservam a tela. |
| Compilação | `npm run tauri -- build --debug --no-bundle` aprovado, com assets embarcados. |
| Nativo | `test-results/native-fix110-3-1793500621649/report.json`: aprovado sem erros JavaScript. Arquivos reais temporários, datas, modos, persistência, filtro, navegação, 4×4, recolhimento, backup 15, remoção de WebView visível, Storage/CPU e tentativa de salvar pelo fechamento. |
| Limpeza | `test-results/backup-cleanup-1793500700641/report.json`: aprovado. Somente nomes conhecidos, sem recursão; hash incorreto, caminho fora da raiz, par incompleto e arquivo bloqueado verificados. |
| Patch/reinício | `test-results/patch110-fix3-restart-1793500816509/report.json`: aprovado. Fluxo NSIS do Fix 3 com binários debug isolados; editor aberto impede atualização e limpeza; aplicação pela bandeja reinicia a candidata, preserva dados, retém par anterior e apaga só backups históricos. |

Capturas do teste nativo: `folders-list.png`, `folders-icons.png`, `folders-collapsed.png`, `folders-compact.png` e `folders-compact-collapsed.png` na pasta de evidência acima. Conferidas visualmente. Touch físico, mídias longas do YouTube e teste do usuário na instalação final não foram realizados nesta rodada.

### Revisão de interação e acabamento

Consultadas `design-taste-frontend` (respeitada a exclusão de dashboards/apps) e `emil-design-eng` (componentes, hierarquia, estados e interação). Mantido o material de vidro, sem redesenho do aplicativo.

| Before / Antes | After / Depois | Why / Motivo |
| --- | --- | --- |
| Navegação em uma linha separada, consumindo altura | Ícones no cabeçalho, com opções secundárias no menu quando compacto | Liberar área útil sem cortar os controles |
| Topo sempre presente | Recolhimento persistido, aba de retorno e pesquisa sempre acessível | Mais arquivos visíveis com retorno descobrível, sem botão sobre os itens |
| Apenas uma lista simples | Lista com datas quando couber ou grade de ícones grandes | Adequar a informação e o reconhecimento visual ao tamanho escolhido |
| Widget novo fora da área podia ser salvo | Aviso com continuar ou cancelar só a inclusão | Impedir a expansão involuntária do painel mantendo o restante do rascunho |

## Roteiro usado na preparação do pacote final

1. Fechar o escopo com os testes do usuário; manter somente o patch.
2. Alterar `src/version.ts` para Fix 3 e compilar release com `npm run tauri -- build --no-bundle`.
3. Executar `scripts/build-patch-1.1.0-fix3.ps1`. O script exige o rótulo novo, release posterior ao rótulo e base Fix 2 exata; não sobrescreve candidata já arquivada.
4. Executar `scripts/test-patch-1.1.0-fix3.ps1` sobre o artefato final. Concluído em `patch110-fix3-1793501412985`, além dos testes de reinício com fixture debug.
5. Preparar guia e hashes; entregar no Drive em uma nova subpasta **Patch Fix 3**, preservando Fix 2 e anteriores. Não publicar código ou pacotes no GitHub sem pedido.

Fontes reutilizáveis: `packaging/patch-backup-cleanup.cs`, `scripts/test-patch-backup-cleanup.ps1`, `scripts/build-patch110-fix3-restart-fixture.ps1`, `scripts/native-patch-restart.mjs`, `scripts/native-fix110-3.mjs`.
