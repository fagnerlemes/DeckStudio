# Deck Studio 0.4.4

- O material de vidro aprovado no botão foi aplicado a todos os atalhos e aos nove tipos de widget. Reflexo diagonal, borda dupla e luz nas extremidades mantêm o centro escuro. Cada atalho conserva sua cor; ícones e nomes permanecem nítidos. A prévia do editor usa o mesmo material.
- O fundo passa a ter arcos e halos de luz sobre uma base escura. Os sete modelos, a cor personalizada, a intensidade e o desfoque de 0 a 60 px continuam disponíveis e salvos nas mesmas preferências.
- Ao abrir em modo janela, o formato passa a ser **16:9**, conforme o anúncio do novo UPERFECT enviado pelo usuário. O tamanho é reduzido proporcionalmente para caber na área útil do monitor atual, respeitando a barra de tarefas. A janela continua redimensionável. Tela cheia continua usando o monitor selecionado.
- Posições, tamanhos dos widgets, atalhos, ícones, imagens, tarefas e sessões do navegador são preservados. Não há redistribuição automática do painel nem mudança do schema 6.

## Atualizar

Se estiver na **0.4.3**, encerre o aplicativo pelo menu da bandeja e execute **DeckStudio-Patch-0.4.3-para-0.4.4-x64.exe**. Não é preciso desinstalar. O patch aplica um delta binário à base oficial e guarda `deck-studio.0.4.3.backup.exe` para recuperação.

Para primeira instalação ou outra versão, use **Deck Studio_0.4.4_x64-setup.exe**. O instalador completo também permite atualizar sem desinstalação manual. Ambos os pacotes ficam em `output/0.4.4`, com hashes SHA-256 e relatório de validação.

O desenvolvimento e os testes não atualizaram a instalação em uso. Os testes nativos usam uma configuração e um perfil WebView2 separados. O novo monitor físico e o toque nele ainda não foram validados.

## Avaliar os espaços

O tamanho de abertura medido neste computador foi **2304 × 1296** (16:9) no monitor 3440 × 1440. A imagem `preview-16x9.png` acompanha a entrega. O layout inicial com seis sites e nove widgets coube inteiro; os espaços restantes continuam disponíveis para novos atalhos. Seus próprios espaços e posições serão mantidos na atualização; use Organizar ou Ajustar espaços apenas se quiser redistribuir.
