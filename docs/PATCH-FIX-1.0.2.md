# Deck Studio 1.0.2 — Patch Fix 1

Entrega somente por patch, conforme solicitado. A versão exibida e os manifestos permanecem em **1.0.2**. Não foi gerado um instalador completo novo.

## Correções

- O botão de recolher acompanha o tamanho dos demais controles do mini navegador. Recolhido, o conteúdo ocupa toda a área interna disponível, sem a faixa vazia de 48 px. Um botão flutuante de 32 px, com área de toque de 44 px, restaura os controles sem recarregar a página.
- O menu de páginas usa suas dimensões reais para manter uma margem de 12 px das bordas. A posição é recalculada ao redimensionar a janela. O mesmo posicionamento atende aos menus de perfis e botões.

## Aplicar

1. Encerre o Deck Studio pela bandeja do Windows.
2. Execute `DeckStudio-1.0.2-Patch-Fix-1-x64.exe` e confirme a pasta da instalação existente.
3. Abra novamente o Deck Studio. O número continua **1.0.2**.

Exige a 1.0.2 original distribuída antes deste fix. O patch substitui somente `deck-studio.exe` e guarda o original como `deck-studio.1.0.2-before-fix1.exe`. Não reinstala sensores, não altera o desinstalador nem modifica perfis, aparência, posições, imagens ou sessões do navegador. Reaplicações e executáveis incompatíveis são recusados.

O fix não é uma nova versão do canal de atualização; aplica-se manualmente. Os pacotes originais da 1.0.2 continuam preservados. As licenças de terceiros permanecem no pacote original, sem novas dependências neste fix.

## Validação realizada em 30/10/2026

- Compilação TypeScript/Vite, Tauri debug e Tauri release, ambas sem empacotar instalador completo.
- Quatro testes Playwright aprovados em `tests/release-102.spec.ts`: pesquisa, perfis/tema, navegador/armazenamento e menu. Menu conferido em 1920, 1280 e 900 px, incluindo redução da janela com ele aberto.
- WebView2 nativa: recolher e restaurar sem recarregar a página; botão local flutuante funcional; recorte arredondado nos modos normal, recolhido e vídeo ampliado. No painel de teste, o conteúdo passou de 242 para 327 px de altura ao recolher. Evidência: `test-results/native-102-1793404372592/report.json`.
- Regressão de mídia: sessão externa do Edge controlada diretamente; sessão interna continua independente. Isso não representa novo teste com Spotify ou com a conta YouTube do usuário.
- Inspeção visual do modo recolhido pela captura real da janela: `test-results/patch-fix1-collapsed.jpg`.
- Aplicação do delta em cópia isolada da base 1.0.2: executável final idêntico por SHA-256 à candidata, backup original preservado, versão 1.0.2 mantida, desinstalador/sensores/marcador de dados intactos. Recusa de arquivo em uso, reaplicação com ou sem backup, 1.0.1 e 1.0.2 alterada. Evidência: `test-results/patch102-fix1-1793404701073/report.json`.
- A instalação real não foi atualizada. Não houve publicação no GitHub. Toque e outras escalas físicas continuam sujeitos à revisão no equipamento do usuário.

## Reproduzir e manter

`npm run tauri -- build --no-bundle`, seguido de `scripts/build-patch-1.0.2-fix1.ps1`. A preparação aplica o marcador NSIS previsto por `tauri-utils` à cópia da candidata, preservando a identificação do tipo de instalador para atualizações futuras sem gerar um setup.

Base original: `releases/1.0.2/deck-studio.exe` — SHA-256 `29E1A262D3E485E4A2FCA205FD4E409A7B31E65C6FE95960244AB9B519C00710`.

Base corrigida: `releases/1.0.2-fix1/deck-studio.exe` — SHA-256 `13A9453AFA4588B697A45704E5041A01E5D08223B656CC2190D7B26D598A82D2`.

Patch: SHA-256 `281436B66DCC359CA561417B4360FA4D8E72D24267C16CAE4A920A1F1C33C99C`. Tamanho: 1.101.865 bytes. Futuras correções devem distinguir as duas bases 1.0.2 pelo hash.
