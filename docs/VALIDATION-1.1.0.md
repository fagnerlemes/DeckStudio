# Deck Studio 1.1.0 — validação

Data: 31/10/2026. Base de desenvolvimento: 1.0.2 Patch Atual.

## Código e interface

- 45 testes de lógica da interface aprovados; build TypeScript/Vite aprovado.
- 45 testes Rust aprovados; um teste de iluminação real ignorado intencionalmente, pois altera as luzes. Migração do esquema 11 para 12 conserva os perfis e cria backup exato da configuração anterior.
- 19 cenários distintos de interface aprovados entre a suíte de regressão e as verificações finais: aparência, fundos, diálogos, arraste de widgets, painel recolhível, espaço reservado e preferência de animação.
- Um seletor incorreto do teste de criação de botão foi corrigido; os três cenários do painel foram reexecutados e aprovados depois disso.
- Página com 12 botões e área antiga preenchida: ao recolher o painel, foi possível criar o 13º botão nas colunas adicionais e recuperá-lo após recarregar. Abrir o menu sobreposto não mudou as posições nem as dimensões dos itens.
- Mouse e eventos de toque emulados conferidos. A reserva impede a ocupação por outros itens, aceita múltiplas instâncias e mantém sua posição ao usar Ajustar espaços.

Evidências locais: `test-results/release110-ui`, `test-results/release110-docking-final`, `test-results/release110-animation-setting`.

## Janela nativa no Windows

- Quatro ciclos de recolhimento e restauração, com animação ligada e desligada. A janela fica oculta e retorna com a geometria e a configuração preservadas.
- Captura real usada pela animação, incluindo o conteúdo do mini navegador. A janela principal não é redimensionada para produzir o efeito.
- Clique durante a transição é atendido. Restauração em tela cheia preserva o estado. A lingueta também foi acionada por eventos de toque via CDP.
- O menu lateral sobreposto oculta temporariamente a WebView nativa do mini navegador e a restaura ao fechar.
- A lingueta só tem permissão para restaurar o Deck; tentativa de carregar a configuração por ela é recusada.
- Espaço reservado criado na interface nativa e persistido pelo backend.

Evidência: `test-results/native-docking-1793474802668/report.json`. Foi usada uma execução debug com dados isolados.

## Instalação e atualização

- Instalador completo executado em diretório isolado, com versão, desinstalador e recursos dos sensores conferidos.
- O motor real do atualizador baixou, verificou a assinatura persistente e executou o instalador sobre uma cópia isolada da 1.0.2. O marcador de dados foi preservado.
- Registro original restaurado; executável e configuração reais conferidos por hash.
- Patch delta validado nas oito bases: 1.0.2 original, Fixes 1 a 6 e Patch Atual. Todas produzem exatamente o mesmo executável 1.1.0 do instalador completo.
- Backups dos executáveis, novo desinstalador, arquivos de sensores e marcador de dados conferidos. Arquivo em uso, base incompatível, binário alterado, reaplicação e conflito no diretório dos sensores são recusados sem modificar a base.
- O serviço de sensores instalado não foi reinstalado nem reiniciado.

Evidências: `test-results/official110-1793474948818/report.json`, relatório `test-results/patch110-*/report.json` identificado em `checks.json` e hashes em `SHA256SUMS.txt`.

## Limites da validação

O toque foi emulado; não houve teste em um monitor touch físico. O posicionamento manual do robozinho sobre a reserva precisa ser conferido pelo usuário com o programa que mantém esse avatar flutuante. O Deck oferece somente a área reservada, sem integração com o avatar.

A animação foi conferida neste Windows e neste conjunto de monitores. Mudanças físicas de monitor e outros drivers gráficos não foram exercitados nesta entrega; se a captura não estiver disponível, a restauração funciona sem o efeito.

Esta versão está preparada para entrega manual. Não foi publicada no GitHub nem aplicada à instalação real durante os testes.
