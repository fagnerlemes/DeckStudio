# Deck Studio 1.2.9 — candidata privada v2

- No Organizar Painel, **Adicionar** reúne Widget e Botão. **Ações** reúne seleção, cópia para outra página ou perfil e ajuste de espaços. Cancelar edição e Concluir continuam no cabeçalho.
- A grade mantém suas dimensões ao entrar em edição. Nos atalhos compactos, o seletor fica no canto superior esquerdo e o cadeado no canto superior direito.
- A cópia em lote informa quantos atalhos cabem antes de confirmar, segue a ordem visual e mantém os restantes selecionados. Concluir salva o rascunho.
- O diálogo de aparência dos widgets tem prévia compacta, seis ajustes e rodapé sempre acessível. Na tela cheia do player, o recorte do WebView2 acompanha o arredondamento individual do quadro.

## Pacote e aprovação

Após testar a proposta final, o usuário confirmou “ficou ok” e autorizou documentar, fazer o commit e entregar a candidata no Drive. Versão do aplicativo 1.2.9, esquema 21. O pacote local fica em `output/1.2.9-v2-full` e a pasta privada é **Candidata - DeckStudio-1.2.9 - v2**. A candidata pública anterior tem outro hash.

O arquivo `DeckStudio-1.2.9-x64-setup.exe` é uma cópia exata do instalador testado com o nome `DeckStudio-1.2.9-Menus-x64-setup.exe`, 15.799.163 bytes, SHA-256 `0400641E8AA31544D365DBED9EA75116D20403EE60015D3B37DDD48405CEE523`. Executável interno extraído: `7F333D4686083A9CBA9BBA98ECDF9A545C8FC134A029384796ED08BC6841016C`. Assinatura do atualizador verificada contra a chave pública com controle negativo.

## Validação

95 testes unitários, build e cenários de interface de cópia completa, cópia parcial e geometria passaram. O cabeçalho foi conferido em larguras de 640 a 1920 px, com o menu abaixo do botão e a grade de 18 linhas estável. A correção do recorte de vídeo foi medida no build de depuração com dados isolados a 100% de DPI. A aprovação manual foi geral; não houve confirmação individual de cada cenário, nem teste automatizado de arraste.
