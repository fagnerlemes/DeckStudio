# Validação — 1.1.8 Revisão 2

Data: 05/11/2026. Sem instalação sobre o Deck real, sem publicação GitHub e sem automação do ponteiro físico.

## Regressões reproduzidas e corrigidas

O teste de interface inicial falhou no texto ainda visível no compacto, na ausência de alças de tamanho e na margem lateral (44,8 px em 1920 × 1080; 140,8 px em 3840 × 2160 na fixture). A grade fixa centralizada reservava as sobras de largura. A nova medida conserva escala uniforme e usa as sobras como colunas; menos de meia célula residual não comporta novo encaixe.

A rolagem do print real não foi reproduzida na fixture inicial vazia. A revisão remove a rolagem externa do quadro transformado e ajusta a escala à área medida; o painel preenchido foi validado sem overflow nem corte dos últimos itens em 1000 × 650, 1280 × 720, 1920 × 1080 e 3840 × 2160. Não confundir essa validação com confirmação no monitor físico do usuário.

## Verificações

- 74 testes Vitest aprovados, incluindo bordas opostas, bloqueios, colisões, escala uniforme e validação de inclusão nas colunas laterais sem liberar as linhas temporárias.
- 27 cenários distintos de interface aprovados, em execuções dos arquivos compact-sizing-118, adaptive-shortcuts, widget-placement, editing e resize. Incluem tamanho manual, compacto sem nome com ícone ocupando mais de 70% do botão e centralizado, arraste/encaixe, desfazer/refazer, reabertura, preenchimento, troca de tamanho da janela, lateral aberta/recolhida e escalas lógicas 4K de 100% a 300%.
- Touch emulado: segurar 2,5 s ativa Organizar, soltar não abre o app/editor; toque curto continua executando a ação; movimento e segundo dedo cancelam a espera. Progresso visual não bloqueia interação. Toque físico depende de confirmação do usuário.
- Build de produção Tauri --no-bundle aprovado. Aviso existente de bundle JavaScript acima de 500 kB permanece. Backend Rust não foi modificado nesta revisão; os testes Rust anteriores não foram repetidos.
- Compacto inspecionado visualmente em test-results/compact-118-revision2.png. Design existente preservado, sem refazer tema ou imagens.

## Pacote final

Arquivo: output/1.1.8-rev2/DeckStudio-1.1.8-Patch-Atual-x64.exe — 1.715.968 bytes.

SHA256: 11132BCA4F752A527C7E2A2F28E0EDA1E2E69D69234C748F942B2F77666C28D3

Candidata SHA256: B814341AB4F27CFD36AEDFE96D66D4D6286E525F05DAF13FA4D7F56E3956536B

Pacote testado em cópias isoladas de todas as bases aceitas:

- 1.1.8: test-results/patch118-rev2-1793896371640/report.json
- 1.1.5: test-results/patch118-rev2-1793896464848/report.json
- 1.1.6: test-results/patch118-rev2-1793896476349/report.json
- 1.1.7: test-results/patch118-rev2-1793896487872/report.json

Todas produziram a candidata exata; dados, desinstalador e recursos preservados. Validados arquivo bloqueado, backup preexistente, base alterada/incompatível, reaplicação e retenção apenas do par de recuperação anterior após sucesso. Instalação real e serviço de sensores permaneceram intactos. O fluxo existente de encerramento/reabertura foi preservado; o teste de reinício com fixture nativa não foi repetido nesta revisão.

## Fontes e distribuição

O recibo de manutenção do Drive documenta envio e leitura de volta do ZIP privado dos fontes. A substituição do patch no Drive não significa publicação no GitHub. O Drive bloqueou o download do executável anterior como malware/spam; não contornar essa restrição. Conferir o recibo da revisão para o resultado atual.
