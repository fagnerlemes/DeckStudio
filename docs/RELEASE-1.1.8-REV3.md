# Deck Studio 1.1.8 · Revisão 3

Nova revisão manual do Patch Atual, mantendo a versão 1.1.8. Inclui todas as melhorias da Revisão 2 e a sincronização opcional do painel por pasta local do Google Drive.

## Usar a sincronização

1. Instalar o patch por cima do Deck existente. Concluir ou cancelar edições abertas antes da instalação.
2. Abrir Configurações → Sincronização. Escolher Casa ou Trabalho e a pasta local que o Google Drive mantém disponível off-line.
3. No primeiro PC, usar **Enviar este painel** em uma pasta ainda sem painel sincronizado.
4. No segundo PC, instalar a mesma revisão, aguardar o Drive, escolher a mesma pasta e usar **Receber painel da pasta**.
5. Corrigir os destinos que não existirem naquele ambiente. Layout, widgets, botões e aparência são compartilhados; os caminhos permanecem separados por ambiente.

O Deck verifica alterações confirmadas a cada cinco segundos, fora de edições e diálogos. Pausar e desconectar mantêm o painel local. O envio entre PCs depende do Google Drive, que precisa estar executando e sincronizado. Alterações simultâneas geram escolha de conflito; não são sobrescritas silenciosamente.

## Compatibilidade e preservação

Pacote: `output/1.1.8-rev3/DeckStudio-1.1.8-Patch-Atual-x64.exe`.

Bases aceitas por delta/hash: 1.1.5, 1.1.6, 1.1.7, 1.1.8 original e 1.1.8 Revisão 2. Candidata arquivada separadamente em `releases/1.1.8-rev3`; bases anteriores preservadas. Os hashes finais ficam em `BASE.json` e `SHA256SUMS.txt` junto ao pacote.

O instalador substitui o executável, preserva dados, recursos e desinstalador, conserva um par de recuperação e reabre o Deck caso estivesse aberto. Revisão já aplicada, arquivo adulterado, base incompatível ou edição em andamento são recusados. O esquema de configuração permanece 18.

As preferências de sincronização são separadas do backup manual e iniciam desativadas. Não há publicação GitHub nesta entrega; como o número continua 1.1.8, a instalação desta revisão é manual.

Contrato e limites: [SINCRONIZACAO.md](SINCRONIZACAO.md). Evidências: [VALIDATION-1.1.8-REV3.md](VALIDATION-1.1.8-REV3.md).
