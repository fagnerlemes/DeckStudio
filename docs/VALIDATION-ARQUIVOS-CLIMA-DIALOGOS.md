# Arquivos, clima e diálogos — validação de desenvolvimento

01/11/2026. Registro da etapa de desenvolvimento sobre o código 1.1.4, com instalação real, sensores e distribuição pública preservados. Posteriormente o usuário solicitou o **Patch Fix 1**; o empacotamento e seus testes estão em [VALIDATION-1.1.4-FIX1.md](VALIDATION-1.1.4-FIX1.md).

## Comportamento entregue

| Área | Antes | Depois |
| --- | --- | --- |
| Arquivos | Widget Pastas com uma raiz | Até três abas, com raiz, navegação e filtro independentes; fechar uma aba não altera os arquivos |
| Relógio | Hora e calendário | Temperatura, condição e cidade a partir de 8 × 4; opções de cidade no próprio relógio |
| Bluetooth | Estilo do widget invadia os botões do diálogo, empilhando ícone e texto e alterando alturas | Botões horizontais de vidro, 44 px de altura mínima, Abrir no Windows com ícone de 16 px, layout que se adapta à largura |
| Editor de botão | Janela de 820 px concentrava os campos numa coluna longa | Até 1320 px, ação/ícone/prévia lado a lado; material embaixo e salvar/cancelar sempre visíveis |

As skills `design-taste-frontend` e `emil-design-eng` foram consultadas. A exclusão de dashboards da primeira foi respeitada. Mantidos vidro, tipografia, cores, prévia e ações existentes; acabamento, responsividade, foco e acesso por toque orientaram os ajustes.

## Persistência e compatibilidade

- Esquema 16, com backup exato da configuração anterior (`config.v15.backup.json`). Importação aceita versões 1–16. Dados existentes, layout, vista em lista/ícones e controles recolhidos são preservados.
- `folderTabs` armazena até três IDs/raízes; `activeFolderTab` identifica a aba escolhida. `source` espelha a primeira raiz por compatibilidade interna. A raiz antiga torna-se a primeira aba ao migrar.
- Histórico de navegação e filtro de cada aba são mantidos durante a vida do widget; ao reiniciar, as abas abrem nas raízes salvas. Não é prometida restauração do último subdiretório visitado.
- `weatherLocation` é opcional, por relógio. Configurações migradas não devem ser entregues a um executável antigo que só conheça o esquema 15.
- Nenhuma mudança de sensores, coletor de jogos ou serviços nesta tarefa.

## Clima

Cidade escolhida explicitamente pelo usuário. A consulta envia a pesquisa de cidade ou coordenadas escolhidas aos domínios fixos `geocoding-api.open-meteo.com` e `api.open-meteo.com`, por HTTPS, sem credenciais nem referência da página. Nenhuma localização é deduzida.

Temperatura em °C, condição WMO e indicação de dia/noite; a hora exibida permanece a do computador. O relógio pequeno não faz consultas. Leituras compartilhadas em memória duram 30 minutos; pedidos concorrentes são reunidos, falhas aguardam cinco minutos e leituras antigas expiram em 24 horas. Timeout de 12 segundos, validação de dados, cancelamento de pesquisas substituídas e suspensão com página oculta.

A interface identifica o Open-Meteo e a licença CC BY 4.0. Referências consultadas: [previsão](https://open-meteo.com/en/docs), [busca de cidades](https://open-meteo.com/en/docs/geocoding-api) e [termos](https://open-meteo.com/en/terms). Antes de futura exploração comercial, rever o plano/licença de acesso: a API gratuita é destinada ao uso não comercial.

## Evidências

- Frontend: 60 testes unitários em 14 arquivos aprovados. Cobertura inclui limites de abas, migração, elegibilidade do clima, respostas inválidas, cache e repetição após falha.
- Rust: 59 aprovados, um teste de SignalRGB que altera LEDs intencionalmente ignorado. Após estender a cobertura de importação ao esquema 16, os dois testes de assets foram recompilados e aprovados novamente.
- `test-results/files-weather-ui-final`: quatro cenários aprovados, com raízes distintas, limite de abas, navegação/filtro, teclado, salvar/reabrir, cidade, limiar 8 × 4, indisponibilidade, falha ao salvar e toque emulado.
- `test-results/native-files-weather-1793577299109/report.json`: `passed: true`, nenhuma exceção. Executável debug com configuração e WebView isolados; I/O real em três pastas de teste, migração/backup exatos, fechar e reabrir o aplicativo e consulta real ao Open-Meteo dentro do CSP de produção.
- `test-results/bluetooth-review-1`: três cenários aprovados. Diálogo em widgets 6 × 4, 3 × 3 e 6 × 3; janelas 1280 × 720, 800 × 600 e 380 × 700; foco/Enter, clique/toque, ações e erros simulados, adaptador indisponível e nome longo. Regressão das cores/proporções do widget Controles rápidos também aprovada.
- `test-results/button-editor-review-2`: dois cenários aprovados. Campos e material expandido sem rolagem em 1920 × 1080, 1536 × 864 e 1440 × 900. Em 800 × 600, 540 × 700 e 1280 × 720, corpo rolável e rodapé acessível; edição/salvamento, redimensionamento e reabertura preservam destino, nome e opacidade.
- `test-results/editor-regression-final`: dois cenários existentes aprovados, cobrindo prévia/cancelamento/persistência de temas e aparência individual, além dos rodapés transparentes e ações acessíveis dos diálogos.
- Build TypeScript/Vite e build nativo debug sem bundle aprovados após os ajustes visuais. Avisos do cache incremental de Rust sobre hard links/limpeza não impediram a compilação; não representam execução de testes adicionais.

As primeiras tentativas do editor identificaram 94 px de rolagem em 1536 × 864 e uma chamada incorreta ao helper do teste. Espaçamentos foram corrigidos sem reduzir campos/ações; o helper foi ajustado e a execução final passou. As tentativas intermediárias permanecem apenas como diagnóstico.

## Limites

Toque foi emulado no navegador; não testado em touchscreen físico. Os testes de Bluetooth interceptam comandos e não alteram o adaptador real. A busca de clima depende de internet e da disponibilidade do provedor. Campos opcionais expandidos (argumentos de atalho, vínculo de janela e resultados de busca de ícones), nomes muito longos ou escala de fonte maior podem exigir rolagem; os botões de ação continuam acessíveis. Os testes de desenvolvimento aqui descritos são distintos da validação posterior do pacote Fix 1.
