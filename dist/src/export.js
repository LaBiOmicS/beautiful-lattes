/* Beautiful Lattes — exportações: referências (BibTeX, RIS, CSL-JSON, CSV), dados (JSON, XML),
 * documento (LaTeX) e metadados COinS para Zotero/Mendeley.
 *
 * Tudo é gerado no navegador a partir do modelo normalizado (model.js). A versão em LaTeX
 * percorre a mesma árvore da versão para impressão (render.renderPrint), então o .tex tem as
 * mesmas seções e itens do PDF.
 */
(function () {
  "use strict";
  const LD = globalThis.LD;
  const { titleCase } = LD;

  const VERSAO = (() => { try { return chrome.runtime.getManifest().version; } catch { return ""; } })();
  const ARTIGOS = "Artigos completos publicados em periódicos";

  /* ------------------------------------------------------------------ */
  /* Auxiliares                                                           */
  /* ------------------------------------------------------------------ */

  function splitName(n) {
    const s = String(n || "").replace(/\s+/g, " ").trim();
    if (s.includes(",")) {
      const [sur, ...rest] = s.split(",");
      return { family: titleCase(sur.trim()), given: titleCase(rest.join(" ").trim()) };
    }
    const parts = s.split(" ");
    if (parts.length === 1) return { family: titleCase(s), given: "" };
    const family = parts.pop();
    return { family: titleCase(family), given: titleCase(parts.join(" ")) };
  }

  /** Tipo bibliográfico de um item de produção. */
  function tipoDe(p) {
    if (/periódicos|aceitos/i.test(p.grupo)) return "artigo";
    if (/anais/i.test(p.grupo)) return "anais";
    if (/Capítulos/.test(p.grupo)) return "capitulo";
    if (/^Livros/.test(p.grupo)) return "livro";
    if (/jornais|revistas/i.test(p.grupo)) return "jornal";
    return "outro";
  }

  const bibliografica = (list) => list.filter((p) => p.categoria === "bibliografica");
  const paginas = (p) => [p.pagIni, p.pagFim].filter(Boolean);
  const slug = (s) => String(s || "lattes").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 60);

  function download(nome, conteudo, tipo) {
    const blob = new Blob([conteudo], { type: tipo });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* ------------------------------------------------------------------ */
  /* Referências                                                          */
  /* ------------------------------------------------------------------ */

  /** RIS: lido por Zotero, Mendeley, EndNote, JabRef, Papers… */
  function ris(list) {
    const TY = { artigo: "JOUR", anais: "CPAPER", capitulo: "CHAP", livro: "BOOK", jornal: "NEWS", outro: "GEN" };
    const out = [];
    for (const p of bibliografica(list)) {
      const t = tipoDe(p);
      const L = [["TY", TY[t]]];
      for (const a of p.autores) {
        const n = splitName(a.nome);
        L.push(["AU", n.given ? `${n.family}, ${n.given}` : n.family]);
      }
      L.push(["TI", p.titulo]);
      if (p.ano) L.push(["PY", p.ano], ["DA", `${p.ano}///`]);
      if (t === "artigo") L.push(["T2", p.periodico], ["JO", p.periodico]);
      if (t === "anais") L.push(["T2", p.anais || p.evento], ["C3", p.evento]);
      if (t === "capitulo") L.push(["T2", p.refCapitulo]);
      if (t === "jornal") L.push(["T2", p.periodico]);
      if (p.volume) L.push(["VL", p.volume]);
      if (p.fasciculo) L.push(["IS", p.fasciculo]);
      const [sp, ep] = paginas(p);
      if (sp) L.push(["SP", sp]);
      if (ep) L.push(["EP", ep]);
      if (p.editora) L.push(["PB", p.editora]);
      if (p.cidade) L.push(["CY", p.cidade]);
      if (p.issn) L.push(["SN", p.issn]);
      if (p.doi) L.push(["DO", p.doi]);
      if (p.url) L.push(["UR", p.url]);
      if (p.idioma) L.push(["LA", p.idioma]);
      for (const k of p.palavrasChave || []) L.push(["KW", k]);
      if (p.jcr != null) L.push(["N1", `JCR ${p.jcr}${p.jcrAno ? ` (${p.jcrAno})` : ""}`]);
      L.push(["ER", ""]);
      out.push(L.filter(([, v], i, arr) => v || arr[i][0] === "ER").map(([k, v]) => `${k}  - ${String(v).replace(/\s+/g, " ").trim()}`).join("\r\n"));
    }
    return out.join("\r\n\r\n") + "\r\n";
  }

  /** CSL-JSON: formato do Zotero/Mendeley/Pandoc/citeproc. */
  function cslJson(list) {
    const TYPE = { artigo: "article-journal", anais: "paper-conference", capitulo: "chapter", livro: "book", jornal: "article-newspaper", outro: "document" };
    const used = new Set();
    return JSON.stringify(bibliografica(list).map((p) => {
      const t = tipoDe(p);
      let id = slug(`${p.autores[0]?.nome?.split(/[ ,]/)[0] || "item"}-${p.ano}-${(p.titulo.match(/[A-Za-zÀ-ú]{4,}/) || ["x"])[0]}`);
      while (used.has(id)) id += "-b";
      used.add(id);
      const it = {
        id, type: TYPE[t], title: p.titulo,
        author: p.autores.map((a) => { const n = splitName(a.nome); return n.given ? { family: n.family, given: n.given } : { literal: n.family }; }),
      };
      if (p.ano) it.issued = { "date-parts": [[parseInt(p.ano, 10)]] };
      const container = t === "artigo" || t === "jornal" ? p.periodico : t === "anais" ? p.anais || p.evento : t === "capitulo" ? p.refCapitulo : "";
      if (container) it["container-title"] = container;
      if (t === "anais" && p.evento) it["event-title"] = p.evento;
      if (p.volume) it.volume = p.volume;
      if (p.fasciculo) it.issue = p.fasciculo;
      const pg = paginas(p);
      if (pg.length) it.page = pg.join("-");
      if (p.editora) it.publisher = p.editora;
      if (p.cidade) it["publisher-place"] = p.cidade;
      if (p.issn) it[t === "livro" || t === "capitulo" ? "ISBN" : "ISSN"] = p.issn;
      if (p.doi) it.DOI = p.doi;
      if (p.url) it.URL = p.url;
      if (p.idioma) it.language = p.idioma;
      if (p.palavrasChave?.length) it.keyword = p.palavrasChave.join(", ");
      return it;
    }), null, 2);
  }

  /** CSV para planilhas (separador ";" e BOM, para o Excel em português abrir certo). */
  function csv(list) {
    const cols = ["Ano", "Tipo", "Título", "Autores", "Veículo", "Volume", "Número", "Páginas", "DOI", "ISSN/ISBN", "JCR", "Citações WoS", "Citações Scopus", "URL"];
    const esc = (v) => {
      const s = String(v ?? "");
      return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = list.map((p) => [
      p.ano, p.grupo, p.titulo, p.autores.map((a) => a.nome).join("; "),
      p.periodico || p.anais || p.evento || p.editora, p.volume, p.fasciculo, paginas(p).join("-"),
      p.doi, p.issn, p.jcr ?? "", p.citacoes?.[1]?.n ?? "", p.citacoes?.[3]?.n ?? "", p.url,
    ].map(esc).join(";"));
    return "\uFEFF" + [cols.join(";"), ...rows].join("\r\n") + "\r\n";
  }

  /* ------------------------------------------------------------------ */
  /* COinS (Zotero Connector, Mendeley Web Importer e afins)              */
  /* ------------------------------------------------------------------ */

  /**
   * Um <span class="Z3988"> por item bibliográfico. Os conectores de gerenciadores de
   * referência procuram esses spans no documento e oferecem salvar os itens. Ficam no host
   * da extensão (light DOM, sem slot): estão no documento, mas não aparecem na tela.
   */
  function coins(list) {
    const FMT = { artigo: ["journal", "article"], anais: ["book", "proceeding"], capitulo: ["book", "bookitem"], livro: ["book", "book"] };
    const frag = document.createDocumentFragment();
    for (const p of bibliografica(list)) {
      const t = tipoDe(p);
      const [fmt, genre] = FMT[t] || ["book", "document"];
      const kv = [["ctx_ver", "Z39.88-2004"], ["rft_val_fmt", `info:ofi/fmt:kev:mtx:${fmt}`], ["rft.genre", genre]];
      if (t === "artigo") kv.push(["rft.atitle", p.titulo], ["rft.jtitle", p.periodico]);
      else if (t === "capitulo" || t === "anais") kv.push(["rft.atitle", p.titulo], ["rft.btitle", p.anais || p.evento || p.refCapitulo]);
      else kv.push(["rft.btitle", p.titulo], ["rft.title", p.titulo]);
      if (p.ano) kv.push(["rft.date", p.ano]);
      if (p.volume) kv.push(["rft.volume", p.volume]);
      if (p.fasciculo) kv.push(["rft.issue", p.fasciculo]);
      const [sp, ep] = paginas(p);
      if (sp) kv.push(["rft.spage", sp]);
      if (ep) kv.push(["rft.epage", ep]);
      if (p.issn) kv.push([t === "artigo" ? "rft.issn" : "rft.isbn", p.issn]);
      if (p.editora) kv.push(["rft.pub", p.editora]);
      if (p.idioma) kv.push(["rft.language", p.idioma]);
      for (const a of p.autores) {
        const n = splitName(a.nome);
        kv.push(["rft.au", n.given ? `${n.family}, ${n.given}` : n.family]);
      }
      if (p.doi) kv.push(["rft_id", `info:doi/${p.doi}`]);
      if (p.url) kv.push(["rft_id", p.url]);
      const span = document.createElement("span");
      span.className = "Z3988";
      span.title = kv.filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
      frag.append(span);
    }
    return frag;
  }

  /* ------------------------------------------------------------------ */
  /* Dados: JSON e XML                                                    */
  /* ------------------------------------------------------------------ */

  function pacote(m) {
    const limpo = JSON.parse(JSON.stringify(m, (k, v) => (k === "_s" ? undefined : v)));
    return {
      gerador: `Beautiful Lattes ${VERSAO}`.trim(),
      geradoEm: new Date().toISOString(),
      fonte: "API pública da Plataforma Lattes (CNPq)",
      url: LD.api.lattesUrl(m.id),
      curriculo: limpo,
    };
  }

  const json = (m) => JSON.stringify(pacote(m), null, 2) + "\n";

  /** XML a partir do mesmo pacote do JSON: objeto → elementos; lista → itens repetidos. */
  function xml(m) {
    const doc = document.implementation.createDocument(null, "curriculo-lattes", null);
    const nomeTag = (k) => {
      const t = String(k).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_.-]/g, "-");
      return /^[A-Za-z_]/.test(t) ? t : "_" + t;
    };
    const add = (pai, chave, valor) => {
      if (valor == null || valor === "") return;
      const el = doc.createElement(nomeTag(chave));
      if (Array.isArray(valor)) {
        el.setAttribute("total", String(valor.length));
        for (const v of valor) add(el, "item", v);
      } else if (typeof valor === "object") {
        for (const [k, v] of Object.entries(valor)) add(el, k, v);
      } else el.textContent = String(valor);
      pai.append(el);
    };
    const pk = pacote(m);
    const raiz = doc.documentElement;
    raiz.setAttribute("id", m.id);
    raiz.setAttribute("gerador", pk.gerador);
    raiz.setAttribute("gerado-em", pk.geradoEm);
    raiz.setAttribute("fonte", pk.fonte);
    for (const [k, v] of Object.entries(pk.curriculo)) add(raiz, k, v);
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(doc).replace(/></g, ">\n<") + "\n";
  }

  /* ------------------------------------------------------------------ */
  /* LaTeX                                                                */
  /* ------------------------------------------------------------------ */

  const texEsc = (s) => String(s)
    .replace(/\\/g, "\u0000")
    .replace(/([{}#$%&_])/g, "\\$1")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}")
    .replace(/\u0000/g, "\\textbackslash{}")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b-\u200d\u00ad\ufeff]/g, "")
    .replace(/\s+/g, " ");
  const texUrl = (u) => String(u).replace(/([#%&_{}~^\\$])/g, "\\$1");

  /** Converte o conteúdo inline de um nó em LaTeX (negrito, itálico, links). */
  function inline(node) {
    let out = "";
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { out += texEsc(c.nodeValue); continue; }
      if (c.nodeType !== 1) continue;
      const tag = c.tagName.toLowerCase();
      if (tag === "br") { out += "\\newline "; continue; }
      const dentro = inline(c);
      if (!dentro.trim() && tag !== "a") continue;
      if (tag === "strong" || tag === "b") out += `\\textbf{${dentro}}`;
      else if (tag === "em" || tag === "i" || c.classList.contains("ld-title-italic")) out += `\\textit{${dentro}}`;
      else if (tag === "code") out += `\\texttt{${dentro}}`;
      else if (tag === "a") {
        const href = c.getAttribute("href") || "";
        const txt = c.textContent.trim();
        if (/^https?:/.test(href) && (txt === href || /^https?:|doi\.org/.test(txt))) out += `\\url{${texUrl(href)}}`;
        else if (/^https?:/.test(href) && !/busca-cv-lattes\.cnpq\.br\/curriculo/.test(href)) out += `\\href{${texUrl(href)}}{${dentro}}`;
        else out += dentro;
      } else if (c.classList.contains("ld-tag")) out += ` {\\footnotesize[${dentro.trim()}]}`;
      else if (/^(div|p|li|ul|ol)$/.test(tag)) out += " " + dentro + " ";
      else out += dentro;
    }
    return out;
  }

  const ehBloco = (el) => el.nodeType === 1 && /^(div|p|ul|ol|li|section|article|details|summary|h[1-6]|table|header|footer|aside)$/i.test(el.tagName);
  // Onde fica a data de um item: coluna do ano, período da linha do tempo ou, nas atividades,
  // no começo da primeira linha.
  const ROTULO = ":scope > .ld-year-col, :scope > .ld-when, :scope > .ld-tl-when, :scope > div:first-child > .ld-when";

  /** Converte um elemento de bloco (e seus filhos) em linhas LaTeX. */
  function bloco(el, out) {
    const tag = el.tagName.toLowerCase();
    const cls = el.classList;
    if (cls.contains("ld-count") || cls.contains("ld-sep")) return;
    if (tag === "h2") { out.push(`\n\\section*{${texEsc(el.querySelector("span")?.textContent || el.textContent)}}`); return; }
    if (tag === "h3" || cls.contains("ld-cat")) { out.push(`\n\\subsection*{${texEsc(el.firstChild?.textContent || el.textContent)}}`); return; }
    if (tag === "summary" || tag === "h4") { out.push(`\n\\subsubsection*{${texEsc(el.firstChild?.textContent || el.textContent)}}`); return; }
    if (tag === "ul" || tag === "ol") {
      const itens = [...el.children].filter((li) => li.tagName === "LI");
      if (!itens.length) return;
      out.push("\\begin{cvlist}");
      for (const li of itens) {
        // Rótulo (ano/período) vai para a margem; o resto do item, para o corpo.
        const c = li.cloneNode(true);
        const lab = c.querySelector(ROTULO);
        const ano = lab ? lab.textContent.replace(/\s+/g, " ").trim() : "";
        lab?.remove();
        const corpo = [];
        let linha = "";
        for (const n of c.childNodes) {
          if (n.nodeType === 1 && (n.tagName === "UL" || n.tagName === "OL")) {
            if (linha.trim()) corpo.push(linha.trim()); linha = "";
            const sub = []; bloco(n, sub); corpo.push(sub.join("\n"));
          } else if (n.nodeType === 1 && ehBloco(n)) {
            if (linha.trim()) corpo.push(linha.trim()); linha = "";
            const t = blocoInline(n);
            if (t) corpo.push(t);
          } else if (n.nodeType === 1) linha += inline({ childNodes: [n] });
          else if (n.nodeType === 3) linha += texEsc(n.nodeValue);
        }
        if (linha.trim()) corpo.push(linha.trim());
        out.push(`\\item[\\cvlabel{${texEsc(ano)}}] ${corpo.filter((x) => x.trim()).join("\\par\n")}`);
      }
      out.push("\\end{cvlist}");
      return;
    }
    if (tag === "p") { const t = inline(el).trim(); if (t) out.push(t + "\n"); return; }
    if (tag === "table") return;

    const filhos = [...el.childNodes];
    if (!filhos.some((n) => n.nodeType === 1 && ehBloco(n))) {
      const t = inline(el).trim();
      if (t) out.push(t + "\n");
      return;
    }
    for (const n of filhos) {
      if (n.nodeType === 1 && ehBloco(n)) bloco(n, out);
      else if (n.nodeType === 1) { const t = inline({ childNodes: [n] }).trim(); if (t) out.push(t); }
      else if (n.nodeType === 3 && n.nodeValue.trim()) out.push(texEsc(n.nodeValue.trim()));
    }
  }

  /** Bloco achatado numa linha (dentro de um item). */
  function blocoInline(el) {
    if (el.nodeType !== 1) return "";
    if (el.tagName === "UL" || el.tagName === "OL") { const o = []; bloco(el, o); return o.join("\n"); }
    return inline(el).replace(/\s+/g, " ").trim();
  }

  function latex(m, settings) {
    const doc = LD.render.renderPrint(m, settings);
    const e = m.endereco;
    const afiliacao = e ? [e.orgao, e.unidade !== e.orgao ? e.unidade : "", e.instituicao].filter(Boolean).join(", ") : "";
    const local = e ? [e.cidade, e.uf, e.pais].filter(Boolean).join(" -- ") : "";
    const linhas = [];
    for (const sec of doc.querySelectorAll(":scope > section")) bloco(sec, linhas);
    const metricas = m.metricas.filter((x) => x.citacoes != null || x.h != null);
    const tabela = metricas.length ? [
      "\\begin{flushright}\\footnotesize",
      "\\begin{tabular}{lrr}",
      "\\textbf{Base} & \\textbf{Citações} & \\textbf{h} \\\\ \\hline",
      ...metricas.map((x) => `${texEsc(x.base)} & ${x.citacoes ?? "--"} & ${x.h ?? "--"} \\\\`),
      "\\end{tabular}",
      "\\end{flushright}",
    ].join("\n") : "";

    return `% Currículo Lattes de ${m.nome}
% Gerado pelo Beautiful Lattes ${VERSAO} em ${new Date().toLocaleDateString("pt-BR")}, a partir da API pública do CNPq.
% Compile com pdflatex, lualatex ou xelatex (duas vezes, para o total de páginas no rodapé).
% Com caracteres pouco comuns (outros alfabetos, emojis), prefira lualatex.
\\documentclass[10pt,a4paper]{article}
\\usepackage{iftex}
\\ifPDFTeX
  \\usepackage[T1]{fontenc}
  \\usepackage[utf8]{inputenc}
  \\usepackage{lmodern}
  % Grego e símbolos comuns em títulos científicos (lualatex/xelatex já os aceitam).
  \\DeclareUnicodeCharacter{03B1}{\\ensuremath{\\alpha}}
  \\DeclareUnicodeCharacter{03B2}{\\ensuremath{\\beta}}
  \\DeclareUnicodeCharacter{03B3}{\\ensuremath{\\gamma}}
  \\DeclareUnicodeCharacter{03B4}{\\ensuremath{\\delta}}
  \\DeclareUnicodeCharacter{03B5}{\\ensuremath{\\epsilon}}
  \\DeclareUnicodeCharacter{03BA}{\\ensuremath{\\kappa}}
  \\DeclareUnicodeCharacter{03BB}{\\ensuremath{\\lambda}}
  \\DeclareUnicodeCharacter{03BC}{\\ensuremath{\\mu}}
  \\DeclareUnicodeCharacter{03C0}{\\ensuremath{\\pi}}
  \\DeclareUnicodeCharacter{03C3}{\\ensuremath{\\sigma}}
  \\DeclareUnicodeCharacter{03C4}{\\ensuremath{\\tau}}
  \\DeclareUnicodeCharacter{03C6}{\\ensuremath{\\phi}}
  \\DeclareUnicodeCharacter{03C7}{\\ensuremath{\\chi}}
  \\DeclareUnicodeCharacter{03C9}{\\ensuremath{\\omega}}
  \\DeclareUnicodeCharacter{0394}{\\ensuremath{\\Delta}}
  \\DeclareUnicodeCharacter{03A9}{\\ensuremath{\\Omega}}
  \\DeclareUnicodeCharacter{2264}{\\ensuremath{\\leq}}
  \\DeclareUnicodeCharacter{2265}{\\ensuremath{\\geq}}
  \\DeclareUnicodeCharacter{2192}{\\ensuremath{\\rightarrow}}
  \\DeclareUnicodeCharacter{221E}{\\ensuremath{\\infty}}
  \\DeclareUnicodeCharacter{2248}{\\ensuremath{\\approx}}
  \\DeclareUnicodeCharacter{2212}{\\ensuremath{-}}
  \\DeclareUnicodeCharacter{203A}{\\guilsinglright}
  \\DeclareUnicodeCharacter{2039}{\\guilsinglleft}
\\fi
% Pacotes opcionais: entram só se instalados (distribuições mínimas também compilam).
\\IfFileExists{portuges.ldf}{\\usepackage[brazilian]{babel}}{}
\\usepackage[a4paper,margin=2.2cm]{geometry}
\\usepackage[dvipsnames]{xcolor}
\\IfFileExists{microtype.sty}{\\usepackage{microtype}}{}
\\usepackage{titlesec}
\\usepackage{fancyhdr}
\\usepackage{lastpage}
\\usepackage[hidelinks]{hyperref}
\\IfFileExists{xurl.sty}{\\usepackage{xurl}}{}

\\definecolor{acento}{HTML}{1F3A5F}
\\titleformat{\\section}{\\large\\bfseries\\color{acento}}{}{0pt}{}[\\vspace{-0.6ex}{\\color{acento!40}\\rule{\\linewidth}{0.6pt}}]
\\titlespacing*{\\section}{0pt}{2.2ex}{1.2ex}
\\titleformat{\\subsection}{\\normalsize\\bfseries}{}{0pt}{}
\\titlespacing*{\\subsection}{0pt}{1.6ex}{0.6ex}
\\titleformat{\\subsubsection}{\\small\\bfseries\\itshape}{}{0pt}{}
\\titlespacing*{\\subsubsection}{0pt}{1.2ex}{0.4ex}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0.4ex}

% Lista com o ano na margem esquerda.
\\newcommand{\\cvlabel}[1]{\\parbox[t]{\\labelwidth}{\\raggedright\\leavevmode\\small\\color{gray}#1}}
\\newenvironment{cvlist}{\\begin{list}{}{%
  \\setlength{\\labelwidth}{6.4em}\\setlength{\\labelsep}{0.8em}%
  \\setlength{\\leftmargin}{7.2em}\\setlength{\\itemsep}{3pt}%
  \\setlength{\\parsep}{1pt}\\setlength{\\topsep}{2pt}}}{\\end{list}}

\\pagestyle{fancy}
\\fancyhf{}
\\renewcommand{\\headrulewidth}{0pt}
\\fancyfoot[L]{\\footnotesize\\color{gray}${texEsc(m.nome)} -- Currículo Lattes}
\\fancyfoot[R]{\\footnotesize\\color{gray}\\thepage\\ / \\pageref{LastPage}}

\\hypersetup{pdftitle={Currículo Lattes -- ${texEsc(m.nome)}}, pdfauthor={${texEsc(m.nome)}}}

\\begin{document}

\\begin{minipage}[t]{0.62\\linewidth}
{\\LARGE\\bfseries ${texEsc(m.nome)}}\\par\\vspace{0.6ex}
${afiliacao ? texEsc(afiliacao) + "\\par" : ""}
${local ? `{\\small\\color{gray}${texEsc(local)}}\\par` : ""}
\\vspace{0.6ex}{\\small Lattes: \\url{${texUrl(LD.api.lattesUrl(m.id))}}${m.orcid ? ` \\quad ORCID: \\url{${texUrl(m.orcid)}}` : ""}}\\par
${m.atualizacao ? `{\\small\\color{gray}Atualizado em ${texEsc(m.atualizacao)}}` : ""}
\\end{minipage}\\hfill
\\begin{minipage}[t]{0.34\\linewidth}
${tabela}
\\end{minipage}

${linhas.join("\n").replace(/\n{3,}/g, "\n\n")}

\\vfill
{\\footnotesize\\color{gray} Gerado pelo Beautiful Lattes a partir dos dados públicos da Plataforma Lattes (CNPq) em ${new Date().toLocaleDateString("pt-BR")}.}
\\end{document}
`;
  }

  /* ------------------------------------------------------------------ */
  /* Ações                                                                */
  /* ------------------------------------------------------------------ */

  const FORMATOS = {
    bibtex: { ext: "bib", tipo: "application/x-bibtex;charset=utf-8", gerar: (l) => LD.cite.bibtex(l) },
    ris: { ext: "ris", tipo: "application/x-research-info-systems;charset=utf-8", gerar: ris },
    csl: { ext: "json", tipo: "application/vnd.citationstyles.csl+json;charset=utf-8", gerar: cslJson, sufixo: "-csl" },
    csv: { ext: "csv", tipo: "text/csv;charset=utf-8", gerar: csv },
  };

  /** Exporta referências. escopo: "todos" | "filtrados" (pelos filtros da seção Produção). */
  function exportarReferencias(m, formato, escopo, state) {
    const f = FORMATOS[formato];
    const base = escopo === "filtrados" ? LD.render.filtrarProducao(m.producao, state) : m.producao;
    const lista = formato === "csv" ? base : bibliografica(base);
    if (!lista.length) return 0;
    download(`lattes-${slug(m.nome)}${escopo === "filtrados" ? "-filtrado" : ""}${f.sufixo || ""}.${f.ext}`, f.gerar(lista), f.tipo);
    return lista.length;
  }

  function exportarDados(m, formato, settings) {
    const nome = `lattes-${slug(m.nome)}`;
    if (formato === "json") download(`${nome}.json`, json(m), "application/json;charset=utf-8");
    else if (formato === "xml") download(`${nome}.xml`, xml(m), "application/xml;charset=utf-8");
    else if (formato === "latex") download(`${nome}.tex`, latex(m, settings), "application/x-tex;charset=utf-8");
  }

  LD.exportar = { ris, cslJson, csv, json, xml, latex, coins, exportarReferencias, exportarDados, bibliografica };
})();
