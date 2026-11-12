# Lingueta ampliada na primeira ativação — 05/11/2026

Estado: causa reproduzida e isolada. Investigação somente, a pedido do usuário; nenhum patch ou correção de produção nesta tarefa.

## Reprodução

Comando: `node test-results/diagnose-return-tab.mjs` (instância debug com dados e WebView separados; Vite local em 1420).

O teste chama `collapse_deck` com animação desativada, que alcança o mesmo `collapse(app, false)` usado pelo atalho. Não envia teclas físicas nem move o ponteiro. Verifica isolamento por `load_config.dataDir`, preservação da geometria principal e tamanho real da lingueta. O auxiliar `test-results/return-tab-probe.cs` consulta GetClientRect/GetDpiForWindow e move somente a lingueta do PID de teste explicitamente informado.

Foram feitas duas execuções independentes. Relatórios:

- `test-results/return-tab-dpi-1793923759603/report.json`
- `test-results/return-tab-dpi-1793923861169/report.json`

Ambiente lido pelo próprio aplicativo: monitor principal 3440 × 1440 a 100%; secundários 1920 × 1080 a 100%, 600 × 1024 a 100% e 3840 × 2160 a 300%. Nenhuma configuração de monitor foi alterada.

| Situação | Cliente nativo da lingueta | Resultado |
| --- | --- | --- |
| Primeira e segunda exibição nos três monitores a 100% | 38 × 112 px | Correto |
| Primeira exibição no 4K a 300% | 342 × 1008 px, DPI 288 | Erro reproduzido |
| Segunda exibição no mesmo 4K | 114 × 336 px, DPI 288 | Correto |
| Lingueta de teste recolocada em 100%, depois recolher no 4K | 342 × 1008 px | Erro reaparece |
| Lingueta de teste previamente posicionada no monitor 4K, depois recolher | 114 × 336 px | Correto |

O código de saída 1 do diagnóstico indica a regressão detectada, não falha de infraestrutura. Captura `secondary-2-1.png` no segundo relatório reproduz o aspecto do print do usuário. A janela principal conserva posição e tamanho nos ciclos.

## Causa

`src-tauri/src/docking.rs::target` calcula corretamente 38 × 112 unidades lógicas multiplicadas pela escala do monitor de destino. `place_tab` aplica primeiro `set_size(PhysicalSize)` e depois `set_position(PhysicalPosition)`. Na primeira criação, a janela auxiliar nasce no monitor com escala 100%, sem posição de destino explícita. Ela recebe 114 × 336 pixels ainda nessa escala. Ao ser movida ao monitor de 300%, o tratamento de mudança de DPI amplia novamente para 342 × 1008 pixels.

A dependência fixada em Cargo.lock é Tao 0.37.2. Seu tratamento de WM_DPICHANGED converte o tamanho físico atual usando a escala antiga e o multiplica pela nova. A segunda ativação não cruza escalas e, por isso, o mesmo set_size corrige o tamanho.

Hipóteses verificadas: dupla aplicação de escala na transição (confirmada pelo experimento de posicionamento); zoom do WebView (CSS zoom permaneceu 1 e o retângulo nativo já estava errado); CSS ampliando só o conteúdo (o botão preenche o viewport, e ambos acompanham o tamanho nativo). Não é necessário mudar o tema nem a escala do Windows.

## Correção futura

Estabelecer o monitor/DPI de destino antes de aplicar o tamanho físico final e confirmar a geometria após a transição de DPI, antes da exibição. Considerar a natureza assíncrona de set_position: uma simples troca de linhas ainda requer validação. Cobrir criação inicial, reutilização, troca entre monitores a 100%/300%, restauração, desconexão e acesso pela lingueta.

O experimento só reposiciona uma janela de teste; não incorpora uma correção pronta de produção. O binário debug existente foi usado para exercitar o fluxo nativo. Ainda será necessário validar a implementação definitiva e o executável de distribuição. Código `docking.rs` permaneceu intacto (SHA256 A41D11458AEA86FD286330F88603550143A14816396E2E1838BFE0FB1A5892AE). Instalação, dados pessoais e patch 1.1.8 existente não foram modificados.

## Correção 1.1.9
Posicionamento no monitor antes do tamanho físico final, executado na thread da interface. Dez ciclos passaram nos quatro monitores com escalas de 100% e 300%. Consulte VALIDATION-1.1.9.md.
