# Deck Studio 1.1.5

By Fagner Lemes · Suporte: fagner.lemes@gmail.com

Pacotes da versão 1.1.5 para Windows x64. Escolha o instalador completo ou o patch compatível com sua instalação.

## Arquivos

- **DeckStudio-1.1.5-Patch-x64.exe**: atualização menor para a **1.1.4 oficial ou 1.1.4 Fix 1, 2 e 3**. O pacote verifica a base exata antes de substituir arquivos. Não exige aplicar os Fixes intermediários.
- **DeckStudio-1.1.5-x64-setup.exe**: instalador completo, para instalação nova ou atualização das demais versões. Não precisa desinstalar antes.
- `.sig` e `latest.json`: arquivos do atualizador, para publicar junto ao instalador completo. A assinatura é do atualizador, não um certificado Authenticode do Windows.
- **SHA256SUMS.txt**: hashes dos arquivos da entrega. **TERCEIROS.zip**: licenças dos componentes distribuídos.

Escolha um dos dois executáveis. Para a sua instalação atual, 1.1.4 Fix 3, use o patch.

## Novos ajustes

### Aplicativos e Steam

O cliente Steam prioriza sua janela principal identificada, inclusive quando oculta na bandeja. Uma janela auxiliar sem título deixa de provocar a escolha entre janelas. Se a janela principal não estiver disponível, o Deck usa o comando original do botão para solicitar a abertura. Outros aplicativos com múltiplas janelas continuam com o tratamento de compatibilidade existente.

Também reúne as correções anteriores da 1.1.4: o destino original, argumentos e pasta de trabalho dos atalhos são preservados; a identidade da janela fica separada do comando que inicia o aplicativo. É possível importar atalhos `.lnk`, sem precisar selecionar sempre o `.exe`. Se um botão antigo já apontava para `steamwebhelper.exe`, corrija o destino para `steam.exe` ou recrie o botão com o atalho correto do Windows.

### Clima

O campo Cidade e o botão Buscar cidade ficam alinhados; o rodapé tem espaçamento entre os botões e a atribuição. Em janelas estreitas, os controles se acomodam sem se sobrepor.

A busca aceita cidade e estado, incluindo `Santiago`, `Santiago -RS`, `Santiago, RS, Brasil` e `Santiago no Rio Grande do Sul`. Selecione **Santiago · Rio Grande do Sul · Brasil**. A consulta depende de internet e do provedor Open-Meteo.

### Atalho mesmo com o Deck fechado

**Ctrl + Alt + D** continua sendo o padrão: abre o Deck encerrado, recolhe quando visível e restaura quando oculto. A combinação pode ser alterada em Configurações; conflitos são informados sem perder a combinação anterior.

Um pequeno auxiliar de teclado, **DeckShortcut.exe**, permanece ativo mesmo depois de encerrar o Deck, sem carregar sua interface. Ele é registrado na inicialização do Windows como **Deck Studio - Atalho**. Desativar o atalho nas Configurações também encerra o auxiliar e remove sua inicialização. O desinstalador remove esse registro e o arquivo.

Depois da instalação, abra o Deck uma vez para ativar o auxiliar com a sua preferência salva. Se o Windows tiver bloqueado essa entrada na lista de inicialização, será necessário habilitá-la para o atalho funcionar antes da primeira abertura do Deck após entrar no Windows.

### Jogos / FPS

O monitoramento inicia automaticamente quando há um widget de jogos. No modo de seleção **Automático**, acompanha o jogo ativo, sem precisar iniciar o pareamento a cada jogo. Uma escolha manual de processo continua preservada.

Nos três pontos, **Iniciar monitoramento automaticamente** permite mudar essa preferência, que fica salva após reiniciar. **Parar** interrompe somente a sessão atual; alterações em outros widgets não reiniciam a captura por conta própria. Desmarque a opção para impedir a próxima inicialização automática.

O Windows ainda pode pedir autorização para o coletor de jogos. Cancelar essa autorização não inicia uma sequência de pedidos. Esse coletor é independente da autorização dos sensores de temperatura.

## Instalar o patch

1. Conclua ou cancele edições e feche diálogos do Deck.
2. Execute **DeckStudio-1.1.5-Patch-x64.exe** e confira a pasta de instalação.
3. O patch valida a base antes de modificar arquivos. Se o Deck estiver aberto, inclusive na bandeja, fecha e reabre atualizado. Se estiver fechado, abra-o depois.
4. Confira **v1.1.5** no programa, sem a identificação “Fix”.

Perfis, botões, widgets, layouts, aparência, tarefas, abas de Arquivos, clima e dados do navegador são preservados. Sensores e coletor não são reinstalados. O desinstalador é atualizado para reconhecer o novo auxiliar de teclado. Depois do sucesso, o patch mantém o par de recuperação `deck-studio.1.1.4-before-1.1.5.exe` / `uninstall.1.1.4-before-1.1.5.exe` e limpa somente backups antigos com nomes reconhecidos; arquivos desconhecidos são preservados.

As correções acumuladas dos Fixes 1–3, como abas de Arquivos, menu de contexto do Windows, seletor de saída de áudio e atalhos de aplicativos, fazem parte desta versão. O esquema de configuração é 17; a primeira leitura de um esquema anterior conserva o backup correspondente.

## Atualização pelo GitHub

A 1.1.4 reconhece **1.1.5** como versão nova. O atualizador baixa o **instalador completo assinado**; o patch menor é para instalação manual. Publicar somente o patch não atualiza o canal automático: será necessário publicar também o instalador, sua assinatura e o `latest.json` desta entrega em `v1.1.5`, marcada como versão atual.

A consulta diária e o botão verde de atualização permanecem. Uma consulta bem-sucedida já feita no dia pode adiar a descoberta automática até a próxima abertura de outro dia; para consultar imediatamente depois da publicação, use **Configurações → Atualizações**.

## Confirmação no seu computador

Os testes automatizados e nativos usam dados isolados. Depois de instalar, confirme a abertura do Steam real pela bandeja, o atalho físico nos três estados e após entrar novamente no Windows, e a captura FPS/LAT no seu jogo. Não houve reinício do Windows nem teste físico desses casos nesta preparação.
