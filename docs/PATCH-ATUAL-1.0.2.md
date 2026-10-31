# Deck Studio 1.0.2 — Patch Atual

Edição de 31/10/2026. Patch cumulativo para Windows x64, destinado à **1.0.2 já instalada**, original ou com qualquer um dos Fixes 1–6. Mantém o número **1.0.2** e substitui o pacote anteriormente chamado Patch Fix 6.

## Fundos ajustáveis

Aurora difusa, Ondas suaves e Encontro de luzes são desenhados com gradientes CSS, sem imagens incorporadas. As formas foram refinadas para tornar o controle de desfoque mais perceptível. A intensidade agora altera as cores das luzes sobre uma base escura estável. As três cores podem ser alteradas independentemente.

Os sete conjuntos de cores e o modelo Luzes clássicas continuam disponíveis em **Configurações → Fundo**. Escolher um modelo ou inserir CSS substitui uma imagem de fundo que pudesse cobrir as luzes. Cancelar restaura a aparência anterior; Aplicar configurações salva no perfil. Instalar o patch não redefine seu tema nem reorganiza o painel.

O campo CSS personalizado aceita gradientes e propriedades de fundo. Para vincular as cores aos seletores do Deck, use:

```css
background:
  radial-gradient(ellipse at 30% 75%, var(--art-primary), transparent 55%),
  linear-gradient(135deg, var(--art-secondary), var(--art-highlight));
```

Cores literais como `#9532c4` permanecem definidas pelo código. Intensidade e desfoque continuam disponíveis. O CSS aplica-se somente ao fundo, sem alterar os controles do aplicativo nem carregar recursos externos. Para fotografias, use Escolher imagem de fundo.

## Melhorias anteriores incluídas

- Widget Iluminação, integrado ao SignalRGB Pro, com energia, brilho, efeitos e cores. Cores compatíveis mantêm o efeito Visor.
- Widgets responsivos: Música como mini player, Rede com gráficos laterais e limites adequados para Iluminação e Controles rápidos.
- Controles rápidos com ícones centralizados e estados suaves: áudio verde, microfone vermelho, Bluetooth azul; desligados ou mutados em cinza.
- Menus arredondados, ícones de perfis, rodapés de diálogos corrigidos e proteção contra fechar o formulário ao arrastar uma seleção de texto para fora.
- Encaixe automático de widgets ao arrastar, respeitando limites e espaços livres.
- Serviço de sensores com autorização persistente. O serviço já autorizado não é reinstalado nem reiniciado por este patch.
- Mini navegador com controles recolhíveis fora da página e correções anteriores de recorte e independência de mídia.

## Como aplicar

1. Conclua ou cancele as edições abertas no Deck.
2. Execute **DeckStudio-1.0.2-Patch-Atual-x64.exe** e confira a pasta da instalação.
3. Em edições anteriores ao Fix 6, confirme o aviso para fechar o Deck. No Fix 6, edições pendentes são detectadas e precisam ser concluídas ou canceladas.
4. Aguarde. Se o Deck estava aberto, inclusive na bandeja, será fechado normalmente e reaberto atualizado. Se já estava fechado, permanece fechado.

Perfis, atalhos, widgets, tarefas, imagens e dados do navegador são preservados. O executável anterior fica em `deck-studio.1.0.2-before-atual-20261031.exe`. O patch confere a base e recusa versões incompatíveis, arquivos alterados e reaplicação, sem substituir esses arquivos.

**Aplicação manual:** como as revisões mantêm o número 1.0.2, o atualizador por versão não distingue este pacote de uma 1.0.2 anterior. Este arquivo não é um instalador completo e não se aplica à 1.0.0 ou 1.0.1. O canal existente de atualização permanece preservado.

## Verificação

- Compilação TypeScript/Vite e executável Windows em 1.0.2.
- 11 cenários de interface aprovados, com comparação de pixels para cores, intensidade e desfoque nos três modelos; transparência dos quadros, imagens, cancelamento e persistência também conferidos. O cenário de CSS foi repetido após a revisão final dos seletores de cor.
- Pacote aplicado a cópias isoladas das sete bases aceitas, com comparação exata de executável, backups e arquivos preservados. Recusas de bases incompatíveis, repetição e arquivos bloqueados conferidas.
- O fechamento e a reabertura mantêm o mesmo auxiliar do Fix 6, previamente validado em WebView2 isolado. A instalação real e o serviço de sensores do usuário não foram alterados nesta entrega.

By Fagner Lemes
