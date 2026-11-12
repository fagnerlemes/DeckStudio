# Deck Studio 1.1.7 — abertura de atalhos

Entrega manual: patch x64 para as bases oficiais 1.1.5 e 1.1.6. Sem instalação automática no computador do usuário e sem publicação no GitHub nesta entrega. BASE.json em releases/1.1.7 identifica as bases e o binário resultante.

## Comportamento

- Um executável válido abre sem identificação de janela e sem parâmetros adicionais. Uma identidade antiga (por exemplo MSEdge) deixa de bloquear a abertura com uma exigência de parâmetros de aplicativo web.
- Atalhos .lnk importados preservam destino, argumentos e pasta de trabalho. Não é necessário preenchê-los manualmente; parâmetros que já pertencem ao atalho são mantidos.
- A execução passa pelo Shell do Windows, com caminhos normais, argumentos separados e COM STA. Não usa interpretador de comandos nem acrescenta perfil de navegador, extensões ou flags de login.
- Novos botões e atalhos importados usam Abrir ou trazer à frente. Escolhas existentes de alternar/minimizar ou sempre executar são preservadas. A identificação manual permanece opcional em Compatibilidade e identificação.
- Se não houver janela apropriada, a execução usa o comando original. Janelas ocultas na bandeja continuam sendo reabertas pelo próprio aplicativo, sem forçar a visibilidade de um HWND vazio.
- Sem alterar esquema, perfis, layouts, widgets, botões ou configuração de navegadores externos. Inclui as correções 1.1.6 (FPS 3 × 3 e relógio 8 × 4).

## Reprodução e validação

Consulte VALIDATION-1.1.7.md. Para recompilar: npm run tauri -- build --no-bundle; scripts/build-patch-1.1.7.ps1. O script recusa sobrescrever uma candidata arquivada.

## Limites

Não se afirma equivalência interna com o Nexus. O retorno a uma janela já aberta depende das regras de foco e ativação do aplicativo e do Windows. O relato de login do Edge e extensões reaparecendo permanece sem causa confirmada; esta correção não restaura sessões de conta e não altera os dados do Edge.
