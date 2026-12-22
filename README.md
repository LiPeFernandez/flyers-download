# Flyers Download

Repositório público exclusivo para distribuição dos instaladores desktop do **Flyers** e hospedagem da página de download via GitHub Pages (sem código-fonte do aplicativo).

- **Página de download:** https://lipefernandez.github.io/flyers-download/
- **Releases oficiais:** https://github.com/LiPeFernandez/flyers-download/releases

## Como a página funciona

A página é 100% estática (HTML, CSS e JavaScript puro, sem etapa de build):

- `index.html`: estrutura semântica completa, âncora `#baixar` e fallback sem JavaScript.
- `assets/style.css`: identidade visual C2 da v1.0.0, com tokens oficiais de tema escuro e claro.
- `assets/app.js`: detecta o sistema do visitante, lê `latest.json` e a API pública de releases, preenche versão, tamanho e SHA-256 e evita links 404 quando um instalador ainda não está na última release.
- `features.json`: lista versionada de funcionalidades da v1.0.0.
- `latest.json`: manifesto estático da última release publicada. Não deve ser editado à mão com hashes ou tamanhos inventados.
- Marca C2: `assets/brand/`, favicons na raiz e `assets/og-image.png`.

## De onde vêm os dados de versão e SHA-256

1. **Sem JavaScript:** macOS e Windows usam `releases/latest/download/...`. Linux aponta para a página de releases enquanto o pacote não estiver na última publicação, para não gerar 404.
2. **Com JavaScript:** a página lê `./latest.json` e, se possível, `GET /repos/LiPeFernandez/flyers-download/releases/latest`. Se um instalador não estiver nessa release, procura o arquivo em releases anteriores reais. Quando a `v1.0.0` e o `latest.json` forem publicados, os links passam a servir essa versão automaticamente.
3. **Integridade (SHA-256):** o hash exibido vem do `digest` do asset. Se não houver hash válido, o campo permanece oculto.

## Como atualizar `features.json`

Edite `features.json` via Pull Request seguindo estas regras:

- Mantenha itens em `available` apenas quando já estiverem implementados e verificados no código do aplicativo Flyers.
- Coloque funcionalidades planejadas ou parciais em `in_development`.
- Atualize também o fallback estático correspondente em `index.html`.

## Nomes de assets que NÃO podem mudar

O atualizador automático do Flyers e os links diretos dependem destes nomes exatos nas releases:

- `Flyers-macOS.dmg` (macOS Apple Silicon)
- `Flyers-Windows-Setup.exe` (Windows 64-bit, instalador padrão)
- `Flyers-Windows.msi` (Windows 64-bit, instalador MSI)
- `Flyers-Windows-Portable.zip` (Windows 64-bit, portátil sem instalação, quando publicado na release)
- `Flyers-Linux.deb` (Linux 64-bit, pacote .deb)
- `Flyers-Linux.AppImage` (Linux 64-bit, AppImage)
- `SHA256SUMS.txt` (arquivo de conferência SHA-256 publicado na release)
