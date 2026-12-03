/* Beautiful Lattes — formatação de referências (ABNT, APA, Vancouver) e exportação BibTeX. */
(function () {
  "use strict";
  const LD = globalThis.LD;
  const { h, titleCase } = LD;

  const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e", "del", "della", "di", "van", "von", "der", "la", "le"]);

  function splitName(n) {
    const s = String(n || "").replace(/\s+/g, " ").trim();
    if (s.includes(",")) {
      const [sur, ...rest] = s.split(",");
      return { sur: sur.trim(), given: rest.join(" ").trim() };
    }
    const parts = s.split(" ");
    if (parts.length === 1) return { sur: s, given: "" };
    return { sur: parts.pop(), given: parts.join(" ") };
  }

  function initials(given, { dots = true, space = true } = {}) {
    const out = [];
    for (const w of given.split(/[\s.]+/).filter(Boolean)) {
      if (PARTICULAS.has(w.toLowerCase())) continue;
      const pieces = w.split("-").map((p) => p.charAt(0).toUpperCase() + (dots ? "." : ""));
      out.push(pieces.join("-"));
    }
    return out.join(dots && space ? " " : "");
  }

  function fmtAuthor(name, style) {
    const { sur, given } = splitName(name);
    if (style === "abnt") return given ? `${sur.toUpperCase()}, ${initials(given)}` : sur.toUpperCase();
    if (style === "apa") return given ? `${titleCase(sur)}, ${initials(given)}` : titleCase(sur);
    if (style === "vancouver") return given ? `${titleCase(sur)} ${initials(given, { dots: false, space: false })}` : titleCase(sur);
    return name;
  }

  function authorsNode(autores, style, { max = LD.printMode ? Infinity : 12 } = {}) {
    const wrap = h("span", { class: "ld-authors" });
    if (!autores.length) return wrap;
    const sep = style === "abnt" ? "; " : ", ";
    const fmt = autores.map((a) => ({ txt: fmtAuthor(a.nome, style), self: a.self, id: a.id }));
    const render = (list, truncated) => {
      wrap.textContent = "";
      list.forEach((a, i) => {
        if (i > 0) {
          const last = i === list.length - 1 && !truncated;
          wrap.append(style === "apa" && last ? (list.length > 2 ? ", & " : " & ") : sep);
        }
        const node = a.self ? h("strong", { class: "ld-self" }, a.txt) : h("span", null, a.txt);
        if (a.id && !a.self) {
          wrap.append(h("a", { class: "ld-author-link", href: LD.api.cvPageUrl(a.id), title: "Abrir currículo Lattes" }, node));
        } else wrap.append(node);
      });
      if (truncated) {
        wrap.append(
          sep.trim() === ";" ? "; " : ", ",
          h("button", { class: "ld-etal", type: "button", title: "Mostrar todos os autores",
            onclick: (e) => { e.stopPropagation(); render(fmt, false); } }, `et al. (+${fmt.length - list.length})`),
        );
      }
    };
    if (fmt.length > max) render(fmt.slice(0, max - 2), true);
    else render(fmt, false);
    return wrap;
  }

  const pages = (p, sep = "–") => (p.pagIni ? (p.pagFim && p.pagFim !== p.pagIni ? `${p.pagIni}${sep}${p.pagFim}` : p.pagIni) : "");
  const endDot = (s) => (s && !/[.?!]$/.test(s) ? s + "." : s);

  /**
   * Gera o nó de referência de um item de produção no estilo escolhido.
   */
  function reference(p, style = "abnt") {
    const node = h("span", { class: `ld-ref ld-ref-${style}` });
    const isArtigo = /periódicos|aceitos/i.test(p.grupo);
    const isAnais = /anais/i.test(p.grupo);
    const isCap = /Capítulos/.test(p.grupo);
    const isLivro = /^Livros/.test(p.grupo);

    const authors = authorsNode(p.autores, style);
    const dot = () => (/\.\s*$/.test(authors.textContent) ? " " : ". ");
    const title = h("span", { class: "ld-title" }, endDot(p.titulo));
    const venue = (txt) => (style === "abnt" ? h("strong", { class: "ld-venue" }, txt) : h("em", { class: "ld-venue" }, txt));

    if (style === "apa") {
      node.append(authors, " ", h("span", { class: "ld-year" }, `(${p.ano || "s.d."}).`), " ", title);
      if (isArtigo && p.periodico) {
        node.append(" ", venue(titleCase(p.periodico)));
        if (p.volume) node.append(", ", h("em", null, p.volume));
        if (p.fasciculo) node.append(`(${p.fasciculo})`);
        const pg = pages(p);
        if (pg) node.append(", ", pg);
        node.append(".");
      } else if (isAnais && (p.anais || p.evento)) {
        node.append(" In ", venue(p.anais || p.evento), ".");
      } else if (isCap && p.refCapitulo) {
        node.append(" In ", h("span", null, p.refCapitulo));
      } else if (isLivro && p.refLivro) {
        node.append(" ", h("span", null, p.refLivro));
      } else if (p.natureza) {
        node.append(" ", h("span", { class: "ld-muted" }, `[${p.natureza}].`));
      }
    } else if (style === "vancouver") {
      node.append(authors, dot(), title);
      if (isArtigo && p.periodico) {
        node.append(" ", venue(titleCase(p.periodico)), `. ${p.ano}`);
        if (p.volume) node.append(`;${p.volume}`);
        if (p.fasciculo) node.append(`(${p.fasciculo})`);
        const pg = pages(p, "-");
        if (pg) node.append(`:${pg}`);
        node.append(".");
      } else if (isAnais && (p.anais || p.evento)) {
        node.append(" In: ", venue(p.anais || p.evento), `; ${p.ano}.`);
      } else if (isCap && p.refCapitulo) {
        node.append(" In: ", h("span", null, p.refCapitulo));
      } else {
        if (isLivro && p.refLivro) node.append(" ", p.refLivro);
        node.append(` ${p.ano}.`);
      }
    } else {
      // ABNT NBR 6023 (simplificada)
      node.append(authors, dot(), title);
      if (isArtigo && p.periodico) {
        node.append(" ", venue(p.periodico));
        const det = [];
        if (p.volume) det.push(`v. ${p.volume}`);
        if (p.fasciculo) det.push(`n. ${p.fasciculo}`);
        const pg = pages(p, "-");
        if (pg) det.push(`p. ${pg}`);
        det.push(p.ano);
        node.append(", " + det.filter(Boolean).join(", ") + ".");
      } else if (isAnais && (p.anais || p.evento)) {
        node.append(" In: ", p.evento ? `${p.evento.toUpperCase()}, ${p.ano}. ` : "", venue(p.anais || p.evento), ".");
      } else if (isCap && p.refCapitulo) {
        node.append(" In: ", h("span", null, p.refCapitulo));
      } else if (isLivro && p.refLivro) {
        node.append(" ", p.refLivro);
      } else {
        if (p.natureza) node.append(" ", h("span", { class: "ld-muted" }, `(${p.natureza})`));
        node.append(` ${p.ano}.`);
      }
    }

    if (p.doi) {
      node.append(" ", h("a", { class: "ld-doi", href: `https://doi.org/${p.doi}`, target: "_blank", rel: "noopener" }, `https://doi.org/${p.doi}`));
    } else if (p.url) {
      node.append(" ", h("a", { class: "ld-doi", href: p.url, target: "_blank", rel: "noopener" }, "link"));
    }
    return node;
  }

  /* ---------------------------- Texto puro ---------------------------- */

  function referenceText(p, style) {
    return reference(p, style).textContent.replace(/\s+/g, " ").trim();
  }

  /* ------------------------------ BibTeX ------------------------------ */

  const bibEsc = (s) => String(s || "").replace(/([{}%&$#_])/g, "\\$1");

  function bibKey(p, used) {
    const first = p.autores[0] ? splitName(p.autores[0].nome).sur : "anon";
    const word = (p.titulo.match(/[A-Za-zÀ-ú]{4,}/) || ["item"])[0];
    let base = (first + (p.ano || "") + word)
      .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]/g, "").toLowerCase();
    let k = base, i = 1;
    while (used.has(k)) k = base + String.fromCharCode(96 + ++i);
    used.add(k);
    return k;
  }

  function bibtex(list) {
    const used = new Set();
    const out = [];
    for (const p of list) {
      if (p.categoria !== "bibliografica") continue;
      let type = "misc";
      if (/periódicos|aceitos/i.test(p.grupo)) type = "article";
      else if (/anais/i.test(p.grupo)) type = "inproceedings";
      else if (/Capítulos/.test(p.grupo)) type = "incollection";
      else if (/^Livros/.test(p.grupo)) type = "book";
      const f = {
        author: p.autores.map((a) => {
          const { sur, given } = splitName(a.nome);
          return given ? `${titleCase(sur)}, ${titleCase(given)}` : titleCase(sur);
        }).join(" and "),
        title: p.titulo,
        year: p.ano,
      };
      if (type === "article") Object.assign(f, { journal: p.periodico, volume: p.volume, number: p.fasciculo, pages: pages(p, "--"), issn: p.issn });
      if (type === "inproceedings") Object.assign(f, { booktitle: p.anais || p.evento });
      if (type === "incollection") Object.assign(f, { booktitle: p.refCapitulo, publisher: p.editora });
      if (type === "book") Object.assign(f, { publisher: p.editora, note: p.refLivro });
      if (type === "misc") f.howpublished = p.natureza;
      if (p.doi) f.doi = p.doi;
      else if (p.url) f.url = p.url;
      if (p.idioma) f.language = p.idioma;
      const body = Object.entries(f)
        .filter(([, v]) => v)
        .map(([k, v]) => `  ${k} = {${bibEsc(v)}}`)
        .join(",\n");
      out.push(`@${type}{${bibKey(p, used)},\n${body}\n}`);
    }
    return out.join("\n\n") + "\n";
  }

  LD.cite = { reference, referenceText, bibtex, fmtAuthor };
})();
