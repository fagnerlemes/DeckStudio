# Sincronização e ambientes — 1.1.8 Revisão 5

O painel compartilhado contém perfis, páginas, atalhos, widgets, aparência e posições. **Ambiente** é Casa ou Trabalho: separa destinos dos atalhos, vinculação de janelas, pastas/abas/favoritos do widget Arquivos e unidade de armazenamento. A escolha do ambiente fica neste computador. Não confundir ambiente com perfil (Design, Games etc.).

Em Configurações → Backup e dados → Sincronização, escolher uma pasta local disponível off-line. No primeiro PC, enviar o painel para uma pasta vazia. No segundo, aguardar o Google Drive e receber da mesma pasta. O Deck cria a subpasta `DeckStudio-sync`. Nenhuma conta Google é solicitada pelo Deck. A entrega à nuvem é responsabilidade do cliente Google Drive.

Alterações confirmadas são verificadas a cada cinco segundos enquanto o aplicativo estiver aberto, fora da organização, de diálogos e de tarefas em digitação. A consulta de status informa pendências sem substituir o painel nem bloquear visualmente os controles. Havendo trabalho real, o Deck verifica novamente se pode aplicar e só então executa a sincronização protegida. Se o aplicativo fechar antes desse intervalo, a configuração local permanece pendente para a próxima execução. Pausar ou desconectar preserva os arquivos e o painel local.

Monitor, tamanho da janela, autostart, sensores, áudio, logins de navegador, atalho global e seleção atual de perfil/página permanecem locais. Destinos novos recebem o caminho original como ponto de partida; se não existir no outro PC, corrigir ali uma vez. Alterar um destino já existente afeta somente o ambiente selecionado. Não são instalados/copidados os aplicativos ou os arquivos apontados pelos atalhos.

Cada instalação escreve somente seu próprio arquivo de revisão. A ancestralidade das revisões detecta conflitos, inclusive após alterações off-line; horários dos computadores não elegem um vencedor. Nenhum painel conflitante é aplicado automaticamente. A resolução guarda o painel local (backup importável) e as alternativas em `sync-recovery`, na pasta de dados do Deck. A pasta compartilhada não deve ser editada manualmente.

O esquema do painel continua 18. O estado de sincronização fica separado em `sync-local.json` e não acompanha o backup manual, para que restaurar um backup não conecte outro PC sem escolha explícita. Arquivos inválidos, incompletos ou de versão incompatível interrompem a tentativa e preservam os dados locais.

Validação em duas instâncias isoladas verifica intercâmbio de arquivos, ambientes, pausa/reabertura e conflitos. Sincronização real entre dois PCs pelo serviço Google Drive exige confirmação do usuário.


