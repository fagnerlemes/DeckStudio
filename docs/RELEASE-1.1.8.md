# Deck Studio 1.1.8 — patch de atualização

Base compatível: executáveis oficiais locais 1.1.5, 1.1.6 e 1.1.7, conferidos por SHA-256. Outras revisões são recusadas. Esta entrega é local, sem instalação sobre o Deck do usuário ou publicação no GitHub.

## Arquivos

- Este Computador mostra unidades montadas; navegar na raiz permite escolher outra unidade.
- Barra de endereço editável com Enter, segmentos do caminho, voltar, avançar, subir, pasta inicial e atualizar.
- Até três abas independentes; identificação acompanha o local atual. Pastas anteriormente cadastradas continuam como favoritos. Cada aba pode iniciar no computador, na favorita ou no último local.
- Ícone para abrir o Explorador ou mostrar a seleção. Arquivos continuam abrindo pelo Windows, com menu de contexto nativo e toque prolongado de dois segundos.
- Arraste com mouse para fora exporta arquivo/pasta no formato Windows CF_HDROP, com efeito de cópia. Cancelar não move nem remove o original. O destino decide como importar. Arraste externo por toque não foi implementado; o gesto de dois segundos permanece destinado ao menu.

## Atalhos e área útil

- Normal 3 × 3; compacto 1,5 × 1,5. Quatro compactos cabem na área de um normal e permanecem independentes.
- A prévia adapta o atalho ao espaço válido durante o arraste. Colisões não deslocam vizinhos. O compacto continua compacto até escolher Tamanho normal no menu do botão.
- O menu da página oferece Expandir área (15 linhas), opcional. Coordenadas existentes permanecem iguais. A janela continua escalando o painel proporcionalmente, sem reorganizar ao redimensionar.
- Configuração migra ao esquema 18: coordenadas em meias células, sem multiplicar/mover layouts anteriores. Perfis, backup e importação/exportação usam a mesma representação. Uma cópia exata do arquivo anterior fica em config.v17.backup.json ao migrar a base 17.

## Recolhimento

- O atalho de teclado traz o Deck à frente se outra janela estiver ativa; recolhe quando o Deck já está à frente; restaura quando está na lingueta.
- Recolher pausa consultas de métricas e hardware, conservando a última leitura. Ao restaurar, as novas amostras substituem os valores anteriores; o primeiro intervalo de aquecimento dos contadores não apaga os valores.
- Não há mudança no serviço de sensores, no auxiliar de teclado ou na disposição dos itens ao recolher/restaurar.

## Aplicação

Conclua ou cancele edições abertas e execute DeckStudio-1.1.8-Patch-x64.exe. Se o Deck estiver aberto, o patch solicita o encerramento seguro e o reabre após substituir o executável. Conserva o par de recuperação da versão anterior e mantém dados, recursos e desinstalador. Falhas ou bases divergentes não substituem o programa.

O patch é manual. Publicar somente este executável não atualiza o feed assinado do GitHub; a distribuição remota exige sua etapa própria.
