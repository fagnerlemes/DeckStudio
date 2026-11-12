# Validação final — Deck Studio 1.2.2

Entrega local concluída em 10/11/2026. Instalação pessoal e Edge não foram modificados.

- 84 testes frontend aprovados.
- 93 testes Rust aprovados; 10 interativos ignorados.
- Cinco cenários de interface aprovados, com confirmação adicional do gesto de toque usando o estilo real de Arquivos.
- Extensão testada com APIs simuladas: ativar endereço existente, abrir endereço diferente e recusar protocolo local.
- Auxiliar nativo testado com navegador simulado: comunicação local de ida e volta aprovada.
- Toque físico e extensão no perfil pessoal do Edge ainda não confirmados. A integração exige instalação manual e corresponde ao endereço completo; um perfil por vez.

## Instalador

- 1.2.1-rev2: aprovado — test-results\patch122-1794276097387\report.json
- 1.2.1: aprovado — test-results\patch122-1794276109210\report.json
- 1.2.0-fix5: aprovado — test-results\patch122-1794276118715\report.json
- 1.2.0: aprovado — test-results\patch122-1794276127673\report.json
- 1.2.0-fix1: aprovado — test-results\patch122-1794276136523\report.json
- 1.2.0-fix2: aprovado — test-results\patch122-1794276146371\report.json
- 1.2.0-fix3: aprovado — test-results\patch122-1794276156030\report.json
- 1.2.0-fix4: aprovado — test-results\patch122-1794276164926\report.json

As oito bases geraram exatamente a candidata esperada. Testes também recusaram executável em uso, base adulterada/incompatível, reaplicação e backup preexistente, preservando dados e instalação pessoal.

Patch SHA-256: 0F21C69C2919474C646F376861951F1D7A4C0656F3109493CFDE370FC1268360
Candidata SHA-256: 67F11A92702A4B9DC7DCE11E770B0389BB9E3D9037B771275F554C1F40AFA2FE
