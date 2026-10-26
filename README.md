# Deck Studio 0.1.0

Painel desktop para transformar um monitor Windows em uma central pessoal de aplicativos, arquivos, pastas e sites. Interface em português, desenvolvida para mouse, com tema azul escuro inspirado nas referências fornecidas pelo usuário.

## Escopo do MVP

- Grade responsiva de botões com nome, ícone, imagem PNG/JPG/WebP e cor.
- Adicionar, editar, duplicar e excluir ações; menu de contexto; reorganização por arrastar em modo Organizar ou Alt + setas.
- Abertura de executáveis `.exe` sem argumentos, documentos, pastas e sites HTTP/HTTPS.
- Perfis independentes e múltiplas páginas. Criar, alternar, renomear e excluir pela interface.
- Seleção de monitor, tela cheia (F11), saída por Esc e recuperação no monitor principal após mudança de topologia.
- Dados em `%LOCALAPPDATA%\com.fagnerlemes.deckstudio`, fora da instalação, com gravação atômica e backup anterior.
- Instância única e instalador Windows `.exe` NSIS por usuário.

Os perfis Design, Programação e Games começam vazios: selecione os caminhos reais dos seus programas. Nenhum caminho de outro computador é presumido. A prévia no navegador não executa ações nativas.

## Uso

1. Instale o arquivo `Deck Studio_0.1.0_x64-setup.exe` ou execute a versão sem instalador entregue em `output/0.1.0`.
2. Em **Configurações**, selecione o monitor e, se desejar, marque **Abrir em tela cheia**.
3. Use **Adicionar botão** (ou clique direito na grade), escolha a ação e o destino, personalize e salve.
4. Clique no botão para abrir. Use **Organizar** para arrastar ou editar com um clique.
5. A busca filtra a página atual; `Ctrl+K` dá foco à busca. F11 alterna tela cheia; Esc fecha o diálogo/menu/busca antes de sair da tela cheia.

Os documentos abrem pelo aplicativo padrão do Windows. Se um caminho desaparecer, o botão informa o erro e pode ser corrigido. A troca de portas ou reorganização dos monitores pode exigir selecionar o dispositivo novamente, pois o identificador fornecido pelo Windows representa a conexão lógica.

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

## Fora do MVP

Atalhos de teclado para outros aplicativos, gerenciamento de foco externo, macros, PowerShell, widgets de hardware, mídia, perfis automáticos e acesso pelo celular. Os atalhos de teclado desta versão servem apenas à própria interface do Deck Studio.

Veja [arquitetura](docs/ARCHITECTURE.md), [decisões](docs/DECISIONS.md) e [validação](docs/VALIDATION.md).
