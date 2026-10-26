# Deck Studio 0.4.1

- **Rede:** um único widget com download e upload lado a lado, em B/s, KB/s ou MB/s. Adicione em **Adicionar widget → Rede**. As medições representam o tráfego atual, incluindo rede local; não são um teste de velocidade contratada. As conexões físicas ativas são somadas, sem duplicar VPNs e interfaces virtuais. A coleta pausa quando o painel está oculto ou minimizado.
- **Navegador redimensionável:** em **Opções do navegador → Ajustar tamanho do quadro**, escolha Compacto, Horizontal, Vídeo ou Amplo, ou ajuste largura e altura. Também é possível abrir esse ajuste clicando no navegador em Organizar. A altura de quatro células acompanha Música e Controles rápidos. A opção de preencher aproveita toda a área; desmarcada, a área de navegação mantém 16:9. O vídeo continua respeitando o layout do próprio site.
- **Layout preservado:** mudar o tamanho não desloca os outros blocos. Se houver colisão, o aplicativo pede um tamanho menor ou espaço livre. Os novos atalhos aparecem na posição indicada pelo botão Adicionar, mesmo quando o navegador ocupa parte da grade.
- **Acabamento:** textos de ajuda separados dos botões de imagem e backup; ícone grande da Música reduzido pela metade.

## Atualizar sem desinstalar

Na versão **0.4.0**, encerre o Deck Studio pelo ícone da bandeja e execute **DeckStudio-Patch-0.4.0-para-0.4.1-x64.exe**. O patch valida o executável original, guarda uma cópia para recuperação e aplica o delta. Dados pessoais ficam preservados.

Para uma instalação nova ou outra versão de origem, use **Deck Studio_0.4.1_x64-setup.exe**. A instalação completa também pode atualizar o aplicativo sem desinstalação manual. Os pacotes não têm assinatura digital de distribuição.

O programa instalado e seus dados não foram substituídos durante o desenvolvimento; os testes usam cópias isoladas. A versão e os dois pacotes estão em `output/0.4.1/`.

## Aproveitar a tela

O navegador **Compacto** ocupa seis células de largura e quatro de altura. O widget Rede, com seis por duas células, cabe logo abaixo dele. Essa composição mantém **12 atalhos e nove widgets** na área lógica 24 × 14. Layouts personalizados existentes são preservados: se você já moveu os blocos, use Organizar para encaixar Rede no espaço desejado.

As dimensões e a opção de preenchimento entram no backup do painel. O esquema de dados passa a 5; a migração guarda os bytes originais em `config.v4.backup.json`. Uma versão anterior não deve abrir os dados já migrados. Os cookies dos sites continuam no perfil local do navegador e fora do backup do painel.
