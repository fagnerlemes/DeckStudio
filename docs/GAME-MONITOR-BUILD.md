# Recurso nativo do monitor de jogos

O binário não é versionado no Git. Use a distribuição oficial Intel PresentMon **2.6.0 x64**:

https://github.com/GameTechDev/PresentMon/releases/download/v2.6.0/PresentMon-2.6.0-x64.exe

Salve como `src-tauri/game-monitor/PresentMon.exe`. SHA-256 obrigatório:

`B2A706BC6AD475749E3B7E3409263AA1E6906D45BDCF993F6DBC0F660188F1AF`

Na raiz do projeto, `scripts/build-game-monitor.ps1` valida o hash e compila o auxiliar a partir de `packaging/game-monitor-helper.cs`. O auxiliar verifica novamente esse hash antes de executar o coletor. A licença MIT acompanha o recurso.

Para o Fix manual, a compilação intermediária pode usar `npm run tauri -- build --bundles nsis --config packaging/patch-build.json`. Isso gera o template com os novos recursos para `scripts/build-patch-1.1.0-fix1.ps1`, sem artefato do atualizador assinado. Não execute o instalador intermediário sobre a instalação real. Entregue somente o delta validado, o guia e os hashes.
