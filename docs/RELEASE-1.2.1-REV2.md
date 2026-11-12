# Deck Studio 1.2.1 · Revisão 2

08/11/2026. Correção local sobre a 1.2.1 original e as bases 1.2.0/Fix 1–5. A versão permanece 1.2.1, conforme solicitado. O rótulo Revisão 2 distingue esta entrega da anterior. Sem envio ao Drive, publicação GitHub ou instalação pessoal automática.

## Área inferior utilizável

A folga vertical agora participa da área lógica da grade, em incrementos de meia célula. Arraste, redimensionamento e guia de posicionamento usam o mesmo limite; a validação de novos widgets recebe a área medida da página-base, evitando que uma área de espera criada pelo próprio widget seja considerada espaço válido. Posições e dimensões salvas não são rearranjadas ou reduzidas. O algoritmo responsivo de escala existente é preservado.

## Armazenamento

- Uma unidade no tamanho pequeno (3 × 3), com alternância a cada 10 segundos; duas no tamanho intermediário (4 × 4). Mais unidades aparecem ao ampliar largura/altura.
- Fontes e medidores da lista ampliados em relação à 1.2.1 original; seleção e modo automático preservados.
- Cada unidade tem seu próprio alvo acessível de clique/teclado e abre sua raiz no Explorador. Removido o alvo sobre o widget inteiro que abria Este Computador.
- Unidades indisponíveis não abrem; erro de desconexão após a leitura é apresentado. O comando nativo aceita apenas raízes de unidade Windows, sem caminhos arbitrários, URLs ou argumentos.
- Pausa e avanço manual mantidos. Hover e foco têm estados independentes; a organização bloqueia abertura e alternância automática.

## Pacote

`output/1.2.1-rev2/DeckStudio-1.2.1-Patch-Rev2-x64.exe`. Aceita também a 1.2.1 original pelo hash exato, sem desinstalar. Bases e pacotes anteriores preservados para rastreabilidade e recuperação. A reversão reconhece a base 1.2.1 original e o par de arquivos before-1.2.1-rev2.

Conclua ou cancele edições abertas antes de executar. Dados do usuário são preservados. Consulte VALIDATION-1.2.1-REV2.md para evidências e limites.
