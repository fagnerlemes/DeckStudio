# Deck Studio 1.1.5 — validação local

**Atualização posterior:** o usuário autorizou a publicação, concluída e verificada em [PUBLICACAO-1.1.5.md](PUBLICACAO-1.1.5.md). Os registros abaixo descrevem a etapa de preparação local anterior à publicação.

02/11/2026. O usuário definiu 1.1.5, sem “Fix”, para o programa local e a publicação futura no GitHub. A 1.1.4 já publicada foi confirmada por leitura do conector GitHub; a comparação de versões do atualizador é estritamente crescente. A candidata interna denominada Fix 4 não deve ser distribuída.

## Entrega

Pacotes em `output/1.1.5`, base em `releases/1.1.5`. Sete arquivos: instalador completo, assinatura, patch, feed, guia, licenças e hashes. Não houve instalação real, cópia ao Drive ou publicação nesta tarefa.

| Artefato | Bytes | SHA256 |
| --- | ---: | --- |
| DeckStudio-1.1.5-x64-setup.exe | 15565683 | `DBC8499BC0F36289C059F4FCA62D231F1336ADA7C17C25BD18AFF6D5C292ABB9` |
| DeckStudio-1.1.5-Patch-x64.exe | 1813511 | `99F24599EE94D41A4422AD2585404F3563431B9D84E78F933A6942CDE9AA9CA6` |
| Executável instalado candidato | — | `0DA6BC366CDCE18DE2C09D3BE4220F21B8A738B4E37BACB3AC4F52AEC1235150` |
| Novo desinstalador | — | `4C2D8278A4F6DC3D1256E9D262F145EE64B3EB082D1E263D05D6F49FEC93192C` |
| DeckShortcut.exe | — | `87D07FE4C5052AF8B84E066713A56D1367DEFB243226EAB566C1E2B2F893457B` |

As quatro bases aceitas são 1.1.4 oficial e Fixes 1, 2 e 3, identificadas pelos hashes arquivados em `releases/1.1.5/BASE.json`. O desinstalador original comum tem hash `CACAA67BCC828C92227FEF92B28FD61DA341D225D6F076B699B9CF5C579ADC54`. Nenhuma base anterior foi sobrescrita.

## Diagnóstico e implementação

- **Steam:** reproduzida a lista com janela principal identificada e auxiliar sem título; regressão inicialmente falhou com dois candidatos. `activation_windows` prioriza a identidade `Valve.Steam.Client` dentro da instalação verificada, incluindo a janela principal oculta mesmo quando um auxiliar está visível. Sem identidade principal disponível, usa o comando original de execução. Não generaliza seleção pelo título para outros aplicativos.
- **Clima:** a consulta literal contendo cidade e estado não retornava resultados, e o corte nos primeiros seis homônimos podia esconder Santiago/RS. A busca normaliza as 27 siglas/nomes de estado, preposições e separadores, usa a qualificação suportada pelo provedor e mantém resultados brasileiros exatos acessíveis. A regressão de alinhamento detectou diferença de 18 px entre campo e botão antes da correção; depois passou nas larguras de desktop e janela estreita.
- **Atalho:** o registro antes dependia do processo principal. A tentativa com um atalho do Windows Shell não comprovou ativação pelas teclas; o disparo direto do link funcionou, o que não demonstra inviabilidade geral do Shell. A solução adotada é um auxiliar leve com `RegisterHotKey`, mutex por instalação, mensagem de alternância e preferência persistida. A troca registra primeiro a nova combinação e preserva a antiga se houver conflito. Entrada HKCU Run e desinstalação pertencem ao auxiliar; testes não criam essa entrada real.
- **FPS:** captura iniciada uma vez por execução ao existir widget de jogos, com preferência global por computador em `games-automatic.json`, padrão ativo. Parar não é desfeito por salvamentos alheios. A seleção Automático do widget acompanha o processo em foco; escolhas manuais são preservadas. O caminho de autorização do Windows permanece.

## Evidências

| Validação | Resultado / evidência |
| --- | --- |
| Frontend | 66 testes aprovados em 14 arquivos (`npm test`), já com versão 1.1.5. |
| Rust | 66 aprovados, 3 ignorados; inclui janela Steam, preferências automáticas e regras de atalhos. Renumeração posterior não alterou essa lógica. |
| Interface | Cenários de editor/atalhos, Arquivos, clima e jogos aprovados. Teste novo de jogos segue a troca de processo e persiste a opção após recarregar. |
| Clima real | `test-results/weather-fix4-live.json`: quatro formas de consulta encontram Santiago/RS em -29.19167, -54.86722; consulta meteorológica retorna temperatura válida. |
| Revisão visual | `test-results/weather-options-desktop.png` e `weather-options-narrow.png` inspecionados: campo/botão alinhados; rodapé separado e sem sobreposição. |
| Atalho e FPS nativos 1.1.5 | `test-results/native115-1793671432721/report.json`: início com Deck fechado, ocultar/restaurar sem alterar tamanho, captura automática, parada preservada, preferência após reiniciar, conflito de tecla, troca persistente e desativação aprovados. |
| Patch final | `test-results/patch115-1793671294713/report.json`: executado nas quatro bases; todas produzem os mesmos bytes finais. Reaplicação, bases antigas, arquivo alterado, EXE/desinstalador bloqueados, recurso e backup preexistentes recusados; dados marcadores preservados. |
| Reinício pelo patch | `test-results/patch115-restart-1793671432787/report.json`: template final NSIS com executável debug isolado; edição aberta impede atualização; oculto na bandeja fecha com segurança, aplica o delta e reabre visível; dados idênticos e último par de recuperação preservado. |
| Atualizador anterior | `test-results/update115-1793671166022/report.json`: cópia debug 1.1.4 ignora versão igual, oferece 1.1.5 e baixa/verifica o instalador final assinado. Controle negativo com bytes alterados é recusado. Não chama instalar. |
| Pacote completo | `maintenance/release-115-ready.json`: assinatura Minisign e versão assinada verificadas independentemente; controle negativo aprovado; EXE/auxiliar e 27 recursos extraídos conferidos por SHA256. Desinstalador inclui remoção do auxiliar e chamada de limpeza da inicialização. |

O primeiro teste de reinício 1.1.5 não encontrou interface porque foi compilado diretamente por Cargo sem conteúdo web incorporado. Corrigido o preparo usando `tauri build --debug --no-bundle`; a execução acima passou. Não foi tratado como falha do aplicativo distribuído. O relatório anterior permanece como evidência.

O teste de teclado registra combinações temporárias Ctrl+Alt+F11/F10 e entrega `WM_HOTKEY` ao mesmo manipulador usado pelo Windows. Valida o fluxo nativo, mas **não equivale a apertar teclas físicas** nem a reiniciar o Windows. O teste de FPS usa um coletor simulado na compilação debug, sem elevar permissões ou interagir com o jogo real. Esse adaptador não é compilado na versão release.

## Preservação e limites

A instalação real permaneceu em 1.1.4 Fix 3, hash `3AFBF99401CB3C13ADA61970B8E1D02AFE9D947EFB59EB181DC3935056980846`, processo 40708. Serviço DeckStudioSensors continuou Running, PID 5672. Na leitura final, somente o Deck real estava em execução: nenhum Deck de teste, DeckShortcut de teste ou GameAutoFixture restante; nenhuma entrada real “Deck Studio - Atalho” criada.

O instalador completo foi compilado, assinado e extraído, **não executado**. O patch final foi executado somente em cópias. Steam real, teclado físico, login do Windows, UAC e FPS/LAT em jogos reais precisam de confirmação do usuário. Sensores e recursos do coletor não mudaram. Não declarar esta entrega como publicada: o feed público continua o anterior até a etapa de publicação.

## Referências técnicas

- [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api): qualificação da consulta, país e limite de resultados.
- [Microsoft — IShellLinkW::SetHotkey](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nf-shobjidl_core-ishelllinkw-sethotkey): caminho inicialmente investigado, não adotado nesta entrega.
- [Microsoft — RegisterHotKey](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-registerhotkey): registro de combinação e conflitos.

Skills consultadas: `codebase-design` para separar comando de abertura e identidade/ativação, `diagnosing-bugs` para regressões e validação; `design-taste-frontend` respeitando sua exclusão de apps e `emil-design-eng` para alinhamento, espaço e alvos de toque. A identidade visual do Deck foi preservada.
