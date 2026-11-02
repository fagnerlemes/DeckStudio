# Deck Studio 1.1.4 — Patch Fix 1

**Atualização manual para a versão 1.1.4 oficial, Windows x64.**

## Melhorias incluídas

- **Arquivos:** novo nome do widget Pastas, com até três abas. Cada aba tem sua pasta inicial e navegação própria. As pastas escolhidas e a aba ativa permanecem após reabrir o Deck. Fechar uma aba não exclui arquivos.
- **Clima no relógio:** temperatura, condição do tempo e cidade quando o widget tiver pelo menos 8 × 4 células. Escolha a cidade nos três pontos do relógio. Requer internet; a hora continua sendo a do computador.
- **Bluetooth:** botões proporcionais e alinhados com o visual do programa na janela de adaptadores, com ícone e texto lado a lado.
- **Editor de botões:** janela mais larga, campos e prévia em colunas, ajustes de vidro na parte inferior. Em janelas menores, a área dos campos pode rolar, mantendo Cancelar e Salvar botão acessíveis.

## Como aplicar

1. Conclua ou cancele a organização do painel e feche os diálogos de edição/configuração.
2. Execute **DeckStudio-1.1.4-Patch-Fix-1-x64.exe**.
3. Confira a pasta onde o Deck Studio está instalado e avance.
4. Se o Deck estiver aberto, inclusive na bandeja, o patch o fecha com segurança e reabre atualizado. Se estiver fechado, abra normalmente depois.

Após atualizar, o programa mostra **v1.1.4 · Fix 1**. Não é necessário desinstalar nem autorizar novamente os sensores por causa deste patch.

## Compatibilidade e dados

O pacote aceita somente o executável original da **1.1.4 oficial**. Versões anteriores, arquivos modificados e reaplicação são recusados antes da substituição. Este arquivo é um patch de atualização, não um instalador para computadores sem o Deck.

Perfis, botões, widgets, layouts, aparência, tarefas, dados do mini navegador e sensores existentes são preservados. A primeira abertura migra a configuração para o esquema 16, mantendo uma cópia exata do arquivo anterior em `config.v15.backup.json`.

Após uma atualização bem-sucedida, o patch conserva somente o par anterior `deck-studio.1.1.4-before-fix1.exe` / `uninstall.1.1.4-before-fix1.exe` e remove os backups históricos reconhecidos da pasta de instalação. Não apaga pastas de sensores, arquivos desconhecidos ou dados do usuário. A configuração migrada não deve ser aberta com um executável antigo; para recuperação, preserve também seu backup de dados anterior.

O histórico de navegação e o filtro das abas de Arquivos são mantidos enquanto o widget estiver aberto; ao reiniciar o aplicativo, cada aba abre na pasta inicial salva. Os dados meteorológicos são fornecidos pelo Open-Meteo, com atribuição na interface.

## Integridade

Confira `SHA256SUMS.txt` para verificar os arquivos. Este Fix mantém a versão-base 1.1.4 e é instalado pelo arquivo fornecido. A geração local não altera o GitHub nem o canal de atualização automática.

By Fagner Lemes · Suporte: fagner.lemes@gmail.com
