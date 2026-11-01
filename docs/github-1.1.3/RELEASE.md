Esta é a versão pública do **Deck Studio 1.1.0 com Patch Fix 3**, agora identificada como **1.1.3** no programa e no Windows.

## Downloads

- **[Instalador completo 1.1.3](https://github.com/fagnerlemes/DeckStudio/releases/download/v1.1.3/DeckStudio-1.1.3-x64-setup.exe)** — instalação nova ou atualização de versões anteriores. Não precisa desinstalar.
- **[Patch 1.1.3](https://github.com/fagnerlemes/DeckStudio/releases/download/v1.1.3/DeckStudio-1.1.3-Patch-x64.exe)** — somente para **1.1.0 Fix 2 ou Fix 3**. O patch confere a base antes de substituir arquivos.

Escolha um dos dois pacotes. Conclua ou cancele as edições abertas antes de atualizar. Perfis, botões, widgets, layouts, configurações e dados locais do navegador são preservados. Se o Deck estiver aberto, o patch fecha e reabre atualizado.

## Correções e melhorias

- Corrigida a tela vazia ao remover o mini navegador ou armazenamento.
- Widgets novos fora da área precisam ser encaixados ou ter a inclusão cancelada antes de concluir a organização.
- Pastas com topo compacto e recolhível, busca sempre disponível, data de modificação na lista ampla e opção de ícones grandes.
- Limpeza dos backups antigos depois do patch, preservando o último par do executável e desinstalador.
- Inclui as melhorias anteriores: lateral recolhível, lingueta, atalho configurável, arrastar atalhos, perfis reordenáveis, Jogos e guia rápido.

Veja o [guia ilustrado](https://github.com/fagnerlemes/DeckStudio#guia-rápido) e o [histórico consolidado](https://github.com/fagnerlemes/DeckStudio/blob/main/CHANGELOG.md).

## Atualização pelo programa

**Configurações → Atualizações → Verificar atualizações → Baixar atualização → Instalar e reiniciar.** A consulta é manual. O atualizador usa o instalador completo assinado; não usa o patch delta.

## Validação

Build de produção e assinatura do atualizador conferidos. O patch final foi executado em cópias isoladas das bases Fix 2 e Fix 3, com conferência do executável resultante, desinstalador, rollback de arquivos bloqueados, preservação dos dados e limpeza delimitada dos backups. O executável resultante é idêntico ao extraído do instalador completo.

Nesta renumeração, o instalador completo foi inspecionado e sua assinatura verificada, sem executá-lo na instalação do usuário. Os testes funcionais do Fix 3 permanecem como referência; não houve nova rodada em hardware físico de touch ou jogos.

Os demais anexos são hashes, instruções, licenças e arquivos necessários ao atualizador. `.sig` não é um certificado Authenticode do Windows. Os arquivos “Source code” automáticos do GitHub contêm apenas a documentação pública.

By Fagner Lemes
