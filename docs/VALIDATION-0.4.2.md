# Validação 0.4.2 — 26/10/2026

## Funcional e visual

- 13 testes Vitest: migração do player sem mover vizinhos, desfoque padrão/zero, encaixe em faixas completas com e sem Rede, 12 atalhos quadrados, ausência de colisões, conteúdo preservado e regressões de URLs/organização.
- 17 testes Rust; Clippy com `-D warnings`. Migração e backup preservam os bytes originais, tarefas, perfis e posições. O tamanho antigo da música migra em seu próprio lugar. Desfoque maior que 60 é recusado.
- Nove cenários Playwright/Edge: CRUD, páginas/perfis, foco, organização, navegador, widgets, calendário, temas, configurações e refinamentos. Encaixe conferido em 2560 × 1600, 1707 × 1067 e 1280 × 800. Busca centralizada por geometria; nome e opções do perfil na lateral; Bluetooth no widget; música com altura de um atalho. Configurações usam duas colunas em 1707 px e uma em 800 px, com rodapé acessível. Desfoque 0 e 60 persiste após recarregar; cancelar não altera a preferência; texto sem filtro.
- WebView2 nativo: vídeo WebM local mudo preenche apenas o viewport filho. Com o Deck em janela, posição (648, 50), tamanho 2160 × 1349 e estado permaneceram iguais; com o Deck em tela cheia, 3440 × 1440 permaneceu em tela cheia depois de sair do vídeo. Teste físico de Esc com o foco no vídeo aprovado nos dois casos; captura Windows confirmou vídeo dentro do quadro. A entrada em fullscreen foi feita por clique real. O teste padrão automatizado usa a API para sair; a variável `DECK_STUDIO_MANUAL_FULLSCREEN=1` aguarda a conferência com teclado Windows.
- Regressões nativas aprovadas: navegação, digitação, vídeo, voltar/avançar, página inicial/última URL, cookies fictícios, reinício, restauração do backup e dimensões da superfície com erro inferior a 3 px. Sites remotos continuam sem acesso ao IPC local e a protocolos de arquivo. Rede mostra leituras físicas, pausa quando minimizado e retoma corretamente.
- Backup/ícones nativos: esquema 3 migra para 6 sem perder o original; caminho ausente pode ser corrigido, ícone do executável vira PNG persistido. Desfoque zero sobrevive a exportar/restaurar; 60 é salvo pela interface; 61 é recusado. Pesquisa Iconify, conversão para PNG e atribuição salvas offline aprovadas.
- Instalador completo e patch binário reais aprovados em diretório isolado. Patch 0.4.1→0.4.2 produz exatamente o mesmo SHA-256 do executável instalado completo. Backup do executável anterior, arquivos adicionais e registro de versão verificados. Versão já atualizada, base adulterada e arquivo bloqueado são recusados sem alteração; base avulsa oficial também atualiza. Registro original restaurado e hashes do executável/configuração do usuário preservados.

## Revisão visual

| Antes | Depois |
| --- | --- |
| Pedido de tela cheia do vídeo alterava o painel inteiro | Vídeo ocupa somente o viewport do mini navegador; Esc preserva a janela |
| Busca à esquerda e título do perfil repetido abaixo | Busca centralizada e opções junto ao perfil ativo na lateral |
| Música ocupava 8 × 4 células | Player de 6 × 3, equivalente a dois atalhos lado a lado |
| Player menor deixava faixas estreitas vazias | Ajustar espaços distribui a fileira e amplia Controles/Tarefas quando há sobra |
| Configurações em uma coluna comprida, texto pequeno | Duas colunas, texto de 13–18 px por hierarquia e rodapé fixo |
| Desfoque fixo | Controle de 0 a 60 px com persistência e backup |
| Bluetooth no topo e Configurar tela no widget | Bluetooth junto de áudio e microfone em Controles rápidos |

## Evidências

- `scripts/native-browser.mjs`: `test-results/browser-native-1793060817923/report.json`, aprovado com Esc físico via computer-use, em janela e tela cheia.
- `scripts/native-assets.mjs`: `test-results/assets-native-1793061039549/report.json`.
- UI: `npm run test:ui -- --output=test-results/ui-final-042-fit`, nove aprovados. Capturas `settings-042.png`, `background-no-blur-042.png`, `background-max-blur-042.png` e `fitted-panel-042-<largura>.png` em `test-results`.
- Build nativo de teste: `npm run tauri -- build --debug --no-bundle`. Usa dados isolados; a compilação release desabilita essa substituição de pasta.
- Pacotes: `npm run package`, `scripts/test-release-0.4.2.ps1 -StageOnly`, `scripts/build-patch-0.4.2.ps1`, `scripts/test-release-0.4.2.ps1`. Relatório final copiado à pasta de entrega.
- Relatório dos pacotes: `test-results/release-1793061279586/report.json`. Executável instalado final SHA-256 `054605A8D8177EDDBA707441F8C378EEB94518F94AF53DD041846F5B49BAB71C`.

## Limites da conferência

O UPERFECT físico ainda não foi testado. A interface foi verificada nas resoluções indicadas e no Windows atual. O teste de vídeo usa uma página e um vídeo locais; não usa login pessoal nem automação do YouTube. Áudio/microfone/Bluetooth não foram alterados no computador e o desligamento não foi acionado. Os testes funcionais são da compilação debug empacotada; a validação de distribuição executa o instalador e patch release reais em cópias isoladas.

CDP não aciona o acelerador nativo Esc do WebView2; também houve travamento de preparação de screenshots durante fullscreen. Por isso, Esc e a captura do vídeo foram verificados pela automação Windows com foco real no filho. Nenhum código de site nem API JavaScript foi substituído para contornar esses testes. A correção é restrita ao evento nativo do runtime Tauri, com fonte e licenças incluídas em `src-tauri/vendor`.
