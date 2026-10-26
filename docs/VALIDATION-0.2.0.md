# Validação — Deck Studio 0.2.0

26/10/2026 · Windows x64 · Node 24.22.0 · Rust 1.99.1 MSVC · Tauri 2.12.5 · WebView2.

## Resultado

- TypeScript/Vite, compilação nativa debug e release e empacotamento NSIS.
- Entrega: instalador NSIS de 1.392.073 bytes e executável release de 3.767.296 bytes, versão de produto 0.2.0. Manifesto SHA-256 acompanha `output/0.2.0`. Os dois binários entregues em 0.1.0 permanecem com os hashes originais.
- 7 testes TypeScript, 11 testes Rust e 4 cenários Playwright aprovados; Clippy com `-D warnings` e rustfmt aprovados.
- Composição com **12 atalhos e 7 widgets**, duas linhas de seis, sem rolagem do painel em 2560 × 1600, 1707 × 1067, 1280 × 800 e 1920 × 1080. Os testes verificam limites dos cartões, nomes dos atalhos e controles de reprodução dentro do widget. Revisão visual das capturas corrigiu cortes na escala compacta.
- Janelas estreitas até 480 px mantêm fluxo com rolagem vertical e sem overflow horizontal. Organização, inclusão/remoção, faixas, calendário, tarefas e preferências persistem.
- WebView2/Tauri real: migração v1 → v2 com backup byte a byte do original, atalho preservado e widgets/tarefas após reinício.
- Leituras reais CPU, GPU Engine e RAM; GPU disponível neste computador. Teste confirmou pausa de coleta quando a janela fica oculta.
- Core Audio: leitura de volume, saída e microfone; chamadas de escrita mantiveram o mesmo estado, sem modificar o áudio do usuário.
- Bluetooth: adaptador enumerado e estado ligado lido.
- Música: usuário autorizou próxima faixa e pausar/retomar. Teste pelo widget mudou efetivamente a faixa e confirmou pausa e retomada com leituras do Windows. Progresso avançou. Reprodução ficou ativa no fim.
- Transporte musical: modo de compatibilidade por teclas fixas aprovado. Neste YouTube Music, transporte GSMTC padrão não alterou a faixa apesar de aceitar a chamada; o aplicativo mostra erro orientando a compatibilidade. Novos widgets já usam o modo validado. A conexão com o broker é renovada para evitar leitura antiga após transição.
- Fechamento real da janela: pergunta, lembrar bandeja, ocultar sem repetir pergunta, reabrir por segunda instância, reverter para Perguntar sempre nas configurações e cancelar o diálogo.
- Autostart: registro HKCU de teste com caminho entre aspas e argumento `--autostart`; execução com esse argumento abriu oculto; abertura manual restaurou o painel. Registro temporário removido ao concluir.
- Regressão: quatro tipos de ação criados pela interface, imagem preservada após apagar a origem, EXE de teste executado com marcador, destinos inválidos recusados, três monitores reais enumerados, movimento/tela cheia/fallback e persistência após reiniciar.

## Evidências

- [Relatório de widgets, migração, hardware e autostart](evidence/0.2.0/widgets-report.json)
- [Relatório de música e fechamento](evidence/0.2.0/media-report.json)
- [Regressão nativa](evidence/0.2.0/native-report.json)
- [Composição em 1280 × 800](evidence/0.2.0/layout-1280.png) e [2560 × 1600](evidence/0.2.0/layout-2560.png): prévia web identificada, dados de layout de teste, sem métricas simuladas.
- [Widgets no aplicativo Windows](evidence/0.2.0/native-widgets.png) e [diálogo de fechamento](evidence/0.2.0/close-dialog.png).

Os testes nativos usam dados isolados; não substituem os perfis pessoais. A variável de isolamento só existe em debug. CDP só é habilitado pelo processo de teste, nunca pela configuração de produção.

## Limites

- O UPERFECT ainda não chegou. A resolução e escalas equivalentes foram testadas por viewport; não houve teste físico nesse monitor nem alteração real de DPI.
- Não houve reinicialização/logon do Windows: foi verificada a entrada de inicialização e executado o mesmo argumento registrado.
- Bluetooth não foi desligado/ligado; desligamento do PC não foi executado. Confirmação nativa de desligamento foi revisada em código.
- O controle visual externo do YouTube Music foi interrompido porque a ferramenta não conseguiu confirmar a URL da janela. A validação funcional ocorreu pela interface local do Deck Studio e pelas APIs de mídia do Windows, não por automação da página do player.
- Música anterior está implementada; o ensaio autorizado exercitou próxima, pausa e retomada. Outros players dependem de suas sessões e capacidades publicadas no Windows.
- Sem ensaio prolongado, desconexão física de monitor, suspensão/retomada ou DPI misto. Fallback foi testado com identificador de monitor inexistente.
- Instalador sem assinatura digital. Geração do NSIS não equivale a teste do assistente de instalar/desinstalar/atualizar; esses fluxos não foram executados nesta sessão.
- Git local; nenhum remoto publicado e nenhum workflow executado no GitHub.

## Reproduzir

```powershell
npm test
npm run test:ui
cargo test --locked --manifest-path src-tauri/Cargo.toml
cargo clippy --locked --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run tauri -- build --debug --no-bundle
node scripts/native-widgets.mjs
node scripts/native-smoke.mjs
```

Somente com autorização explícita para interferir na música que está tocando:

```powershell
node scripts/native-media.mjs --authorized-playback
```

`--native` exercita o transporte GSMTC, que não funcionou neste player durante a validação. O teste padrão usa a compatibilidade validada. `npm run package` gera o instalador de produção.
