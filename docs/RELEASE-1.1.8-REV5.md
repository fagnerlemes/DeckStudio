# Deck Studio 1.1.8 · Revisão 5

Patch de correção, mantendo a versão 1.1.8 e todas as melhorias anteriores.

Corrige o piscar dos controles do topo e dos widgets Relógio e Arquivos a cada cinco segundos. A consulta da pasta de sincronização ocorria com o mesmo estado de bloqueio visual utilizado para salvar o painel, deixando os controles esmaecidos mesmo sem mudanças.

Agora a consulta ocorre em segundo plano. Somente quando há mudanças a sincronizar, e nenhuma edição ou janela aberta, o Deck executa a transação com as proteções existentes. Uma edição iniciada durante a consulta é respeitada. Conflitos continuam exigindo escolha do usuário.

## Instalação

Executar `DeckStudio-1.1.8-Patch-Atual-x64.exe`, em `output/1.1.8-rev5`. Aceita por hash as bases 1.1.5, 1.1.6, 1.1.7, 1.1.8 original e Revisões 2, 3 e 4. Inclui as correções de sincronização dentro de Backup e dados, confirmação central, caminhos longos e toque de 2 segundos.

Concluir ou cancelar edições antes de instalar. Caso o Deck esteja aberto, o patch tenta encerrá-lo com segurança e reabri-lo atualizado. Perfis, layouts, atalhos, configurações de sincronização, navegador, sensores e desinstalador são preservados. Esquema de dados permanece 18.

Revisão local identificada como Revisão 5; atualização manual porque o número continua 1.1.8. Nenhuma publicação no GitHub nem instalação real foi executada nesta tarefa. Bases e pacotes anteriores ficam preservados.

Evidências e limites: `VALIDATION-1.1.8-REV5.md`. Hashes: `SHA256SUMS.txt` junto ao pacote.
