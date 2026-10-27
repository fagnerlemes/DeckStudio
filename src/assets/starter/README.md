# Ícones do tema inicial

Subconjunto de Simple Icons obtido da API pública do Iconify em 26/10/2026:
https://api.iconify.design/simple-icons.json?icons=instagram,whatsapp,youtube,facebook,github,gmail

Fontes: https://github.com/simple-icons/simple-icons e https://iconify.design/docs/icons/icon-data.html.
Licença CC0 da coleção em LICENSE.md. As marcas pertencem aos respectivos titulares.

`simple-icons.json` preserva os vetores de origem. `scripts/build-starter-icons.mjs`
converte esse arquivo local em PNG transparente de 128 px com traço claro, sem rede.
`images.json` contém as imagens incorporadas ao painel e ao backup. O aplicativo não
precisa consultar um servidor para exibir esses ícones.
