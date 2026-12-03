# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versões seguem o `dist/manifest.json`.

## [0.7.0] — 2026-12-03

Versão alfa.

### Novo
- **Aviso de versão nova na instalação manual**: no máximo uma vez por dia, a extensão consulta a última versão publicada no GitHub. Se houver uma mais nova, o ícone ganha um "1", a barra do currículo mostra "Versão X disponível" ("Atualizar" no celular) e o popup traz o link do .zip, o passo a passo e o botão "Recarregar extensão". O popup também mostra a versão instalada, tem "Verificar agora" e a opção de desligar o aviso. Instalada pela Chrome Web Store, a extensão não faz essa consulta.
- **Tema "Lattes antigo"**: o visual da Plataforma Lattes de antes de 2024 (fundo azul-acinzentado, cartões brancos com sombra, Tahoma, títulos em azul #326C99, ano em negrito à esquerda das referências, menu com o item atual "afundado"), com todos os recursos atuais: Análise, filtros, etiquetas, exportação e layout para celular.

### Mudado
- **Fontes próprias**: Inter e Source Serif 4 (SIL OFL 1.1) vêm com a extensão, e os temas ficam iguais em Windows, macOS e Linux, sem depender do que está instalado.
- **Referências mais fáceis de ler** no Painel, Painel escuro e Moderno: título em seminegrito e, na ABNT, o periódico em itálico (destaque aceito pela NBR 6023), sem parede de negrito.
- **Números na fonte da interface**: anos, contadores, etiquetas de JCR/WoS/Scopus e o período da Análise usam algarismos tabulares em vez de fonte monoespaçada; o DOI ficou discreto (cinza) e a etiqueta de JCR ganhou um destaque leve.
- **Análise reorganizada**: "Posição de autoria" virou uma faixa larga com a contagem de cada posição na legenda; JCR fica ao lado dos periódicos e coautores ao lado das orientações, sem buracos na grade. O seletor de período ficou alinhado ao título.
- Seletores (tema, referências, filtros) com seta própria, igual em todos os sistemas.
- **Página do projeto**: mesma Inter da extensão e ícones desenhados no lugar de emojis (que mudavam de sistema para sistema ou nem apareciam).
- Capturas da Chrome Web Store refeitas com a interface nova.

## [0.6.0] — 2026-12-03

Versão alfa. Primeira versão publicada no GitHub.

### Novo
- **Lattes Metrics numa janela própria**: com a [Lattes Metrics](https://labiomics.github.io/lattes-metrics/) instalada, um aviso abaixo do cabeçalho (e o item "Lattes Metrics" do menu) abre o painel dela numa janela larga e centralizada, igual em todos os temas (tela cheia no celular). Fecha com ✕, Esc ou clique fora; as janelas dela (Configurações, banco de CVs) abrem por cima.
- **Etiquetas da Lattes Metrics nos artigos**: JCR pela faixa, Qualis, SJR, OpenAlex, DOAJ, discentes e autoria aparecem na Produção, como na página original. A Lattes Metrics (1.16.1 ou mais nova) as publica como dados, e o Beautiful Lattes as desenha. Métricas desligadas no ⚙ dela e "ocultar anotações" continuam valendo.
- **Página do projeto** (`docs/`, GitHub Pages) com a interface real da extensão e um currículo fictício: temas no computador e no celular, análise, exportações e o Lattinho.
- Testes automáticos (`node --test`), conferência do manifesto e pacote gerado no CI.

### Mudado
- O painel da Lattes Metrics tem fundo claro, cores e fonte do Lattes em todos os temas, inclusive os escuros; os botões da barra dela não quebram mais de linha.

### Corrigido
- Iniciais "A." e "E." saíam em minúscula ("Santos, R. a.") no BibTeX, no RIS e no CSL-JSON.
- Na versão para impressão, o til de títulos em maiúsculas ("Ã") podia aparecer sozinho no pé da página anterior.
- No LaTeX, os rótulos das seções podiam descer uma linha em relação ao texto.

## [0.5.0] — 2026-12-03

### Novo
- **Menu Exportar**: PDF (pela versão de impressão) e LaTeX (`.tex` completo, compila com pdflatex, xelatex ou lualatex); referências em BibTeX, RIS, CSL-JSON e CSV, com toda a produção bibliográfica ou só os itens filtrados; o currículo inteiro em JSON ou XML.
- **Zotero, Mendeley e EndNote**: a página traz os artigos em COinS, e o Zotero Connector salva todos de uma vez.
- **Versão para impressão** própria, seja qual for o tema: fundo branco, serifa, tudo expandido, cabeçalho com indicadores, A4 com numeração de páginas.
- **Nome no topo sem quebra**: a fonte diminui até o nome caber numa linha; só nomes muito longos passam para duas linhas equilibradas.

## [0.4.0] — 2026-12-03

### Novo
- **Convivência com a Lattes Metrics**: o painel dela aparece dentro do Beautiful Lattes, com botões, avisos e atalhos funcionando.
- **Lattinho do Beautiful Lattes**: o mesmo personagem da Lattes Metrics, com dicas desta extensão e as cores do tema. Digite `lattes`, faça o código Konami ou dê cinco cliques no nome do pesquisador.
- Foto em cada tema (retrato, círculo ou moldura) sem ampliar a imagem do Lattes, monograma quando não há foto, esqueleto de carregamento e botão "voltar ao topo".

## [0.3.0] — 2026-12-03

### Novo
- **Layout para celular** (até 640 px) em todos os temas: barra numa linha, seções em abas fixas no topo e tooltips por toque. A opção **Tema no celular** permite um tema diferente em telas pequenas.
- **Painel de Análise** numa janela de avaliação (últimos 5 anos, 10 anos ou carreira): indicadores e gráficos de produção por ano, faixa de JCR, autoria, periódicos, coautores, orientações e projetos. Clicar num gráfico filtra a lista de produção.
- Temas **Painel** (padrão), **Painel escuro** e **Moderno**, somados a Clássico, Suíço, Periódico, Noturno e Compacto.

## [0.2.0] e anteriores

### Novo
- Redesenho dos currículos de `busca-cv-lattes.cnpq.br` com a API pública do CNPq, em Shadow DOM, sem tocar nos dados.
- Referências em ABNT, APA ou Vancouver, com o nome do pesquisador destacado, DOI, JCR e citações.
- Produção filtrável por texto, período, categoria e "somente com JCR".
- "Ver original" e botão flutuante para voltar ao design.
