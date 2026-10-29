# Validação 0.5.0

## Código e interface

- TypeScript/Vite: produção compilada.
- Vitest: **17 testes aprovados**, incluindo encaixe na meia célula, ancoragem das oito bordas/cantos, colisões, limites de tamanho e preservação dos vizinhos.
- Rust: **22 testes aprovados**, incluindo seleção de sensor CPU, preservação do layout esquema 6, seleção de unidade e proteção contra envio de teclas ao vídeo embutido. Clippy com `-D warnings` aprovado.
- Playwright/Edge: **12 cenários aprovados**, com arraste da borda para Rede 3 × 6, persistência, cancelamento por Esc, controles compactos e preservação da geometria ao redimensionar a janela. Cenários anteriores de edição, backup, navegador, tema inicial e 12 atalhos continuam passando.
- `preview-050.mjs`: modelo inicial com seis atalhos e nove widgets, sem rolagem em **1280 × 720, 1600 × 900, 1920 × 1080, 2560 × 1440 e 3840 × 2160**. Organizar preserva a geometria. Sete temas, extremos de brilho/desfoque, foco e redução de movimento conferidos.
- Transparência medida com duas cores de fundo sob a mesma superfície, sem alterar o material. Pixel central: fundo vermelho → RGB **143,31,46**; fundo azul → **14,31,175**. Diferença absoluta total: **258**. Esse teste confirma transmissão de cor através do material, não apenas brilho nas bordas.
- `preview-widget-minimums.mjs`: fixture de componentes com **dados simulados**, separada da integração nativa, para inspecionar nove tipos no mínimo permitido. Nenhum excedeu a largura/altura do quadro. A primeira inspeção encontrou o título Armazenamento cortado em 3 × 4; o mínimo foi corrigido para 4 × 4 e a conferência passou.

## Integração Windows real

`native-050-1793241091749/report.json`, dados e perfil WebView2 isolados:

- CPU Package **48 °C** pelo leitor integrado com PawnIO e autorização do leitor; RTX 4070 Ti **38 °C** pela NVML. Valores reais naquele instante, não metas nem números de demonstração.
- Enumeração de C:, D:, G: e H:, com totais coerentes e seleção H: persistente após recarga. G: é um volume virtual exposto pelo Windows; o widget não presume tipo físico de disco.
- YouTube Music foi pausado/retomado com uma sessão de vídeo WebView2 ativa. O vídeo permaneceu no estado anterior; a música foi devolvida ao estado inicial.
- Redimensionamento por teclado aplicado e salvo no aplicativo nativo. Janela abriu em 16:9; área de abertura 2304 × 1296 neste monitor.
- Processos de leitor criados no teste encerraram ao finalizar a aplicação de teste.

As primeiras tentativas revelaram duas condições: o teste tentava expandir sobre uma célula ocupada, corretamente bloqueada; depois, o transporte SMTC da PWA aceitava o comando sem executá-lo. O roteiro foi corrigido para usar espaço livre e a integração passou a acionar o controle acessível da janela com identidade exata. O teste real então passou. Um erro de importação no roteiro de prévia dos mínimos também foi corrigido antes da execução válida.

## Revisão visual

Skills consultadas: `design-taste-frontend` (respeitada a exclusão de dashboards/apps) e `emil-design-eng` (legibilidade, comportamento, acessibilidade e acabamento). As referências e preferências do usuário governam o material de vidro.

| Before | After | Why |
| --- | --- | --- |
| Superfície quase opaca com borda brilhante | Camadas com alfa e desfoque do fundo | Fazer as luzes interagirem com o vidro |
| Dimensões alteradas por opções do navegador | Oito áreas invisíveis nas bordas de todos os widgets, apenas em edição | Manipulação direta sem ocupar espaço com controles |
| Rede sempre horizontal | Download/upload empilhados em quadros estreitos | Usar espaços verticais livres |
| Controles com rótulos em qualquer largura | Ícones com nomes acessíveis e dicas no formato compacto | Preservar ações e volume sem sobreposição |
| Redução sem mínimo por conteúdo | Limites específicos, calendário vertical e disco mínimo 4 × 4 | Evitar informações cortadas |

Capturas foram inspecionadas. A captura CDP da interface nativa não incorpora os pixels da WebView filha; não deve ser usada como prova de falha ou sucesso de um site. O novo monitor físico, o toque real e outras famílias de CPU/GPU não foram avaliados. Não foi feito benchmark comparativo de consumo de GPU do efeito de vidro.

## Pacotes e preservação

Roteiro: `npm run package`, `test-release-0.5.0.ps1 -StageOnly`, `build-patch-0.5.0.ps1`, `test-release-0.5.0.ps1`.

O relatório `package-validation.json` da entrega registra a execução final. O instalador completo e o patch são executados em cópias isoladas; conferem-se hashes do executável, de todos os componentes do leitor e do novo desinstalador. Verificam-se a cópia de recuperação, recusa de reaplicação, base adulterada, executável bloqueado e atualização da edição sem instalador. Registro original é restaurado; hashes do aplicativo instalado e de `config.json` devem permanecer idênticos.

Após a correção do mínimo do armazenamento, os dois pacotes foram reconstruídos e submetidos novamente à validação. `prior-release-validation.json` registra a comparação dos arquivos de entregas anteriores. `SHA256.json` cobre todos os arquivos desta entrega, exceto o próprio manifesto.
