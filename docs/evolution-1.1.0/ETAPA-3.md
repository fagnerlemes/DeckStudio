# Deck Studio 1.1 — editor com rascunho

Prévia **1.1.0-alpha.3**, 29/10/2026, branch `codex/evolution-1.1.0`.

A etapa 3 acrescenta edição reversível ao painel. A oficial permanece em 1.0.0; a prévia usa a pasta de dados separada de desenvolvimento.

## Como usar

1. Clique em **Organizar**. As posições e os tamanhos permanecem iguais.
2. Arraste, redimensione, adicione, remova ou edite elementos. As mudanças ficam no rascunho.
3. Use **Desfazer** / **Refazer**, ou Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y. Um arraste completo é uma ação. Esc cancela somente o gesto em andamento.
4. Clique em **Concluir** para gravar ou **Cancelar edição** para carregar novamente o painel salvo.

O histórico mantém até 30 alterações da sessão e termina ao concluir/cancelar. Uma nova alteração depois de desfazer apaga a sequência de Refazer. A navegação entre perfis/páginas e as configurações gerais ficam indisponíveis durante a edição. A cópia para outras páginas continua disponível pelo menu do elemento.

Ao fechar a janela durante a edição, inclusive quando o fechamento estava configurado para encerrar diretamente, o Deck oferece continuar editando, salvar ou descartar antes da escolha de fechamento. O menu Encerrar da bandeja usa a mesma proteção. Não há recuperação de rascunho após encerramento forçado do processo ou queda de energia.

## Bloqueio e cópia

- **Bloquear posição e tamanho**, no menu do elemento, impede movimento, troca de lugar e redimensionamento. Também vale para teclado, controles de tamanho do navegador e distribuição automática. Desbloquear é uma alteração reversível.
- **Copiar para outra página** permite escolher o perfil e a página de destino. Atalhos levam imagem, ação e preferências; widgets levam suas configurações e tarefas. A cópia recebe identificadores novos, começa desbloqueada e ocupa um espaço livre.
- O limite de 12 atalhos e de widgets por página é respeitado. Um widget já presente no destino não pode ser duplicado. A sessão do site, cookies e a última URL do navegador não são clonados pela cópia do widget.
- Bloqueio protege geometria, não impede a edição do conteúdo nem a remoção explícita do elemento.

## Ajustar espaços

A distribuição busca diferentes ordens de encaixe, preservando os retângulos bloqueados. Os demais elementos podem mudar posição e tamanho, como informado na prévia. Sobras estreitas podem ser absorvidas por widgets responsivos; áreas capazes de receber um atalho 3 × 3 não são ocupadas apenas para esconder o vazio. Não há placeholders decorativos no encaixe.

Com blocos bloqueados, o modelo Studio usa o encaixe dos espaços restantes em vez de deslocá-los para a posição da referência. Um bloqueio pode impedir eliminar todas as sobras. O diálogo explica a restrição; desbloquear permite testar outra distribuição. O algoritmo é limitado e determinístico, não uma garantia matemática do melhor empacotamento possível.

Dentro de Organizar, aplicar uma distribuição altera o rascunho e participa de Desfazer/Refazer. Fora de Organizar, mantém a aplicação imediata com **Desfazer ajuste**, introduzida na etapa 1. Abrir o editor não dispara ajuste automático.

## Dados e implementação

- `editing.ts` mantém snapshots imutáveis, histórico limitado, cópia e combinação das alterações com a configuração mais recente.
- Ao concluir, apenas campos editados substituem os atuais. Alterações independentes em tarefas, outras páginas e preferências são preservadas. Conflito no mesmo campo ou falha ao gravar mantém o rascunho e mostra o erro.
- `Page.locked` é validado em Rust: aceita somente IDs de itens presentes, sem repetições. IDs removidos são retirados dos bloqueios no commit.
- O esquema passa de **8 para 9**, sem rearranjar layouts antigos. O armazenamento preserva os bytes anteriores em `config.v8.backup.json` antes da primeira gravação migrada. Esquemas anteriores continuam migráveis. Para retornar à alpha.2 ou à oficial, é necessário recuperar também o backup compatível com a versão escolhida; trocar apenas o executável não converte os dados para trás.
- O fechamento nativo recebe o estado de edição por um comando restrito à WebView principal. Páginas externas permanecem sem acesso aos comandos do aplicativo.
- Nenhuma nova dependência, serviço residente ou coleta de sensores foi acrescentada.

## Verificação

Os totais e o hash do executável estão em `checks-etapa-3.json`. `native-stage-three.json` registra a conferência do executável Windows; `dashboard-etapa-3.png` mostra o editor real.

Cobertura: histórico e limite de 30 alterações; arraste único e cancelado; ponteiro secundário ignorado; falha de gravação; combinação de tarefas recebidas durante a edição; conflito de edição; cópia com novos IDs e bloqueio de duplicatas; posições bloqueadas; espaços utilizáveis; migração 8 → 9 com backup idêntico; recarga e fechamento nativo.

O teste nativo usa dados e perfil WebView próprios e aciona os controles renderizados para verificar IPC, arquivos e fechamento real. Neste runtime, comandos remotos de ponteiro deixam de chegar à página principal após sua recarga; por isso, mouse/teclado/arraste foram verificados separadamente no Edge. Não se apresenta esse teste como validação de toque físico ou de DPI nativo de 150%/200%.

Composições de seis/doze atalhos e geometria ao entrar em Organizar foram verificadas entre 1280 × 720 e 3840 × 2160, incluindo 2560 × 1600. Temperatura, seleção de mídia e desempenho comparativo com a oficial não foram revalidados nesta etapa.

Para reproduzir: `npm test`, `cargo test --manifest-path src-tauri/Cargo.toml`, `npm run test:ui -- --workers=1`, `npm run tauri -- build --debug --no-bundle` e `node scripts/native-stage-three.mjs`.

## Continuidade

Abra **Abrir prévia 1.1.cmd** na raiz do projeto para avaliar o editor. A etapa 4 é o acabamento completo do visual aprovado, incluindo temas e propriedades individuais. A etapa 5 reúne os dados visuais restantes, como capa de música. Instalador completo, patch real 1.0.0 → 1.1.0, hashes e cópia no Drive serão entregues na candidata da etapa 6; nenhum pacote oficial foi substituído nesta etapa.
