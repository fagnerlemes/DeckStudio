# Deck Studio 1.1.8 · Revisão 2

Patch manual sobre as bases locais exatas 1.1.5, 1.1.6, 1.1.7 e 1.1.8 original. O executável continua na versão 1.1.8; a interface mostra “Revisão 2”. A versão 1.1.8 original permanece arquivada como base, sem sobrescrita. Não instala automaticamente nem publica no GitHub.

## O que mudou

| Antes | Agora | Motivo |
| --- | --- | --- |
| Redução automática ao arrastar ou pelo menu | Alças nas bordas no modo Organizar, além do menu | Ajustar manualmente mesmo em espaço livre |
| Compacto com ícone pequeno e nome cortado | Somente ícone centralizado ocupando o botão; nome acessível e no tooltip | Aproveitar o tamanho pequeno |
| Margens laterais reservadas pela proporção da grade | Colunas adicionais utilizáveis nas sobras laterais, até 48 | Aproveitar a largura sem esticar itens |
| Possível rolagem externa do quadro transformado | Escala ajustada à área útil e contenção do quadro | Manter o painel inteiro visível |
| Organizar apenas pelo botão do topo | Segurar um atalho por 2,5 segundos no touch também organiza | Acesso direto pelo toque |

Os tamanhos continuam normal 3 × 3 e compacto 1,5 × 1,5. As alças encaixam nesses dois tamanhos quadrados. Colisões e bloqueios são respeitados; vizinhos não mudam de posição. Alt+Shift+setas também troca o tamanho no modo Organizar. O compacto permanece compacto até ação explícita.

O gesto touch mostra uma pequena indicação de progresso. Mover mais de 10 px, usar um segundo dedo, perder foco ou cancelar o gesto interrompe a espera. Soltar antes mantém o toque curto normal. A ativação de Organizar não abre o aplicativo nem o editor. O menu nativo de Arquivos mantém seu gesto separado de dois segundos.

A escala continua uniforme e as coordenadas salvas não são alteradas por trocar monitor ou redimensionar a janela. As sobras laterais viram espaço de grade; pode restar menos de meia célula na borda direita. Isso não redistribui automaticamente os itens existentes para preencher todo espaço. O limite de 48 colunas continua válido em formatos extremos.

## Instalação

Conclua ou cancele edições e execute DeckStudio-1.1.8-Patch-Atual-x64.exe. O patch verifica o hash da base antes de substituir o executável. Se o Deck estiver aberto, usa o fluxo existente de encerramento seguro e reabertura. Não força encerramento com edição aberta. Perfis, widgets, atalhos, layouts, configurações, recursos e desinstalador são preservados. Mantém apenas o par anterior de recuperação após sucesso.

O indicador de pastas abertas continua registrado para uma atualização futura. Esta revisão não altera a integração com o Explorador, o arraste externo, os sensores nem o widget FPS.
