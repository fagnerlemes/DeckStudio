# Validação — 1.2.0 · Fix 2 — 06/11/2026

## Diagnóstico e interface

- Reprodução em página real antes da correção: `test-results/fix2-diagnosis.json` mostrou `animation: deck-panel-in` no diálogo controlado pelo Genie. O CSS de entrada concorria com o snapshot; cada faixa também iniciava sua própria animação. Correção desativa a entrada antiga e compartilha o mesmo instante inicial entre todas as faixas.
- `npm test`: 84 testes aprovados.
- Playwright privado 1422: 14 cenários aprovados, cobrindo shaders, GLSL inválido, salvamento/cancelamento, prévia local da lingueta, controles de animação, foco/Escape, origem/tempo compartilhado do Genie, catálogo responsivo, mixer com nomes longos em 1440/1100/800/540 px, escopo de sessões, erros do mixer, guia da grade e confirmação de reversão.
- Screenshots inspecionadas: `background-fix2.png`, `system-fix2.png`, `widget-picker-fix2.png`, `mixer-fix2.png`, `genie-fix2-midpoint.png`, em `test-results`.
- O navegador de teste usa mouse/toque sintético. Não equivale a confirmação física na tela portátil.

## Windows isolado

- `test-results/native120-fix2-shortcut-1793996944712/report.json`: oito verificações aprovadas: abertura via auxiliar externo, ocultação/restauração com snapshot, geometria preservada, conflito transacional, salvamento comum com auxiliar parado, reparo explícito em Aplicar sem mudar a tecla, reinício frio e desativação. Combinações temporárias Ctrl+Alt+F10/F11, com gatilho de teste WM_HOTKEY; não é prova de teclado físico. Ctrl+Alt+D pessoal e inicialização do Windows preservados.
- Cinco saídas reais de áudio lidas sem alterações. Ícones PNG obtidos para msedgewebview2, SignalRGB e wallpaper32; Sons do Windows usa alternativa visual. Nenhuma mudança nos volumes/dispositivos pessoais.
- Os testes iniciais encontraram a proteção TelaSync cobrindo os monitores 1/2/4. Isso explica a regra de restauração observada no ambiente de teste, não comprova a causa do relato do usuário. Validação concluída no monitor 3 livre. Nenhuma proteção foi removida.
- `test-results/rollback120-fix2-1793996270694/report.json`: auxiliar real restaura bytes da 1.2.0 · Fix 1 e configuração anterior, conserva cópia importável recente e pausa a sincronização. Executável antigo não iniciado nesta prova.

## Pacote

- Build release sem bundle concluído; TypeScript/Vite aprovados. Vite mantém o aviso de chunk acima de 500 kB. `cargo test --lib`: 87 aprovados, oito testes nativos opt-in ignorados. A execução fora do sandbox passou; a execução anterior restrita não conseguia criar a fixture temporária de recuperação.
- A prova final encontrou uma regressão na primeira candidata: tentar reparar o atalho em todo `save_config` bloqueava a primeira abertura se a combinação estivesse ocupada. Candidata rejeitada preservada em `test-results/fix2-rejected-startup-retry`. O reparo agora é explícito apenas em Aplicar configurações; o salvamento comum foi novamente validado com auxiliar parado.
- `test-results/patch120-fix2-restart-1793996840390/report.json`: primeira abertura com dados vazios aprovada mesmo com atalho padrão ocupado. A fixture usa o mesmo fluxo NSIS de produção e um binário debug privado: edição pendente recusa a instalação; aplicativo oculto na bandeja fecha via Restart Manager, recebe delta e reabre visível. Dados, desinstalador e backup anterior preservados; limpeza somente após sucesso. Não é instalação sobre o aplicativo pessoal.
- Pacote final aplicado a cópias das duas bases: `test-results/patch120-fix2-1793997106656/report.json` (Fix 1) e `test-results/patch120-fix2-1793997133647/report.json` (1.2.0 original). Ambas produzem exatamente o hash da candidata. Bases adulteradas/incompatíveis, executável bloqueado, reaplicação e backup preexistente recusados. Perfis, guia, navegador, sensores, coletor, instalação pessoal, processos e serviço preservados.
- Patch: `output/1.2.0-fix2/DeckStudio-1.2.0-Patch-Fix-2-x64.exe`, 1.535.752 bytes, SHA256 `571BF8F1EAEB0609666F9F4F494D1E3F3FDD96326AAEDE42194273C2345AAF73`.
- Candidata: SHA256 `046AD987432AC628AB44A80BFAEB0A93F644336DD26AAD6DDD28AD204F148DC5`. Bases e manifesto em `releases/1.2.0-fix2/BASE.json`. Desinstalador oficial idêntico, SHA256 `4C2D8278A4F6DC3D1256E9D262F145EE64B3EB082D1E263D05D6F49FEC93192C`.
- Não houve publicação no GitHub. Confirmar no uso real a fluidez, o touch físico e o atalho no ambiente do usuário.
