# Validação 0.4.1 — 26/10/2026

## Resultado

- 11 testes Vitest aprovados: inclui colisões de redimensionamento, preservação dos vizinhos, encaixe de Rede e posição real do novo atalho igual à posição mostrada em Adicionar.
- Clippy aprovado com `-D warnings`; os dois usos antigos de chunks de pixels foram atualizados para a API equivalente exigida pelo Rust atual.
- 17 testes Rust aprovados: inclui leitura real da tabela de interfaces do Windows, cálculo por intervalo, múltiplos adaptadores, reconexão, reset e retirada de interfaces. Testes de migração, persistência, backup, validação de ações e protocolos também aprovados.
- Oito cenários Playwright aprovados: seis de regressão e dois novos. Os novos cobrem os textos auxiliares em 1280 e 800 px, presets/colisões/preenchimento, persistência, ícone da música com 30 × 30 px e 12 atalhos + nove widgets em 2560 × 1600, 1707 × 1067 e 1280 × 800. O navegador compacto tem a mesma altura de Música e Controles; em modo 16:9 a área cabe nas duas dimensões disponíveis.
- Aplicativo nativo de teste, com frontend empacotado e WebView2 real: navegação, digitação, vídeo WebM, voltar/avançar, URL inicial/última página, cookies fictícios, reinicialização e restauração de backup aprovados. O redimensionamento manteve a página e os 12 atalhos; a área nativa coincidiu com o retângulo visual com tolerância inferior a 3 px. Origem remota continua sem acesso aos comandos locais e a protocolos locais.
- Rede no aplicativo: snapshot real de download 788332,29 B/s e upload 10245,84 B/s durante a conferência; UI exibindo ambos. Configuração, preenchimento e dimensões sobreviveram ao reinício. Coleta pausou ao minimizar e retomou com nova amostra. Esses números são uma amostra de tráfego, não um benchmark.
- Migração de esquema 4 para 5 preservou os bytes originais. O fluxo nativo de backup/ícones também passou: PNG de executável, pesquisa Iconify, tarefas, posições vazias, tema, preferências locais e rejeição de backup inválido.
- Instalador completo executado em diretório isolado. Patch binário aplicado à base instalada oficial 0.4.0 gerou o mesmo SHA-256 do payload 0.4.1 instalado. Backup de rollback e registro de versão verificados; reaplicação, base adulterada e arquivo bloqueado recusados. A cópia avulsa oficial 0.4.0 também foi atualizada. Registro original restaurado; executável e config.json do usuário mantiveram seus hashes.

## Revisão visual

| Antes | Depois |
| --- | --- |
| Texto auxiliar sobre os botões de imagem e backup | Margem de 12 px após os grupos, inclusive quando quebram linha |
| Navegador fixo alto | Quatro formatos e controles de largura/altura, com validação de espaço livre |
| Navegador podia deixar Adicionar e o atalho criado em posições diferentes | Uma mesma função escolhe o espaço livre para os dois |
| Ícone de música com 60 px | Contêiner com 30 px e símbolo com 16 px |
| Sem medidor de rede | Download e upload no mesmo widget compacto, com ícone próprio |
| Oito widgets ocupavam a composição | Navegador compacto libera uma faixa para Rede, mantendo os 12 atalhos |

## Evidências e reprodução

- `npm test`, `cargo test --manifest-path src-tauri/Cargo.toml --lib`, `npm run test:ui`.
- Build nativo de teste: `npm run tauri -- build --debug --no-bundle`. O `cargo build` sozinho usa a URL de desenvolvimento e não serve para estes testes empacotados.
- `scripts/native-browser.mjs`: relatório aprovado em `test-results/browser-native-1793057339879/report.json`.
- `scripts/native-assets.mjs`: relatório aprovado em `test-results/assets-native-1793057367570/report.json`.
- Pacotes: `npm run package`, `scripts/test-release-0.4.1.ps1 -StageOnly`, `scripts/build-patch-0.4.1.ps1`, `scripts/test-release-0.4.1.ps1`. Relatório aprovado em `test-results/release-1793057403546/report.json`.
- Cópias dos relatórios e imagens em `output/0.4.1/`. A captura CDP do painel principal não inclui os pixels da superfície WebView2 filha; a página externa tem captura própria. O relatório confirma a interação e a geometria nativas.

## Limites

O UPERFECT físico ainda não foi testado. A conferência usa resoluções simuladas e o Windows disponível. Os testes funcionais nativos usam uma compilação debug empacotada com dados isolados; os testes de distribuição usam o instalador release real. Não foram usadas credenciais pessoais para login nos sites. A disponibilidade de login continua sujeita às políticas de cada site.

Rede soma interfaces físicas ativas e inclui tráfego local; interfaces virtuais e VPNs não são somadas novamente. A primeira amostra após abrir ou restaurar o painel precisa de dois ciclos; enquanto não há leitura a UI mostra um traço. Layouts existentes não são compactados automaticamente. Para encaixar o nono widget, o espaço correspondente precisa estar livre.

O sandbox bloqueou arquivos temporários de testes Rust e o empacotamento NSIS; ambos passaram fora dessa restrição. Uma tentativa de automação WebView2 perdeu o clique após o teste de vídeo; ativar explicitamente a superfície filha no teste resolveu a interação e a execução completa passou. Não houve alteração no aplicativo para contornar esse teste.
