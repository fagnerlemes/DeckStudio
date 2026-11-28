# Deck Studio 1.2.10 (instalador oficial no Drive, não publicado no GitHub)

Branch local `melhorias/armazenamento-download`, criada a partir de `claude/1.2.2` (`14c747c`). Sem push. Pedidos do usuário de 25/11/2026, implementados em 28/11/2026. Versão 1.2.10 e instalador oficial gerados no mesmo dia, a pedido do usuário (ver a seção Instalador).

## 1. Widget Armazenamento

**O que mudou**
- Tamanho limitado: largura de **4 a 6** e altura de **3 a 4**, em meias células (4 × 3, 4,5 × 3,5, 6 × 4…). Mínimo 4 × 3, máximo 6 × 4 (`widgetMaximum` em `src/layout.ts`).
- Novo widget de Armazenamento entra com **6 × 3** (`size` em `src/layout.ts`). O Organizar automático (`legacyFitLayout`) também usa 6 × 3. O modelo de referência (`referenceLayout.ts`) continua com 6 × 4, que é o máximo, para casar com a grade fixa de vizinhos daquele modelo.
- Painéis já salvos maiores que 6 × 4 são reduzidos ao carregar (`migrateConfig` em `src/model.ts`, que também roda na sincronização) e na leitura do layout (`resolveLayout`). O canto superior esquerdo não muda e o retângulo só encolhe, então não pode sobrepor vizinhos. **Sem novo esquema de dados** (continua 21): tamanhos menores já eram válidos nas versões anteriores, então a sincronização segue compatível.
- O menu do widget mostra o intervalo real: "Tamanho permitido: de 4 × 3 até 6 × 4 células".
- **Nome da unidade cortado em 6 × 3:** com 3 linhas de altura, o nome passa para o lado do anel, em cima do valor livre (`src/header-121.css`). Em 4 linhas continua acima do anel. O anel e o texto de 6 × 4 foram levemente reduzidos para o "%" não tocar o anel.
- O texto de ajuda das unidades não fala mais em "acima de 9 × 4", que deixou de existir.

**Capturas (depois)**: `docs/concepts/armazenamento-tamanho/tamanhos-depois.png` (4 unidades, com carrossel "1 de 4", Pausar e próxima) e `uma-unidade-depois.png` (uma unidade, sem carrossel). Geradas pela fixture `tests/fixtures/storage-sizes.html` (célula de 60 px do painel sem escala, nomes como `C:\ SSD M2`). A medição automática confirmou nos quatro tamanhos que o nome não fica cortado nem sob o anel ou o valor, que a unidade não transborda e que o carrossel fica dentro do quadro.

## 2. Navegador do painel: downloads

**O que mudou**
- Antes o download era recusado ("Para baixar arquivos, use Abrir no navegador.").
- Agora o arquivo vai **direto para a pasta Downloads do Windows** (pasta conhecida do sistema), sem o diálogo do WebView2 (`src-tauri/src/browser_download.rs`, ligado em `on_download` das abas em `browser.rs`).
- Nome limpo: só o nome do arquivo (nunca um caminho), sem caracteres proibidos, sem nomes reservados (`con.txt` vira `_con.txt`), até 180 caracteres mantendo a extensão.
- Nome repetido: `nome (1).ext`, `nome (2).ext`…
- Nada é aberto ou executado automaticamente.
- Aviso discreto no próprio navegador: "Baixando nome…", "Concluído: nome (pasta Downloads)" com **Abrir pasta** (Explorer com o arquivo selecionado), ou "Não foi possível baixar nome." O aviso de concluído some sozinho em 12 s. O aviso recorta a página nativa em volta dele, sem esconder o vídeo.
- **Abrir pasta** só aceita arquivos que estão dentro da pasta Downloads.
- Reserva: se a pasta Downloads não existir, o Deck abre o link no navegador padrão do Windows e avisa.
- Aba com download em andamento que sai da tela (outra página ou perfil) fica oculta e sem som, mas **não é suspensa**, para o download continuar.
- A webview interna do botão de saída do vídeo (`browser-video-exit`) continua recusando downloads: é uma página local do próprio Deck, que nunca baixa nada.

**Detalhe técnico encontrado no teste**
Quando a conexão cai, o WebView2 retoma o download sozinho (até cerca de 5 vezes), dispara de novo o evento de início e, ao desistir, **não envia evento final**. O Deck reaproveita o mesmo arquivo nas retomadas (em vez de criar `nome (1)`, `nome (2)`…). Se um download já retomado parar de crescer por 20 s, o Deck mostra a falha. Downloads sem retomada nunca são marcados como falha, por mais lentos que sejam.

## Validação (28/11/2026)

**Automatizada**
- `npm test`: 23 arquivos, **104 testes passando**. Os 9 testes novos são `src/storageSize.test.ts` (limites, padrão, aceitação em meias células, redução de painel salvo, ausência de sobreposição, idempotência) e `src/browserDownload.test.ts` (textos do aviso).
- `npm run build`: ok (só o aviso antigo de bloco acima de 500 kB).
- `cargo test --lib`: **115 passando**, 14 ignorados (já eram ignorados), incluindo 7 testes novos de nome limpo, nome único e nome tirado da URL.
- **Teste nativo isolado** `node scripts/native-download.mjs`, com o build de depuração, o Vite em 127.0.0.1:1420, dados, perfil WebView2 e pasta Downloads dentro de `test-results`: **7 de 7**.
  - download vai para Downloads com aviso Concluído e Abrir pasta;
  - nome repetido vira `(1)`;
  - nome com caminho e reservado fica `_con.txt` dentro de Downloads;
  - download longo de 8 s conclui inteiro, sem falso erro;
  - download interrompido mostra erro;
  - Abrir pasta recusa arquivo fora de Downloads;
  - a página continua aberta e sem erro.

  A pasta Downloads real do usuário não foi tocada (conferido).
- **Playwright** (`header-storage-121`, `widgets`, `browser`, `compact-widgets`, `viewport-storage-121-rev2`, `resize`, `widget-placement`): 5 passam e 12 falham, **as mesmas 12 falhas no código original `14c747c`**. São cenários antigos desatualizados, não regressão desta branch.

**Pendente de confirmação manual pelo usuário**
- Armazenamento no monitor real: conferir 4 × 3, 4 × 4, 6 × 3 e 6 × 4 com as unidades reais, o redimensionamento pelas bordas parando em 6 × 4 e um painel antigo maior que 6 × 4 voltando a 6 × 4 sem mexer nos vizinhos.
- Download real: um PDF ou ZIP de um site comum, o aviso, Abrir pasta (abre o Explorer com o arquivo selecionado), um nome repetido, um download grande trocando de página do Deck no meio, e um site que pede login ou abre o download em nova aba.
- O Microsoft Defender ou o SmartScreen podem analisar arquivos baixados; isso é do Windows, o Deck não altera.

## Limites conhecidos
- O aviso aparece só enquanto aquele navegador está na tela. Se o download terminar com o navegador em outra página do Deck, o arquivo é salvo, mas o aviso não aparece depois.
- Uma conexão que trava sem cair (o servidor para de enviar e não fecha) não é marcada como falha, porque não há retomada nem evento do WebView2.
- Fechar a aba ou o navegador durante o download cancela a transferência.
- Dois downloads simultâneos da mesma URL na mesma aba são tratados como o mesmo arquivo.

## Instalador oficial (28/11/2026)

O usuário pediu o instalador já assinado, numa pasta nova do Drive. A versão subiu de 1.2.9 para 1.2.10 (commit `8dbf330`) em `package.json`, `package-lock.json`, `tauri.conf.json`, `Cargo.toml` e `Cargo.lock`. Depois disso o build passou e os testes repetiram 104 JS e 115 Rust passando.

O instalador foi gerado com `npm run package` e a chave de assinatura do local documentado, sem copiar a chave. Em seguida, `node scripts/prepare-full-release.mjs` conferiu a assinatura contra a chave pública do app, o comentário assinado, a versão 1.2.10 e um controle negativo (alterar 1 byte invalida a assinatura).

O `deck-studio.exe` extraído do instalador tem FileVersion 1.2.10 e SHA-256 `90AA2358FB39AF0528876289FDC9E949D91AB887E8F262D6669AE5ADD3899BC3`.

**Pasta no Drive:** `G:\Meu Drive\PROGRAMAS\Deck Studio\Oficial - DeckStudio -1.2.10` (nova). Cópia local em `output/1.2.10-full/`. Conferi os hashes da cópia no Drive.

| Arquivo | Bytes | SHA-256 |
|---|---|---|
| DeckStudio-1.2.10-x64-setup.exe | 15.804.721 | `D9381546C546528D1D72C61CE321B8FE3440F20E3673DDCDE0A105031C0B0021` |
| DeckStudio-1.2.10-x64-setup.exe.sig | 444 | `022740115D71726D159358FE203A3FF5172F7F803C0B6D73815CE75CD7BD7DCB` |
| latest.json | 918 | `5A667F6320B75289D1777B23BFACB233C955A099F703D608CE2E5FD320675CA1` |
| TERCEIROS.zip (o mesmo da 1.2.9) | 8.048.461 | `486133F52EE2972C973F31893F16ADF28CCD046882A345DBCA1BE584E4D544BA` |
| SHA256SUMS.txt | 362 | `AEC213DEF97D169662E097F71889615166D670BF784664B60BB5FF899B0FDA52` |
| LEIA-ME.md | 1.494 | `E59AC4048FBC6BC8CBA8D54A8AFD0DE7B4867F8A00B07A3558973B1D1EE08E45` |

**Não feito**
- Nada foi publicado no GitHub, não houve push e nada foi instalado no Deck do usuário.
- O `latest.json` aponta para `releases/download/v1.2.10/…`, então o atualizador só oferece a versão depois de a release existir.
- Não gerei patch. A base de um patch futuro seria o exe `90AA2358…`, que ainda precisa entrar em `rollback.rs`.