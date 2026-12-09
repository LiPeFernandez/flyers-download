# Flyers Download

Repositório público exclusivo para distribuição dos instaladores desktop do **Flyers** e hospedagem da página de download via GitHub Pages (sem código-fonte do aplicativo).

- **Página de download:** https://lipefernandez.github.io/flyers-download/
- **Releases oficiais:** https://github.com/LiPeFernandez/flyers-download/releases

## Como a página funciona

A página é 100% estática (HTML, CSS e JavaScript puro, sem etapa de build e sem dependências externas):

- `index.html`: estrutura semântica completa e funcional mesmo com JavaScript desativado, apontando os downloads diretamente para `releases/latest/download/...`.
- `assets/style.css`: tema Dark Glass com os mesmos tokens de cor, borda e sombra do aplicativo desktop (`apps/desktop/src/lib/theme.css`).
- `assets/app.js`: melhoria progressiva que detecta o sistema operacional do visitante, preenche versão, data, tamanho e SHA-256 oficial de cada instalador, carrega as 3 últimas releases e habilita a cópia de comandos e hashes.
- `features.json`: lista versionada de funcionalidades exibida na seção "Funcionalidades", separada em `available` ("Disponível") e `in_development` ("Em desenvolvimento").
- `latest.json`: manifesto estático atualizado automaticamente pelo workflow de release do Flyers.
- `assets/og-image.png` e `flyers-logo.png`: identidade visual e imagem de compartilhamento (Open Graph).

## De onde vêm os dados de versão e SHA-256

1. **Sem JavaScript:** os botões baixam diretamente das URLs fixas de `releases/latest/download/` e os textos exibem "última versão", sem valores inventados.
2. **Com JavaScript:** a página consulta a API pública de releases do GitHub (`GET /repos/LiPeFernandez/flyers-download/releases/latest` e `releases?per_page=3`) com cache de 10 minutos em `sessionStorage`, usando `./latest.json` como fonte estática complementar caso a API esteja indisponível ou com limite de uso (403).
3. **Integridade (SHA-256):** o hash exibido vem do `digest` do asset na release (ou do `latest.json` da mesma tag). Se não houver hash válido para um asset, o campo é ocultado.

## Como atualizar `features.json`

Edite `features.json` via Pull Request seguindo estas regras:

- Mantenha itens em `available` apenas quando já estiverem implementados e verificados no código do aplicativo Flyers.
- Coloque funcionalidades planejadas ou parciais em `in_development`.
- Atualize também o fallback estático correspondente em `index.html` para que visitantes sem JavaScript vejam a mesma lista.

## Nomes de assets que NÃO podem mudar

O atualizador automático do Flyers e os links diretos dependem destes nomes exatos nas releases:

- `Flyers-macOS.dmg` (macOS Apple Silicon)
- `Flyers-Windows-Setup.exe` (Windows 64-bit, instalador padrão)
- `Flyers-Windows.msi` (Windows 64-bit, instalador MSI)
- `Flyers-Windows-Portable.zip` (Windows 64-bit, portátil sem instalação, quando publicado na release)
- `Flyers-Linux.deb` (Linux 64-bit, pacote .deb)
- `Flyers-Linux.AppImage` (Linux 64-bit, AppImage)
- `SHA256SUMS.txt` (arquivo de conferência SHA-256 publicado na release)
