# Atalhos, identificação de janelas e bandeja — validação local

Data: 02/11/2026. Alterações sobre o código 1.1.4 Fix 2. Depois desta validação de código, foi gerado o [Patch 1.1.4 Fix 3](VALIDATION-1.1.4-FIX3.md), com validação separada do pacote. A instalação real não foi alterada e não houve publicação no Drive/GitHub.

## Problemas reproduzidos

- O editor substituía o destino de execução pelo caminho da janela selecionada e descartava argumentos e diretório de trabalho. O teste `application-binding.spec.ts` falhou mostrando a troca de `steam.exe` por `bin\cef\steamwebhelper.exe` e passou depois da correção.
- `applications::execute` recusava iniciar um aplicativo sem janela correspondente quando havia `app_id` vinculado. O teste nativo isolado reproduziu exatamente “Nenhuma janela dessa identidade foi encontrada…”.
- As janelas ocultas eram usadas para informar o estado, mas não entravam nas candidatas a restauração. Um processo existente sem janela visível também causava recusa antes de executar o comando original.

## Comportamento implementado

- O destino original, os argumentos e o diretório de trabalho continuam sendo o comando de abertura. A associação manual grava `application.windowPath` e `appId` separadamente. Mudar o destino limpa o vínculo antigo; remover o vínculo preserva o comando de abertura.
- Atalhos `.lnk` continuam sendo resolvidos sem executá-los na importação. O teste nativo existente confirma preservação dos argumentos e diretório de trabalho.
- O reconhecimento usa caminho completo e, quando fornecida, identidade exata. O cliente Steam também reconhece `steamwebhelper.exe` dentro de `bin` da mesma instalação, com identidade compatível. Atalhos com argumentos para iniciar jogos não usam essa associação; jogos e outras instalações não são associados por título ou ancestralidade de processo.
- Sem janela disponível, aplicativos nativos podem iniciar pelo comando original mesmo com vínculo salvo ou processo em segundo plano. Cliques repetidos durante a abertura continuam limitados por uma espera de 12 segundos.
- Uma janela principal oculta elegível pode ser restaurada, com revalidação de HWND, PID, criação do processo, executável e identidade. Janelas auxiliares sem moldura/menu de sistema não são apresentadas automaticamente. Múltiplas candidatas continuam exigindo escolha.
- `ShowWindowAsync` solicita a restauração sem bloquear a interface. O worker espera por até 500 ms pela visibilidade e só então tenta trazer à frente. Restrições de foco do Windows continuam produzindo uma mensagem e sinalização na barra de tarefas. Referências: [ShowWindowAsync](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-showwindowasync), [SetForegroundWindow](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setforegroundwindow).
- Novos botões continuam usando Alternar. As opções legadas e a associação manual ficam em **Compatibilidade e identificação**, recolhido por padrão. Não foram removidas definitivamente: preservar modos já configurados e validar aplicativos reais precede essa retirada.

## Dados e compatibilidade

Esquema 17 para persistir o caminho da janela separadamente. A leitura do esquema 16 conserva os bytes em `config.v16.backup.json` antes de salvar dados novos. Perfis, conteúdos, layouts e modos antigos são preservados. Importação de backups aceita os esquemas 1 a 17. Validado com dados temporários; os dados reais do usuário não foram migrados nesta tarefa.

Botões cujo destino já foi substituído em uma versão anterior não recuperam automaticamente o comando ou parâmetros perdidos. É necessário corrigir o destino ou recriar a partir do atalho original. Aplicativos web vinculados sem parâmetros de abertura continuam pedindo o atalho original, para não abrir outro perfil por engano.

## Verificação

- `npm run build`: aprovado.
- `npm test`: 60 testes aprovados.
- `cargo test --lib --quiet`: 64 aprovados; três testes nativos opcionais ignorados na suíte normal.
- `npx playwright test tests/application-binding.spec.ts tests/button-editor-layout.spec.ts --workers=1 --output=test-results/application-binding-20261102-green`: três cenários aprovados; editor em 1920×1080, 1536×864, 1440×900 e janelas pequenas. Captura de 1440×900 inspecionada visualmente.
- `cargo build --example application_fixture` e `cargo test native_bound_application_reopens_and_restores_from_tray --lib -- --ignored --nocapture --test-threads=1`: aprovado. O teste copia uma aplicação descartável para diretório temporário; cobre iniciar com identidade vinculada, ocultar/restaurar a mesma janela, restaurar minimizada, encerrar/reabrir e evitar segunda abertura em clique imediato. Limpeza limitada ao executável de teste.
- O aplicativo descartável precisou publicar a identidade explicitamente na propriedade da janela. A falha intermediária do teste não demonstrava perda de identidade pelo Windows ao ocultar. Nenhum mecanismo especulativo de retenção de identidade foi mantido.

## Limites da confirmação

O ciclo completo foi confirmado com uma janela Win32 de teste, não com o Steam real. A associação específica do Steam foi coberta por testes de caminhos/identidades; resta confirmar a integração na instalação real. Não há promessa universal para programas que não ofereçam janela restaurável ou que ignorem uma nova execução para abrir sua interface. Se o Windows negar foco, o Deck respeita essa restrição.

Os testes não substituem validação de instalação/patch. Clima e inicialização do Deck pelo atalho global quando fechado permanecem pendências separadas.
