# Beautiful Lattes — formulário de envio da Chrome Web Store (uso interno)

> Campos de justificativa do Chrome Web Store Developer Console e checklist de envio.
> Nada daqui aparece na página pública da extensão: o texto público fica em
> `chrome_store_description.md`, que pode ser copiado inteiro para a loja.

--------------------------------------------------

### ✅ CHECKLIST ANTES DE GERAR O ZIP DA LOJA

* Versão do `dist/manifest.json` incrementada em relação à publicada; `CHANGELOG.md` e `CITATION.cff` atualizados.
* `node tools/vitrine_pagina.js` rodado (a página do projeto usa os arquivos de `dist/`).
* `node --test` passa e `tools/build_release.sh` gera o zip (manifest na raiz, sem arquivos ocultos).
* Descrição do `manifest.json` com até 132 caracteres; nenhuma permissão sem uso no código.
* Política de privacidade publicada (`PRIVACY.md` no GitHub) e o link dela no campo "Privacy policy" do Developer Console.
* Capturas de tela 1280×800 (pasta `store_screenshots/`) e ícone 128×128.

--------------------------------------------------

### 📝 PROPÓSITO ÚNICO (SINGLE PURPOSE)

> Beautiful Lattes redisplays CVs from Brazil's Lattes Platform (CNPq) with clean, readable
> designs, and lets the user print them or export their references and data.

--------------------------------------------------

### 📝 JUSTIFICATIVA DAS PERMISSÕES

**`storage`**
> Saves the user's display preferences (theme, mobile theme and citation style) and whether the
> optional "Lattinho" helper is on. No CV data is stored.

**Host `https://busca-cv-lattes.cnpq.br/*`**
> The Lattes CV pages themselves. The content script replaces the page's presentation with the
> redesigned CV while the user is viewing it, and restores the original on request ("Ver original").

**Host `https://busca-cv-lattes-api.cnpq.br/*`**
> CNPq's public CV API, the same one the official page calls. The extension reads the open CV's
> public sections (profile, education, positions, projects, publications, supervisions) to build
> the redesigned page. Only the public Lattes ID is sent.

**Background service worker** (sem permissão nova)
> Only used to tell users of manually installed copies that a new release exists (icon badge and a
> notice). It does nothing when the extension was installed from the Chrome Web Store (the manifest
> then has an `update_url`), so the store build never contacts GitHub.

**Remote code**
> No. All scripts ship inside the package. Only web fonts are loaded from Google Fonts, which the
> original Lattes page already uses.

--------------------------------------------------

### 📝 PRÁTICAS DE DADOS (DATA USAGE)

* Não coleta dados pessoais, de saúde, financeiros, de autenticação, de localização, histórico
  de navegação nem atividade do usuário.
* Não vende nem transfere dados a terceiros; não usa dados para crédito ou publicidade.
