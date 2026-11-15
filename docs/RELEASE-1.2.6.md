# Deck Studio 1.2.4 a 1.2.6 (patches de 15/11/2026)

Série entregue como três patches locais sucessivos sobre a 1.2.3 Revisão 3, todos instalados pelo usuário. Nenhum foi publicado no GitHub (a release pública continua a `v1.2.3`). O estado final é a **1.2.6**; há também o instalador completo 1.2.6.

## 1.2.4 (base: 1.2.3 Revisão 3)
- **Configurações > Integração com o Edge** (`edge_setup.rs`, `EdgeSettings.tsx`): a extensão (`edge-extension/`) e o auxiliar nativo vão **embutidos no exe**. "Preparar integração" grava a extensão em `%LOCALAPPDATA%\com.fagnerlemes.deckstudio\edge-extension`, o auxiliar em `%LOCALAPPDATA%\DeckStudioEdge` e registra o auxiliar para o usuário atual do Edge. O passo final continua manual (carregar a pasta em `edge://extensions`). Mostra "Conectado" quando o canal da extensão existe.
- Botão de **tela cheia no painel** (o navegador cobre o grid inteiro da página; volta ao tamanho do quadro ao trocar de página ou organizar).
- Menu "Sites prontos" (WhatsApp, Discord, Claude): **removido na 1.2.5**, porque quebrava o layout da barra e era equivalente a digitar o endereço.
- Exe `B2BB5A81…F20CD`; patch `DeckStudio-1.2.4-Patch-x64.exe`, SHA-256 `8178B62B256D491B3DCE55121959E3FB0DBCD3E01C3B76EDF1BA59CD85D82E91`.

## 1.2.5 (base: 1.2.4)
- **Abas** no mini navegador: cada aba é uma janela nativa (WebView2, mesmo perfil `browser-data`); só a ativa fica visível. Até 8 abas; links e pop-ups abrem em nova aba; fechar a última deixa uma nova aba. Abas restauradas ao voltar à página/reiniciar (`browser-tabs.json`, só endereços).
- Barra de abas e botão de expandir grandes para toque (40 a 44 px). Barra do navegador de volta ao layout anterior.
- **Permissão de microfone e câmera por site**: antes todo pedido era negado. Agora `on_permission_request` devolve `Default` para microfone e câmera (aviso padrão do WebView2, escolha lembrada no perfil do navegador) e continua negando o resto. O aviso é pequeno para toque; um aviso próprio fica como melhoria.
- Exe `81F270B1…EDDEB`; patch SHA-256 `FBB77C5F027DEEBB6814BA0CFAC1C084A054D3DDADA616A7FE3C2DBBB30F2B1A`.

## 1.2.6 (base: 1.2.5)
- **Nova aba** (`BrowserStart.tsx`): página própria com **Fixados** e **Mais visitados**, blocos de 116 px, menu "⋯" (Fixar, Desafixar, Remover) e bloco "Adicionar" (endereço e nome opcional). A aba nova não tem WebView até um site ser escolhido (`browser_tab` ação `open`).
- **Fixados** ficam em `widget.browser.pins` na configuração do painel (até 24, validados) e portanto entram no **backup manual, na cópia automática e na sincronização**. **Esquema de dados 20** (19 para 20): o Deck guarda `config.v19.backup.json` na primeira abertura; uma versão anterior recusa o painel novo (`validate`, `storage`, `assets`, `sync` e `model.ts` atualizados). Os **mais visitados** são contados por site neste PC (`browser-frequent.json`), fora do backup.
- **Ícones** (`browser_icons.rs`): `favicon.ico` pedido uma vez ao próprio site (HTTPS) e guardado em `browser-icons/`; sem serviço de terceiros; sites locais ou por IP não geram pedido; sem ícone, aparece uma letra colorida.
- **Abas na linha do título** em quadros largos (container query de 640 px do quadro); em quadros estreitos ficam abaixo do endereço.
- Exe `F132C759…E62`; patch `DeckStudio-1.2.6-Patch-x64.exe`, 1.493.549 bytes, SHA-256 `52F7ADC714D54988DCAFEB6C49DF870ACAFA97A0072DAD1ED5DBA7F55917E97B`.
- **Instalador completo 1.2.6** `DeckStudio-1.2.6-x64-setup.exe`, 15.762.783 bytes, SHA-256 `A18014E70ECEFDD5B2432039DAFA1F6D29592EA61D14FBAAA12E09D1762B85B6`, assinatura do atualizador conferida contra a chave do app (com controle negativo). Não publicado.

## Recuperação
Cada patch aceita **uma única base** (o exe da versão anterior) e registra o nome de backup em `rollback.rs` (`BASE_124`, `BASE_125`; sufixos 1.2.5 e 1.2.6). "Reverter última atualização" devolve o exe e o painel anteriores; o que for fixado depois da 1.2.6 se perde nessa reversão.

## Validação
Automatizada: `npm run build`, vitest 93, `cargo test --lib` 101 (novos: formato 20 e fixados, base 1.2.5, ícones, extensão do Edge), teste de download de ícone por HTTPS (`--ignored`), e, por patch, `scripts/test-patch-1.2.x.ps1` em `test-results` (bloqueio, aplicação exata, backups, limpeza, dados preservados, reaplicação, backup preexistente, exe adulterado, bases erradas, instalação real intacta). Conferência visual da barra de abas, nova aba e menu em prévia no navegador.
Manual: o usuário instalou os três patches e aprovou o resultado final em 15/11/2026. Restaurar um backup com fixados e a sincronização com o outro PC **não foram testados**.

## Limites
- `scripts/native-tabs.mjs` (abas, nova aba, frequentes, limite de 8, restauração) existe mas **não foi executado**: o Deck permite uma instância e o do usuário estava aberto.
- Os scripts nativos antigos (`native-fix110*.mjs`, `native-visual-refinements.mjs`) esperam o navegador de janela única e podem precisar de ajuste.
- Os "mais visitados" só contam o que é aberto no navegador do Deck (o histórico do Edge é inacessível).
- O perfil do navegador do Deck é separado do Edge (sem favoritos, senhas ou logins compartilhados); importar favoritos do Edge e salvar senhas no Deck ficaram como ideias.
