# Deck Studio 1.0.2 — Patch Fix 4: Iluminação

Adiciona somente uma funcionalidade nova: o widget **Iluminação**, integrado ao SignalRGB Pro. O pacote é cumulativo para as quatro bases 1.0.2 e mantém as correções dos Fixes 1, 2 e 3. A versão exibida continua 1.0.2.

## Como usar

1. Encerre o Deck Studio pelo ícone da bandeja.
2. Execute `DeckStudio-1.0.2-Patch-Fix-4-x64.exe` e selecione a instalação existente, caso ela não seja localizada automaticamente.
3. Abra o Deck e escolha **Adicionar widget → Iluminação**. Os painéis existentes não recebem o widget automaticamente.
4. Mantenha o SignalRGB aberto, atualizado e conectado à conta Pro. A integração foi validada com SignalRGB 2.5.84.

O widget permite ligar/apagar as luzes, ajustar o brilho e escolher entre os efeitos instalados. O brilho é enviado ao soltar a barra ou concluir o ajuste pelo teclado. As seis cores rápidas e a cor personalizada alteram a cor principal dos efeitos compatíveis. Para a cor personalizada, escolha a amostra e pressione **Aplicar cor personalizada**.

**Visor:** a escolha de cor mantém o efeito ativo, seu movimento, velocidade, largura, rastro, orientação e cor de fundo. Desativa a opção de cores aleatórias para que a cor escolhida seja respeitada. Para iluminação estática, selecione **Cor fixa** na lista de efeitos; escolher uma amostra não troca automaticamente para esse efeito.

Efeitos sem um parâmetro de cor principal compatível mantêm a paleta desabilitada. Seus efeitos continuam disponíveis no seletor; as opções específicas deles podem ser ajustadas no SignalRGB.

O tamanho inicial é 7 × 7 células, no primeiro espaço disponível. Pode ser reduzido até 3 × 3. Abaixo de 6 células de largura ou 7 de altura, mostra energia e brilho; as demais funções ficam no menu de três pontos. Organização, redimensionamento e aparência continuam disponíveis nesse menu e no modo Organizar.

## Preservação

- Aceita 1.0.2 original, Fix 1, Fix 2 e Fix 3, identificados pelos hashes dos executáveis.
- Mantém perfis, botões, tarefas, posições, temas e sessões do navegador.
- Guarda o executável anterior como `deck-studio.1.0.2-before-fix4.exe`.
- Preserva o serviço de sensores instalado e sua autorização. Não reinstala nem reinicia o serviço.
- Instala os recursos já existentes do Fix 3 somente quando a pasta `sensors-1.0.1` ainda não existe. Uma pasta existente é preservada.
- Não é instalador completo e não deve ser usado numa pasta vazia. Recusa bases incompatíveis, executáveis alterados/em uso e reaplicação do patch.

## Integração e validação

O backend usa a API local REST do SignalRGB em `127.0.0.1:16038` para estado, brilho, energia e efeitos. Para a cor, usa exclusivamente o comando `effect_setproperties` do servidor local do próprio SignalRGB em `127.0.0.1:16037/mcp`. Não depende de IA, de um cliente MCP instalado ou de envio de dados à nuvem. O aplicativo só aceita operações de iluminação tipadas; não expõe URLs, ferramentas arbitrárias ou comandos do sistema ao frontend. Todas as requisições rodam fora da thread da janela, com tempo e tamanho de resposta limitados. Alterações são conferidas por uma nova leitura do estado.

O protocolo `signalrgb://` foi investigado, mas ignorou os parâmetros nesta instalação. Não é usado na implementação final. O comando nativo `effect_setproperties` foi confirmado pelo catálogo do servidor instalado e por leituras reais antes/depois. Os programas e arquivos do SignalRGB não foram modificados.

Fontes: [API de iluminação](https://docs.signalrgb.com/developer/signalrgb-api/lighting/), [notas oficiais sobre o servidor local](https://docs.signalrgb.com/changelogs/).

Testes reais: oito efeitos disponíveis, brilho a 70%, apagar/ligar, seleção de efeito, cor fixa e alteração de cor no Visor com preservação dos demais parâmetros. Ao concluir, foram restaurados Visor, a cor original, brilho de 100% e energia ligada. A confirmação é pelas leituras da API; a avaliação visual física dos LEDs cabe ao usuário.

Testes de interface: inserção opcional, persistência, controles, cores sem sair do Visor, estado apagado, teclado no brilho, formato 3 × 3 sem recorte, opções completas e recuperação de conexão. Usa adaptador simulado apenas no ambiente de testes. O teste existente de encaixe, cancelamento e desfazer também passou. 44 testes de lógica frontend e 43 testes nativos passaram; o teste de hardware real é separado e explicitamente opt-in.

Scripts de entrega: `scripts/build-patch-1.0.2-fix4.ps1` e `scripts/test-patch-1.0.2-fix4.ps1`. O segundo aplica o patch somente em cópias isoladas sob `test-results`, conferindo hashes, backups, desinstalador, recursos preservados e PID do serviço. A instalação real do usuário não é usada nesses testes.

Validação final em 31/10/2026:

- Patch aplicado com sucesso às quatro bases aceitas, produzindo exatamente o mesmo executável candidato. Recusa de arquivos em uso, bases alteradas/incompatíveis e reaplicação conferida. Serviço de sensores permaneceu com o mesmo PID. Relatório: `test-results/patch102-fix4-1793450318127/report.json`.
- Prévia nativa isolada com WebView2 e comunicação Tauri real: conexão com SignalRGB, lista e efeito atual, ajuste e restauração de brilho e persistência do widget conferidos. Relatório e captura: `test-results/native-lighting-1793450345629/`.
- SHA-256 do executável candidato: `A1E5697527044DE9A0195F9249FC46F684E1FC351ABACED4DA637E7E07731275`.
- SHA-256 do patch: `D12C4136A6F147531D83421ABBFBAD5B67137550A9C7395BA015920FA6CB9887`.

Este patch não foi publicado no GitHub nem aplicado automaticamente à instalação real.
