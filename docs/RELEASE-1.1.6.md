# Deck Studio 1.1.6 — patch sobre 1.1.5

## Mudanças

- Jogos permite reduzir a 3 × 3 células, mantendo FPS em destaque e LAT abaixo. O máximo permanece 4 × 5.
- Relógio, calendário e clima: a partir de 8 × 4, apresenta hora maior sem segundos, calendário e clima configurado. Cidade e layout existentes são preservados.
- Aplicativos ocultos na bandeja recebem o comando original de abertura, com seus argumentos e pasta de trabalho. O aplicativo restaura sua própria interface; o Deck deixa de forçar a exibição de uma janela nativa cujo conteúdo pode continuar oculto.
- Janelas normais do mesmo aplicativo usam a janela ativa antes do clique ou a primeira na ordem de sobreposição, sem pergunta adicional. Identidades ambíguas de navegadores/PWAs conservam a proteção de seleção.

## Instalação

Execute `DeckStudio-1.1.6-Patch-x64.exe` sobre a versão **1.1.5 oficial**. O patch confere a base exata e recusa versões diferentes, arquivo adulterado ou reaplicação. Conclua as edições antes de instalar. Se o Deck estiver aberto, o instalador solicita o fechamento seguro e o reabre atualizado.

Preserva perfis, widgets, botões, layouts, configurações, navegador, sensores, coletor de jogos e auxiliar do atalho. Conserva apenas o par anterior de executável/desinstalador após uma aplicação bem-sucedida.

Este pacote foi gerado localmente. A validação incluiu aplicativos Win32 e WPF isolados; a confirmação do DownloadPilot real e dos demais aplicativos do usuário fica para o teste desta versão. Programas que não implementam ativação de instância existente podem reagir ao próprio comando abrindo outra instância.

Base SHA256: `0DA6BC366CDCE18DE2C09D3BE4220F21B8A738B4E37BACB3AC4F52AEC1235150`.
Executável 1.1.6: `34CB27F08562C28181784D51F148038307856878EE85CF4207E611C356741A2C`.
Patch: `192504D6A41741F9515B4B16BCDCD5433BB74A8F446C402F43A7110078AB80B5`.

Sem alteração de esquema de dados, publicação no GitHub ou instalação automática na máquina real por esta geração.
