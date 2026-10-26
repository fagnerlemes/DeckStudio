# Validação da versão 0.4.0 — 26/10/2026

## Resultados

- TypeScript + Vite: compilação de produção concluída.
- Vitest: 9 testes aprovados, incluindo encaixe dos 12 atalhos e oito widgets, ausência de sobreposição, troca de blocos, rejeição de colisão e preservação de espaços vazios.
- Rust: 14 testes aprovados. Migrações v1/v2, backup automático, recuperação, esquema futuro, validações de destinos e backup. Os testes de gravação usam temporários reais fora do isolamento de filesystem do executor Windows.
- Playwright/Edge: seis cenários aprovados (cinco juntos e um adicional depois de corrigir o seletor do slider): CRUD, perfis/páginas, drag e persistência, atalhos de foco, widgets/tarefas/ciclo de vida, composição com navegador, posições livres, temas e relógio dia/noite. Verificação de 1280 × 800, 1707 × 1067, 1920 × 1080 e 2560 × 1600. Os retângulos dos quadros são idênticos antes/depois de Organizar.
- Integração Windows/WebView2 real: vídeo WebM local reproduzindo, navegação, histórico SPA, URL inicial/última URL após reinício, janela/tela cheia/monitor, cookie fictício persistente, restauração por UI mantendo o navegador funcional com o mesmo ID. Janela real aberta em 2144 × 1340 (16:10); vídeo 415,02 × 233,45 (16:9), 12 atalhos quadrados e composição inteira visível.
- Segurança do navegador: páginas externas não acessam os comandos nativos e navegação file:/javascript: é recusada.
- Integração de assets: destino ausente sinalizado e corrigido pela UI; ícone real de notepad.exe extraído e salvo em PNG; backup restaura tarefa, imagem, tema e posição livre. Mantém monitor/autostart do computador e copia o estado anterior antes de restaurar. Pesquisa real no Iconify, conversão SVG→PNG dentro da CSP e origem do ícone persistida.
- Pacotes: instalador completo real executado em diretório temporário, com desinstalador presente. Patch executado sobre a base instalada oficial 0.3.0, produzindo o mesmo SHA-256 do executável instalado pelo pacote completo 0.4.0. Backup de rollback preservado e versão do registro atualizada. Reaplicação sobre 0.4.0, base adulterada e arquivo bloqueado recusados sem alteração. A variante avulsa oficial 0.3.0 também foi atualizada com o mesmo resultado. Registro original restaurado e hashes do executável/configuração do usuário preservados.

## Revisão visual

Consultadas `design-taste-frontend` (exclusão de apps respeitada) e `emil-design-eng` para estabilidade da composição, estados e acabamento. Referências visuais do usuário orientaram o resultado.

| Antes | Depois |
| --- | --- |
| Organizar mudava a estrutura e empurrava os widgets para baixo | Mesma estrutura e retângulos nos dois modos; arraste o quadro inteiro |
| Botões deformados conforme janela | Quadrados na grade lógica com escala uniforme |
| Espaço de topo excessivo | Cabeçalho compacto; 12 atalhos e widgets simultâneos |
| Relógio deslocado e calendário estreito | Relógio centralizado em paisagem, calendário independente e legível |
| Ícones pequenos de CPU/GPU/RAM | Símbolos maiores com cor, contorno e superfície própria |
| Fundo azul único e pouco marcado | Sete presets, cor livre e intensidade de luz, com superfícies desfocadas |
| Ícone genérico ou arquivo manual | Ícone do executável, arquivo local ou pesquisa Iconify |

## Limites da conferência

O UPERFECT físico ainda não chegou. Resolução e escalas foram verificadas em software e nos monitores disponíveis. Não foi validado login com credenciais pessoais no YouTube/Google; o teste de persistência usou cookie fictício em servidor local. Políticas de login e reprodução dependem do site. O painel mantém os dados do navegador localmente, mas não transfere login de Chrome/Edge e não exporta cookies no backup.

A composição padrão foi validada com 12 atalhos e oito widgets. Adicionar mais widgets, manter layouts antigos mais densos ou reduzir muito a janela pode exigir rolagem interna. O modo dia/noite usa faixas fixas do horário local, não dados astronômicos.

## Evidências reproduzíveis

- `npm test`, `cargo test --offline --manifest-path src-tauri/Cargo.toml`, `npm run test:ui`.
- `scripts/native-browser.mjs`, `scripts/native-assets.mjs`: dados e sessões isoladas, sem alterar o perfil instalado.
- `scripts/test-release.ps1 -StageOnly`: executa os pacotes oficiais para obter suas bases; restaura as duas chaves do registro em finally.
- `scripts/build-patch.ps1`: valida SHA-256 das bases 0.3.0, gera deltas para as versões instalada e avulsa e compila o patch NSIS.
- `scripts/test-release.ps1`: instalação completa, atualização, hashes, rollback e rejeição de versão errada, com registro original restaurado.

O marcador de tipo de bundle do Tauri difere entre o binário avulso e o executável instalado por NSIS. A base instalada e a avulsa estão identificadas em `releases/0.3.0/BASE.json`; ambas são aceitas pelo patch. A base binária instalada é mantida localmente em releases e não entra no Git.

