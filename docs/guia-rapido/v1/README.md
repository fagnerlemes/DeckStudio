# Guia rápido — prévia visual 1

Criado e aprovado em 31/10/2026. **Integrado ao Patch Fix 2 da 1.1.0.** Esta pasta preserva a prévia de aprovação. No aplicativo, o guia fecha diretamente, abre menor que a janela, desfoca o fundo e pode ser revisto nas Configurações. Veja [validação da integração](../../VALIDATION-1.1.0-FIX2.md). Os detalhes abaixo descrevem a demonstração histórica.

## Revisão

Abra `previa.html` para percorrer sete telas horizontais de **1600 × 900 px (16:9)**. A pasta `assets` deve permanecer junto ao HTML. A prévia funciona localmente, sem dependências externas. Use Anterior/Próximo, as setas do teclado ou Fechar. Após encerrar, Reabrir o guia volta à primeira tela.

A caixa “Não mostrar novamente ao abrir” persiste somente na demonstração, na chave `deck-studio-guide-preview-v1-hide` do navegador. Não altera nenhuma preferência do Deck instalado.

As sete imagens finais estão em `imagens/01-...png` a `imagens/07-...png` e no arquivo `DeckStudio-Guia-Rapido-Previa-1.zip`. `imagens/00-visao-geral.png` reúne as telas; `imagens/previa-janela-1000.png` documenta a escala em uma janela de 1000 px.

1. Boas-vindas e visão geral.
2. Arrastar atalhos do Windows e adicionar botões.
3. Organizar, redimensionar e reservar espaço.
4. Perfis, ordem e lateral recolhida.
5. Temas, cores e personalização do vidro.
6. Widgets e proposta visual de Jogos.
7. Recolher/restaurar, atalho de teclado e backup.

## Composição e limites da demonstração

O visual usa HTML/CSS e recortes de capturas reais. Os arquivos de origem foram preservados; não houve regeneração de pixels por IA. O widget Jogos e a frase “Adicionar botão ou arrastar atalho” ilustram as mudanças propostas para o próximo patch. FPS e LAT mostrados são valores ilustrativos, não medições.

As imagens representam a composição completa para aprovação, inclusive a navegação. Na integração, títulos, textos, caixa de seleção e botões devem continuar como elementos HTML acessíveis; não transformar a tela inteira em uma imagem com controles fictícios.

| Antes da revisão | Depois | Motivo |
| --- | --- | --- |
| Tela Organizar com captura ampla e detalhes pequenos. | Recortes ampliados, borda de redimensionamento e reserva de espaço explícita. | Mostrar a interação com legibilidade na janela reduzida. |

## Validação desta prévia

`validation.json` registra renderização das sete telas, navegação anterior/próximo e teclado, persistência da caixa após recarregar, reabertura manual, janela de 1000 px e ausência de erros JavaScript. Revisão visual realizada nas composições e na escala reduzida. Touch físico, integração nativa e comportamento do aplicativo instalado não foram testados nesta etapa.

`capture.mjs` prepara os recortes em uma sessão isolada de navegador; `render.mjs` gera a prévia e as imagens. Nenhum arquivo do aplicativo, instalação, perfil real ou pacote foi modificado. Após aprovação, implementar e validar o guia junto às melhorias registradas em `../../FIX-1.1.0-BACKLOG.md` antes de preparar o patch.
