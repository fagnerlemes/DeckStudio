# Validação — 1.1.9

06/11/2026. Testes usam diretórios próprios em test-results; instalação e serviço reais são preservados.

## Código e interface

- 77 testes unitários frontend aprovados, incluindo compactação sem resize, crescimento limitado, colisões, bloqueios e estado inalterado quando todos os itens estão bloqueados.
- Rust: 78 aprovados, 5 ignorados por depender de fixtures/alterações de hardware fora do escopo. Recursos de bundle desabilitados somente no processo de testes; distribuição usa recursos normais.
- TypeScript/Vite aprovados; aviso conhecido de chunk acima de 500 KB.
- 11 cenários compact-sizing-118 validados; um novo cadeado interferia no centro de arraste do compacto e foi reposicionado. O teste de colunas laterais passou após a correção. A primeira navegação teve timeout de aquecimento; repetição passou.
- 18 cenários de edição, correções e sincronização aprovados; mais um cenário de alternância dos dois modos da prévia e Escape aprovado. Incluem persistência, rascunho, desfazer/refazer, cancelar, conflitos, toque emulado de 2 s e estabilidade das consultas periódicas.
- Captura `test-results/settings-119.png`: controles distribuídos em duas colunas e espaçamento dos seletores conferidos. Janelas menores mantêm rolagem acessível.

## Windows nativo

- `test-results/return-tab-dpi-1793978787529/report.json`: dez ciclos nos quatro monitores, escala 100% e 300%; lingueta 38 × 112 CSS e geometria do Deck preservada. Inclui primeira criação e retorno após transferir a lingueta de escala.
- `scripts/native-119.mjs`: instância debug com dados e WebView isolados; valida outro monitor versus cobertura, recolhimento/restauração, geometria, ícone nativo de maximizar/restaurar e persistência/visibilidade com preferência de barra de tarefas desligada.
- O ambiente tinha coberturas TelaSync sobre os monitores. Somente a janela privada de teste foi elevada temporariamente para testar o caso desobstruído. Para o caso encoberto, ela voltou à ordem normal. As coberturas e janelas do usuário não foram alteradas. O teste não pressiona o atalho global real: chama a mesma função interna por comando disponível apenas em debug.
- Indicador de pasta validado com pasta temporária: aberto no Explorer → running; janela fechada → closed. Somente a janela cujo caminho era o da fixture foi fechada. Abas inativas dependem do que a versão do Explorer expõe em IShellWindows; não se anuncia integração com cada aba não enumerada pelo Windows.
- Nenhum teste controla o ponteiro físico ou arrasta arquivos reais. Touch emulado não substitui validação com dedo no monitor portátil. Desconectar monitores reais e alternar a cobertura TelaSync não foram executados.

## Empacotamento

- Release compilado com recursos normais e versão final 1.1.9.
- Pacote: `output/1.1.9/DeckStudio-1.1.9-Patch-Atual-x64.exe`, 2.152.690 bytes.
- SHA256 do patch: `5DC4C5DC56AB498DE29293C8D8FC3127BBC614E5BE0EAFEF55D37B91B6C92074`.
- SHA256 do executável final: `A55F84B1EF51CAECA5985133CBF78CDBB1EF7465F1216DEE7353EBB34BA305DE`.
- Oito bases exatas aprovadas: 1.1.5, 1.1.6, 1.1.7, 1.1.8 original e revisões 2, 3, 4 e 5. Logs `test-results/patch119-<base>.log`. Incluem aplicação, recusa de base adulterada/reaplicação, preservação de dados, auxiliares e instalação real.
- `test-results/patch119-restart-1793979405329/report.json`: recusa enquanto há edição pendente; fechamento, atualização e reabertura da instância isolada. Usa fluxo NSIS de produção com executável fixture, sem instalar no ambiente pessoal.
- `test-results/native119-1793979218121/report.json`: 14 verificações nativas aprovadas.
- Instalação pessoal mantida em 1.1.8 Revisão 5; SHA256 `6BC2F0398023ADA32C29543795F0BAB4393D05DEC05078BB23E6E1F638C71A0F`. Serviço de sensores preservado.

