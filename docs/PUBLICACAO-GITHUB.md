# Publicação e canal de atualização — 30/10/2026

O repositório [fagnerlemes/DeckStudio](https://github.com/fagnerlemes/DeckStudio) é público e contém apenas documentação, capturas e distribuição. O código proprietário, o histórico local, os dados pessoais e a chave privada permanecem locais.

## Releases publicadas

- [1.0.0](https://github.com/fagnerlemes/DeckStudio/releases/tag/v1.0.0): 10 anexos originais da nova edição oficial.
- [1.0.1](https://github.com/fagnerlemes/DeckStudio/releases/tag/v1.0.1): 12 anexos originais, marcada como Latest estável, incluindo instalador completo, patch verdadeiro e `latest.json`.
- Canal: `https://github.com/fagnerlemes/DeckStudio/releases/latest/download/latest.json`.

Os dois arquivos “Source code” gerados pelo GitHub são arquivos da documentação pública, não o código do aplicativo. Os documentos dentro dos pacotes mantêm o estado anterior à publicação; os pacotes não foram reescritos após a conferência dos hashes.

## Validação pública

`scripts/verify-public-releases.mjs` consultou anonimamente as duas releases e conferiu nomes, tamanhos e SHA-256 dos 22 anexos originais, além do conteúdo exato do manifesto servido pelo canal Latest.

`src-tauri/examples/public_update_probe.rs` criou um cliente isolado apresentado como versão 1.0.0 e utilizou o endpoint e a chave pública oficiais do Tauri. Encontrou 1.0.1, baixou 11.292.160 bytes e validou a assinatura. Não chamou instalação. SHA-256 do download: `2C3F3F0F6C6CA650D5C4F926530B59F2EFC102320F45E195FD1C7C26550C9C14`.

Evidências locais em `test-results/github-publication-1793397478338/report.json` e `signed-channel-report.json`. A instalação ativa do usuário não foi alterada.

## Operação nas versões 1.0.0 e 1.0.1

Configurações → Atualizações → Verificar atualizações → Baixar atualização → Instalar e reiniciar. A consulta é manual, sem verificação automática na abertura ou periódica. O polling durante download apenas atualiza o progresso de uma operação já solicitada.

## Apresentação atualizada — 30/10/2026

A pedido do autor, o README público foi atualizado com seis capturas fornecidas da versão 1.0.2, duas composições explicativas e um mockup de uso em tela portátil. Publicação: commit `1565b4036016b54a4c64134dde24d21a73c56615`.

Os diálogos foram recortados para remover as laterais desfocadas. As duas composições preservam os pixels das capturas, com escala proporcional e títulos separados da interface. A tentativa inicial de composição por geração de imagem não foi publicada porque alterava detalhes da UI. O mockup de mesa usa image_gen e é identificado como simulação no README.

Os nove PNGs publicados ficam em `docs/images/` no repositório público. Os antigos dois JPGs saíram da árvore atual; continuam preservados no histórico. Fontes de composição, prints originais, script de renderização e evidência de publicação ficam localmente em `docs/presentation-1.0.2/`. O README, os tamanhos e os hashes Git de todos os arquivos foram conferidos pela API após o envio. Nenhuma release ou pacote do atualizador foi alterado; a Latest continua v1.0.1.

## Capturas anteriores — histórico

`docs/screenshots/painel-1.0.1.jpg` e `aparencia-1.0.1.jpg` foram capturadas na interface nativa 1.0.1 em uma sessão isolada, com os perfis e atalhos padrão, sem sessões de login. A fonte de música foi apontada para Spotify desconectado para não publicar a mídia pessoal ativa. As leituras de hardware da captura são reais; a temperatura da CPU estava indisponível nessa sessão. Nenhuma edição dos pixels foi aplicada.

O README público apresenta o painel e a tela de aparência. As imagens ficam no repositório público, separadas dos anexos selados das releases.
