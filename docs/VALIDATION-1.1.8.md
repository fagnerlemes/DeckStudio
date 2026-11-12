# Validação do Deck Studio 1.1.8

## Lógica e interface

- TypeScript/Vite compilados. Aviso conhecido de bundle JS acima de 500 kB.
- 71 testes Vitest aprovados: colisões, quatro atalhos compactos em um normal, retorno ao tamanho normal, persistência, migração e caminhos/início das abas.
- 68 testes Rust aprovados, cinco ignorados por dependerem de fixtures/hardware nativos. Migração da base 17 conserva arquivo anterior byte a byte e meias células na reabertura; dimensões fora do contrato são recusadas. O objeto CF_HDROP foi lido de volta em memória, verificando caminho Unicode e terminação dupla.
- 19 cenários Playwright aprovados: arraste com prévia, desfazer/refazer, persistência, restauração bloqueada por colisão, menu lateral aberto/recolhido, coordenadas preservadas ao redimensionar, toque simulado, Arquivos/abas/menu de dois segundos, endereço inválido, Este Computador e ícone do Explorador.
- Área lógica de tela 4K simulada em 100%, 150%, 200%, 250% e 300%: atalhos compactos mantiveram área de toque de pelo menos 44 pixels lógicos. Monitor portátil físico não foi testado.

## Nativo Windows e observação do usuário

- Fixtures usam dados, perfil WebView e identificador privados; nenhuma instalação real foi atualizada.
- Em test-results/native118-1793889036995/report.json passaram enumeração real de unidades, listagem, backup exato da base 17, retenção dos snapshots durante seis segundos recolhido e os três caminhos do atalho: trazer do fundo, recolher em primeiro plano e restaurar da lingueta.
- A verificação automatizada de arraste entre processos não concluiu: esperava o arquivo em uma janela receptora, mas o destino real divergiu. Não interpretar os relatórios de arraste como aprovação automatizada.
- Em 05/11/2026, o usuário confirmou ter visto o arquivo de exemplo sair do widget e chegar à Área de Trabalho. Essa é a confirmação manual disponível; recebimento por editores de terceiros e toque físico permanecem sem confirmação.
- O usuário pediu a interrupção dos testes que usavam o ponteiro. Foram encerrados; não executar novamente scripts/native-118.mjs sem combinar uma janela de teste. O único example.txt temporário da Área de Trabalho foi removido após conferir seu conteúdo exato.

## Escopo da entrega

Preservar os pacotes e hashes das bases 1.1.5/1.1.6/1.1.7. Build release otimizado e delta NSIS concluídos. Não houve publicação GitHub nem teste sobre AppData real.

## Pacote final

- Patch: 1.635.641 bytes; SHA256 570453F97AA3D400FBB418F4AAC1E3AF409F5C419B3D389A4633B54734CC62F0.
- Candidata: 8BB0C65D5D49163403CB5FC7EC8C5558B078DFAF92FDF74B810021EAFF4CB5E6.
- Testes isolados aprovados nas bases 1.1.7 (patch118-1793893722591), 1.1.5 (patch118-1793893811380) e 1.1.6 (patch118-1793893859283). Conferem igualdade binária da candidata, backups, preservação de dados/recursos/desinstalador, bloqueio por executável em uso, reaplicação, base errada/adulterada e backup existente.
- Instalação real permaneceu no SHA256 da 1.1.7; serviço DeckStudioSensors manteve PID 5192. O novo pacote não foi executado sobre a instalação do usuário.
- Reinício automático usa o fluxo NSIS já existente; a fixture de reinício não foi reexecutada nesta entrega. Testes de ponteiro foram encerrados a pedido do usuário.
- Último teste Rust usa TAURI_CONFIG com resources vazio somente no processo de teste, evitando recópia do DeckSensors.exe de depuração bloqueado. O build de distribuição usou os recursos normais e não modificou o serviço real.
