# Validação — Deck Studio 1.0.2

Data: 30/10/2026. Estado: candidata local, publicação GitHub ainda não realizada.

## Código e interface

- TypeScript/Vite: compilação concluída.
- Vitest: 40 testes aprovados.
- Rust: 40 testes aprovados, incluindo rejeição de sessões próprias, persistência da aparência por perfil, controles recolhidos e backup exato na migração do esquema 10.
- Playwright/Edge: 42 cenários aprovados. Cobrem busca alinhada/expandida/sem resultados, duplicação independente, restaurar/cancelar/aplicar tema, Armazenamento 4 × 3, controles do navegador persistentes e regressões de edição, temas e layout.
- A cópia de perfil recria os identificadores das páginas, atalhos, widgets e tarefas e remapeia posições e bloqueios; não compartilha objetos mutáveis com o original.

## Windows e WebView2

`scripts/native-102.mjs`, relatório `test-results/native-102-1793401334438/report.json`:

- Regiões Win32 aplicadas à janela filha `WRY_WEBVIEW`, sem alterar a janela principal. Verificação de cantos excluídos, centro incluído e dimensões correspondentes ao painel.
- Recorte verificado nos estados normal, controles recolhidos e vídeo em tela cheia. Conferência visual adicional por captura da janela nativa.
- Recolher aumenta a área de conteúdo e conserva a mesma página carregada (`performance.timeOrigin` inalterado).
- Áudio silencioso local com MediaSession no mini navegador e em um Edge com diretório de dados isolado. A sessão externa apareceu no Windows; a sessão embutida não apareceu no coletor.
- Pausar/retomar diretamente a sessão externa não interrompeu o áudio embutido. Pausar o áudio embutido não interrompeu a sessão externa. Não foram enviadas teclas globais de mídia.
- Argumentos do WebView2 mantidos iguais entre as superfícies do Deck para compatibilidade quando compartilham diretório de dados.

Os testes usam dados separados. A instalação real e as preferências do usuário não são alvo de instalação ou de controle de mídia.

## Pacotes

Os relatórios finais de instalador, assinatura/atualizador e patch são registrados em `output/1.0.2/checks.json` após sua execução. Os hashes de distribuição ficam em `SHA256.json` e `SHA256SUMS.txt`.

## Limites

- O player de regressão é local: não equivale a confirmação do usuário com a página atual do YouTube, codecs protegidos ou todos os modelos de GPU.
- Recorte nativo verificado neste monitor com escala de 100%; outras escalas usam conversão de raio para pixels físicos, mas não foram verificadas em outro monitor nesta rodada.
- O player externo da integração é Edge/SMTC, não o Spotify instalado. O teste físico de Spotify continua pendente.
- A versão pública Latest continua 1.0.1 até a publicação autorizada da candidata.
