# Deck Studio — instruções do projeto

Este aplicativo tem repositório próprio nesta pasta. As instruções do diretório pai específicas do TelaSync não mudam a raiz nem os arquivos do Deck Studio.

## Entrega de próximas versões

Por solicitação do usuário em 26/10/2026, toda próxima versão deve incluir **os dois pacotes**:

- **Instalador completo `.exe`**, para uma instalação nova.
- **Patch de atualização `.exe`**, para atualizar uma instalação existente sem exigir desinstalação manual.

O patch deve identificar a instalação e validar a versão de origem suportada antes de modificar arquivos. Indicar claramente as versões de origem e destino no nome e nas instruções. Preservar perfis, atalhos, widgets, tarefas, imagens, preferências e dados do navegador em Local AppData. Encerrar o aplicativo pela bandeja antes de substituir arquivos em uso.

Validar tanto a instalação completa quanto a aplicação do patch sobre uma cópia da versão anterior, incluindo migração e preservação dos dados. Guardar os dois pacotes em `output/<versão>/`, com instruções e hashes SHA-256. Preservar as entregas anteriores e suas bases para patches. Uma entrega futura não está completa se faltar um dos pacotes; não apresentar um instalador completo renomeado como patch.

Esta regra vale para as próximas versões após 0.3.0. Não altera retroativamente os pacotes já entregues.
