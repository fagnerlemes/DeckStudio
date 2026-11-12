# Deck Studio 1.2.0 · Fix 5

06/11/2026. Patch cumulativo sobre as bases exatas 1.2.0 original e Fix 1–4. A versão permanece 1.2.0; o rótulo da interface identifica Fix 5. Preservar arquivos anteriores e instalação pessoal.

## Novidades

- **Modo jogo**, pelo botão com ícone de controle na barra superior. Ative e volte ao jogo antes de usar o Deck por toque. Quando ativo, o rótulo “Modo jogo” fica visível. Recebe cliques/toques sem ativação automática da janela principal; não move o cursor nem força outro programa ao primeiro plano.
- O modo começa desligado a cada execução. Desative pelo mesmo botão; entrar em campo de texto ou restaurar o Deck pelo atalho/bandeja/lingueta também encerra o modo para permitir o uso normal do teclado. Não muda o formato dos dados nem sincroniza uma preferência nova.
- **Apagar todas as telas**, imediatamente ao lado de Desligar computador. Solicita standby de vídeo ao Windows após 1 segundo, preservando os tempos de energia configurados e os aplicativos abertos. Retorno por mouse/teclado segue o Windows; não usa tela preta sobreposta nem desativa entrada.
- Inclui as correções anteriores, inclusive atalhos `.lnk` de aplicativos registrados, configurações compactas, diferenciação Widget/Botão, Arquivos com clique duplo do mouse/toque único e Armazenamento com várias unidades. Genie continua removido.

## Validação e limites

O usuário comparou os modos na tela física com Crimson Desert em tela cheia e confirmou que conseguiu continuar jogando somente em “Sem ativar”. O registro nativo mostra o jogo conservando o primeiro plano e o cursor na região do jogo durante vários toques; no modo normal o Deck assumiu o foco. A política validada foi incorporada a `game_mode.rs` e conferida novamente pela ligação entre botão e janela nativa.

Isso não garante todos os jogos ou entradas em WebViews filhas, diálogos do Windows e aplicativos abertos por atalhos. Digitação e restaurar o Deck são saídas intencionais do modo. O botão de standby foi validado com receptor nativo de teste que impede o desligamento real; apagar/acordar as telas físicas ainda requer confirmação após instalar.

## Distribuição

Scripts `build-patch-1.2.0-fix5.ps1` e `test-patch-1.2.0-fix5.ps1`. Pacote em `output/1.2.0-fix5`, base imutável em `releases/1.2.0-fix5/BASE.json`, com hashes da candidata e do patch. A reversão reconhece a base Fix 4 e guarda o trabalho atual em cópia importável antes de restaurar. Sem publicação GitHub ou instalação automática na máquina pessoal.

Ver `VALIDATION-1.2.0-FIX5.md` para resultados e `RODADA-TELAS-E-ENTRADA.md` para o histórico da investigação.
