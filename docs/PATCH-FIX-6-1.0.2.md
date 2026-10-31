# Deck Studio 1.0.2 — Patch Fix 6

Patch cumulativo para a versão 1.0.2 original e os Fixes 1–5. Mantém a versão **1.0.2**, os perfis e as personalizações existentes. Não exige reinstalar o programa.

## Novidades e correções

- **Fundos:** os sete modelos de cor anteriores continuam disponíveis em Luzes clássicas. Foram acrescentadas as composições Aurora difusa, Ondas suaves e Encontro de luzes, com cores principal, secundária e de luz ajustáveis. Intensidade e desfoque continuam disponíveis, com prévia no painel. O fundo atual não muda ao instalar o patch.
- **CSS personalizado:** campo recolhível em Configurações → Fundo. Aceita um gradiente, declarações `background` ou um único bloco CSS com essas declarações. Aplica-se somente ao fundo, com validação antes de salvar. Limpar CSS retorna ao modelo selecionado; Cancelar desfaz a prévia. Configurações acompanham o perfil e seu backup.
- **Controles rápidos:** ícones maiores e centralizados, com os textos abaixo quando há espaço. Nos formatos compactos, ficam somente os ícones e o volume. Bluetooth ativo usa azul, áudio ativo usa verde e microfone ativo usa vermelho, todos em tons suaves. Desativados/mutados usam cinza. A antiga indicação vermelha de estado desligado foi removida.
- **Iluminação:** o símbolo de lâmpada também aparece ao lado do título no formato compacto 3 × 3.
- **Diálogos:** arrastar a seleção de um texto para fora da janela não fecha o formulário. Cliques intencionais no fundo externo, Esc e botão de fechar continuam funcionando.
- **Atualização:** se o Deck estiver aberto, inclusive na bandeja, o patch fecha o programa e o reabre atualizado. Se ele já estiver fechado, permanece fechado.

A transparência e o desfoque dos quadros foram conferidos, incluindo persistência dos ajustes individuais. Fundos neutros tornam o efeito menos perceptível; não foi necessário alterar o material do vidro nesta entrega.

## Como aplicar

1. Conclua ou cancele as edições que estiver fazendo no Deck.
2. Execute `DeckStudio-1.0.2-Patch-Fix-6-x64.exe` e confira a pasta da instalação.
3. Se o Deck estiver aberto em uma edição anterior, confirme o aviso para fechá-lo. Essa edição ainda não informa automaticamente se há rascunhos pendentes.
4. Aguarde a aplicação. O Deck que estava aberto será reaberto com o patch.

O Fix 6 acrescenta a proteção que permite às próximas atualizações detectar uma janela de edição aberta, organização em andamento ou tarefa ainda não enviada. Nesses casos, o patch pede que a edição seja concluída ou cancelada. Não encerra à força um aplicativo que não respondeu. O modo silencioso recusa fechar edições antigas sem confirmação.

O patch valida a base por checksum e guarda o executável anterior em `deck-studio.1.0.2-before-fix6.exe`. Recusa versões incompatíveis, arquivos alterados e reaplicação. Perfis, tarefas, atalhos, imagens e dados do navegador são preservados. O serviço de sensores já autorizado não é reinstalado nem reiniciado.

## Exemplo de CSS do fundo

Em Configurações → Fundo → CSS personalizado:

```css
background:
  radial-gradient(ellipse at 30% 75%, #e93380, transparent 55%),
  linear-gradient(135deg, #0c1d45, #6b37b1);
```

Também são aceitos `background-image`, `background-color`, `background-size`, `background-position`, `background-repeat` e `background-blend-mode`. Gradientes lineares, radiais e cônicos podem ser combinados. O campo não altera elementos da interface nem busca recursos externos; para uma imagem, use Escolher imagem de fundo. Uma imagem enviada ocupa a camada acima das luzes; remova-a para ver o fundo sem essa sobreposição.

## Validação

- Compilação TypeScript/Vite e Windows release.
- 44 testes nativos e 4 testes de perfis aprovados. O teste que alteraria as luzes reais do SignalRGB permaneceu desabilitado intencionalmente.
- 19 cenários distintos de interface aprovados, incluindo aparência, persistência, CSS, fundos, controles rápidos, diálogos e os 20 tamanhos permitidos de Iluminação. Três cenários dos fundos foram repetidos após o ajuste final do menu.
- WebView2 nativo com dados isolados: modelos, cores e CSS salvos e preservados após encerrar e reabrir o aplicativo.
- Fluxo de atualização em instalação isolada: edição pendente recusada sem alteração; fechamento da prévia na bandeja, delta aplicado, backup conferido e reabertura visível com os mesmos dados. O auxiliar também foi conferido com uma edição antiga: exige confirmação antes de encerrar normalmente.
- Pacote final aplicado às seis bases aceitas, com hashes exatos do executável resultante, backups, desinstalador e leitores conferidos. Reaplicação, base alterada, versão incompatível e bloqueios externos de arquivo recusados sem modificar a base. O PID do serviço de sensores permaneceu o mesmo.

As verificações não substituem a revisão com toque físico e com os monitores do usuário. A instalação real foi preservada. Este pacote é destinado ao Drive, sem publicação no GitHub.

## Referências de manutenção

O auxiliar usa [Windows Restart Manager](https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/nf-restartmanager-rmshutdown) sem fechamento forçado. Registra somente [processos específicos](https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/nf-restartmanager-rmregisterresources) cujo executável corresponde à pasta da instalação, sem registrar serviços ou outros aplicativos.

Evidências locais: `test-results/fix6-ui`, `test-results/fix6-background-final`, `test-results/fix6-upload-final`, `test-results/native-fix6-1793455975028/report.json`, `test-results/patch-restart-1793455049534/report.json` e `test-results/patch102-fix6-1793456420993/report.json`.
