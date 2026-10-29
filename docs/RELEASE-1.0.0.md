# Deck Studio 1.0.0 — versão oficial

Oficializada em **29/10/2026**, a pedido de Fagner Lemes. Esta versão promove a última versão funcional, 0.5.0, a 1.0.0. Não muda o layout nem acrescenta funcionalidades; atualiza a identificação da interface, dos executáveis, do leitor de sensores e dos pacotes.

## Escolha o pacote

- **Instalador completo:** `Deck Studio_1.0.0_x64-setup.exe`. Para instalar em outro computador ou atualizar qualquer versão anterior.
- **Patch:** `DeckStudio-Patch-0.5.0-para-1.0.0-x64.exe`. Exige a base oficial **0.5.0**. Aplica um delta binário e os componentes da nova versão; não é um instalador completo renomeado.
- **Sem instalador:** extraia todo `DeckStudio-1.0.0-portable-x64.zip`. Mantenha a pasta `sensors-1.0.0` ao lado de `DeckStudio.exe`. Os dados continuam no perfil local do Windows.

Encerre o Deck Studio pelo menu da bandeja antes de atualizar. **Não é necessário desinstalar.** A instalação em uso não foi atualizada automaticamente durante a preparação desta entrega.

Perfis, layouts, imagens, tarefas, preferências e sessões do mini navegador são preservados. O identificador do aplicativo e o esquema de dados **7** permanecem iguais aos da 0.5.0. O patch guarda o executável e o desinstalador anteriores para recuperação.

## Recursos da versão oficial

Atalhos personalizados, perfis/páginas, 12 atalhos quadrados, widgets de CPU/GPU/RAM, relógio/calendário, rede, música, tarefas, controles rápidos, mini navegador, temperaturas e armazenamento. Vidro translúcido, temas com luz/desfoque, abertura 16:9, organização por arraste e redimensionamento de widgets em células livres. Backup completo pela interface, seleção de monitor, bandeja e inicialização com o Windows.

Para temperatura da CPU, o instalador oficial PawnIO acompanha o pacote e é instalado explicitamente uma vez por computador, se ausente. Neste PC ele já está instalado. **Autorizar leitura** eleva apenas o leitor durante a sessão, quando necessário; a interface permanece sem elevação. GPU NVIDIA tenta NVML diretamente. Outros sensores dependem do hardware e dos drivers. Não é preciso manter TURZX ou outro monitor de hardware aberto.

O novo monitor físico e outras famílias de CPU/GPU ainda precisam de validação. O controle direcionado do YouTube Music depende dos controles de acessibilidade da PWA. Oficializar a versão não altera esses limites documentados na [entrega 0.5.0](RELEASE-0.5.0.md).

## Distribuição e conservação

- Desenvolvimento: `C:\Users\Fagner Lemes\Documents\ChatGPT\Eng Reverse\DeckStudio`.
- Distribuição no Drive: `G:\Meu Drive\PROGRAMAS\Deck Studio\1.0.0`.
- Localmente, manter apenas **1.0.0 e 0.5.0** em `output` e `releases`, incluindo os binários base de futuros patches.
- Os ZIPs de fontes e o Git bundle permitem continuar o desenvolvimento em outro PC. Os fontes/licenças dos componentes de sensores acompanham `sources` e `sensors-1.0.0`.
- O Drive contém uma cópia dos arquivos de distribuição, não uma segunda pasta de desenvolvimento. A cópia local é conferida por tamanho e SHA-256; a sincronização com a nuvem fica a cargo do Google Drive para desktop.

Os arquivos finais estão listados em `SHA256.json`. A limpeza mantém fontes, configurações de build, testes, scripts atuais, SDK local .NET, Git e as duas últimas distribuições. Remove builds/caches regeneráveis, resultados brutos e distribuições obsoletas, sem tocar na instalação nem no AppData do usuário.
