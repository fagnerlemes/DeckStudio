# Deck Studio 0.4.3

- **Sem widgets repetidos:** Adicionar widget identifica os tipos que já existem na página como “Já adicionado nesta página” e bloqueia a nova inclusão. Remover um widget libera a opção novamente. Outros perfis e páginas podem ter seus próprios widgets do mesmo tipo.
- **Tema inicial pronto:** na primeira abertura sem configuração salva, o perfil Design recebe CPU, GPU, RAM, relógio/calendário com paisagem dia/noite, tarefas, música, controles rápidos, rede e mini navegador. Seis atalhos já vêm configurados: Instagram, WhatsApp Web, YouTube, Facebook, GitHub e Gmail. Os ícones PNG são locais e entram no backup; não exigem download na primeira abertura.
- **Navegador em 9 × 6:** novos widgets e o formato Vídeo usam nove células de largura e seis de altura. Você pode mudar o tamanho depois. Navegadores já configurados conservam suas dimensões até uma ação explícita de redimensionar ou ajustar espaços.
- **Distribuição compatível:** Ajustar espaços passa a usar o navegador 9 × 6 abaixo das duas fileiras de atalhos. Os outros widgets ocupam a área ao lado. A prévia mostra a distribuição antes de aplicar, mantendo os 12 atalhos quadrados e Música com dois espaços.

## Atualização

Se estiver na **0.4.2**, encerre o aplicativo pelo menu da bandeja e execute `DeckStudio-Patch-0.4.2-para-0.4.3-x64.exe`. Não é necessário desinstalar. O patch valida a base oficial, aplica um delta binário e mantém `deck-studio.0.4.2.backup.exe` na instalação.

Para primeira instalação ou outra versão, use `Deck Studio_0.4.3_x64-setup.exe`. O instalador completo também permite atualizar sem desinstalação manual. A entrega inclui ambos os pacotes e seus hashes SHA-256.

O desenvolvimento não substituiu a instalação em uso. O tema inicial **não será aplicado sobre seus dados existentes**, inclusive um painel vazio. Criar novos perfis/páginas continua produzindo páginas vazias. O esquema de dados permanece em 6, compatível com a 0.4.2; dados do navegador e preferências ficam no mesmo Local AppData.

Duplicatas salvas em versões anteriores ou em backups continuam carregáveis e editáveis. É possível remover as cópias; a adição de novas duplicatas é bloqueada. Restaurar um backup continua recuperando integralmente aquele painel.

O modelo inicial usa a referência visual e o navegador maior, com espaço livre para adicionar atalhos. Painéis mais densos podem usar mais linhas e são ajustados proporcionalmente à janela. O monitor UPERFECT físico não foi usado nesta validação.
