# Deck Studio 1.0.1

Correções da abertura e da ativação de sensores, em 30/10/2026. Mantém o visual e as funcionalidades da nova edição 1.0.0.

## O que mudou

- Primeira abertura em janela centralizada de 1600 × 900 em uma tela Full HD com escala Windows de 100%. Em telas menores ou com outra escala, o tamanho se adapta à área disponível, mantendo 16:9 e margem ao redor.
- Depois de mover ou redimensionar, o programa lembra tamanho, posição e estado maximizado. Tela cheia e bandeja preservam o tamanho normal. A posição se adapta quando o monitor muda ou deixa de estar disponível.
- Painel novo preenchido com seis atalhos, dez widgets e exatamente dois espaços livres de 3 × 3 para novos botões. Cada espaço adiciona o botão na posição clicada. Painéis existentes conservam suas posições.
- Corrigido o bloqueio antes de abrir o instalador ao clicar em Ativar sensores. A confirmação nativa agora aguarda a resposta sem bloquear a interface.
- Leitura integrada para processadores Intel/AMD e GPUs NVIDIA/AMD/Intel conforme disponibilidade do hardware. Ampliada a identificação dos sensores AMD e testada a preferência pela temperatura principal, evitando usar hotspot como temperatura comum da GPU.

## Instalar ou atualizar

Encerre o Deck Studio pela bandeja antes de executar um dos pacotes:

- **DeckStudio-1.0.1-x64-setup.exe:** instalação completa, recomendada para outro computador e para instalar sobre a versão existente. Não é necessário desinstalar antes. A pasta de dados permanece preservada.
- **DeckStudio-Patch-1.0.0-para-1.0.1-x64.exe:** patch menor, exclusivo para a nova edição oficial 1.0.0 de 30/10/2026. Confere a base antes de substituir arquivos e mantém um backup do executável anterior. Recusa a antiga edição de mesmo número; nesse caso use o instalador completo.

O modelo de painel novo só se aplica a uma instalação sem configuração anterior. Não apague seus dados para obter o novo tamanho: uma instalação anterior ainda sem tamanho manual salvo já usa a regra de abertura padrão.

## Sensores e validação no outro computador

O leitor vem junto do Deck e não depende de TURZX, HWiNFO ou de manter o Libre Hardware Monitor aberto. Alguns sensores exigem PawnIO e autorização local em cada computador. Um sensor não suportado permanece indisponível, sem inventar valores.

Na máquina Intel/NVIDIA em que houve o travamento, teste novamente **Ativar sensores**: a confirmação deverá abrir normalmente. Cancelar deve devolver o controle; confirmar abre o instalador oficial incluído, que pode pedir permissão de administrador. Depois, use Autorizar leitura se necessário.

Os testes automatizados verificaram a seleção de sensores AMD. **Ainda não houve teste físico em um computador AMD**, nem confirmação no computador Intel/NVIDIA que apresentou a falha.

## Atualizações, dados e integridade

O instalador assinado para o atualizador foi validado localmente. O canal público no GitHub continua pendente de publicação; não confundir os arquivos preparados com uma versão já disponível pelo botão Verificar atualizações.

Os dados ficam em `%LOCALAPPDATA%\com.fagnerlemes.deckstudio`. O tamanho da janela fica no arquivo local `window-state.json`, separado do backup exportável do painel. A distribuição não contém seus dados pessoais nem a chave privada de assinatura.

Confira os arquivos em `SHA256SUMS.txt`. A assinatura `.sig` é do mecanismo de atualização e não equivale a certificado Authenticode do Windows. `TERCEIROS.zip` contém as licenças e fontes de terceiros, inalteradas em relação à nova 1.0.0.

By Fagner Lemes
