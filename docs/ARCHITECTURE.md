# Arquitetura

## Fluxo

`React → API tipada → IPC local Tauri → Rust → validação → Windows / armazenamento`

- `src/model.ts`: tipos, criação de perfis, ordenação e validações rápidas de formulário.
- `src/api.ts`: fronteira única com IPC. O adaptador web é explicitamente uma prévia sem execução nativa.
- `src/App.tsx`: seleção de perfil/página, ações de edição, busca e transações de estado.
- `src/components/`: editor de botão, configurações, diálogos com foco nativo e ícones.
- `src/styles.css` / `tokens.css`: direção visual azul escura, superfícies translúcidas, cores por ação e tamanhos responsivos.
- `src-tauri/src/model.rs`: contrato persistido e validação de esquema, tamanhos, tipos e identificadores.
- `actions.rs`: validação de destinos e execução independente da interface.
- `storage.rs`: JSON versionado, exclusão mútua, escrita temporária, flush e substituição atômica Windows.
- `display.rs`: enumeração, escolha, tamanho/posição, tela cheia e recuperação de monitor.
- `lifecycle.rs`: bandeja, escolhas de fechamento e inicialização por usuário.
- `metrics.rs`: coletor de CPU/RAM e contadores GPU Engine do PDH, a cada 2 segundos enquanto necessário.
- `media.rs`: worker MTA com fila limitada para leitura e transporte GSMTC; compatibilidade com três teclas de mídia fixas. A conexão com o broker é renovada para evitar informação antiga após transições do player.
- `system.rs`: áudio Core Audio, rádios Bluetooth, destinos restritos de configurações e desligamento confirmado.
- `src/devices.ts`: IPC de dispositivos, consultas sem sobreposição, falhas independentes e pausa com janela oculta.
- `Widgets.tsx`, `SystemActions.tsx` e `widgets.css`: widgets opcionais, composição 6 × 2 e estados indisponíveis.
- `lib.rs`: composição, comandos e instância única.

## Dados e integridade

O `schemaVersion: 2` inclui perfis → páginas → botões e widgets, ordem, faixa superior/inferior, tarefas, fonte/modo de mídia e preferências de ciclo de vida. A migração de v1 acrescenta valores padrão e preserva o arquivo original em `config.v1.backup.json`. Imagens pequenas são incorporadas como data URLs. Limites: 30 perfis, 20 páginas por perfil, 120 botões legados por página, 12 widgets, 100 tarefas por widget, aproximadamente 1 MB por imagem e 32 MB por configuração. A interface limita novos atalhos a 12 por página para manter a composição solicitada.

O frontend espera a confirmação da gravação antes de atualizar seu estado. Um mutex serializa as gravações nativas. `MoveFileExW(REPLACE_EXISTING | WRITE_THROUGH)` substitui o arquivo completo; a gravação anterior é mantida em `config.backup.json`. Se o arquivo principal estiver corrompido, um backup validado é recuperado e o original é preservado com timestamp. Esquemas futuros são recusados sem sobrescrever os dados.

## Segurança da execução

O comando de execução recebe somente o ID de um botão já salvo. Não existe um comando IPC genérico para executar texto, scripts ou shell. A ação Aplicativo usa `Command::new` com o caminho absoluto e nenhum argumento. Arquivos, pastas e URLs usam `ShellExecuteW` com o verbo `open`; URLs aceitam apenas HTTP/HTTPS sem credenciais. Extensões comuns de scripts e atalhos são bloqueadas na ação Arquivo. Não há elevação automática. Caminhos são verificados ao configurar e novamente ao executar.

O usuário continua responsável por escolher aplicativos e documentos de sua confiança; validação de caminho não é sandbox do programa aberto. A CSP impede scripts remotos, frames, objetos e navegação por formulários. Somente a janela local principal tem capacidades; plugins de shell ou de acesso livre ao filesystem não são expostos à interface.

## Monitores

Posição e tamanho são aplicados em pixels físicos com ajuste pela escala do monitor. A configuração guarda o nome lógico da tela retornado pelo Windows/Tauri. Se a preferência estiver ausente, usa o principal. Uma verificação a cada dois segundos compara a topologia; só reposiciona ao detectar alteração e com a janela visível. Na bandeja o processo continua, mas a coleta de desempenho e as consultas de dispositivos pausam. Encerrar termina o processo. A preferência original permanece para reconexão.

Identidade EDID estável entre portas, restauração de posições arbitrárias e atalhos personalizados para aplicativos específicos são evoluções futuras. A compatibilidade musical usa somente três teclas multimídia fixas e exige que o player escolhido seja a sessão ativa. Não muda o foco nem aceita códigos de tecla arbitrários.

## Ciclo de vida

O evento de fechar consulta a preferência persistida: perguntar em diálogo React, esconder na bandeja ou sair. O tray existe antes de esconder a janela. A inicialização automática usa `auto-launch` em HKCU, com caminho do executável entre aspas e argumento fixo `--autostart`. Só esse argumento ativa a preferência de iniciar oculto. A segunda instância restaura a primeira. O salvamento reverte uma alteração de registro se a gravação de configuração falhar. Debug isolado usa o nome de registro `Deck Studio Test`.

## Testes nativos

Builds debug aceitam `DECK_STUDIO_TEST_DATA_DIR` para usar dados isolados. Essa variável é removida por compilação no release. A automação WebView2 usa CDP somente quando o processo de teste o habilita; nenhuma porta de depuração é configurada no produto.
