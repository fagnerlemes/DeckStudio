# Manutenção do projeto

## Estrutura mantida

- `src`, `src-tauri/src`, `src-tauri/vendor`, `sensor-reader`, `public`, ícones e configurações: fontes e recursos de compilação. O runtime Tauri modificado em `src-tauri/vendor` é necessário ao fullscreen do mini navegador.
- `tests`, testes nos fontes e scripts nativos: verificações úteis para próximas mudanças.
- `output/1.0.0`, `output/0.5.0`: duas distribuições mais recentes, com instaladores, patches, ZIPs/bundle de código, recursos e hashes.
- `releases/1.0.0`, `releases/0.5.0`: executável instalado exato e desinstalador como bases para patches.
- `tools/dotnet`: SDK local necessário para compilar o leitor. Pode ser substituído por SDK .NET instalado, mas foi mantido para continuidade imediata.
- `.git`: histórico do código e tags. Pequeno e útil; pacotes antigos e resultados brutos não precisam permanecer duplicados fora dele.
- `maintenance`: inventário, cópia verificada e relatório de limpeza.

## Recriar os arquivos regeneráveis

```powershell
npm ci
./scripts/prepare-sensors.ps1
npm run desktop
```

`prepare-sensors` restaura as dependências .NET fixadas, recompila o leitor e verifica o driver incluído. O SDK local é detectado automaticamente; pode-se informar `-Dotnet dotnet` para usar uma instalação do sistema. A primeira restauração precisa de internet. Rust recompila `target` na próxima execução e reaproveita o cache global do Cargo, que a limpeza deste projeto não altera.

Para empacotar:

```powershell
npm run package
./scripts/test-release-1.0.0.ps1 -StageOnly
./scripts/build-patch-1.0.0.ps1
./scripts/test-release-1.0.0.ps1
```

As etapas de teste de instalador usam pastas isoladas e restauram o registro do usuário. O patch parte da 0.5.0 oficial preservada. Para uma próxima versão, criar os scripts correspondentes, atualizar a origem/destino e manter a base instalada exata; não usar o executável de `target` como base sem conferir o marcador aplicado pelo NSIS.

## Política de retenção

Depois de validar e copiar a nova versão para o Drive, conservar apenas a atual e a imediatamente anterior em `output`/`releases`. Remover versões mais antigas e caches de compilação dentro deste projeto. Não limpar AppData, instalação ativa, cache global de ferramentas, outros projetos nem arquivos do Drive fora da pasta explicitamente escolhida.

Documentação e scripts específicos de versões anteriores à retenção podem ser recuperados pelas tags Git. Os scripts ativos e os testes de comportamento permanecem no checkout. Não reescrever o histórico Git apenas para reduzir arquivos de build: eles já estão ignorados.
