# Validação da versão oficial 1.0.0

Escopo: promoção da 0.5.0 para 1.0.0, atualização das versões e caminho versionado do leitor, novos pacotes e limpeza do ambiente. Não houve mudança de layout ou comportamento funcional nesta promoção.

As verificações desta versão e seus resultados consolidados acompanham a entrega:

- Compilação TypeScript/Vite, leitor C# e executável Rust/NSIS.
- Testes unitários de TypeScript e Rust.
- Testes de interface no Edge, incluindo a composição e o redimensionamento já implementados.
- Instalador completo executado em pasta isolada; comparação de todos os arquivos do leitor e do executável.
- Patch real sobre a base oficial 0.5.0, igualdade de payload, desinstalador atualizado, backup de recuperação, recusa de reaplicação, base adulterada e arquivo bloqueado.
- Execução do protocolo do leitor empacotado e conferência de sua versão 1.0.0.
- Restauração do registro e preservação dos hashes da instalação ativa e de `config.json`.
- Hashes da distribuição 0.5.0 preservados; cópia da 1.0.0 no Drive verificada contra o manifesto local.

Resultado: **17 testes TypeScript, 22 testes Rust e 12 cenários de interface passaram**. A primeira execução paralela da interface excedeu o prazo de carregamento durante a compilação; a execução sequencial completa passou em 33,6 segundos. Nenhuma mudança funcional foi necessária. O leitor empacotado retornou três sensores, driver presente e saída normal, sem nova solicitação de administrador.

Relatórios na distribuição: `package-validation.json`, `checks.json` e `sensor-reader-validation.json`. A cópia final tem seu registro em `maintenance/drive-copy-validation.json`. A verificação do Drive comprova os arquivos na pasta montada localmente; não presume conclusão de upload pelo cliente de sincronização.

As evidências de uso real de CPU/GPU, música e revisão visual da 0.5.0 continuam em `output/0.5.0` e são descritas em [VALIDATION-0.5.0.md](VALIDATION-0.5.0.md). Não se apresentam essas capturas antigas como novas medições da 1.0.0. O novo monitor touchscreen físico continua sem validação.

O inventário e o relatório da limpeza ficam em `maintenance/`. Somente caminhos permitidos dentro da raiz local são removidos; qualquer junction/link interrompe a operação. A distribuição e os fontes são preservados antes da remoção dos builds e caches. O pequeno histórico Git do código permanece disponível.
