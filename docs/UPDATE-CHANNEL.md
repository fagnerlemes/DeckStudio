# Canal de atualizações do Deck Studio

## Estado

Implementado e validado com servidor local, payload assinado e instalação NSIS real em diretório isolado. Publicação no GitHub pendente: o conector conectado não cria repositórios nem envia releases, a CLI `gh` não está disponível/autenticada e o navegador está desabilitado no ambiente atual.

Destino previsto: repositório público de distribuição `fagnerlemes/DeckStudio`, release `v1.0.0`. O repositório não deve receber o Git local do aplicativo, seus fontes, backups pessoais ou chave privada.

## Arquivos para publicação

Usar os oito arquivos em `output/1.0.0`, conferindo `SHA256.json` antes de enviar. O executável deve conservar o nome `DeckStudio-1.0.0-x64-setup.exe`, pois o `latest.json` assinado por versão aponta para esse nome na release `v1.0.0`. Não renomear só o destino do feed sem revisar o processo de publicação.

Criar a release como rascunho, enviar os arquivos e conferir o download do executável e sua assinatura. Publicar como versão estável mais recente. Então conferir o feed em `https://github.com/fagnerlemes/DeckStudio/releases/latest/download/latest.json` e testar Configurações → Atualizações na aplicação. Com a versão 1.0.0 instalada, o resultado esperado é nenhuma atualização disponível.

Depois da publicação, atualizar a documentação e `checks.json` para registrar a evidência remota, recalcular os hashes dos arquivos alterados e sincronizar novamente a cópia do Drive. Não marcar a publicação como concluída apenas porque os arquivos locais foram gerados.

## Próximas versões

Incrementar os manifestos juntos. Uma correção compatível pode usar 1.0.1; funcionalidades compatíveis podem usar 1.1.0. Manter o identificador `com.fagnerlemes.deckstudio`, a pasta de dados, o canal e a chave de assinatura. O aplicativo oferece apenas versões estáveis maiores que a instalada.

Chave privada local: `maintenance/private/signing/deck-studio.key`. Sua perda impede continuar assinando para a chave pública já instalada. Guardá-la de forma privada; nunca incluí-la em fonte, log, instalador, release ou pasta pública do Drive. A assinatura inclui a versão e é validada novamente antes da instalação.

Compilar com `TAURI_SIGNING_PRIVATE_KEY` apontando para esse arquivo e `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` vazio. A compilação produz `.exe` e `.exe.sig`; o feed inclui a assinatura, a versão, notas e URL HTTPS do pacote nesse repositório.

Referência técnica: [atualizador Tauri](https://v2.tauri.app/plugin/updater/). O modo NSIS utilizado preserva o diretório de dados; a aplicação guarda também `config.before-update.json` antes de iniciar o instalador.
