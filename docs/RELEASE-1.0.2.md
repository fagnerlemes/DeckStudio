# Deck Studio 1.0.2

Candidata local de 30/10/2026, preparada para revisão. Ainda não publicada no GitHub.

## Mudanças

1. O conteúdo nativo do mini navegador agora recebe o mesmo recorte arredondado da superfície, inclusive quando um vídeo usa tela cheia dentro do widget.
2. As WebViews do Deck deixam de registrar uma sessão de mídia global no Windows. O widget Música continua controlando players externos e rejeita identificadores do próprio Deck.
3. Configurações → Aparência → **Restaurar tema original** restaura Liquid Glass, azul original, iluminação, fundo sem imagem e material padrão do perfil ativo. Preserva perfis, páginas, atalhos, widgets, tarefas, posições, espaçamento e personalizações individuais dos quadros. **Aplicar configurações** confirma; **Cancelar** desfaz a prévia.
4. Seus perfis → três pontos → **Duplicar perfil** copia todas as páginas, atalhos, widgets, tarefas, posições, bloqueios e aparência. A cópia recebe identificadores novos e pode ser renomeada ou personalizada independentemente. As configurações de aparência passam a ser salvas por perfil; perfis antigos conservam o visual anterior.
5. Um botão de pelo menos 44 × 44 pixels permite recolher e mostrar os controles do mini navegador. A escolha é persistida, sem recarregar a página. Recolher aproveita a altura disponível. O modo de vídeo ampliado conserva seu controle de retorno ao tocar.
6. A pesquisa principal começa como uma barra pequena acima de **Principal**, alinhada à esquerda. Expande ao tocar ou usar Ctrl+K e recolhe ao sair ou pressionar Esc.
7. **Nenhum resultado encontrado** aparece abaixo da pesquisa expandida, dentro da sua área de resultados.
8. Armazenamento permite altura mínima de **3 células**, com largura mínima de **4 células**. O seletor de unidade fica nos três pontos do widget, com Automático e as unidades disponíveis. O layout existente não é rearranjado.
9. O rodapé de Configurações mantém Cancelar e Aplicar, com fundo transparente, eliminando a faixa extra.

## Instalação

- Instalador completo: `DeckStudio-1.0.2-x64-setup.exe`. Serve para instalar ou atualizar uma instalação existente.
- Patch: `DeckStudio-Patch-1.0.1-para-1.0.2-x64.exe`. Aceita somente o executável da distribuição oficial 1.0.1; outras bases e arquivos em uso são recusados.
- Antes de instalar, exporte um backup do painel e encerre o Deck pela bandeja. A atualização preserva os dados locais e o mini navegador. Não é preciso desinstalar a versão atual.
- A assinatura `.sig` é a assinatura do canal de atualização do Deck. Não equivale a um certificado Authenticode de editor do Windows.
- A configuração passa do esquema 10 para 11, com preservação do arquivo anterior em `config.v10.backup.json`. A versão 1.0.1 não lê os novos dados: para retornar, mantenha o backup anterior separado.

## Validação do usuário

O recorte foi testado no WebView2 real, com vídeo local; a independência da mídia foi testada com dois players de áudio controlados, um deles externo no Edge. A validação final com o YouTube e o player de música utilizados no dia a dia permanece necessária. Spotify instalado e hardware AMD físico não foram testados nesta rodada.

By Fagner Lemes
