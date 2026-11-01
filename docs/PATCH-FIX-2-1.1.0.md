# Deck Studio 1.1.0 · Patch Fix 2

Atualização de 31/10/2026, para **Deck Studio 1.1.0 com Patch Fix 1**.

## Instalação

1. Execute `DeckStudio-1.1.0-Patch-Fix-2-x64.exe` e confira a pasta do Deck.
2. Conclua ou cancele as edições abertas. O patch aguarda uma condição segura; não descarta uma edição em andamento.
3. Continue a atualização. Se o Deck estiver aberto, inclusive na bandeja, ele será fechado e reaberto atualizado. Se estiver fechado, abra-o normalmente depois.

O pacote é um delta da base Fix 1; não é um instalador completo. Se houver a 1.1.0 original, aplique primeiro o Fix 1. Executáveis de outra base, modificados ou já atualizados são recusados antes da substituição.

## O que mudou

### Guia rápido

Sete telas de boas-vindas e personalização, com navegação por mouse, toque ou teclado. O guia fica menor que a janela do Deck e desfoca o programa ao fundo. Ao terminar, **Começar a usar** fecha o guia diretamente.

Marque **Não mostrar novamente ao abrir** para desativar a abertura automática. A escolha é salva mesmo se você fechar antes da última tela. Para rever, abra **Configurações → Guia rápido**. Esse acesso não altera a preferência.

O guia aparece no máximo uma vez por execução. Recolher/restaurar ou trocar de perfil não o reabre. A inicialização na bandeja permanece silenciosa; o guia aguarda a primeira abertura visível. O atalho mostrado na última tela acompanha sua configuração atual.

### Pastas

Em **Adicionar widget → Pastas**, escolha uma pasta inicial do computador. É possível adicionar mais de um widget Pastas, cada um com sua própria pasta inicial.

- Entre nas subpastas com um clique ou toque.
- Use os controles para voltar, subir um nível, retornar à pasta inicial e atualizar.
- Pesquise pelo nome na pasta exibida. No formato compacto, a pesquisa fica oculta para dar espaço à lista.
- Abra arquivos compatíveis no aplicativo padrão do Windows.
- Nos três pontos, altere a pasta inicial, abra a pasta atual no Explorador ou organize o widget.

A navegação não muda a pasta inicial salva. A lista não mostra itens ocultos ou do sistema e exibe até 1.000 entradas; em pastas maiores, use **Abrir no Explorador** para ver tudo. Unidades indisponíveis ou lentas apresentam uma mensagem, sem bloquear a interface. O widget não move, renomeia ou exclui arquivos.

### Jogos e atalhos

O widget Jogos apresenta FPS maior e centralizado, com LAT menor. Seleção do jogo, status de espera e iniciar/parar monitoramento ficam nos três pontos. O tamanho máximo passa a **4 × 5**; widgets maiores são reduzidos na própria posição, preservando os vizinhos.

LAT mantém o significado da versão anterior: apresentação do quadro até a conclusão na GPU. Não é ping, nem latência total do PC, e pode diferir do Alt+R. O coletor e seus requisitos de autorização não foram alterados.

Os espaços livres agora mostram **Adicionar botão ou arrastar atalho**. Também foi corrigida a importação de backups recentes, que ainda usava um limite de esquema antigo.

## Dados e compatibilidade

Perfis, botões, widgets, layouts, aparências, atalhos de teclado, preferências e sessões do navegador são preservados. Sensores e coletor de jogos não são reinstalados nem reiniciados pelo pacote. A única adequação intencional de layout é o limite 4 × 5 de Jogos.

O executável anterior fica em `deck-studio.1.1.0-before-fix2.exe`. A configuração migra para o esquema 14, mantendo uma cópia exata do esquema 13 em `config.v13.backup.json`. A preferência do guia fica separada, em `quick-guide.json`. Não substitua manualmente o executável pelo antigo depois de editar uma configuração migrada: versões anteriores não reconhecem o novo widget Pastas.

Esta entrega é manual pelo Drive. Não altera o canal de atualizações do GitHub e não foi instalada automaticamente na máquina do usuário.

## Validação

Compilação Windows, testes de lógica e interface, navegação em pastas reais e reinício do patch foram validados em ambientes isolados. Foram conferidos o guia sobre o mini navegador nativo, a inicialização na bandeja, preferências persistentes e exportação/importação de backups.

A interação por toque foi emulada. Touch físico, jogos reais e comparação com Alt+R permanecem para validação em uso. Os números usados no teste visual de Jogos são controlados; não representam uma nova medição em jogo.
