# Validação — 1.1.0 · Fix 2

Base instalada e arquivada: 1.1.0 Fix 1, SHA-256 `48665C9A4AD3BC491AE4630FAB6197B473EF50A6F72D71154C2DAAB0E37C98A7`. O número de produto permanece 1.1.0; a interface distingue `v1.1.0 · Fix 2`.

## Aplicação

- Frontend: 46 testes aprovados em 11 arquivos.
- Rust: 56 aprovados; um teste de integração que altera a iluminação foi ignorado.
- Interface: 12 cenários distintos aprovados (guia 5, leitura controlada de jogos 1, regressões Fix 1 5, encaixe de widgets 1). Navegação por mouse, teclado e toque emulado; janelas de 480 × 500 e 1000 × 650, sem overflow horizontal no guia; controles principais com altura mínima de 44 px no guia reduzido.
- Compilação frontend e Windows debug aprovadas. A candidata de distribuição é compilada separadamente com `tauri build --no-bundle` e recebe o marcador NSS da distribuição existente.
- Teste nativo final: `test-results/native-fix110-2-1793498523466/report.json`. Pastas reais com nomes acentuados, navegação, voltar, nível superior, pasta inicial, atualização e filtro sem resultados; caminhos ausentes e IDs inválidos recusados. Conteúdo dos arquivos preservado.
- Guia menor que a janela, fundo desfocado, preferência persistente, reabertura nas Configurações sobre a WebView nativa. Exportação/importação do esquema 14 preserva os perfis e a preferência do guia. Inicialização `--autostart` oculta, primeira abertura visível e recolhimento/restauração sem repetir guia nem alterar geometria.
- Jogos: fixture de interface isolada verifica arredondamento de FPS, LAT independente e ausente, seleção manual que resiste à troca de foco, iniciar/parar pelos três pontos. Nenhum coletor real foi iniciado nesse teste.
- Migração do esquema 13 mantém a cópia original byte a byte. Backups de esquemas 10–14 aceitos e validados; teste de preferência do guia garante que salvar/alternar não altera configuração nem backup do painel.

## Revisão de composição

Skills consultadas: `design-taste-frontend` (respeitando a exclusão de aplicativos) e `emil-design-eng` para legibilidade, estados, foco, touch e acabamento. Mantida a identidade aprovada do Deck.

| Antes | Depois | Por quê |
| --- | --- | --- |
| Prévia externa com tela “Prévia encerrada”. | Carrossel nativo de sete telas, encerrando diretamente no painel. | Integrar a composição aprovada ao fluxo real. |
| Guia ocupando a apresentação inteira. | Janela menor, margens visíveis e backdrop desfocado. | Manter o contexto do Deck e atender à revisão do usuário. |
| Arte reduzida com espaço de fluxo excedente e texto herdado dos diálogos. | Palco posicionado, tipografia específica e reorganização em janelas estreitas. | Preservar proporção, leitura e navegação. |
| Jogos com controles no corpo e expansão ampla. | FPS central, LAT secundária, opções no menu e máximo 4 × 5. | Dar prioridade às métricas sem deslocar itens vizinhos. |
| Campo de busca de Pastas com foco retangular interno. | Foco no contorno arredondado do campo. | Coerência visual e indicação de teclado. |

## Patch e limites

O teste `test-results/patch110-fix2-restart-1793498426335/report.json` usa o NSIS de produção com binários debug isolados e um marcador PE para identificar a atualização. Edição aberta recusa o fechamento; Deck oculto na bandeja é encerrado, atualizado e reaberto visível com configuração e backup preservados. Não se executou a candidata release sobre os dados reais.

Os hashes finais e os testes do delta de distribuição são registrados em `releases/1.1.0-fix2/BASE.json` e no relatório gerado por `scripts/test-patch-1.1.0-fix2.ps1`. A verificação do Drive fica em `maintenance/drive-1.1.0-fix2-verification.json`.

Resultado final: `test-results/patch110-fix2-1793498634608/report.json`, aprovado. Delta produz a candidata exata, preserva desinstalador, dados, preferências, recursos e backup. Executável bloqueado, bases incompatíveis/adulteradas, reaplicação e backup preexistente são recusados. Hash e processos da instalação real permaneceram iguais; PID do serviço de sensores continuou 4636.

- Candidata: `43A3CB63831E6443109823073AB7E1D9E832E9F0D2F94CE2DBDFAEC33F9C6F86`.
- Patch: `033CAA1DB0E6276BFEB35949583D6DAE8835ECD564DA00B973F08483613B8594`, 3.699.864 bytes.
- Desinstalador preservado: `554614D32934F3524526DB61C323C3D681272796BD4C9F6C18ECE18CC0E9F4F3`.

Limites: touch físico, jogos reais/Alt+R, dispositivos AMD/Intel e abertura de todos os tipos de arquivo não foram retestados. A navegação Pastas e o despacho dos arquivos usam as regras existentes de abertura do Windows; não foi iniciado um aplicativo externo durante a validação de arquivos. Não houve instalação real nem publicação GitHub.
