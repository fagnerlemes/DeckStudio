# Deck Studio 1.0.2 — Patch Fix 2

Correção cumulativa, entregue somente como patch. A versão continua **1.0.2**. Pode ser aplicada à 1.0.2 original ou à 1.0.2 com o Patch Fix 1.

## O que mudou

- **Mini navegador:** a seta para mostrar os controles agora fica em uma pequena aba centralizada na moldura superior, fora da página. Uma faixa de 28 px acomoda a aba sem cobrir menus do YouTube ou de outros sites. Recolher e restaurar mantém a página carregada. O vídeo em tela cheia continua ocupando o painel e usando seu próprio controle de saída.
- **Diálogos:** removida a faixa de fundo dos rodapés em todos os diálogos que compartilham esse componente, incluindo criar/editar botão, perfis, páginas e opções dos widgets. Os botões e suas funções permanecem acessíveis.
- **Perfis:** escolha entre 17 ícones ao criar um perfil. Nos três pontos do perfil, **Editar perfil** permite alterar nome e ícone. A duplicação começa com o ícone original e permite escolher outro para a cópia; cancelar não salva a mudança.
- Inclui a correção do Fix 1 que mantém os menus dentro das bordas da janela.

## Como aplicar

1. Encerre o Deck Studio pela bandeja do Windows.
2. Execute **DeckStudio-1.0.2-Patch-Fix-2-x64.exe** e confirme a pasta da instalação existente.
3. Abra novamente o programa. O número exibido continuará **1.0.2**.

O patch substitui somente o executável e guarda o anterior como `deck-studio.1.0.2-before-fix2.exe`. Preserva perfis, botões, widgets, aparência, imagens, sessões do navegador, sensores e desinstalador. Não exige aplicar o Fix 1 antes. Executáveis incompatíveis, arquivos em uso e reaplicações são recusados.

Este fix é manual: não aparece como uma nova versão no atualizador. Nenhum instalador completo foi gerado, a instalação em uso não foi atualizada automaticamente e não houve publicação no GitHub. Pacotes anteriores e licenças de terceiros continuam preservados; não foram adicionadas dependências.

## Validação em 30/10/2026

- Compilações TypeScript/Vite, Tauri debug e release concluídas, sem gerar instalador completo.
- Testes de interface: criação, edição, cancelamento, duplicação e persistência de ícones; rodapés transparentes com ações acessíveis em 1280 × 720; aba fora da página em 1920, 1440 e 900 px; regressões de pesquisa, tema e menu.
- WebView2 no Windows: limites e recorte arredondado conferidos em modo normal, recolhido e vídeo ampliado. Recolher/restaurar não recarrega a página. No painel de teste, a área de conteúdo ganhou aproximadamente 57 px de altura em relação aos controles expandidos.
- Ícone do perfil persistido pelo gravador nativo e após reabrir a prévia. Sessão de mídia externa do Edge e vídeo interno controlados independentemente.
- Inspeção visual dos diálogos e da aba por captura CDP da interface principal; essa captura não inclui o conteúdo da WebView filha. A posição da WebView e seu recorte foram conferidos pelo teste nativo.
- Patch aplicado a cópias isoladas das duas bases compatíveis: ambas produziram exatamente o executável esperado por SHA-256. Backup, desinstalador, sensores e marcador de dados preservados. Recusas de arquivo em uso, reaplicação, versão 1.0.1 e executável alterado verificadas.

Evidências locais: `test-results/native-102-1793406658105/report.json`, `test-results/patch102-fix2-1793406813273/report.json`, `tests/fix2-102.spec.ts` e `tests/release-102.spec.ts`. A revisão do toque e de outras escalas físicas permanece para o equipamento do usuário; estes testes não representam nova validação com Spotify instalado ou com a conta YouTube pessoal.

## Manutenção

Compilar com `npm run tauri -- build --no-bundle`, preparar com `scripts/build-patch-1.0.2-fix2.ps1` e validar com `scripts/test-patch-1.0.2-fix2.ps1`. A cópia da candidata recebe o marcador NSIS de Tauri para manter a identificação de instalador nas atualizações futuras.

SHA-256 das bases:

- 1.0.2 original: `29E1A262D3E485E4A2FCA205FD4E409A7B31E65C6FE95960244AB9B519C00710`.
- 1.0.2 Fix 1: `13A9453AFA4588B697A45704E5041A01E5D08223B656CC2190D7B26D598A82D2`.
- 1.0.2 Fix 2: `FCA5ADD9CDCB6CE8EC0536A0CD96B8E5E86118A0089CB0B3778A7BB410846AB1`.

SHA-256 do patch: `BC3C783A2BD3A5C6FF2C3060C38531002E101EA5B2EA00DCC24AA50CD7FCEDF7`. Tamanho: 1.188.183 bytes. Próximos patches devem distinguir as três bases 1.0.2 pelo hash.
