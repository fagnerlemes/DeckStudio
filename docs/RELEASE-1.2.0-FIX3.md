# Deck Studio 1.2.0 · Fix 3

Patch incremental para a 1.2.0 original, Fix 1 ou Fix 2 oficiais, conferidos por hash. Mantém a versão 1.2.0; o rótulo interno identifica Fix 3. Não é instalador completo nem atualiza 1.1.x diretamente.

## Alterações

- Removidos Genie e efeitos de abertura/fechamento das janelas, incluindo seus controles. Recolher/restaurar agora oculta/mostra diretamente a janela nativa, sem captura nem deformação. A lingueta e sua personalização permanecem.
- O atalho conserva a regra: oculto/recolhido → restaurar; coberto por outra janela → trazer à frente; visível e desobstruído → recolher. Monitor, posição e tamanho permanecem; desconectar o monitor mantém o retorno de segurança para uma tela disponível.
- Retirada a seção dos quatro fundos clássicos em Configurações; imagem de fundo sobe abaixo da paleta. Shaders, cores e editores GLSL/CSS continuam disponíveis. Aparências antigas salvas continuam legíveis para não alterar painéis existentes.
- Barras de rolagem finas e azuladas; lista do mixer mais próxima à borda, com respiro para os controles.
- Arquivos: mouse seleciona com um clique e abre/entra com dois. Toque simples abre, segurar por dois segundos mantém o menu nativo. Teclado e arraste para fora preservados.
- Armazenamento: seleção de várias unidades nas opções. A primeira selecionada aparece no compacto; ampliar largura ou altura revela as demais. Cada unidade informa identificação, uso e espaço. Discos temporariamente desconectados continuam na seleção.

## Instalação

Execute `DeckStudio-1.2.0-Patch-Fix-3-x64.exe`. Conclua suas edições antes de instalar. Se o Deck estiver aberto, o patch fecha com segurança e reabre atualizado. Preserva perfis, layouts, atalhos, dados, sincronização, sensores e demais auxiliares. Mantém o par anterior para reversão e recusa bases adulteradas, incompatíveis e reaplicação.

Para sincronizar um painel com várias unidades selecionadas, atualize ambos os computadores para este Fix 3: versões anteriores não reconhecem o novo campo opcional de unidades. A seleção legada de uma unidade continua compatível na leitura do Fix 3.

Sem publicação GitHub nesta entrega. Não há alteração de foco/toque durante jogos; essa investigação fica para outro patch. O efeito Genie foi retirado, sem compromisso de retorno.

O atalho e a recuperação foram exercitados em cópias privadas. O caso intermitente relatado não foi reproduzido diretamente na instalação pessoal; confirmar no uso real do usuário, inclusive touch físico e monitor portátil.
