# Deck Studio — instruções do projeto

Este aplicativo tem repositório próprio nesta pasta. As instruções do diretório pai específicas do TelaSync não mudam a raiz nem os arquivos do Deck Studio.

## Entrega de próximas versões

Por solicitação do usuário em 26/10/2026, toda próxima versão deve incluir **os dois pacotes**:

- **Instalador completo `.exe`**, para uma instalação nova.
- **Patch de atualização `.exe`**, para atualizar uma instalação existente sem exigir desinstalação manual.

O patch deve identificar a instalação e validar a versão de origem suportada antes de modificar arquivos. Indicar claramente as versões de origem e destino no nome e nas instruções. Preservar perfis, atalhos, widgets, tarefas, imagens, preferências e dados do navegador em Local AppData. Encerrar o aplicativo pela bandeja antes de substituir arquivos em uso.

Validar tanto a instalação completa quanto a aplicação do patch sobre uma cópia da versão anterior, incluindo migração e preservação dos dados. Guardar os dois pacotes em `output/<versão>/`, com instruções e hashes SHA-256. Preservar as duas versões mais recentes e suas bases para patches, conforme a política abaixo. Uma entrega futura não está completa se faltar um dos pacotes; não apresentar um instalador completo renomeado como patch.

Esta regra vale para as próximas versões após 0.3.0. Não altera retroativamente os pacotes já entregues.

## Versão oficial, distribuição e retenção (29/10/2026)

- A versão 0.5.0 foi promovida, a pedido do usuário, a **1.0.0 oficial**, sem mudança funcional. A raiz de desenvolvimento continua nesta pasta local.
- Copiar a distribuição oficial para `G:\Meu Drive\PROGRAMAS\Deck Studio\<versão>` e conferir os arquivos por SHA-256. O Drive não é uma segunda raiz de desenvolvimento.
- Manter localmente apenas as duas versões mais recentes em `output` e `releases`; neste marco, **1.0.0 e 0.5.0**. Preservar instaladores, patches, fontes, licenças, manifestos e bases necessárias a futuras atualizações.
- Builds, caches e resultados brutos antigos podem ser removidos depois da validação e da cópia verificada. Manter scripts atuais, relatórios consolidados e o pequeno histórico Git do código.
- Nunca aplicar essa limpeza a dados do usuário em AppData, à instalação ativa ou a outros projetos. Conferir caminhos absolutos e links antes de qualquer exclusão recursiva.
