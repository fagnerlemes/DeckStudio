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

## 3. Melhorias anotadas em 20/11/2026 (aparência sem rolar, copiar vários ícones, bordas do vídeo)

```
Vamos continuar o Deck Studio. Pasta: C:\Users\Fagner Lemes\Documents\PROJETOS - CLAUDE\Deck Studio
Antes: leia CONTEXTO.md, o bloco "LEIA PRIMEIRO" do AGENTS.md e o CLAUDE.md; rode git status e git log -3 (Git em %LOCALAPPDATA%\GitHubDesktop\app-*\resources\app\git\cmd).
Depois leia em docs\MELHORIAS-PENDENTES.md estas três seções (os prints estão linkados nelas):
1. "Aparência do widget: botões do rodapé escondidos" — deixar tudo visível sem rolar, em todos os widgets.
2. "Organizar Painel: selecionar vários ícones e copiar para outro perfil" — só botões, não widgets; reaproveitar copyItem/CopyItemDialog.
3. "Navegador: vídeo em tela cheia passa da borda arredondada do quadro" — primeiro confirme a causa; não corrija às cegas.
Ignore a seção "Ideia ... Google Home": é só ideia, não implementar.
Comece me dizendo o plano de cada item e a ordem; só altere código depois que eu aprovar.
Regras: português do Brasil; versão atual 1.2.9 (esquema de dados 21). Não publique nada no GitHub, não instale sobre o app real, não gere instalador nem patch sem eu pedir. Testes nativos só com o build de depuração e dados isolados (veja CLAUDE.md). Não rode testes de arraste nem mova o ponteiro físico. Separe teste automatizado de confirmação manual.
Ao terminar: npm test e npm run build passando, commit local, atualizar "Estado atual" do CONTEXTO.md e marcar os itens como feitos no MELHORIAS-PENDENTES.md, e rodar scripts\backup-drive.ps1.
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
