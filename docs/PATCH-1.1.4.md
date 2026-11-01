# Deck Studio 1.1.4 — patch de atualização

**Base compatível: Deck Studio 1.1.3 oficial para Windows x64.**

## O que muda

- Busca de atualizações em segundo plano na primeira abertura do dia. Quando há uma versão nova, aparece no topo um pequeno botão verde com seta e brilho circulante. Clicar abre Atualizações; você continua escolhendo quando baixar e instalar. O brilho respeita a preferência de movimento reduzido do Windows.
- Clicar no indicador de monitor abre a seleção de tela. A escolha move o Deck e salva o monitor para as próximas aberturas, usando a mesma preferência das Configurações.
- Nova aba **Configurações → Sobre o programa**, com versão, assinatura original de Fagner Lemes e suporte **fagner.lemes@gmail.com**, com botão para copiar.

## Como atualizar

1. Conclua ou cancele edições e feche as janelas de configuração do Deck.
2. Execute **DeckStudio-1.1.4-Patch-x64.exe** e confirme a pasta da instalação.
3. Se o Deck estiver aberto, inclusive na bandeja, o patch o fecha com segurança e reabre atualizado. Se estiver fechado, abra normalmente após concluir.

Não é necessário desinstalar. Perfis, widgets, botões, layouts, aparência, dados do mini navegador e sensores autorizados são preservados. O patch mantém somente o último par de backups de recuperação do executável e do desinstalador, após conferir o sucesso da atualização.

O pacote verifica a base exata antes de substituir arquivos. Versões diferentes da 1.1.3, arquivos alterados e reaplicação são recusados. Em versões anteriores, atualize primeiro para a 1.1.3 oficial.

## Consulta automática

A primeira consulta bem-sucedida do dia fica registrada neste computador. Reabrir o Deck no mesmo dia não repete essa consulta. Sem conexão, não aparece uma mensagem de erro automática; a próxima abertura pode tentar novamente. A verificação manual continua disponível em Configurações → Atualizações.

O Deck não consulta periodicamente se ficar aberto durante a virada do dia. O indicador só aparece quando uma versão mais recente estiver disponível no canal oficial; instalar este patch não faz aparecer um aviso de atualização inexistente.

## Conferência

Consulte `SHA256SUMS.txt` para verificar a integridade dos arquivos. Este pacote é uma atualização manual; gerar o patch localmente não publica uma versão no GitHub nem altera o feed de atualizações.

By Fagner Lemes · Suporte: fagner.lemes@gmail.com
