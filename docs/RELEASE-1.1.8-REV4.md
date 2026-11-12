# Deck Studio 1.1.8 · Revisão 4

Correção manual sobre a mesma versão 1.1.8, incluindo todas as melhorias anteriores.

## Correções

- Sincronização reunida em Configurações → Backup e dados, abaixo do backup manual. A entrada separada foi removida.
- Enviar, receber, desconectar e resolver conflitos pedem confirmação em uma janela central, acima das Configurações. Escape fecha apenas a confirmação; o foco retorna ao comando de origem.
- Caminhos longos do Acesso rápido em Arquivos quebram linha dentro do botão, sem alargar o diálogo. O destino permanece inteiro.
- Segurar por 2 segundos um atalho ou uma área livre/cabeçalho de widget ativa Organizar. Movimento, segundo dedo e cancelamento interrompem a espera. Campos, botões, sliders, arquivos e conteúdo do navegador mantêm seus próprios controles. O menu de arquivos por toque continua com 2 segundos.

## Instalação e compatibilidade

Executar `DeckStudio-1.1.8-Patch-Atual-x64.exe`, em `output/1.1.8-rev4`. Concluir ou cancelar edições antes da instalação. Se o Deck estiver aberto, o instalador solicita seu fechamento seguro e o reabre atualizado.

Aceita os executáveis exatos das versões 1.1.5, 1.1.6, 1.1.7 e 1.1.8 original, Revisão 2 e Revisão 3. A candidata fica separada em `releases/1.1.8-rev4`; as bases anteriores permanecem arquivadas. O pacote confere a base antes de substituir o executável e mantém o par de recuperação mais recente.

Perfis, layouts, botões, configurações, sincronização existente, navegador e sensores são preservados. Esquema 18 e backend de sincronização inalterados. Esta revisão usa a numeração 1.1.8 e requer instalação manual; não foi publicada no GitHub nesta tarefa.

Veja `VALIDATION-1.1.8-REV4.md` para testes e limites. SHA-256 do pacote e instruções em `SHA256SUMS.txt`.
