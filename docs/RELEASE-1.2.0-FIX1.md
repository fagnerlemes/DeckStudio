# Deck Studio 1.2.0 · Fix 1

Pacote para validação do usuário, mantendo a numeração 1.2.0. Não substitui a distribuição original nem foi publicado no GitHub como versão final.

## Melhorias

- Ajustes da lingueta aparecem na própria prévia, mantendo Configurações visível.
- Tela e inicialização distribuída em grupos mais equilibrados. Lingueta em seção própria, com prévia e controles lado a lado quando há largura.
- Shaders e prévia no topo de Fundo; modelos clássicos compactos próximos da paleta; editores GLSL e CSS agrupados. Fundos existentes preservados.
- Espaçamentos de Sincronização corrigidos.
- Central de controles horizontal, com som e mixer lado a lado, adaptando-se a janelas menores.
- Efeito Gênio em diálogos internos, abrindo do acionador e retornando ao fechar. Recolhimento e restauração do Deck também animados, inclusive pelo atalho. Preserva monitor e geometria.
- Controle de duração entre 50 e 2.000 ms, opção para animar a restauração e para desativar efeitos. Respeita movimento reduzido.
- Grade visual durante Organizar: mostra áreas livres e, durante o arraste, áreas onde o item cabe. A silhueta indica o destino real. Preserva colisões, tamanhos mínimos, encaixe compacto e itens bloqueados; desaparece ao concluir.

## Instalação

Execute `DeckStudio-1.2.0-Patch-Fix-1-x64.exe` sobre a **1.2.0 original**. Este delta não aceita versões anteriores nem uma revisão já modificada. O instalador verifica o hash da base antes de alterar arquivos. Edição pendente deve ser concluída ou cancelada antes de atualizar.

Perfis, conteúdos e configurações permanecem salvos. O par de recuperação da 1.2.0 é preservado como `*-before-fix1.exe`; a reversão restaura também a configuração anterior e guarda uma cópia importável do trabalho recente. Prefira a reversão pelo programa em vez de substituir manualmente somente o executável.

Os novos campos de movimento exigem esta revisão nos dois PCs para sincronizar configurações compatíveis. A reversão pausa a sincronização para proteger o painel anterior.

Base SHA256: `1456F6ED9DE5ADE4E733923DCCC62069C5252F2DB17E0F2D10889987F7F86BCD`.

Patch SHA256: `0A22228E427A54484211E6EE01B26B68FC3F26B7BAAD0A161D7A34A0CC920400`.

Validação técnica: [VALIDATION-1.2.0-FIX1.md](VALIDATION-1.2.0-FIX1.md). Aprovação visual e toque físico no monitor portátil permanecem com o usuário.
