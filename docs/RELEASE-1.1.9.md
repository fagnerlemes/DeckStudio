# Deck Studio 1.1.9 — Patch Atual

Atualização manual sobre as bases oficiais 1.1.5, 1.1.6, 1.1.7 e 1.1.8 original/Revisões 2–5. A compatibilidade é conferida por SHA256 antes da substituição. Bases e hashes em `releases/1.1.9/BASE.json` após empacotamento.

## Alterações

- Lingueta dimensionada no monitor correto antes da aplicação do tamanho físico. A mesma sequência evita ampliação indevida ao posicionar a janela principal entre escalas diferentes.
- Ctrl+Alt+D distingue uma janela realmente sobreposta do simples uso de outro monitor. Recolher e restaurar conservam posição e tamanho; monitor desconectado continua com recuperação acessível.
- Textos da interface não permitem seleção acidental. Campos editáveis e conteúdo de tarefas permanecem selecionáveis; o mini navegador mantém seu comportamento próprio. O menu Adicionar botão não aparece sobre uma área ocupada por widget.
- Cadeados em widgets e atalhos durante Organizar, incluindo compacto e Espaço reservado. Reutilizam bloqueio de posição/tamanho, rascunho, desfazer e cancelar.
- Maximizar/restaurar acompanha o estado nativo, com quadrados sobrepostos na janela maximizada.
- Opção local Mostrar o Deck na barra de tarefas, em Tela e inicialização. Padrão preservado. A bandeja, a lingueta e o atalho continuam disponíveis.
- Tela e inicialização equilibrada em duas colunas; espaçamentos revisados nos seletores e em Compatibilidade e identificação.
- Alternância 13/15 informa quando a área ocupada impede reduzir, sem mover ou cortar itens. Quando a largura limita a escala, explica por que o tamanho visual pode permanecer igual.
- Ajustar espaços oferece Compactar espaços (mantém tamanhos) e Preencher grade (amplia widgets dentro dos limites). Usa a largura útil da página; prévia e avisos refletem bloqueios e impossibilidade de preencher totalmente.
- Atalhos de pasta indicam quando o endereço está aberto no Explorador, por consulta de leitura ao catálogo do Windows. Não modifica a abertura dos atalhos.

## Uso

Execute `DeckStudio-1.1.9-Patch-Atual-x64.exe` e confirme a pasta da instalação. Conclua ou cancele edições antes. O patch preserva dados, perfis, layouts, recursos, sensores e navegador; quando o Deck estiver aberto e liberado para atualização, o auxiliar solicita fechamento e reabre o executável atualizado. Mantém o par de recuperação imediatamente anterior e limpa somente backups antigos reconhecidos após sucesso.

Instalação real, publicação no GitHub e validação física do touch não são realizadas automaticamente. Evidências e limitações em `VALIDATION-1.1.9.md`.
