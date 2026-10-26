# Validação — Deck Studio 0.1.0

Data: 26/10/2026. Ambiente Windows x64, Node 24.22.0, Rust 1.99.1 MSVC, Tauri 2.12.5 e WebView2 instalado.

## Confirmado

- Build TypeScript/Vite e compilação nativa debug/release.
- 7 testes unitários TypeScript: perfis/páginas independentes, ordenação e validação de URLs.
- 8 testes Rust: caminhos e URLs recusados, esquema e IDs inválidos, gravação/reabertura, recuperação de corrupção e preservação de esquema futuro.
- 2 cenários Playwright no Edge: CRUD, duplicação, drag and drop real, ordem pelo menu, busca, perfis/páginas, persistência, foco e diálogo.
- Layouts 2560 × 1600, 1280 × 800 e 680 × 500 sem rolagem horizontal da página.
- Integração real WebView2/Tauri em processo Windows: criação pela interface das quatro ações; persistência das imagens mesmo após remoção da imagem de origem; execução de um `.exe` de teste, confirmada por arquivo marcador; rejeição de caminhos inexistentes, protocolo proibido e ID não cadastrado.
- `ShellExecuteW` aceitou abrir uma pasta de teste, um documento TXT e o site da documentação Tauri. Isso verifica o despacho ao Windows; não certifica todo programa associado a arquivos.
- Enumeração real das telas disponíveis: 3440 × 1440, 1920 × 1080 e 600 × 1024, todas com escala de 100% nesta sessão.
- Movimento e tela cheia nos três monitores; retorno ao principal quando o identificador solicitado não existe.
- Reinício completo do processo preservando botões, preferências, monitor escolhido e tela cheia; Esc saindo de tela cheia e persistindo a mudança.
- Auditoria npm: zero vulnerabilidades reportadas após a atualização da ferramenta de testes.
- Clippy passou com `-D warnings`. A compilação no ambiente restrito avisou que usou cópia no lugar de hard links no cache incremental; isso não afetou o executável. O teste de escrita atômica foi repetido fora da restrição após um erro de permissão no temporário e os 8 testes Rust passaram.
- Executável release da pasta de entrega aberto e conferido pelo controle nativo do Windows: seletor `.exe` funcionando, retorno de `C:\Windows\System32\notepad.exe` e preenchimento automático do nome. O cadastro de teste foi cancelado e o painel ficou aberto com os perfis iniciais vazios.
- Instalador NSIS `.exe` gerado, 1.294.845 bytes. Executável release, 3.471.360 bytes. Hashes SHA-256 em `output/0.1.0/SHA256.json`.

Os testes nativos usam dados isolados dentro de `test-results/native-*`; não preenchem os perfis reais do usuário. Relatórios e capturas ficam nesse diretório. O roteiro reproduzível está em `scripts/native-smoke.mjs`; `--open-external` também abre pasta, TXT e documentação.

## Limites da validação

- O UPERFECT 16 polegadas ainda não chegou, conforme informado pelo usuário. **Não houve teste físico nesse modelo.** 2560 × 1600 foi validado como tamanho de viewport.
- Não foi desconectado fisicamente nenhum cabo de vídeo. A escolha de fallback foi exercitada com identificador inexistente; o detector de mudança de topologia ainda precisa de ensaio físico de desconexão/reconexão.
- Escalas DPI mistas, suspensão/retomada e carga prolongada ainda precisam de validação de uso real.
- O instalador não tem certificado de assinatura digital. A geração do pacote não equivale a certificação SmartScreen.
- O assistente de instalação/desinstalação não foi executado nesta sessão; o binário release foi executado diretamente. Instalação limpa e atualização sobre uma instalação anterior permanecem verificações adicionais.
- Fluxo de CI está incluído, mas não foi executado no GitHub, pois nenhum repositório remoto foi publicado.
- Não foram implementados nem simulados macros, atalhos enviados para outros apps, widgets, PowerShell e acesso remoto.

## Revisão da interface

As skills `design-taste-frontend` e `emil-design-eng` foram consultadas. A primeira exclui telas de aplicativos; a referência fornecida pelo usuário orientou cores, transparências e grade. A segunda orientou os estados e a interação.

| Antes | Depois | Motivo |
| --- | --- | --- |
| Campo de destino herdava o texto do botão Procurar no nome acessível | Nome acessível explícito por tipo de ação | Leitores de tela e automação identificam o campo corretamente |
| Seletor de monitor herdava textos das opções | Rótulo acessível Monitor | Seleção inequívoca |
| Janela mínima de 680 px | Mínimo de 480 px e navegação compacta | Acomodar monitores estreitos como o de 600 px presente na sessão |
| Erro de gravação aparecia fora do diálogo modal | Erro também dentro do formulário | Manter a mensagem visível e acessível durante a edição |

## Conferência quando o UPERFECT chegar

1. Conectar em modo Estender e confirmar 2560 × 1600 nas configurações do Windows.
2. Selecionar a tela em Configurações do Deck Studio e ativar tela cheia.
3. Ajustar tamanho/intervalo dos botões conforme a escala do Windows e a distância de uso.
4. Fechar/reabrir o aplicativo, abrir alguns programas reais e verificar foco no monitor desejado.
5. Desconectar/reconectar a tela e validar o retorno ao principal e à preferência salva.
