# Validação — 1.2.0 · Fix 3

## Código e interface

- `npm run build`: TypeScript e Vite aprovados. Permanece o aviso de bundle acima de 500 kB.
- Vitest: 80 testes aprovados. Testes da implementação Genie removidos junto com seus módulos, pois o recurso foi retirado.
- `cargo test --lib`: 86 aprovados e oito testes nativos opt-in ignorados. O teste de recuperação falhou sob o sandbox por restrição nos arquivos temporários; passou isoladamente e na suíte completa fora do sandbox, sem alterações no código de recuperação para contornar o teste.
- Sete testes Playwright aprovados em `tests/fixes-120-3.spec.ts` e `tests/mixer-120.spec.ts`. Clique simples/duplo, toque via eventos CDP, segurar por dois segundos, teclado, arraste sem abertura, seleção de unidades e crescimento horizontal/vertical, preferências antigas sem animação, Escape/restauração de foco, controles do mixer contidos e operações de áudio sem mudanças indevidas.
- O primeiro teste de toque usava pointerId sintético sem captura válida; substituído por eventos CDP. O teste de redimensionamento passou a aguardar a medida estável do ResizeObserver. Incluídos estilos antigos do modo compacto para conferir a precedência CSS da nova composição.
- Novo teste Rust valida leitura da unidade legada, ausência do campo vazio na serialização, persistência ordenada de múltiplas unidades e rejeição de caminhos inválidos/duplicados.

## Aplicativo nativo em cópia privada

- `test-results/native120-fix3-shortcut-1793999185148/report.json`: oito verificações aprovadas: abrir o Deck fechado, ocultar/restaurar, preservar geometria, tratar conflito de tecla, salvar com auxiliar parado sem bloquear, reparar em Aplicar configurações, reiniciar o listener e desativá-lo. Usadas teclas temporárias Ctrl+Alt+F10/F11 e gatilho WM_HOTKEY de teste. Não é confirmação de teclado físico; o atalho pessoal e a inicialização real ficaram intactos. Nenhum snapshot Genie é criado.
- Mixer nativo enumerado sem mudar volumes ou saída; ícones válidos para os aplicativos disponíveis, alternativa visual para Sons do Windows.
- `test-results/rollback120-fix3-1793999199617/report.json`: auxiliar real restaurou executável Fix 2 e configuração anterior, conservou backup importável do trabalho recente, pausou sincronização e arquivou o par consumido. O executável antigo não foi iniciado.
- A falha intermitente de Ctrl+Alt+D do usuário não foi reproduzida diretamente. O Fix 3 remove o caminho de captura/animação da janela; não atribuímos uma causa comprovada ao ambiente pessoal.

## Limites

Não houve teste físico de toque, interação com jogo, instalação sobre o Deck pessoal ou publicação GitHub. Testes de arraste usaram navegador isolado; não moveram arquivos reais com o mouse do usuário. O recurso de não retirar o foco do jogo não faz parte deste pacote.

## Pacote final

- Reinício automático validado em `test-results/patch120-fix3-restart-1793999378614/report.json`: edição pendente bloqueia instalação; após concluir, o fluxo NSIS fecha o Deck oculto, aplica o delta e reabre visível, preservando dados e limpeza segura de backups. Usa binário debug e dados privados.
- Release final recompilado após a revisão da precedência CSS no Armazenamento compacto.
- Base 1.2.0-fix2: `test-results\patch120-fix3-1793999674102\report.json` aprovado.
- Base 1.2.0-fix1: `test-results\patch120-fix3-1793999684119\report.json` aprovado.
- Base 1.2.0: `test-results\patch120-fix3-1793999693404\report.json` aprovado.
- Todas as bases produzem exatamente o hash da candidata. Reaplicação, base alterada, arquivo bloqueado, versão incompatível e backup preexistente recusados. Instalação/processos pessoais e serviço de sensores preservados.
- Patch: `output/1.2.0-fix3/DeckStudio-1.2.0-Patch-Fix-3-x64.exe`, 1683396 bytes, SHA256 `D707526FBEFA630CABA9035DD376B5EC79EE72F6FB272C6F3037C28D536BBAA8`.
- Candidata: `CEEFB408196BA50B8A338F0583E2D02394F17C43FE68D5B359D01B49BC985194`. Manifesto completo em `releases/1.2.0-fix3/BASE.json`.
