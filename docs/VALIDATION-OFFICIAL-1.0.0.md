# Validação da nova edição 1.0.0

Data: 30/10/2026. Instalador completo, sem patch. A instalação real do usuário não foi substituída.

## Testes executados

- 35 testes TypeScript e 35 testes Rust aprovados; build frontend e Clippy sem avisos.
- 38 cenários de interface cobertos. A primeira execução paralela teve sete timeouts de recarga; esses sete passaram com dois workers, agora configuração padrão.
- Atualizador na WebView2 real: mesma versão, versão antiga e prévia não oferecidas; consulta de versão nova, download com progresso, assinatura válida, pacote adulterado, versão assinada divergente, arquivo ausente, feed inválido, falha de conexão, host não oficial e concorrência.
- Instalador NSIS final executado em pasta isolada: versão 1.0.0, desinstalador e componentes de sensores conferidos por hash.
- Motor real do atualizador baixou, verificou e entregou o instalador ao NSIS, que substituiu uma cópia da versão antiga. Um arquivo de dados de teste permaneceu intacto. O auxiliar de teste permite a mesma versão para validar o instalador final; a aplicação de produção só oferece versões estáveis maiores.
- Registro do Windows restaurado após os testes. Executável e configuração da instalação original conferidos por hash.
- Painel da prévia restaurado pela API nativa em diretório isolado, mantendo perfis, páginas, posições, imagens e preferências.
- Backup local completo: 1.031 arquivos, 160.067.477 bytes, três perfis, três páginas, seis botões e dez widgets, com hashes de origem e cópia.
- Transferência de perfil WebView2 testada sem o override da prévia: cookie e localStorage de um site de teste preservados. Isso não prova autenticação permanente em serviços externos.
- Mini navegador: entrada/saída de fullscreen, bloqueio de comandos de atualização enviados pelo site, ocultação ao sobrepor avisos e retorno sem recarregar a página.
- Configurações com geometria estável entre categorias; janela Win32 de teste sem janela visível continua identificada como em segundo plano, com identidade de aplicativo conferida.
- Leituras reais: GPU RTX 4070 Ti via NVML e quatro unidades. Temperatura da CPU indisponível nesta execução sem elevar o leitor. Coleta de métricas pausa minimizada e retoma ao restaurar.

## Evidências locais

- `test-results/updates-1793377617497/report.json`
- `test-results/panel-transfer-native-1793378003597/report.json`
- `test-results/visual-refinements-1793378023287/report.json`
- `test-results/official100-1793378071692/report.json`

## Limites e pendências

A publicação no GitHub ainda depende de acesso à criação do repositório e envio dos arquivos da release. O canal remoto não foi validado; o fluxo local assinado foi.

Não havia sessão de música ativa na verificação nativa desta candidata e nenhum comando foi enviado a um player pessoal. A capa real do YouTube Music e a concorrência com vídeo têm evidências anteriores; nesta rodada permanecem os testes unitários/simulados de seleção e direcionamento. Spotify instalado foi explicitamente adiado pelo usuário.

Continuam sem novo teste físico: toque, DPI Windows 150%/200%, ícone na bandeja e Steam totalmente recolhida à bandeja. A janela de teste oculta não substitui a validação específica da Steam. A pausa de coleta foi verificada; não foi feito um benchmark comparativo prolongado de memória/CPU entre as edições.

Os relatórios anteriores continuam históricos e não devem ser apresentados como novos testes deste instalador.
