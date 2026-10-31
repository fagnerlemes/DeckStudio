# Deck Studio 1.0.2 — Patch Fix 3

Patch cumulativo para a **1.0.2 original, Fix 1 ou Fix 2**. A versão continua **1.0.2**. Inclui as correções anteriores; não é necessário aplicar os fixes anteriores primeiro.

## Encaixe de widgets durante o arraste

Em **Organizar**, arraste o widget sobre uma área livre. Se o tamanho atual couber, ele é mantido. Caso contrário, o Deck procura um formato compacto permitido, respeitando as dimensões mínimas de cada widget e as células ocupadas.

A silhueta mostra o tamanho e a posição antes de soltar, por exemplo, **Soltar · 3 × 4**. Ao soltar, posição e tamanho são alterados juntos no rascunho. Esc cancela o gesto; **Desfazer edição** restaura a alteração, e **Concluir** salva. O ajuste não rearranja vizinhos para abrir espaço. As trocas entre blocos do mesmo tamanho continuam funcionando como antes.

Os espaços “Adicionar botão” representam células livres, que também podem receber widgets. Tarefas estreito requer pelo menos 3 × 4 células: um quadrado de botão 3 × 3 só será aproveitado se houver células adjacentes suficientes. Cada widget mantém os limites e a composição responsiva existentes. Botões de aplicativos continuam com tamanho fixo.

## Autorização persistente dos sensores

O novo componente **Deck Studio Sensores** é um serviço do Windows. Após uma autorização inicial, fica disponível ao reabrir o Deck e está configurado para iniciar automaticamente com o Windows. O Deck continua sem privilégios administrativos.

Em outro computador, após instalar o PawnIO quando solicitado, abra as opções de temperatura da CPU e clique em **Autorizar uma vez**. Aceite a solicitação do Windows para instalar o serviço. Não é necessário manter aberto Libre Hardware Monitor, TURZX ou outro programa.

**Neste computador, o serviço já foi instalado e validado durante a preparação deste fix.** A leitura deve aparecer automaticamente ao abrir o Deck atualizado.

O serviço suspende a coleta e fecha os sensores após 30 segundos sem solicitações. A comunicação é local e somente de leitura de temperaturas; não recebe comandos para alterar hardware. Os arquivos ficam em `C:\Program Files\Deck Studio Sensors`, protegidos contra escrita por usuários comuns. Os patches habituais do Deck preservam esse componente. Uma atualização ou reparo do próprio serviço pode exigir nova autorização.

Para remover o componente, use **Configurações do Windows → Aplicativos instalados → Deck Studio Sensores → Desinstalar**. A remoção não apaga perfis do Deck nem remove o PawnIO, que pode ser usado por outros programas.

## Aplicar o patch

1. Encerre o Deck Studio pela bandeja do Windows.
2. Execute **DeckStudio-1.0.2-Patch-Fix-3-x64.exe** e confirme a pasta da instalação.
3. Abra novamente o Deck. O número exibido continua **1.0.2**.

O patch atualiza o executável e acrescenta o leitor em `sensors-1.0.1`. Guarda o executável anterior como `deck-studio.1.0.2-before-fix3.exe`. Preserva os dados do painel, sensores antigos, sessões de sites e desinstalador. A instalação do serviço é uma ação separada, pelo botão de autorização; executar o patch não instala nem reinicia o serviço.

Aplicação manual: não é uma nova versão no atualizador. Nenhum instalador completo novo foi gerado e não houve publicação no GitHub. As pastas das versões anteriores e dos outros fixes foram preservadas.

## Validação realizada em 30/10/2026

- TypeScript/Vite, Tauri debug/release e leitor .NET compilados. Dois testes Rust de seleção de temperaturas Intel/AMD/GPU aprovados.
- Nove testes de lógica da grade aprovados: tamanho mínimo, área livre, bloqueios, preservação de vizinhos e encaixe de Tarefas/Rede.
- Teste de interface aprovou silhueta, tamanho final, Esc, desfazer, concluir e persistência após recarregar. Os três testes de regressão do Fix 2 também passaram.
- Serviço instalado, permissões e proprietário de todos os arquivos conferidos, início automático configurado, reinício pelo Windows validado. Desinstalador testado; serviço reinstalado para uso neste PC.
- Clientes sem privilégios administrativos receberam temperaturas reais de CPU, fecharam e reabriram sem nova autorização; retomada após inatividade validada.
- Prévia nativa do Deck encerrada e reaberta duas vezes, sem chamar autorização: CPU Package e RTX 4070 Ti retornaram temperaturas, com configuração preservada.
- Patch aplicado às três bases compatíveis em cópias isoladas: executável idêntico por SHA-256, novo leitor completo, backup correto e dados de teste preservados. Recusados arquivo em uso, reaplicação, executável modificado, versão incompatível e pasta nova já existente. O serviço ativo não foi modificado pelo patch.

Não houve reinicialização completa do computador nesta validação: conferimos o início automático e reiniciamos o serviço. Toque físico, outras escalas de monitor e sensores em um computador AMD continuam dependendo da revisão nesses equipamentos. A instalação real do Deck não foi atualizada durante os testes.

Evidências locais: `test-results/sensor-service-admin.json`, `test-results/sensor-service-client.json`, `test-results/native-service-1793408600941/report.json` e `test-results/patch102-fix3-1793408904518/report.json`. Capturas: `test-results/widget-fit-preview.png` e `test-results/widget-fit-saved.png`.

## Manutenção

Ordem de compilação: `scripts/prepare-sensors.ps1`, `npm run tauri -- build --no-bundle`, `scripts/build-patch-1.0.2-fix3.ps1`. O primeiro script compila o leitor e o instalador auxiliar do serviço; apenas empacota, sem instalar. O patch usa delta para o executável e inclui os novos arquivos de sensores.

Leitor/serviço 1.0.1 usa o protocolo local somente de saída `DeckStudioSensors.ReadOnly.v1`. A DACL permite leitura aos usuários locais e nega acesso de rede; não concede criação de instâncias do pipe aos leitores. O registro e os binários do serviço exigem administrador para alteração. Referências: [segurança de named pipes](https://learn.microsoft.com/en-us/windows/win32/ipc/named-pipe-security-and-access-rights), [permissões de serviços](https://learn.microsoft.com/en-us/windows/win32/services/service-security-and-access-rights).

Bibliotecas e versões de terceiros permanecem as mesmas; licenças acompanham o leitor e o pacote `TERCEIROS.zip` da 1.0.2 original. O serviço aparece separadamente nos aplicativos instalados para permitir sua remoção independente de um Deck instalado por usuário.

SHA-256 do executável final: `F24A580F3BC067D2CE116DDC07D913780CF1B8F6B03418375A49DC48744059F6`.

SHA-256 do patch: `2EDE5119E51557A48A377196ADBB28FEC5BF8B69CBBF420F5E7EFCF15A43797F`. Tamanho: 6.744.597 bytes. As três bases aceitas estão em `releases/1.0.2-fix3/BASE.json`; futuras atualizações devem distinguir as quatro variantes 1.0.2 por hash.
