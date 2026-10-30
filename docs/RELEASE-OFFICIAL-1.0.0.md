# Deck Studio 1.0.0 — nova edição

Instalador completo para Windows x64, edição de 30/10/2026. Esta edição reúne o visual e as funcionalidades desenvolvidos nas prévias 1.1.0. Não é um retorno à edição antiga de mesmo número e não exige patch.

## Instalação

1. Feche o Deck Studio pela bandeja.
2. Execute `DeckStudio-1.0.0-x64-setup.exe` e conclua a instalação.
3. Abra o programa e escolha seu monitor em Configurações → Tela e inicialização.

O instalador é genérico: não contém perfis, imagens, atalhos nem sessões de outra pessoa. Em um computador novo, ele cria o painel inicial. Dados já existentes ficam fora da pasta do programa e são preservados.

Para o painel pessoal da prévia deste projeto, utilize o arquivo local **Instalar Deck Studio 1.0.0 com meu painel.cmd**, na raiz do projeto. Ele confere o instalador, cria um backup atualizado da prévia, instala e restaura o painel e o perfil do mini navegador. A pasta anterior de dados fica guardada no AppData. Esse procedimento pessoal não faz parte do pacote público. Não desinstale nem apague os dados da prévia antes de concluir a transferência.

## Novidades desta edição

- Visual aprovado com três temas, vidro translúcido, iluminação do fundo e personalização por quadro.
- Editor com redimensionamento responsivo, bloqueios, cópia, Concluir/Cancelar e Desfazer/Refazer; Ajustar espaços é reversível.
- Indicadores de aplicativos, alternância entre janelas e brilho de clique.
- CPU/GPU com uso e temperatura combinados; armazenamento, rede compacta, relógio responsivo e controles rápidos.
- Player com capa quando disponibilizada pela sessão Windows e seleção de player, incluindo preferência por Spotify.
- Mini navegador com vídeo em tela cheia dentro do widget, botão de retorno e proteção de mensagens/menus sobre o conteúdo.
- Configurações por categorias, prévia dos ajustes do tema e consulta de atualizações.

## Atualizações futuras

Abra Configurações → Atualizações → Verificar atualizações. Quando houver uma versão estável mais nova, escolha Baixar atualização e depois Instalar e reiniciar. O Deck valida a assinatura e o número de versão, guarda a configuração antes de instalar e preserva a pasta de dados.

O canal está preparado para `fagnerlemes/DeckStudio` no GitHub Releases. **Nesta entrega local, a publicação no GitHub ainda está pendente de acesso.** Até a publicação, a consulta poderá informar que o canal está indisponível. O mecanismo foi validado com servidor local e instalador real; isso não equivale a um teste do canal publicado.

## Dados e sensores

Os dados ficam em `%LOCALAPPDATA%\com.fagnerlemes.deckstudio`. O backup pela interface inclui o painel e suas imagens; sessões de sites são locais. A transferência testada do perfil WebView2 preserva cookies e armazenamento local no mesmo usuário Windows, mas um site pode exigir nova autenticação.

O leitor integrado não depende de TURZX ou HWiNFO. A temperatura da CPU pode exigir o driver PawnIO e autorização para o leitor em cada computador. A instalação do driver é uma ação separada, iniciada pelo usuário. Sensores sem suporte aparecem como indisponíveis.

## Compatibilidade e validação

Spotify instalado, toque físico, DPI nativo de 150%/200% e Steam totalmente recolhida à bandeja ainda precisam de validação no ambiente de uso. A preferência por Spotify e os comandos têm cobertura simulada; não foram certificados com o aplicativo real. Veja `VALIDACAO.md` para a cobertura efetiva.

O pacote `.sig` é a assinatura do mecanismo de atualização; não é um certificado Authenticode de editor do Windows. `SHA256.json` permite conferir os arquivos. `TERCEIROS.zip` contém licenças e fontes dos componentes de terceiros pertinentes.

By Fagner Lemes
