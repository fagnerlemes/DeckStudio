# Busca de logos coloridos

Prévia **1.1.0-alpha.3.1**, 29/10/2026. Complemento da etapa 3, sem alteração do tamanho dos atalhos. O acabamento completo da etapa 4 continua pendente.

## Uso

Em **Adicionar botão** ou **Editar botão**, abra **Buscar ícones**. O filtro inicial **Logos coloridos** consulta SVG Logos, Devicon, Skill Icons e VS Code Icons, preservando as cores que essas coleções fornecem. **Todos os ícones** permite pesquisar o catálogo completo, incluindo os símbolos monocromáticos.

Buscar **WhatsApp Web** consulta a marca **WhatsApp**. As variantes coloridas verificadas de WhatsApp, Instagram, YouTube e Gmail aparecem primeiro. Alguns resultados são logotipos com texto ou versões de uma única cor; o filtro seleciona coleções de marcas, não garante que todo resultado seja multicolorido. O catálogo não cobre todos os aplicativos e não equivale a um repositório oficial de cada marca.

Ao escolher um resultado, a imagem é salva como PNG com transparência no próprio botão e acompanha o backup. As cores independem da cor de destaque do quadro. Internet é necessária para buscar e baixar novos ícones; os já salvos funcionam offline. A imagem de um botão existente só muda quando o usuário escolhe outra. Upload e extração do ícone do executável continuam disponíveis.

## Implementação

- `src/iconCatalog.ts` centraliza consulta, normalização, filtro de coleções e ordenação dos resultados. Usa a [API de busca do Iconify](https://iconify.design/docs/api/search.html).
- As coleções de marcas são baixadas sem substituição de cor. A conversão conserva preenchimentos e degradês do SVG, sem inserir SVG externo na página. A validação de formato e referências externas permanece ativa.
- Trocar filtro cancela a consulta anterior; respostas atrasadas não substituem a seleção atual. Consultas e downloads têm tempo limite; o cache em memória é limitado a 192 imagens.
- Imagens, atribuição e backups usam o contrato de armazenamento existente. O esquema permanece em **9**; não há dependência nova nem mudança de permissões da WebView.

## Verificação

**10 cenários de interface passaram** no Edge: três novos de ícones, seis de edição e um de personalização. Incluem pixels verdes e transparência do WhatsApp, degradê do Instagram, salvamento e recarga offline, catálogo completo, consulta vazia, erro de conexão, resposta atrasada e rejeição de SVG com script. Os cenários de edição verificam também rascunho, desfazer/refazer, bloqueios, cópia, conflitos e geometria do painel.

O executável Windows foi compilado e a busca real do Iconify foi verificada em uma pasta isolada. O teste confirmou a gravação nativa do PNG e da atribuição, sua presença em `config.backup.json`, prioridade do Instagram colorido e recarga com o serviço de ícones bloqueado. O teste nativo aciona controles renderizados pelo DOM e verifica IPC/arquivos; mouse e teclado são exercitados separadamente no Edge. Não foi feita nova conferência de sensores, mídia, toque físico ou instalação/patch neste ajuste.

Evidências: `checks-icones-coloridos.json`, `native-icons.json`, `icones-whatsapp.png` e `icones-instagram.png`. Para reproduzir: `npm run test:ui -- tests/icons.spec.ts tests/customization.spec.ts tests/editing.spec.ts --workers=1`, `npm run tauri -- build --debug --no-bundle` e `node scripts/native-icons.mjs`.

Abra **Abrir prévia 1.1.cmd** na raiz do projeto. A prévia preserva a distribuição e os dados da oficial 1.0.0. Os pacotes completo e patch 1.0.0 → 1.1.0 continuam previstos para a etapa final da versão.
