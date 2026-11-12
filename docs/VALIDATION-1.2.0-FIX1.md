# Validação — 1.2.0 · Fix 1 — 06/11/2026

## Código e interface

- `npm test`: 84 testes passaram, incluindo geometria Genie e ocupação/compatibilidade da grade visual.
- `npm run build` e build Tauri release: passaram. Aviso habitual de chunk principal maior que 500 kB permanece.
- `cargo test --lib`: 87 passaram e 7 ignorados na rodada geral. Depois foi acrescentado um teste nativo ignorado de captura da base 1.2.0, executado explicitamente: conjunto de reversão com testes ignorados, 5/5 aprovados.
- Playwright em servidor privado 1422: 16 cenários distintos aprovados: atalhos compactos, escalas lógicas de 4K, encaixe, salvamento, desfazer, itens bloqueados, shaders, prévia da lingueta, duração/restauração/efeitos desligados, abertura e fechamento de diálogos com foco, mixer e guia de ocupação. Cenários afetados pelo acabamento final foram repetidos.
- Inspeção de screenshots: Configurações redistribuídas, central horizontal, shaders, grade e quadro intermediário de Genie. Testes de toque foram sintéticos; não equivalem a validação física.

## Windows isolado

- `test-results/native120-1793993344924/report.json`: 26 verificações aprovadas, janela normal nos monitores 3440 × 1440 a 100% e 3840 × 2160 a 300%.
- `test-results/native120-fix-1793993456913/report.json`: 27 verificações aprovadas em tela cheia nos mesmos monitores, com snapshot, restauração, efeitos desligados, geometria e monitor preservados. Restauração sem animação também verificada.
- Caminho interno do atalho exercitado pelo comando de diagnóstico privado; não foi necessário enviar teclas nem mover o ponteiro físico.
- Chamadas completas de recolhimento em tela cheia: 731/699 ms; restauração: 573/643 ms, com duração configurada de 450 ms. Incluem captura e IPC; não são medição de FPS nem garantia de fluidez em todo hardware.
- Áudio real consultado apenas em leitura; saídas e volumes pessoais não foram alterados.

## Patch e recuperação

- `test-results/patch120-fix1-1793993854622/report.json`: base 1.2.0 gera exatamente a candidata; backups e marcadores de dados preservados; executável bloqueado/adulterado, versões incompatíveis, reaplicação e backup preexistente recusados sem alterar originais. Instalação pessoal, processos e serviço de sensores preservados.
- `test-results/rollback120-fix-1793993515930/report.json`: auxiliar real em perfil isolado restaura bytes da 1.2.0 e configuração anterior, mantém cópia importável recente e pausa sincronização. Executável antigo não iniciado nesta prova, para não acessar dados pessoais.
- Teste Rust de recuperação no sandbox encontrou limitação de caminho temporário/ambiente (erro 3); execução fora do sandbox e teste do auxiliar real passaram.
- `test-results/patch120-fix-restart-1793993936184/report.json`: reinício automático aprovado com NSIS do Fix e aplicativo debug isolado. Edição pendente bloqueia atualização; após encerrar a edição e sua animação, instância na bandeja é encerrada, delta aplicado e aplicativo atualizado reaberto com os mesmos dados. Primeira execução do teste antecipava a checagem antes de terminar a nova animação de fechamento; a espera foi corrigida para observar o fim da transição e a prontidão real, sem alterar a proteção do programa.

Executável candidato: `8B397D31F1AC03AAD3D1A48C2D9B241D9668BC187524A7542858689CF0B87BC0`.

Patch: `0A22228E427A54484211E6EE01B26B68FC3F26B7BAAD0A161D7A34A0CC920400`.

Não houve instalação sobre o Deck pessoal, publicação no GitHub ou promoção como 1.2.0 final. Toque físico, percepção de fluidez e uso prolongado dependem da validação do usuário.
