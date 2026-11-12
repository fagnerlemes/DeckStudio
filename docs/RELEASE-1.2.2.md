# Patch 1.2.2 — escopo e validação

## Alterações

- Organizar Painel substitui Editar painel. Ajustar espaços e histórico de edição ficam fora do mini menu e aparecem durante a organização.
- + Widget no mini menu e Adicionar widget no menu de inclusão.
- Quadros Adicionar botão não cobrem a grade durante a organização.
- Arraste de widgets aceita meias células, preservando dimensões. Corrigido arredondamento de posições que pulava faixas estreitas.
- Troca de widget por grupo com prévia das posições: somente itens totalmente cobertos pelo destino, sem bloqueios, que caibam no espaço de origem. Nenhum tamanho é reduzido nessa troca; itens externos não são movidos.
- Armazenamento prioriza uma unidade até 9 × 4. Duas apenas quando largura >= 9, altura >= 4 e área > 36 células. Conteúdo maior e adaptado à largura, carrossel de 10 s e abertura individual preservados.
- Arquivos: clique seleciona; clique duplo abre. Toque curto abre; toque prolongado de 650 ms seleciona sem abrir, revelando ações. Ícone Explorer abre a pasta (ou seleciona o arquivo); três pontos abre o menu de contexto nativo. Botão direito e Shift+F10 preservados.
- Integração opcional com Edge: extensão local e auxiliar nativo ativam uma aba pelo endereço completo antes de criar outra. O auxiliar comunica-se somente por pipe local restrito ao usuário. Requer instalação manual da extensão; sem ela, continua a abertura normal pelo Windows. Um perfil Edge por vez. Não lê conteúdo nem envia lista de abas ao Deck.

## Fora do escopo

Aplicativos incorporados no Espaço reservado (Discord/WhatsApp) permanecem somente anotados, sem protótipo, conforme confirmação de 09/11/2026. Não instalar automaticamente o patch ou extensão no ambiente pessoal.

## Evidências

- Teste de meia célula falhou antes da alteração (esperado y=0,5, recebido y=1); passou depois.
- 84 testes frontend passaram.
- 93 testes Rust passaram; 10 testes nativos interativos permanecem ignorados.
- Testes de interface de organização, quantidade de unidades, carrossel e gesto de toque passaram em perfil isolado.
- Extensão: endereço existente ativa; endereço diferente cria; protocolo local é recusado. Teste com APIs simuladas.
- Auxiliar Windows: comunicação named pipe / native messaging passou com navegador simulado. Não comprova instalação no Edge pessoal.
- Pacote concluído: oito bases de origem aprovadas em instalações isoladas. Relatório final em VALIDATION-1.2.2.md.

## Referência da integração

Microsoft: https://learn.microsoft.com/en-us/microsoft-edge/extensions-chromium/developer-guide/native-messaging
