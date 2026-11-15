# Deck Studio — o que mudou da 1.1.5 até a 1.2.2

Resumo cumulativo para contexto. Escrito em 12/11/2026 a partir dos `docs/RELEASE-*.md` de cada entrega (consulte-os para hashes, bases aceitas e limites de validação). A **1.1.5** é a última versão publicada no GitHub (instalador completo). Da 1.1.6 à 1.2.2 as entregas foram **patches locais** (delta binário sobre bases exatas por SHA-256), sem publicação no GitHub. O instalador completo da 1.2.2 foi gerado depois, em 12/11/2026, e ainda não foi publicado.

Convenção: "Fix"/"Revisão" mantêm o mesmo número de versão; o rótulo aparece na interface (`src/version.ts`).

## 1.1.6 — 03/11/2026
- Jogos pode reduzir a 3 × 3 células (FPS em destaque, LAT abaixo); máximo continua 4 × 5.
- Relógio/calendário/clima: a partir de 8 × 4 mostra hora maior, calendário e clima.
- Aplicativos ocultos na bandeja recebem o comando original de abertura (argumentos e pasta de trabalho), em vez de forçar uma janela vazia.

## 1.1.7 — 03/11/2026 (abertura de atalhos)
- Um executável válido abre sem identificação de janela nem parâmetros extras (uma identidade antiga como MSEdge deixa de bloquear).
- Atalhos `.lnk` importados preservam destino, argumentos e pasta de trabalho. Execução pelo Shell do Windows (`ShellExecuteExW`).
- Novos botões usam "Abrir ou trazer à frente".

## 1.1.8 — 05/11/2026 (original + Revisões 2 a 5)
- **Arquivos:** Este Computador com unidades, barra de endereço editável, voltar/avançar/subir, até 3 abas independentes, menu de contexto nativo, arraste para fora (CF_HDROP, só cópia).
- **Atalhos:** normal 3 × 3 e compacto 1,5 × 1,5 (**esquema de dados 18**, coordenadas em meias células); opção de 15 linhas; atalho de teclado traz à frente / recolhe / restaura; recolher pausa métricas.
- **Rev. 2:** alças de redimensionamento em Organizar; compacto só com ícone; colunas extras nas sobras laterais (até 48); toque de 2,5 s ativa Organizar.
- **Rev. 3:** **sincronização opcional do painel por pasta local** (Google Drive), ambientes Casa/Trabalho, conflitos sem sobrescrita silenciosa (`sync.rs`, `docs/SINCRONIZACAO.md`).
- **Rev. 4:** sincronização movida para Backup e dados; confirmações em diálogo central; toque de 2 s ativa Organizar.
- **Rev. 5:** corrigido o piscar a cada 5 s causado pela consulta da sincronização.

## 1.1.9 — 06/11/2026
- Lingueta dimensionada no monitor certo; Ctrl+Alt+D distingue janela sobreposta de outro monitor.
- Cadeados em widgets e atalhos durante Organizar; texto da interface não selecionável (campos continuam).
- Opção local "Mostrar o Deck na barra de tarefas" (padrão desligada).
- Ajustar espaços: Compactar espaços e Preencher grade; alternância 13/15 linhas com aviso.
- Atalhos de pasta indicam quando o endereço está aberto no Explorador.

## 1.2.0 — 06/11/2026 (original + Fixes 1 a 5)
- **Fundos WebGL/GLSL** próprios (Aurora, Ondas líquidas, Iridescente, Névoa) com editor GLSL validado (`ShaderBackground.tsx`, `shaders.ts`).
- **Central de controles** (ícone no título): volume geral, saída padrão, microfone, Bluetooth e **mixer por aplicativo** (`audio_mixer.rs`).
- **Lingueta discreta** (revela após 0,8 s, recua em 2 s) e preferências de movimento locais.
- **Reverter última atualização** pelo programa (`rollback.rs`), com cópia importável do trabalho recente.
- Fix 1: grade visual durante Organizar. Efeito "Gênio" nos diálogos introduzido (Fix 1–2) e **removido no Fix 3**.
- Fix 3: Armazenamento com várias unidades; Arquivos: clique seleciona, duplo clique abre.
- Fix 4: arrastar atalhos `.lnk` de aplicativos registrados no Windows (ex.: ChatGPT); rótulos "Widget"/"Botão".
- Fix 5: **Modo jogo** (toque sem tirar o foco do jogo, `game_mode.rs`) e **Apagar todas as telas**.

## 1.2.1 — 08/11/2026 (original + Revisão 2)
- Cabeçalho reorganizado: páginas, busca, ferramentas e comandos do sistema juntos; sem a segunda faixa de ferramentas.
- Armazenamento mais denso, carrossel a cada 10 s quando não cabem todas as unidades.
- **Rev. 2:** a folga vertical vira área útil da grade (meia célula); cada unidade de Armazenamento abre sua raiz no Explorador (só raízes de unidade).

## 1.2.2 — 10/11/2026 (original + Revisão 2) — versão atual
- "Organizar Painel" substitui "Editar painel"; Ajustar espaços e histórico (desfazer/refazer) aparecem durante a organização; + Widget e + Botão.
- Arraste de widgets em meias células; troca de widget por grupo com prévia (nenhum tamanho é reduzido).
- Armazenamento: uma unidade até 9 × 4; duas só com largura ≥ 9, altura ≥ 4 e área > 36.
- Arquivos: toque curto abre; toque de 650 ms seleciona sem abrir; ícone Explorer e três pontos (menu nativo).
- **Integração opcional com o Edge** (`edge-extension/`): ativa a aba pelo endereço completo antes de criar outra. Instalação manual da extensão. Confirmada pelo usuário em 14/11/2026: funciona (a "falha" de 10/11 foi teste feito de forma incorreta).
- **Rev. 2:** barra de edição na ordem Desfazer, Refazer, Ajustar espaços, + Widget, + Botão, Cancelar edição, Concluir; menu Ferramentas removido na edição.

## 1.2.3 — 12/11/2026 (posterior a este resumo)
- Widgets em meias células (6 × 3,5), Preencher grade com passo de 0,5 e altura de página de 13, 15 ou 18 linhas (seis atalhos 3 × 3 em coluna). Esquema de dados 19. Detalhes em `RELEASE-1.2.3.md`. Ainda sem instalador, patch ou publicação.

## Pendências registradas
- Aplicativos incorporados no Espaço reservado (Discord/WhatsApp): só anotados, sem protótipo.
- (Resolvido em 14/11/2026: a extensão do Edge funciona; não havia falha.)
- Validação física pendente em itens como apagar telas, monitor portátil, toque/DPI reais (veja os `VALIDATION-*.md`).
- Foco/toque durante jogos além do Modo jogo: pauta em `docs/PAUTA-TOQUE-JOGOS.md`.
