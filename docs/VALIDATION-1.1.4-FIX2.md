# Deck Studio 1.1.4 · Fix 2 — validação local

01/11/2026. Escopo autorizado: menu tradicional do Windows no widget Arquivos por clique direito ou toque mantido por dois segundos; escolha de saída de áudio substituindo o botão de silenciar nos Controles rápidos; geração do Patch Fix 2. Versão numérica 1.1.4, rótulo v1.1.4 · Fix 2. Sem instalação sobre os dados reais, publicação ou cópia para Drive nesta entrega.

## Resultado e base

| Artefato | SHA256 |
| --- | --- |
| Base 1.1.4 Fix 1 | `A04B0E31BBCF812A075C17F1DF9E99537856799A5B0F6F5E4D79BD7A67EF90D5` |
| Executável Fix 2 | `1C49EF930CAFB137F7362AA33BCB1EB7E530382EF26AD01BF928D056D51EF145` |
| Desinstalador preservado | `CACAA67BCC828C92227FEF92B28FD61DA341D225D6F076B699B9CF5C579ADC54` |
| Patch final | `61A3A0FC1399657F96FBD4B942BBB012F3A02DC5556728314A155265DC2E4A09` |

Pacote: `output/1.1.4-fix2/DeckStudio-1.1.4-Patch-Fix-2-x64.exe`, **1.320.131 bytes**. A pasta contém também LEIA-ME.md e SHA256SUMS.txt. Base compatível confirmada por hash da instalação real e de `releases/1.1.4-fix1`. Candidata e manifesto em `releases/1.1.4-fix2`; versões anteriores preservadas. Esquema de configuração permanece 16; recursos e desinstalador não mudam.

## Comportamento e revisão visual

Consultadas design-taste-frontend e emil-design-eng. Respeitada a exclusão de aplicativos da primeira; a segunda orientou estados, alvos de toque e coerência com o diálogo Bluetooth. Não houve redesenho do Deck.

| Before | After | Why |
| --- | --- | --- |
| Botão de áudio silenciava o sistema | Abre Saída de áudio, com lista e saída atual destacada | Alternar caixas e fones diretamente no painel |
| Clique direito em Arquivos podia alcançar o menu do canvas | Evento isolado e menu nativo por arquivo | Opções aplicadas ao item correto |
| Toque longo podia disparar o menu do WebView ou abrir o arquivo ao soltar | Temporizador de 2 s, cancelamento ao rolar e supressão da abertura residual | Tornar o gesto previsível em touch |
| Diálogo dentro de widget compacto poderia herdar a orientação dos botões | Botões horizontais de pelo menos 44 px; nomes e rodapé quebram linhas | Manter legibilidade e operação em janelas pequenas |

## Interface e testes automatizados

- `npm test`: **60 testes em 14 arquivos aprovados** após as alterações finais.
- Rust: **60 aprovados, 2 ignorados** na suíte normal. Os ignorados são o teste físico de SignalRGB e o smoke nativo de áudio, executado separadamente abaixo. Essa suíte foi compilada antes da última adição da pré-checagem de metadados; a pré-checagem foi coberta pelo build final e pelo teste nativo de arquivo inexistente.
- `npx playwright test tests/audio-output.spec.ts tests/files-weather.spec.ts tests/bluetooth-dialog.spec.ts tests/compact-widgets.spec.ts tests/resize.spec.ts --output=test-results/fix2-ui-final-1`: **17 cenários aprovados**. Troca de saída usa IPC simulado; toque usa eventos emulados do navegador.
- Áudio: troca por mouse/toque entre duas saídas, seleção confirmada, ausência de comando mute, preservação de volume/microfone, falha e desconexão, lista vazia, leitura com erro e abertura das configurações do Windows. Botões e rolagem horizontal conferidos em 1280 e 380 px; screenshots inspecionados visualmente.
- Arquivos: clique direito e Shift+F10 sem abrir Adicionar botão; ausência de menu aos 1900 ms e abertura aos 2000 ms; supressão do contextmenu de touch; soltura sem abrir arquivo; próximo toque abre normalmente. Rolagem, pointercancel, segundo dedo e troca de aba cancelam o gesto.
- `cargo check`, build Tauri debug e build release `npm run tauri -- build --no-bundle` aprovados. Vite emitiu aviso de chunk JS de 500,84 kB; não é falha de compilação. Não houve alteração de fontes depois do build release usado no pacote.

## Integração real com Windows

Instâncias debug usaram dados e WebView privados. O caminho retornado por `load_config` foi verificado antes de agir ou fechar a instância. A instalação real não foi usada como destino de teste.

`test-results/native-file-menu-1793585506581/report.json`: passed true, sem erros de página. Enumeração Core Audio retornou cinco saídas ativas. Pela interface, foi conferida a saída Realtek atual e a presença do fone G522 e saídas de monitor; diálogo fechado sem trocar dispositivo ou volume. Clique direito em Nota.txt abriu o menu tradicional; Escape fechou e liberou o widget. O auxiliar de atualização retornou **20** enquanto o menu estava aberto. Arquivo inexistente e coordenadas inválidas retornaram erro sem menu ou bloqueio da interface.

`test-results/native-file-menu-1793584752555/manual-done.json`: menu nativo e **Propriedades de Nota.txt** abertos com mouse via Computer Use. Caminho e conteúdo eram da fixture; diálogo cancelado e widget liberado. O conteúdo do arquivo permaneceu idêntico. Esse teste antecedeu apenas a pré-checagem de metadados, sem mudança no contrato do menu.

`audio_outputs::tests::native_policy_contract_keeps_current_routes`, executado explicitamente com `--ignored --exact --nocapture`: **1 aprovado**. Enumerou hardware real, criou PolicyConfig e reaplicou cada rota de reprodução atual a ela mesma; IDs antes/depois idênticos. Confirma a ABI nesta instalação, sem troca física entre dispositivos.

## Pacote e reinício

Build em `test-results/patch114-fix2-build-1793585932622`. Script verifica base, versão, data de compilação e desinstalador; modifica somente o marcador de bundle NSS e gera o delta NSIS. NSIS/GenPat executados fora do sandbox devido às limitações conhecidas da ferramenta de 32 bits.

`test-results/patch114-fix2-1793585945902/report.json`: **passed true**, executando o pacote final somente em cópias temporárias:

- Base Fix 1 produz exatamente o hash da candidata.
- Executável bloqueado recusado sem modificar originais ou limpar backups.
- Reaplicação com/sem backup, 1.1.4 original, versões anteriores e executável adulterado recusados.
- Backup preexistente preservado. Após sucesso, somente backups históricos reconhecidos são limpos, mantendo o par anterior before-fix2.
- Marcadores de dados, guia, WebView, sensores e coletor preservados; desinstalador idêntico.
- Hash e processos da instalação real inalterados; serviço de sensores permaneceu com PID 5012.

`test-results/patch114-fix2-restart-1793585826511/report.json`: **passed true**. Mesmo NSIS de produção, executável debug isolado e delta de teste. Diálogo de edição bloqueou auxiliar/patch sem fechar o Deck. Após cancelar e ocultar na bandeja, o patch encerrou a instância cooperativamente, aplicou o delta e a reabriu visivelmente. Configuração preservada byte a byte, backups e arquivo desconhecido preservados. Esse teste não equivale a executar a candidata release nos dados do usuário; o delta final foi validado separadamente acima.

## Limites e decisões técnicas

- Toque físico e reprodução audível alternando caixas/fones ainda dependem de teste do usuário. Não foi desligado Bluetooth, alterada a saída real ou instalado o patch durante esta validação.
- Core Audio enumera apenas endpoints ativos de reprodução. A troca usa o contrato interno PolicyConfig para os papéis console e multimídia, confirmando a seleção por nova leitura. Em falha, tenta restaurar somente papéis ainda apontando para a requisição. Comunicação e microfone não são alterados. A API interna pode variar entre versões do Windows; existe erro explícito e Abrir no Windows como alternativa.
- Aplicativos com roteamento próprio podem manter a saída deles. O volume acima de zero retira um mute anterior do sistema, evitando deixar o áudio inacessível após retirar o botão de silenciar.
- Menu Shell e mensagens IContextMenu2/3 permanecem no STA da UI, sem mutex de configuração/navegador durante o menu. Metadados são consultados fora da UI com o timeout existente; extensões de terceiros ainda podem ter a mesma demora que no Explorer.
- Menu usa CMF_NORMAL. Não oferece o renomear embutido do Explorer, que requer IShellView; os verbos e extensões disponíveis dependem do Windows e do arquivo. Permissões/confirmações continuam sob controle do Shell.

Referências técnicas: [Microsoft MMDevice](https://learn.microsoft.com/en-us/windows/win32/coreaudio/mmdevice-api), [propriedades dos dispositivos](https://learn.microsoft.com/en-us/windows/win32/coreaudio/device-properties), [InvokeCommand](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nf-shobjidl_core-icontextmenu-invokecommand), [CMINVOKECOMMANDINFOEX](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/ns-shobjidl_core-cminvokecommandinfoex), [discussão do contrato privado no windows-rs](https://github.com/microsoft/windows-rs/issues/1355) e [declaração IPolicyConfig no AudioDeviceCmdlets](https://github.com/frgnca/AudioDeviceCmdlets/blob/master/SOURCE/IPolicyConfig.cs).
