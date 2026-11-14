# Textos prontos para o Codex

## 1. Primeira conversa nova (retomar o projeto)

```
Vamos continuar o projeto Deck Studio (painel/dock para Windows, Tauri 2 + React + TypeScript).
Pasta de trabalho única: C:\Users\Fagner Lemes\Documents\PROJETOS - CLAUDE\Deck Studio
Antes de qualquer coisa:
1. Leia CONTEXTO.md e o bloco "LEIA PRIMEIRO" no topo do AGENTS.md. Depois o CLAUDE.md.
2. Rode git status e git log -3 (o Git está em %LOCALAPPDATA%\GitHubDesktop\app-*\resources\app\git\cmd, fora do PATH) para ver o que o Claude deixou.
3. Me resuma em poucas linhas: versão atual, o que está pendente e o que você entendeu das regras.
Regras: responda em português do Brasil. Não edite a pasta antiga em Documents\ChatGPT\Eng Reverse\DeckStudio. Nunca publique o código-fonte no GitHub (o origin é só de distribuição), não instale sobre o app real, não gere instalador e não publique release sem eu pedir. Não rode testes de arraste nem mova o ponteiro físico. Separe teste automatizado de confirmação manual.
Ao terminar qualquer entrega: commit local, atualizar "Estado atual" do CONTEXTO.md e rodar scripts\backup-drive.ps1.
Ainda não altere nada: só leia e me resuma.
```

## 2. Limpeza da pasta antiga (Documents\ChatGPT\Eng Reverse\DeckStudio)

Faça antes um backup completo (zip) dessa pasta.

```
Quero limpar a pasta C:\Users\Fagner Lemes\Documents\ChatGPT\Eng Reverse\DeckStudio, que agora é só backup antigo do Deck Studio (o trabalho segue em Documents\PROJETOS - CLAUDE\Deck Studio).
Primeiro apenas LISTE o que pretende apagar, com tamanhos, e espere minha confirmação. Não apague nada sem eu aprovar a lista.
NÃO apague, mova nem copie para fora, em hipótese alguma:
- maintenance\private (chave de assinatura do atualizador; nunca ler o conteúdo nem copiar)
- tools (SDK dotnet local)
- releases (bases 1.1.5 a 1.2.2 usadas pelos scripts de patch)
- .git, src, src-tauri, docs, scripts, packaging
Pode sugerir apagar: node_modules, dist, output, test-results, src-tauri\target e arquivos temporários, desde que possam ser recriados (npm install, npm run build).
```
