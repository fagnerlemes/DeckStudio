# Deck Studio 1.2.0 — Patch Atual

Atualização manual para as bases oficiais 1.1.5, 1.1.6, 1.1.7, 1.1.8 original/Revisões 2–5 e 1.1.9. O instalador valida versão e SHA256; não aceita um executável diferente só porque tem o mesmo número. Manifesto em `releases/1.2.0/BASE.json`.

## Incluído

- Configurações → Fundo: quatro fundos WebGL/GLSL próprios (Aurora, Ondas líquidas, Iridescente e Névoa), cores, intensidade, desfoque, escala, velocidade e qualidade. Os modelos CSS e imagens continuam disponíveis. O editor GLSL tem exemplo e validação antes de aplicar; não é o campo CSS. Os modelos aceitam movimento parado e respeitam movimento reduzido. Renderização pausa quando o painel é ocultado. Falha de WebGL conserva um fundo simples.
- Controles rápidos: o ícone de controles no título abre a Central de controles sem aumentar o widget. Inclui volume geral, saída padrão, microfone, Bluetooth, acesso às configurações de tela e mixer por aplicativo no dispositivo selecionado.
- Mixer: sessões Core Audio agrupadas por programa, volume e mudo independentes. Só aparecem programas com sessão de áudio; não é uma lista de aplicativos instalados. Não altera o widget Música nem suas sessões de reprodução. Consultar outro dispositivo não muda a saída padrão sem ação explícita. A consulta acontece apenas com a central aberta.
- Tela e inicialização: movimento Desligado/Discreto/Completo, velocidade e tamanho/posição vertical/opacidade da lingueta. Prévia local e Cancelar preservam os valores anteriores. Preferências de movimento e lingueta são locais ao computador.
- Recolhimento: buffer reutilizado durante a animação, temporização baseada na taxa de composição do Windows e curvas suaves. Atalho de teclado continua imediato, inclusive para restaurar após um recolhimento animado. Janela e lingueta preservam o monitor.
- Espaçamentos corrigidos em Backup e dados/Sincronização e na seção Imagem de fundo.
- Lingueta discreta: recolhe para uma faixa estreita, revela após 0,8 s de proximidade contínua do mouse e recua 2 s após a saída. A janela nativa também encolhe para não bloquear os cliques no programa atrás. Clique/toque restaura o Deck; a proximidade apenas revela a lingueta. Respeita movimento desligado/reduzido e a escala do monitor.
- Atualizações → Reverter última atualização: disponível quando há executável anterior reconhecido e painel anterior preservado. Confirmação explícita, verificação de hashes, espera pelo encerramento do Deck e reinício na versão anterior. Antes de reverter, guarda o painel recente em backup importável e uma cópia da 1.2.0; pausa a sincronização.

## Instalação e dados

Execute `DeckStudio-1.2.0-Patch-Atual-x64.exe` na instalação existente. Conclua ou cancele edições antes. Se o Deck estiver aberto, o patch solicita fechamento seguro e reabre a versão atualizada. Preserva perfis, layouts, botões, widgets, navegador, sensores, coletor de jogos e preferências. Guarda somente o par de recuperação anterior e limpa backups históricos reconhecidos após sucesso.

Os novos fundos acompanham o perfil e o backup. Atualize ambos os PCs para 1.2.0 antes de sincronizar configurações que usam shaders; versões anteriores não conhecem os novos campos. Nenhuma instalação pessoal foi substituída durante a validação.

## Reversão

A primeira abertura após este patch registra o painel antes de carregá-lo/migrá-lo. A reversão retorna à base efetivamente instalada (1.1.5–1.1.9), junto com esse painel, e não tenta entregar dados novos a uma versão antiga. Os trabalhos posteriores ficam em `update-recovery/<hash>/before-rollback-<data>/Painel-atual.deckstudio.json` dentro da pasta de dados local. Para recuperar esse backup, use novamente uma versão compatível (1.2.0 ou posterior). A pasta é mostrada antes de confirmar.

O recurso não inventa pontos de recuperação retroativos: fica indisponível em instalação nova, quando o par de arquivos foi removido/modificado ou quando não existe cópia anterior compatível. Não apague os arquivos `before-1.2.0` se desejar manter a reversão. Backups de recuperação são locais e não substituem o backup no Drive. A retomada da sincronização deve ocorrer conscientemente, com versões compatíveis nos PCs.

## Escopo e limites

A implementação é própria, inspirada nos conceitos pesquisados no Mac Island & Dock. Não copia o fonte GPL nem injeta código no Explorer. A prateleira temporária de arquivos continua como avaliação futura. Não inclui publicação no GitHub nesta entrega.

Testes e limites em `VALIDATION-1.2.0.md`. Toque físico e preferência visual final ficam para o teste do usuário. A opção Alta limita a renderização a até 60 FPS; não promete essa taxa em qualquer GPU.
