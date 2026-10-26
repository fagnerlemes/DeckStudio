# Deck Studio 0.2.0

Painel desktop para transformar um monitor Windows em uma central pessoal de aplicativos, arquivos, pastas e sites. Interface em português, desenvolvida para mouse, com tema azul escuro inspirado nas referências fornecidas pelo usuário.

## Funcionalidades

- Grade responsiva de botões com nome, ícone, imagem PNG/JPG/WebP e cor.
- Adicionar, editar, duplicar e excluir ações; menu de contexto; reorganização por arrastar em modo Organizar ou Alt + setas.
- Abertura de executáveis `.exe` sem argumentos, documentos, pastas e sites HTTP/HTTPS.
- Perfis independentes e múltiplas páginas. Criar, alternar, renomear e excluir pela interface.
- Seleção de monitor, tela cheia (F11), saída por Esc e recuperação no monitor principal após mudança de topologia.
- Dados em `%LOCALAPPDATA%\com.fagnerlemes.deckstudio`, fora da instalação, com gravação atômica e backup anterior.
- Instância única e instalador Windows `.exe` NSIS por usuário.
- Widgets opcionais por página: CPU, GPU, RAM, relógio/calendário, música, controles rápidos e tarefas.
- Composição com **12 atalhos em 6 × 2**, além dos widgets superiores e inferiores. Janelas a partir de 1100 × 720 ajustam a composição padrão à altura disponível; páginas mais densas, busca e organização usam rolagem.
- Bluetooth e desligamento no topo; volume, silenciar áudio, silenciar microfone e abrir configurações de tela no widget de controles.
- Fechamento com pergunta, opção de lembrar bandeja/encerrar e reversão nas configurações. Inicialização opcional com o Windows, inclusive minimizada na bandeja.

Os perfis Design, Programação e Games começam vazios: selecione os caminhos reais dos seus programas. Nenhum caminho de outro computador é presumido. A prévia no navegador não executa ações nativas.

## Uso

1. Instale o arquivo `Deck Studio_0.2.0_x64-setup.exe` ou execute a versão sem instalador entregue em `output/0.2.0`.
2. Em **Configurações**, selecione o monitor e, se desejar, marque **Abrir em tela cheia**.
3. Use **Adicionar botão** (ou clique direito na grade), escolha a ação e o destino, personalize e salve.
4. Clique no botão para abrir. Use **Organizar** para arrastar ou editar com um clique.
5. A busca filtra a página atual; `Ctrl+K` dá foco à busca. F11 alterna tela cheia; Esc fecha o diálogo/menu/busca antes de sair da tela cheia.

Os documentos abrem pelo aplicativo padrão do Windows. Se um caminho desaparecer, o botão informa o erro e pode ser corrigido. A troca de portas ou reorganização dos monitores pode exigir selecionar o dispositivo novamente, pois o identificador fornecido pelo Windows representa a conexão lógica.

## Compor o painel

Use **Adicionar widget** para escolher cada elemento. Para a composição da referência, adicione CPU, GPU, RAM e Relógio e calendário na faixa superior; Música, Controles rápidos e Tarefas na inferior. Os widgets não consomem as 12 posições de atalhos. Para mais atalhos, crie outra página. Páginas antigas com mais de 12 continuam acessíveis.

Em **Organizar**, arraste widgets dentro de cada faixa ou use as setas. A seta vertical troca a faixa. Remover Tarefas pede confirmação e remove também a lista daquele widget. Relógio e calendário usam a hora local; tarefas ficam salvas por página.

CPU e RAM são leituras reais do Windows. GPU mostra o motor gráfico mais ocupado, agregado por dispositivo/motor, e depende dos contadores do driver. Leituras indisponíveis aparecem como traço. A coleta de desempenho pausa com o painel oculto ou minimizado.

Abra o YouTube Music e inicie uma música para publicar a sessão no Windows. O widget mostra faixa, artista e progresso e oferece anterior, reproduzir/pausar e próxima. Novos widgets usam **Compatibilidade · teclas de mídia**, validada com o YouTube Music instalado neste computador. **Opções de música** permite escolher a sessão ou desmarcar a compatibilidade para usar o transporte nativo. A compatibilidade só atua quando a sessão escolhida é a ativa do Windows. Não há login ou automação da página web.

O Bluetooth depende do adaptador e da permissão do Windows. O desligamento sempre abre uma confirmação nativa e não força o fechamento de programas. O microfone controlado é o padrão de comunicação; o volume é o da saída padrão.

## Bandeja e inicialização

Em **Configurações → Ao fechar a janela**, escolha Perguntar sempre, Minimizar para a bandeja ou Encerrar. Essa opção reverte a escolha lembrada. A bandeja permite **Abrir Deck Studio** ou **Encerrar**. **Iniciar com o Windows** registra apenas este usuário; **Iniciar na bandeja** vale para essa inicialização automática. Abrir manualmente mostra o painel.

A atualização preserva o identificador e a pasta de dados. A migração do esquema antigo cria `config.v1.backup.json`; o backup normal continua em `config.backup.json`.

## Ambiente de desenvolvimento

- Windows x64 com Microsoft Edge WebView2 Runtime.
- Node.js 24 LTS e npm.
- Rust estável MSVC (`rustup`, `cargo`).
- Visual Studio 2022 Build Tools, workload Desktop development with C++ / VCTools e Windows SDK.

```powershell
npm ci
npm run desktop
```

`npm run dev` inicia apenas a prévia web em `http://127.0.0.1:1420`. A prévia guarda dados separados no armazenamento do navegador e apresenta um aviso explícito.

```powershell
npm run build
npm test
npm run test:ui
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
npm run package
```

O instalador será gerado em `src-tauri/target/release/bundle/nsis/`. O executável fica em `src-tauri/target/release/deck-studio.exe`. O WebView2 já presente é reutilizado; se estiver ausente, o instalador precisará de internet para obtê-lo. O aplicativo instalado não precisa de servidor ou conexão constante.

## Continuidade em outro computador

Este diretório tem seu próprio repositório Git. Versione fontes, `package-lock.json` e `Cargo.lock`; não versione `node_modules`, builds nem dados pessoais. Um workflow Windows em `.github/workflows/windows.yml` verifica e empacota o projeto quando enviado a um repositório remoto. Nenhum remoto é presumido ou publicado automaticamente.

Configurações e caminhos de aplicativos são locais ao usuário. Transferir o código via Git não transfere esses dados. Para backup manual, feche o aplicativo e copie a pasta de dados indicada em Configurações. A restauração deve ser feita com o app fechado; importação/exportação pela interface está fora desta versão.

## Ainda fora desta versão

Atalhos personalizados de teclado para outros aplicativos, gerenciamento de foco externo, macros, PowerShell, temperaturas, perfis automáticos, capas de álbuns e acesso pelo celular. A única emissão externa de teclas implementada é o conjunto fixo de três teclas multimídia no modo de compatibilidade.

Veja [arquitetura](docs/ARCHITECTURE.md), [decisões](docs/DECISIONS.md), [validação 0.2.0](docs/VALIDATION-0.2.0.md) e [validação original 0.1.0](docs/VALIDATION.md).
