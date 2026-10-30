# Validação da versão 1.0.1

Data: 30/10/2026. A instalação e os dados reais do usuário foram preservados.

## Resultado

- 36 testes TypeScript, 37 testes Rust e 39 cenários de interface aprovados. Build de produção e Clippy com `-D warnings` aprovados.
- Janela nativa iniciando em 1600 × 900; relançamento sem alteração mantém o padrão e não cria substituição de geometria salva. Redimensionamento e posição manuais persistem após reiniciar. Tela cheia, bandeja e maximização preservam a geometria normal.
- Modelo inicial com 336 células: 318 ocupadas por seis atalhos e dez widgets, 18 livres em dois espaços de 3 × 3. Teste de clique no segundo espaço confirma que o botão ocupa esse espaço, inclusive após recarregar. Configurações existentes não são rearranjadas.
- Confirmação nativa real de sensores: abriu, respondeu a Cancelar/Confirmar e manteve a fila de mensagens Windows responsiva. O lançamento do driver foi substituído por um marcador exclusivo de debug; nenhum driver foi instalado pelo teste.
- Fixtures de CPU AMD e GPU AMD, incluindo identificadores ATI/AMD, com preferência pela temperatura principal sobre hotspot. Não houve teste de hardware AMD real.
- Instalador completo final instalado em pasta de teste. Versão 1.0.1, desinstalador e componentes de sensores conferidos por hash.
- Motor real do atualizador baixou e validou a assinatura do instalador, atualizou uma cópia da nova 1.0.0 e preservou um marcador de dados. Servidor local de teste, não GitHub publicado.
- Patch verdadeiro 1.0.0 → 1.0.1 gerou o mesmo executável instalado pelo NSIS, substituiu o desinstalador, preservou sensores e dados de teste e guardou o executável anterior. Recusou arquivo em uso, reaplicação, base 0.5.0 e edição histórica 1.0.0 sem modificar os executáveis.
- Registro Windows restaurado após o teste do instalador; instalação/configuração reais conferidas por hash.

## Causa do bloqueio

O comando síncrono chamava `blocking_show` na thread da interface. O diálogo precisava dessa mesma thread para abrir. O comando agora é assíncrono e executa a espera em `spawn_blocking`. O diagnóstico corresponde à [restrição documentada pelo plugin de diálogo do Tauri](https://docs.rs/tauri-plugin-dialog/latest/tauri_plugin_dialog/struct.Dialog.html).

O leitor integrado habilita CPU e GPU no LibreHardwareMonitor; o [projeto upstream](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor#what-can-it-do) documenta suporte a processadores Intel/AMD e GPUs NVIDIA/AMD/Intel. A disponibilidade de uma leitura continua dependente do modelo e das permissões.

## Evidências

- `test-results/startup-sensors-1793384669291/report.json` e `first-launch.png`.
- `test-results/official101-1793384658209/report.json`.
- `test-results/patch101-1793384733895/report.json`.
- Scripts: `native-startup-sensors.mjs`, `test-official-installer.ps1`, `build-patch-1.0.1.ps1`, `test-patch-1.0.1.ps1`.

Antes da execução aprovada, o sandbox impediu o servidor local de interface e o acesso aos arquivos temporários de testes Rust. As suítes foram repetidas com acesso adequado e passaram. Esses erros não foram corrigidos alterando critérios de aprovação.

## Limites

A reprodução no outro computador Intel/NVIDIA e leituras físicas AMD dependem do teste de uso. Tamanhos/DPI alternativos têm cobertura lógica e de viewport; nesta rodada não foi mudada a resolução nem a escala física dos monitores. Spotify real, toque físico e publicação GitHub permanecem pendentes como na entrega anterior.
