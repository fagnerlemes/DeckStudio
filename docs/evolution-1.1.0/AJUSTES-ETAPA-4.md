# Ajustes da etapa 4 — 1.1.0-alpha.4.1

Prévia de 29/10/2026. Mantém o esquema 10 e os dados separados em `maintenance/preview-1.1`; a distribuição oficial 1.0.0 permanece intacta. Instalador completo e patch continuam previstos na etapa 6.

## Comportamento entregue

| Antes | Agora |
| --- | --- |
| Relógio precisava reservar espaço para calendário | Mínimo 4×4 com hora, data e paisagem. O calendário reaparece a partir de 9 colunas, com mínimo de 4 linhas. Redimensionar mantém as regras de colisão e histórico do editor. |
| Rede pequena ainda reservava gráficos | Mínimo 3×3, do tamanho de um atalho. Na variante compacta ficam conexão, download e upload; os gráficos somem. |
| Rede não identificava o tipo de conexão | Indica Wi-Fi, cabo, ambos, outra rede, desconexão ou indisponibilidade. Usa os mesmos adaptadores físicos ativos da medição; não é uma verificação de acesso à internet. |
| Armazenamento só mostrava valores | Clicar no corpo, ou ativá-lo pelo teclado, abre Este Computador. Seletor e opções têm alvos independentes; em Organizar o comando fica desativado. |
| Estados dos controles pouco distintos | Ícones vermelhos quando o áudio/microfone estão mutados ou Bluetooth está desligado. Falha de leitura não é tratada como desligado. |
| Configurações em uma página longa | Janela mais larga com categorias laterais: Aparência, Fundo, Tela e inicialização, Backup e dados. Rodapé de ações permanece acessível. |
| Diálogo cobria a prévia do tema | Ao arrastar um slider, o diálogo e seu desfoque somem. Só o controle ativo, rótulo e valor permanecem na mesma posição. Ao soltar/cancelar/perder foco, a janela volta. Aplicar confirma; Cancelar restaura o tema anterior. |
| Ícone do upload encostado no texto | Usar imagem tem alinhamento em linha e espaçamento de 8 px, inclusive quando as ações quebram de linha. |
| Frase antiga na lateral | “Seu espaço. Do seu jeito.” |
| Música sem capa e seleção apenas por sessão detectada | Capa nativa e preferências explícitas por YouTube Music ou Spotify, além da seleção de sessões detectadas. |

## Música e Spotify

A capa vem de `GlobalSystemMediaTransportControlsSessionMediaProperties.Thumbnail` do próprio Windows, em worker fora da interface. Foi conferida com a sessão real do YouTube Music: a imagem foi lida e exibida pelo WebView2 sob a política de segurança do aplicativo. Não há pesquisa externa, envio de título/artista nem coleta de credenciais.

O cache fica somente na memória, com no máximo oito sessões e imagens de até 512 KiB em PNG/JPEG/WebP. A chave inclui player, título, artista e álbum. Uma faixa nova solicita outra imagem; a mesma faixa reutiliza o resultado por 60 s, ou tenta novamente em 15 s quando não há capa. Imagem ausente, não suportada ou inválida usa o ícone de música, sem impedir os controles. Capas não entram em backups.

“Preferir Spotify” já aparece mesmo sem Spotify instalado. Quando essa preferência está escolhida, a falta de uma sessão Spotify mostra o estado desconectado, sem assumir outro player. Ao encontrá-la, os comandos usam seu identificador real. A preferência é salva no campo `source` existente, sem migração adicional. Spotify Web pode ser identificado pelo Windows apenas como navegador; nesse caso a sessão detectada pode ser escolhida manualmente.

A seleção e o transporte do Spotify foram exercitados com sessão simulada. **Spotify instalado não foi testado neste computador.** A capa real antecipa parte da etapa 5; a regressão de múltiplos players continua pendente para essa etapa.

## Evidências

- `checks-ajustes-etapa-4.json`: build final, hash e totais de validação.
- `native-ajustes-etapa-4.json`: execução Windows com arquivos isolados, relógio/rede compactos persistidos, Wi-Fi comparado ao adaptador físico, abertura de Este Computador, capa real do YouTube Music e navegação/salvamento nas configurações.
- 35 testes TypeScript, 32 Rust e 36 cenários Edge aprovados. Após os últimos ajustes de estado indisponível, os três novos cenários foram repetidos; também verificaram configurações em 1280×720 e 800×700. A suíte completa conserva os cenários de 6/12 atalhos e resoluções de 1280×720 a 3840×2160.
- O teste de armazenamento usa clique real sobre os valores, selector e opções separados, além de teclado. A prévia do slider foi exercitada com arraste do mouse e conferência de geometria estável.
- A conferência nativa usa controles DOM com IPC real; os testes Edge cobrem ponteiro/teclado. Bluetooth e áudio foram lidos, sem alterar seus estados durante a conferência Windows. Cores desligadas/indisponíveis também foram testadas com estados simulados.
- Toque físico, DPI nativo de 150%/200% e o transporte real do Spotify permanecem sem confirmação.

Scripts: `scripts/native-stage-four-adjustments.mjs`, `tests/compact-widgets.spec.ts`. Para abrir a prévia preservando seu painel de testes: `Abrir prévia 1.1.cmd`.
