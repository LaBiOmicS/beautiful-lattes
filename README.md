<p align="center"><img src="dist/icons/icon128.png" width="96" alt=""></p>

<h1 align="center">Beautiful Lattes</h1>

<p align="center"><b>O seu Currículo Lattes, bonito de ler.</b><br>
9 temas, layout para celular, análise da produção, impressão caprichada e exportação para Zotero, Mendeley, LaTeX e mais.</p>

<p align="center">
  <img alt="versão alfa" src="https://img.shields.io/badge/vers%C3%A3o-alfa-FFC107">
  <a href="https://github.com/LaBiOmicS/beautiful-lattes/releases/latest"><img alt="release" src="https://img.shields.io/github/v/release/LaBiOmicS/beautiful-lattes?label=release"></a>
  <a href="https://github.com/LaBiOmicS/beautiful-lattes/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LaBiOmicS/beautiful-lattes/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-blue"></a>
</p>

<p align="center">
  <a href="https://labiomics.github.io/beautiful-lattes/"><b>Página do projeto</b></a> ·
  <a href="https://github.com/LaBiOmicS/beautiful-lattes/releases/latest/download/beautiful-lattes.zip"><b>Baixar a última versão</b></a> ·
  <a href="#-instalação">Instalação</a> ·
  <a href="#-como-usar">Como usar</a> ·
  <a href="CHANGELOG.md">Novidades</a>
</p>

> [!WARNING]
> **Versão alfa.** A extensão funciona, mas ainda está em testes. Se algo aparecer errado, "Ver original" mostra a página do CNPq a qualquer momento, e você pode [nos contar](https://github.com/LaBiOmicS/beautiful-lattes/issues) o que encontrou.

O **Beautiful Lattes** é uma extensão gratuita e de código aberto para o Google Chrome. Ela redesenha os currículos da nova Plataforma Lattes (`busca-cv-lattes.cnpq.br`) na hora em que você os abre: perfil no topo, produção filtrável, um painel de análise com gráficos, referências em ABNT, APA ou Vancouver, uma versão para impressão própria e exportação para PDF, LaTeX, BibTeX, RIS, CSL-JSON, CSV, JSON e XML.

Os dados vêm da mesma API pública que a página do CNPq usa, e tudo é montado no seu navegador, sem conta, cadastro ou servidor.

## Sumário

- [Por que usar](#-por-que-usar)
- [Instalação](#-instalação)
- [Como usar](#-como-usar)
- [Recursos em detalhe](#-recursos-em-detalhe)
- [Com a Lattes Metrics](#-com-a-lattes-metrics)
- [Privacidade](#-privacidade)
- [Desenvolvimento](#-desenvolvimento)
- [Como citar](#-como-citar)
- [Autoria e licença](#-autoria-e-licença)

---

## 🎯 Por que usar

O Lattes guarda tudo, mas espalha os dados em abas e listas longas, e a impressão corta, repete e gasta tinta. O Beautiful Lattes apresenta os mesmos dados como um currículo de verdade.

| No Lattes de sempre | Com o Beautiful Lattes |
|---|---|
| Uma aparência só, pensada para a tela grande | 9 temas e um layout próprio para o celular |
| Produção em listas longas, uma aba por vez | Busca, filtros por ano e categoria e "só com JCR" numa lista única |
| Números soltos, sem visão do conjunto | Análise com indicadores e gráficos em 5 anos, 10 anos ou na carreira |
| Referências num formato fixo | ABNT, APA ou Vancouver, com o seu nome em destaque e botão de copiar |
| Impressão que ninguém quer anexar | Versão para papel em A4, com tudo aberto e páginas numeradas |
| Artigos copiados um a um para o gerenciador | BibTeX, RIS e CSL-JSON de uma vez; o Zotero Connector reconhece a página |

---

## 📦 Instalação

Enquanto a extensão não chega à Chrome Web Store, ela é instalada pelo arquivo publicado em cada versão:

1. Baixe [`beautiful-lattes.zip`](https://github.com/LaBiOmicS/beautiful-lattes/releases/latest/download/beautiful-lattes.zip) da última versão.
2. Descompacte numa pasta que vai ficar onde está (por exemplo, em Documentos).
3. Abra `chrome://extensions` e ligue o **Modo do desenvolvedor**, no canto superior direito.
4. Clique em **Carregar sem compactação** e escolha a pasta extraída.

Funciona também no Edge, no Brave e em outros navegadores baseados no Chromium (versão 110 ou mais nova).

### Atualizar para uma nova versão

A extensão avisa sozinha quando sai uma versão nova: o ícone ganha um **1** vermelho, a barra do currículo mostra **"Versão X disponível"** e o popup traz o link e o passo a passo. Para isso, ela consulta a página de versões do GitHub no máximo uma vez por dia; dá para desligar em **Avisar quando houver versão nova**, no rodapé do popup.

Para atualizar, baixe a versão nova, extraia na **mesma pasta** (substituindo os arquivos) e clique em **Recarregar extensão** no popup (ou em ↻ no cartão da extensão em `chrome://extensions`). As suas escolhas de tema e estilo continuam salvas.

---

## 🧭 Como usar

1. **Abra um currículo** em `busca-cv-lattes.cnpq.br/curriculo/…`, como sempre. O Beautiful Lattes entra antes da página original aparecer.
2. **Escolha o tema** na barra superior (ou no ícone da extensão). A escolha fica salva.
3. **Navegue pelas seções** no menu lateral (no celular, nas abas do topo).
4. **Abra a Análise** para ver os indicadores e gráficos; clique numa coluna, num periódico ou num coautor para filtrar a produção.
5. **Exporte ou imprima** pelo menu **Exportar** ou com Ctrl+P.
6. **"Ver original"** volta à página do CNPq; o botão flutuante traz o design de volta.

---

## 🔬 Recursos em detalhe

### Temas

**Painel** (o padrão, cartões e indicadores), **Painel escuro**, **Moderno** (coluna única, tipografia editorial), **Clássico** (serifado, estilo LaTeX), **Suíço** (minimalista em grade), **Periódico** (barra lateral), **Noturno** (escuro) e **Compacto** (denso).

### Celular

Layout próprio para telas de até 640 px em todos os temas: barra numa linha, seções em abas fixas no topo, ano acima da referência, botão "copiar" sempre visível e tooltips dos gráficos por toque. No ícone da extensão, **Tema no celular** permite um tema diferente em telas pequenas (Painel no computador e Noturno no celular, por exemplo).

### Análise da produção

Numa janela de avaliação (últimos 5 anos, 10 anos ou carreira), como fazem os comitês:

- **indicadores**: artigos em periódicos (com média por ano), produção bibliográfica e técnica, JCR mediano, autoria principal (primeiro, último ou único autor), coautores distintos, orientações concluídas, projetos e índice h e citações quando a API informa;
- **gráficos**: produção por ano, artigos por faixa de JCR, posição de autoria, principais periódicos e coautores, orientações por ano e linha do tempo de projetos. Cada um tem a tabela com os números.

### Produção e referências

- Busca por título, autor ou periódico; filtros por período, categoria e "somente com JCR".
- Referências em **ABNT**, **APA** ou **Vancouver**, com o nome do pesquisador destacado, DOI, JCR e citações (WoS e Scopus) quando a API informa. O "copiar" de cada item segue o estilo.

### Exportar

| Grupo | Formatos |
|---|---|
| Documento | **PDF** (pela versão para impressão) e **LaTeX** (`.tex` completo; compila com pdflatex, xelatex ou lualatex) |
| Referências | **BibTeX**, **RIS**, **CSL-JSON** e planilha **CSV**, com toda a produção bibliográfica ou só os itens filtrados na lista |
| Dados | O currículo inteiro em **JSON** ou **XML** |

**Zotero, Mendeley e EndNote:** a página traz os artigos em COinS, então o ícone do Zotero Connector (ou o importador do Mendeley) salva todos de uma vez. Os arquivos RIS e BibTeX entram direto pelo menu de importação desses programas.

### Versão para impressão

"Imprimir" (ou Ctrl+P) troca a tela por um layout próprio para papel, seja qual for o tema: fundo branco, serifa, tudo expandido, cabeçalho com indicadores, A4 com numeração de páginas e títulos que não ficam sozinhos no pé da página.

### Acabamento

- **Nome sem quebra:** o nome do pesquisador fica numa linha e a fonte diminui até caber; só nomes muito longos passam para duas linhas equilibradas.
- **Foto em cada tema** (retrato, círculo ou moldura) sem ampliar a imagem do Lattes; sem foto, um monograma com as iniciais.
- Esqueleto de carregamento, botão "voltar ao topo" e realce dos itens ao passar o mouse.

### O Lattinho 🥚

O mesmo personagem da Lattes Metrics, aqui com dicas para deixar o currículo bonito e as cores do tema. Para acordá-lo, digite `lattes` fora de um campo de texto, faça o código Konami (↑ ↑ ↓ ↓ ← → ← → B A) ou dê cinco cliques rápidos no nome do pesquisador.

---

## 🤝 Com a Lattes Metrics

A [Lattes Metrics](https://labiomics.github.io/lattes-metrics/), do mesmo laboratório, mostra as métricas que contam numa avaliação. Com as duas instaladas:

- **as etiquetas dela entram nos artigos** da Produção (JCR pela faixa, Qualis, SJR, OpenAlex, DOAJ, discentes e autoria), no tema que você escolheu. Ela as publica como dados, por artigo, e o Beautiful Lattes as desenha. As métricas desligadas no ⚙ dela e o "ocultar anotações" continuam valendo (requer a Lattes Metrics 1.16.1 ou mais nova);
- **o painel dela abre numa janela própria**, larga e igual em todos os temas, por um aviso abaixo do nome (ou pelo item "Lattes Metrics" do menu). Fecha com ✕, Esc ou clique fora; as janelas dela abrem por cima normalmente;
- os botões, avisos e atalhos dela continuam funcionando, e os dois Lattinhos nunca aparecem juntos.

---

## 🔒 Privacidade

- Tudo é montado no seu navegador. A extensão não tem servidor, conta nem rastreamento.
- Ela guarda só as suas preferências (tema, tema no celular, estilo de referência e se o Lattinho está acordado). Os currículos não são armazenados.
- Fala apenas com `busca-cv-lattes.cnpq.br` e com a API pública `busca-cv-lattes-api.cnpq.br`, a mesma que a página do CNPq usa. Os arquivos exportados são gerados no navegador.
- Na instalação manual, uma vez por dia, pergunta ao GitHub qual é a última versão (sem enviar nenhum dado seu); dá para desligar no popup. Instalada pela Chrome Web Store, não faz essa consulta.

Política completa em [`PRIVACY.md`](PRIVACY.md).

---

## 🧑‍💻 Desenvolvimento

| Caminho | O que é |
|---|---|
| `dist/` | A extensão (JavaScript puro, Manifest V3, sem etapa de build). É esta pasta que vai para o pacote. |
| `dist/src/` | `util` (DOM seguro, sem innerHTML), `themes`, `api`, `model` (normaliza JSON e XML da API), `cite` (ABNT, APA, Vancouver, BibTeX), `export` (RIS, CSL-JSON, CSV, COinS, JSON, XML, LaTeX), `charts`, `analytics`, `lattinho`, `render` (interface em Shadow DOM) e `content` (rotas, configurações e montagem). |
| `dist/styles/` | `page.css` (escopo do documento) e os estilos do Shadow DOM: `base`, `analytics`, `themes`, `modern`, `polish`, `lattinho`, `mobile` e `print` (sempre por último). |
| `tests/` | Testes com o `node:test` (Node 20+), usando o currículo fictício da vitrine. |
| `tools/build_release.sh` | Confere sintaxe, testes e manifesto e gera `release/beautiful-lattes-<versão>.zip` e `release/beautiful-lattes.zip`. |
| `tools/check_manifest.js` | Regras da Chrome Web Store para o manifesto (descrição, permissões, recursos expostos). |
| `tools/vitrine_pagina.js` | Gera `docs/vitrine.js`: a interface real de `dist/` com um currículo fictício, para a página do projeto. |
| `docs/` | Página do GitHub Pages (https://labiomics.github.io/beautiful-lattes/); `docs/demo.html` mostra a interface sozinha. |
| `.github/workflows/ci.yml` | CI: testes e pacote a cada push e PR; numa tag `vX.Y.Z`, publica os .zip como release. |

```bash
node --test                     # testes
tools/build_release.sh          # pacote para a loja e para o release
node tools/vitrine_pagina.js    # atualiza a vitrine da página depois de mudar a interface
```

Para carregar a versão em desenvolvimento, use *Carregar sem compactação* com a pasta `dist`. Para publicar uma versão: suba `version` em `dist/manifest.json`, registre as mudanças no [`CHANGELOG.md`](CHANGELOG.md), rode `node tools/vitrine_pagina.js` e crie a tag `vX.Y.Z`.

### API do Lattes utilizada

Base: `https://busca-cv-lattes-api.cnpq.br/busca-textual-api/v1/`

| Endpoint | Conteúdo |
|---|---|
| `busca-curriculo/cv/{id}/estrutura` | dados gerais (nome, resumo, ORCID, atualização) |
| `…/producao?idiomaAplicacao=1` | produção bibliográfica e técnica |
| `…/orientacoes`, `…/bancas`, `…/eventos` | orientações, bancas e eventos |
| `…/patentes`, `…/inovacao`, `…/educacao-popularizacao` | inovação e divulgação |
| `…/citacoes` | indicadores WoS, Scopus e Scholar |
| `…/secao.xml?secao=formacao\|atuacoes\|enderecos\|idiomas\|areas-atuacao\|premios-titulos` | seções em XML |
| `foto-perfil/{id}` | foto |

Os endpoints do currículo não exigem autenticação e liberam CORS para a origem da página; a busca de currículos (`cv-list`), que exige reCAPTCHA, não é usada.

### Como adicionar um tema

1. Acrescente `{ id, nome, desc, swatch }` em `dist/src/themes.js`.
2. Crie um bloco `.ld-app[data-theme="<id>"] { … }` em `dist/styles/themes.css` redefinindo as variáveis `--ld-*` e, se quiser, ajustes de layout. O teste `tests/estrutura.test.js` confere que todo tema tem CSS.

---

## 📝 Como citar

Se o Beautiful Lattes ajudou no seu trabalho, cite a versão que você usou. Os metadados estão em [`CITATION.cff`](CITATION.cff) (o GitHub mostra o botão *Cite this repository*).

```bibtex
@software{beautifullattes,
  author  = {{LaBiOmicS -- Laboratório de Bioinformática e Ciências Ômicas,
              Universidade de Mogi das Cruzes}},
  title   = {{Beautiful Lattes}: o Currículo Lattes com design,
             análise e exportação},
  version = {0.7.0},
  note    = {Versão alfa},
  year    = {2026},
  url     = {https://github.com/LaBiOmicS/beautiful-lattes}
}
```

---

## 👥 Autoria e licença

Desenvolvido no **LaBiOmicS — Laboratório de Bioinformática e Ciências Ômicas**, Universidade de Mogi das Cruzes. Código aberto sob a licença [MIT](LICENSE).

Projeto acadêmico independente, sem vínculo com o CNPq. "Lattes" e "Plataforma Lattes" são do CNPq; a extensão usa apenas a API pública do currículo.
