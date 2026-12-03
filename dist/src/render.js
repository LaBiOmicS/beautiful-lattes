/* Beautiful Lattes — monta a interface do currículo a partir do modelo normalizado. */
(function () {
  "use strict";
  const LD = globalThis.LD;
  const { h, groupBy, normalizeSearch } = LD;

  /* ------------------------------------------------------------------ */
  /* Componentes genéricos                                                */
  /* ------------------------------------------------------------------ */

  function section(id, titulo, count, ...body) {
    const flat = body.flat().filter(Boolean);
    if (!flat.length) return null;
    return h("section", { class: "ld-section", id: "ld-" + id, dataset: { sec: id } },
      h("h2", { class: "ld-h2" }, h("span", null, titulo), count != null ? h("span", { class: "ld-count" }, String(count)) : null),
      flat);
  }

  function subhead(txt, count) {
    return h("h3", { class: "ld-h3" }, h("span", null, txt), count != null ? h("span", { class: "ld-count" }, String(count)) : null);
  }

  /** Lista com "mostrar mais". */
  function limited(items, renderItem, { n = 8, tag = "ul", cls = "ld-list", reversedNumbers = false } = {}) {
    const list = h(tag, { class: cls });
    if (tag === "ol" && reversedNumbers) {
      list.setAttribute("reversed", "");
    }
    const fill = (k) => {
      list.textContent = "";
      items.slice(0, k).forEach((it, i) => list.append(renderItem(it, i)));
    };
    // Na versão para impressão/exportação, a lista sai completa e sem botão.
    if (LD.printMode) { fill(items.length); return list; }
    fill(Math.min(n, items.length));
    if (items.length <= n) return list;
    let open = false;
    const btn = h("button", { class: "ld-more", type: "button" });
    const label = () => (btn.textContent = open ? "Mostrar menos" : `Mostrar todos (${items.length})`);
    btn.addEventListener("click", () => {
      open = !open;
      fill(open ? items.length : n);
      label();
    });
    label();
    return h("div", { class: "ld-limited" }, list, btn);
  }

  const tag = (txt, cls = "") => (txt ? h("span", { class: "ld-tag " + cls }, txt) : null);
  const meta = (...parts) => {
    const ps = parts.flat().filter((p) => p != null && p !== "");
    if (!ps.length) return null;
    const el = h("div", { class: "ld-meta" });
    ps.forEach((p, i) => {
      if (i) el.append(h("span", { class: "ld-sep", "aria-hidden": "true" }, " · "));
      el.append(p);
    });
    return el;
  };
  const year = (y) => h("span", { class: "ld-year-col" }, y || "—");
  const ext = (href, txt, cls = "") => (LD.safeUrl(href) ? h("a", { href, target: "_blank", rel: "noopener", class: cls }, txt) : null);
  const personLink = (nome, id) => (id ? h("a", { href: LD.api.cvPageUrl(id), class: "ld-person" }, nome) : h("span", { class: "ld-person" }, nome));

  function paragraphs(text) {
    const parts = String(text || "")
      .split(/\s*(?:\n+|(?<=[.!?])\s{2,})\s*/)
      .filter(Boolean);
    return parts.map((p) => h("p", null, p));
  }

  /* ------------------------------------------------------------------ */
  /* Cabeçalho / barra lateral                                            */
  /* ------------------------------------------------------------------ */

  /**
   * Mantém o nome do pesquisador numa linha: reduz a fonte até caber, sem passar de um
   * mínimo legível. Se nem no mínimo couber (nomes muito longos ou telas estreitas), deixa
   * quebrar em linhas equilibradas, sem palavra sozinha na última linha.
   * Recalcula quando a largura muda e depois que as fontes da web carregam.
   */
  function fitName(el) {
    let lastW = -1;
    const fit = (force) => {
      if (!el.isConnected) { ro.disconnect(); mo.disconnect(); return; }
      const w = el.clientWidth;
      if (!w || (w === lastW && !force)) return;
      lastW = w;
      el.style.fontSize = "";
      el.classList.remove("is-wrapped");
      el.classList.add("is-oneline");
      const base = parseFloat(getComputedStyle(el).fontSize);
      const need = el.scrollWidth, avail = el.clientWidth;
      if (need <= avail + 1) return;
      const min = Math.max(18, base * 0.6);
      const size = Math.floor(((base * avail) / need) * 0.985 * 10) / 10;
      if (size >= min) el.style.fontSize = size + "px";
      else {
        el.classList.remove("is-oneline");
        el.classList.add("is-wrapped");
        el.style.fontSize = Math.max(min, base * 0.8) + "px";
      }
    };
    const ro = new ResizeObserver(() => fit(false));
    // Trocar de tema muda só o atributo data-theme (sem re-renderizar): reajusta também.
    const mo = new MutationObserver(() => requestAnimationFrame(() => fit(true)));
    requestAnimationFrame(() => {
      if (!el.isConnected) return;
      ro.observe(el);
      const app = el.closest(".ld-app");
      if (app) mo.observe(app, { attributes: true, attributeFilter: ["data-theme"] });
      mo.observe(el, { characterData: true, childList: true, subtree: true });
      document.fonts?.ready.then(() => fit(true));
    });
    // Cada tema usa outra fonte, que pode terminar de carregar depois do ajuste.
    const onFonts = () => { if (!el.isConnected) document.fonts.removeEventListener("loadingdone", onFonts); else fit(true); };
    document.fonts?.addEventListener("loadingdone", onFonts);
    return el;
  }

  function profileCard(m) {
    const e = m.endereco;
    const afiliacao = e ? [e.orgao, e.instituicao].filter(Boolean).join(", ") : "";
    const local = e ? [e.cidade, e.uf, e.pais !== "Brasil" ? e.pais : ""].filter(Boolean).join(" – ") : "";
    // Foto: aparece suavemente ao carregar; sem foto, um monograma com as iniciais.
    const foto = h("img", { class: "ld-photo", src: LD.api.fotoUrl(m.id), alt: `Foto de ${m.nome || "pesquisador"}`, decoding: "async" });
    const iniciais = (m.nome || "").split(/\s+/).filter((p) => p.length > 2 || /^[A-ZÀ-Ý]/.test(p))
      .filter((p) => !/^(da|de|do|das|dos|e)$/i.test(p));
    const monograma = () => h("span", { class: "ld-photo ld-photo-initials", "aria-hidden": "true" },
      ((iniciais[0] || "")[0] || "") + ((iniciais.length > 1 ? iniciais[iniciais.length - 1] : "")[0] || ""));
    foto.addEventListener("load", () => foto.classList.add("is-loaded"));
    foto.addEventListener("error", () => foto.replaceWith(monograma()));
    if (foto.complete && foto.naturalWidth) foto.classList.add("is-loaded");

    const links = h("div", { class: "ld-links" },
      ext(LD.api.lattesUrl(m.id), "Lattes", "ld-chip"),
      m.orcid ? ext(m.orcid, "ORCID", "ld-chip ld-chip-orcid") : null,
      m.metricas.filter((x) => x.url).map((x) => ext(x.url, x.base, "ld-chip")),
      e?.homepage ? ext(/^https?:/.test(e.homepage) ? e.homepage : "https://" + e.homepage, "Página institucional", "ld-chip") : null,
    );

    return h("div", { class: "ld-profile" },
      h("div", { class: "ld-photo-wrap" }, foto),
      h("div", { class: "ld-profile-text" },
        fitName(h("h1", { class: "ld-name", title: m.nome }, m.nome, m.falecimento ? h("span", { class: "ld-memoriam" }, " (in memoriam)") : null)),
        afiliacao ? h("div", { class: "ld-affil" }, afiliacao) : null,
        local ? h("div", { class: "ld-local" }, local) : null,
        h("div", { class: "ld-ids" },
          h("span", null, "ID Lattes ", h("code", null, m.id)),
          m.atualizacao ? h("span", null, "Atualizado em ", m.atualizacao) : null),
        links),
    );
  }

  function metricsTable(m) {
    if (!m.metricas.length) return null;
    return h("div", { class: "ld-metrics" },
      h("table", null,
        h("thead", null, h("tr", null, h("th", null, "Base"), h("th", null, "Citações"), h("th", { title: "Índice h" }, "h"), h("th", null, "Trab."))),
        h("tbody", null, m.metricas.map((x) =>
          h("tr", null,
            h("td", null, x.url ? ext(x.url, x.base) : x.base),
            h("td", { class: "ld-num" }, x.citacoes ?? "—"),
            h("td", { class: "ld-num" }, x.h ?? "—"),
            h("td", { class: "ld-num" }, x.trabalhos ?? "—"))))),
      h("div", { class: "ld-fine" }, "Fonte: indicadores informados no Lattes", m.metricas[0]?.data ? ` (${new Date(m.metricas[0].data).toLocaleDateString("pt-BR")})` : "", "."),
    );
  }

  /* ------------------------------------------------------------------ */
  /* Seções                                                               */
  /* ------------------------------------------------------------------ */

  function resumoSection(m, settings, onSettings) {
    const hasEn = !!m.resumo.en;
    const lang = settings.lang === "en" && hasEn ? "en" : "pt";
    const txt = m.resumo[lang] || m.resumo.pt || m.resumo.en;
    if (!txt) return null;
    const toggle = hasEn
      ? h("div", { class: "ld-seg", role: "group", "aria-label": "Idioma do resumo" },
        ["pt", "en"].map((l) => h("button", { type: "button", class: l === lang ? "is-on" : "", onclick: () => onSettings({ lang: l }) }, l.toUpperCase())))
      : null;
    return section("resumo", lang === "en" ? "Summary" : "Resumo", null,
      toggle, h("div", { class: "ld-prose" }, paragraphs(txt)));
  }

  function formacaoSection(m) {
    if (!m.formacao.length) return null;
    return section("formacao", "Formação acadêmica", null,
      h("ol", { class: "ld-timeline" }, m.formacao.map((f) =>
        h("li", { class: "ld-tl-item" },
          h("div", { class: "ld-tl-when" }, LD.period(f.ini, "", f.fim, "", f.status === "EM_ANDAMENTO" ? "em andamento" : "")),
          h("div", { class: "ld-tl-body" },
            h("div", { class: "ld-tl-title" }, h("strong", null, f.label), f.curso ? ` em ${f.curso}` : ""),
            h("div", { class: "ld-tl-inst" }, f.instituicao),
            f.titulo ? h("div", { class: "ld-tl-desc" }, h("em", null, f.titulo)) : null,
            meta(
              f.orientador ? h("span", null, "Orientação: ", personLink(f.orientador, f.idOrientador)) : null,
              f.coorientador ? `Coorientação: ${f.coorientador}` : null,
              f.agencia ? `Bolsa: ${f.agencia}` : null,
              f.status === "INCOMPLETO" ? "Incompleto" : null,
            ),
            f.palavras.length ? h("div", { class: "ld-kw" }, f.palavras.map((p) => tag(p))) : null,
          )))));
  }

  function atuacaoSection(m) {
    if (!m.atuacoes.length) return null;
    const card = (a) => {
      const atividades = a.atividades;
      return h("article", { class: "ld-job" + (a.atual ? " is-current" : "") },
        h("header", { class: "ld-job-head" },
          h("h3", { class: "ld-job-inst" }, a.instituicao),
          a.atual ? tag("atual", "ld-tag-accent") : null),
        a.vinculos.length
          ? h("ul", { class: "ld-job-vinc" }, a.vinculos.map((v) =>
            h("li", null,
              h("span", { class: "ld-when" }, v.periodo),
              h("span", null,
                [v.cargo, v.tipo && v.tipo !== v.cargo ? v.tipo : ""].filter(Boolean).join(" · ") || "Vínculo",
                v.carga ? h("span", { class: "ld-muted" }, ` · ${v.carga} h/sem${v.dedicacaoExclusiva ? " (DE)" : ""}`) : null))))
          : null,
        atividades.length
          ? h("details", { class: "ld-details" },
            h("summary", null, `Atividades (${atividades.length})`),
            h("ul", { class: "ld-acts" }, atividades.map((at) =>
              h("li", null,
                h("div", null, h("span", { class: "ld-when" }, at.periodo), " ", h("strong", null, at.tipo), at.titulo ? ` — ${at.titulo}` : ""),
                at.texto ? h("div", { class: "ld-muted ld-small" }, at.texto) : null,
                at.itens?.length ? h("div", { class: "ld-small" }, at.rotuloItens ? `${at.rotuloItens}: ` : "", at.itens.join("; ")) : null))))
          : null);
    };
    const atuais = m.atuacoes.filter((a) => a.atual);
    const anteriores = m.atuacoes.filter((a) => !a.atual);
    return section("atuacao", "Atuação profissional", m.atuacoes.length,
      atuais.map(card),
      anteriores.length
        ? h("details", { class: "ld-details ld-details-block" }, h("summary", null, `Vínculos anteriores (${anteriores.length})`), anteriores.map(card))
        : null);
  }

  function linhasSection(m) {
    if (!m.linhas.length) return null;
    return section("linhas", "Linhas de pesquisa", m.linhas.length,
      h("ul", { class: "ld-list ld-list-plain ld-linhas" }, m.linhas.map((l) =>
        h("li", null, h("strong", null, l.titulo), l.objetivos ? h("div", { class: "ld-muted ld-small" }, l.objetivos) : null))));
  }

  function projetoItem(p) {
    const eq = p.integrantes || [];
    return h("li", { class: "ld-item" },
      year(p.ini),
      h("div", { class: "ld-item-body" },
        h("div", { class: "ld-item-title" }, p.nome, " ", p.coordenador ? tag("coordenador", "ld-tag-accent") : null),
        meta(p.periodo, p.natureza, p.situacao, p.instituicao, p.financiadores?.length ? `Financiamento: ${p.financiadores.join(", ")}` : null),
        p.descricao || eq.length
          ? h("details", { class: "ld-details ld-details-inline" }, h("summary", null, "Detalhes"),
            p.descricao ? h("p", { class: "ld-small" }, p.descricao) : null,
            eq.length ? h("p", { class: "ld-small ld-muted" }, "Equipe: ", eq.map((i) => i.nome + (i.responsavel ? " (coord.)" : "")).join("; ")) : null)
          : null));
  }

  function projetosSection(m) {
    if (!m.projetos.length) return null;
    const andamento = m.projetos.filter((p) => p.emAndamento);
    const outros = m.projetos.filter((p) => !p.emAndamento);
    return section("projetos", "Projetos", m.projetos.length,
      andamento.length ? [subhead("Em andamento", andamento.length), h("ul", { class: "ld-list" }, andamento.map(projetoItem))] : null,
      outros.length ? [subhead("Concluídos e outros", outros.length), limited(outros, projetoItem, { n: 5 })] : null);
  }

  /* ------------------------- Produção (com filtros) ------------------------- */

  /** Desenha as etiquetas publicadas pela Lattes Metrics (dados, ver content.js) no item. */
  function preencherEtiquetasLM(box, lista) {
    box.replaceChildren(...(lista || []).filter((e) => e && e.texto).map((e) => {
      // Autoria: "(3 autores, Último)", com a posição na cor que a Lattes Metrics usa.
      const conteudo = e.autoria
        ? ["(", String(e.texto), e.posicao ? [", ", h("b", { style: { color: e.corPosicao || "" } }, String(e.posicao))] : null, ")"]
        : String(e.texto);
      return h("span", {
        class: "ld-lm-tag" + (e.fundo ? "" : " is-texto") + (e.autoria ? " is-autoria" : "") + (/^lm-metrica-[a-z]+$/.test(e.classe || "") ? " " + e.classe : ""),
        title: e.dica || null,
        style: { background: e.fundo || "", color: e.cor || "", fontWeight: e.peso || "" },
      }, conteudo);
    }));
  }

  function producaoItem(p, settings) {
    const badges = [];
    // Etiquetas da Lattes Metrics (quando instalada): vêm primeiro e trazem o próprio JCR,
    // colorido pela faixa; o nosso "JCR" some quando elas existem (ver base.css).
    const lm = p.seq != null ? h("span", { class: "ld-lm-tags lattes-metrics-annotation", dataset: { seq: String(p.seq) } }) : null;
    if (lm) { preencherEtiquetasLM(lm, LD.lmEtiquetas?.(p.seq)); badges.push(lm); }
    if (p.jcr != null) badges.push(tag(`JCR ${p.jcr.toFixed(2).replace(/\.?0+$/, "")}`, "ld-tag-metric ld-tag-jcr"));
    const bases = { 1: "WoS", 2: "SciELO", 3: "Scopus" };
    for (const [k, v] of Object.entries(p.citacoes)) {
      if (v.n > 0) {
        const t = `${bases[k] || "Cit."} ${v.n}`;
        badges.push(v.url ? h("a", { class: "ld-tag ld-tag-metric", href: v.url, target: "_blank", rel: "noopener" }, t) : tag(t, "ld-tag-metric"));
      }
    }
    if (p.relevante) badges.push(tag("relevante", "ld-tag-accent"));
    const copy = h("button", { type: "button", class: "ld-copy", title: "Copiar referência" }, "copiar");
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(LD.cite.referenceText(p, settings.cite));
        copy.textContent = "copiado ✓";
        setTimeout(() => (copy.textContent = "copiar"), 1400);
      } catch {
        copy.textContent = "erro";
      }
    });
    return h("li", { class: "ld-item ld-pub" },
      year(p.ano),
      h("div", { class: "ld-item-body" },
        LD.cite.reference(p, settings.cite),
        badges.length ? h("div", { class: "ld-badges" + (lm && badges.length === 1 ? " is-so-lm" : "") }, badges) : null),
      copy);
  }

  /** Itens de produção que passam pelos filtros da seção Produção (busca, período, categoria, JCR). */
  function filtrarProducao(all, state = {}) {
    const currentYear = new Date().getFullYear();
    const nq = normalizeSearch(state.q || "").trim();
    const terms = nq.split(/\s+/).filter(Boolean);
    let from = 0, to = 9999;
    if (state.periodo?.startsWith("=")) from = to = parseInt(state.periodo.slice(1), 10);
    else if (state.periodo) from = currentYear - parseInt(state.periodo, 10) + 1;
    return all.filter((p) => {
      if (!p._s) p._s = normalizeSearch([p.titulo, p.periodico, p.evento, p.anais, p.autores.map((a) => a.nome).join(" "), p.natureza].join(" "));
      const y = parseInt(p.ano, 10) || 0;
      if (y < from || y > to) return false;
      if (state.cat === "artigos" && p.grupo !== "Artigos completos publicados em periódicos") return false;
      if (state.cat && state.cat !== "artigos" && p.categoria !== state.cat) return false;
      if (state.jcr && p.jcr == null) return false;
      return terms.every((t) => p._s.includes(t));
    });
  }

  /** A seção Produção tem filtros ativos? */
  const temFiltro = (state = {}) => !!(state.q || state.periodo || state.cat || state.jcr);

  function producaoSection(m, settings, state) {
    const all = m.producao;
    if (!all.length) return null;
    for (const p of all) if (!p._s) p._s = normalizeSearch([p.titulo, p.periodico, p.evento, p.anais, p.autores.map((a) => a.nome).join(" "), p.natureza].join(" "));

    const anos = [...new Set(all.map((p) => parseInt(p.ano, 10)).filter(Boolean))].sort((a, b) => b - a);
    const currentYear = new Date().getFullYear();

    const body = h("div", { class: "ld-prod-body" });
    const counter = h("span", { class: "ld-prod-count" });

    const q = h("input", { type: "search", class: "ld-input", placeholder: "Buscar título, autor, periódico…", value: state.q || "", "aria-label": "Buscar na produção" });
    const periodo = h("select", { class: "ld-select", "aria-label": "Período" },
      h("option", { value: "" }, "Todos os anos"),
      h("option", { value: "5" }, "Últimos 5 anos"),
      h("option", { value: "10" }, "Últimos 10 anos"),
      anos.map((a) => h("option", { value: "=" + a }, String(a))));
    periodo.value = state.periodo || "";
    const cat = h("select", { class: "ld-select", "aria-label": "Categoria" },
      h("option", { value: "" }, "Todas as categorias"),
      h("option", { value: "bibliografica" }, "Bibliográfica"),
      h("option", { value: "artigos" }, "Somente artigos em periódicos"),
      h("option", { value: "tecnica" }, "Técnica"),
      all.some((p) => p.categoria === "artistica") ? h("option", { value: "artistica" }, "Artística") : null);
    cat.value = state.cat || "";
    const jcrOnly = h("label", { class: "ld-check" }, h("input", { type: "checkbox", checked: !!state.jcr }), " com JCR");

    const filtered = () => filtrarProducao(all, state);

    const draw = () => {
      const list = filtered();
      counter.textContent = list.length === all.length ? `${all.length} itens` : `${list.length} de ${all.length} itens`;
      body.textContent = "";
      if (!list.length) {
        body.append(h("p", { class: "ld-empty" }, "Nenhum item corresponde aos filtros."));
        return;
      }
      const cats = [
        ["bibliografica", "Produção bibliográfica"],
        ["tecnica", "Produção técnica"],
        ["artistica", "Produção artística e cultural"],
        ["outra", "Outras produções"],
      ];
      for (const [ck, cl] of cats) {
        const items = list.filter((p) => p.categoria === ck);
        if (!items.length) continue;
        const block = h("div", { class: "ld-prod-cat" }, h("h3", { class: "ld-cat" }, cl, h("span", { class: "ld-count" }, String(items.length))));
        const groups = groupBy(items, (p) => p.grupo);
        const order = [...groups.keys()].sort((a, b) => {
          const ia = LD.model.ORDEM_PRODUCAO.indexOf(a), ib = LD.model.ORDEM_PRODUCAO.indexOf(b);
          return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b, "pt");
        });
        for (const g of order) {
          const gi = groups.get(g);
          const isMain = /Artigos completos|Livros|Capítulos/.test(g);
          block.append(
            h("details", { class: "ld-group", open: isMain || !!state.q || state.periodo?.startsWith("=") || gi.length <= 6 },
              h("summary", { class: "ld-h4" }, h("span", null, g), h("span", { class: "ld-count" }, String(gi.length))),
              limited(gi, (p) => producaoItem(p, settings), { n: isMain ? 50 : 15, tag: "ol", cls: "ld-list ld-pubs" })));
        }
        body.append(block);
      }
    };

    let t;
    q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { state.q = q.value; draw(); }, 150); });
    periodo.addEventListener("change", () => { state.periodo = periodo.value; draw(); });
    cat.addEventListener("change", () => { state.cat = cat.value; draw(); });
    jcrOnly.querySelector("input").addEventListener("change", (e) => { state.jcr = e.target.checked; draw(); });

    const reveal = () => q.closest(".ld-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    state.setYear = (y) => {
      state.periodo = "=" + y; periodo.value = state.periodo;
      state.q = ""; q.value = "";
      draw(); reveal();
    };
    state.setQuery = (text) => {
      state.q = text; q.value = text;
      state.periodo = ""; periodo.value = "";
      draw(); reveal();
    };
    draw();

    return section("producao", "Produção", all.length,
      h("div", { class: "ld-filters" }, q, periodo, cat, jcrOnly, counter),
      body);
  }

  function orientacoesSection(m) {
    if (!m.orientacoes.length) return null;
    const item = (o) =>
      h("li", { class: "ld-item" },
        year(o.ano),
        h("div", { class: "ld-item-body" },
          h("div", { class: "ld-item-title" }, personLink(o.orientado, o.idOrientado), o.papel === "Coorientador" ? tag("coorientação") : null),
          o.titulo ? h("div", { class: "ld-tl-desc" }, h("em", null, o.titulo)) : null,
          meta(o.curso, o.instituicao, o.fomento ? `Fomento: ${o.fomento}` : null)));
    const ordemTipo = (t) => {
      const ord = ["Pós-doutorado", "Tese de doutorado", "Dissertação de mestrado", "Monografia", "Trabalho de conclusão", "Iniciação Científica", "Orientações de outra natureza"];
      const i = ord.findIndex((o) => t.toLowerCase().startsWith(o.toLowerCase().slice(0, 12)));
      return i < 0 ? 50 : i;
    };
    const blocks = [];
    for (const sit of ["Em andamento", "Concluída"]) {
      const its = m.orientacoes.filter((o) => o.situacao === sit);
      if (!its.length) continue;
      blocks.push(h("h3", { class: "ld-cat" }, sit === "Concluída" ? "Concluídas" : "Em andamento", h("span", { class: "ld-count" }, String(its.length))));
      const g = groupBy(its, (o) => o.tipo);
      for (const k of [...g.keys()].sort((a, b) => ordemTipo(a) - ordemTipo(b))) {
        blocks.push(h("details", { class: "ld-group", open: ordemTipo(k) < 3 || sit === "Em andamento" },
          h("summary", { class: "ld-h4" }, h("span", null, k), h("span", { class: "ld-count" }, String(g.get(k).length))),
          limited(g.get(k), item, { n: 10, tag: "ol", cls: "ld-list" })));
      }
    }
    return section("orientacoes", "Orientações e supervisões", m.orientacoes.length, blocks);
  }

  function bancasSection(m) {
    if (!m.bancas.length) return null;
    const item = (b) =>
      h("li", { class: "ld-item" },
        year(b.ano),
        h("div", { class: "ld-item-body" },
          h("div", { class: "ld-item-title" }, b.candidato ? h("strong", null, b.candidato + ". ") : null, b.titulo),
          meta(b.nivel, b.curso, b.instituicao),
          b.membros.length ? h("div", { class: "ld-small ld-muted" }, "Banca: ", b.membros.map((x, i) => [i ? "; " : "", x.self ? h("strong", { class: "ld-self" }, x.nome) : x.nome])) : null));
    const g = groupBy(m.bancas, (b) => b.tipo);
    return section("bancas", "Participação em bancas", m.bancas.length,
      [...g.entries()].map(([k, v]) => [subhead(k, v.length), limited(v, item, { n: 8, tag: "ol" })]));
  }

  function eventosSection(m) {
    if (!m.eventos.length) return null;
    const item = (e) =>
      h("li", { class: "ld-item" },
        year(e.ano),
        h("div", { class: "ld-item-body" },
          h("div", null, e.titulo),
          meta(e.evento && e.evento !== e.titulo ? e.evento : null, e.natureza)));
    const g = groupBy(m.eventos, (e) => e.tipo);
    return section("eventos", "Eventos", m.eventos.length,
      [...g.entries()].sort((a) => (a[0] === "Organização" ? -1 : 1)).map(([k, v]) => [subhead(k === "Participação" ? "Participação em eventos" : k === "Organização" ? "Organização de eventos" : k, v.length), limited(v, item, { n: 8 })]));
  }

  function inovacaoSection(m) {
    if (!m.patentes.length && !m.projetosInovacao.length) return null;
    const pat = (p) =>
      h("li", { class: "ld-item" },
        year(p.ano),
        h("div", { class: "ld-item-body" },
          h("div", { class: "ld-item-title" }, p.titulo, " ", tag(p.tipo)),
          p.autores.length ? h("div", { class: "ld-small" }, p.autores.map((a, i) => [i ? "; " : "", a.self ? h("strong", { class: "ld-self" }, a.nome) : a.nome])) : null,
          meta(p.registro ? `Registro: ${p.registro}` : null, p.instituto, p.data ? `Depósito: ${p.data}` : null, p.financiadora ? `Financiamento: ${p.financiadora}` : null),
          p.descricao ? h("details", { class: "ld-details ld-details-inline" }, h("summary", null, "Descrição"), h("p", { class: "ld-small" }, p.descricao)) : null));
    return section("inovacao", "Inovação", m.patentes.length + m.projetosInovacao.length,
      m.patentes.length ? [subhead("Patentes, registros e softwares", m.patentes.length), h("ul", { class: "ld-list" }, m.patentes.map(pat))] : null,
      m.projetosInovacao.length ? [subhead("Projetos com potencial de inovação", m.projetosInovacao.length), h("ul", { class: "ld-list" }, m.projetosInovacao.map(projetoItem))] : null);
  }

  function educacaoSection(m, settings) {
    const { eventos, producao } = m.educacao;
    if (!eventos.length && !producao.length) return null;
    const evItem = (e) => h("li", { class: "ld-item" }, year(e.ano), h("div", { class: "ld-item-body" }, h("div", null, e.titulo), meta(e.evento, e.natureza)));
    return section("educacao", "Educação e popularização da C&T", eventos.length + producao.length,
      producao.length ? [subhead("Produções", producao.length), limited(producao, (p) => producaoItem(p, settings), { n: 8, tag: "ol", cls: "ld-list ld-pubs" })] : null,
      eventos.length ? [subhead("Eventos", eventos.length), limited(eventos, evItem, { n: 6 })] : null);
  }

  function areasIdiomasSection(m) {
    const blocks = [];
    if (m.areas.length) {
      blocks.push(subhead("Áreas de atuação", m.areas.length),
        h("ul", { class: "ld-list ld-list-plain ld-areas" }, m.areas.map((a) =>
          h("li", null, [a.grande, a.area, a.sub, a.esp].filter(Boolean).map((x, i, arr) => [h(i === arr.length - 1 ? "strong" : "span", null, x), i < arr.length - 1 ? h("span", { class: "ld-crumb" }, " › ") : null])))));
    }
    if (m.idiomas.length) {
      blocks.push(subhead("Idiomas", m.idiomas.length),
        h("table", { class: "ld-table" },
          h("thead", null, h("tr", null, ["Idioma", "Compreende", "Fala", "Lê", "Escreve"].map((x) => h("th", null, x)))),
          h("tbody", null, m.idiomas.map((i) => h("tr", null, h("td", null, i.idioma), h("td", null, i.compreende), h("td", null, i.fala), h("td", null, i.le), h("td", null, i.escreve))))));
    }
    return section("areas", "Áreas e idiomas", null, blocks);
  }

  function premiosSection(m) {
    if (!m.premios.length) return null;
    return section("premios", "Prêmios e títulos", m.premios.length,
      limited(m.premios, (p) => h("li", { class: "ld-item" }, year(p.ano), h("div", { class: "ld-item-body" }, h("div", null, p.nome), meta(p.entidade))), { n: 8 }));
  }

  function complementarSection(m) {
    if (!m.complementar.length) return null;
    return section("complementar", "Formação complementar", m.complementar.length,
      limited(m.complementar, (c) => h("li", { class: "ld-item" }, year(c.ano), h("div", { class: "ld-item-body" }, h("div", null, c.curso), meta(c.instituicao, c.carga ? `${c.carga} h` : null, c.tipo))), { n: 6 }));
  }

  /**
   * O Lattes perde as quebras de linha deste campo. Muitos autores usam "*" como
   * marcador e títulos em CAIXA ALTA; reconstruímos essa estrutura quando existe.
   */
  function structuredInfo(text) {
    if (!text.includes("*")) return paragraphs(text);
    const HEAD = /(?:^|(?<=[.!?;:)]))\s*([A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ0-9 ,&/()\-]{3,})\s*$/u;
    const blocks = [{ titulo: "", itens: [] }];
    for (let chunk of text.split("*")) {
      chunk = chunk.trim();
      const m = chunk.match(HEAD);
      let next = null;
      if (m && /[A-ZÀ-Ý]{3}/.test(m[1])) {
        next = m[1].trim();
        chunk = chunk.slice(0, m.index).trim();
      }
      if (chunk) blocks[blocks.length - 1].itens.push(chunk);
      if (next) blocks.push({ titulo: next, itens: [] });
    }
    return blocks.filter((b) => b.titulo || b.itens.length).map((b) => [
      b.titulo ? h("h3", { class: "ld-h3" }, b.titulo.charAt(0) + b.titulo.slice(1).toLowerCase()) : null,
      b.itens.length > 1 || b.titulo ? h("ul", { class: "ld-bullets" }, b.itens.map((i) => h("li", null, i))) : paragraphs(b.itens[0]),
    ]);
  }

  function outrasSection(m) {
    if (!m.outrasInfo) return null;
    return section("outras", "Informações complementares", null, h("div", { class: "ld-prose" }, structuredInfo(m.outrasInfo)));
  }

  /* ------------------------------------------------------------------ */
  /* Lattes Metrics (outra extensão)                                      */
  /* ------------------------------------------------------------------ */

  /**
   * Lattes Metrics. Quando a extensão também está instalada, o painel dela (montado na página
   * original, que fica oculta) é movido para o host desta extensão e exibido por um <slot>.
   * Ele continua no documento: a Lattes Metrics segue atualizando e estilizando o painel.
   *
   * O painel é longo (vários milhares de pixels) e largo (tabelas com muitas colunas): no meio
   * do currículo ele empurraria tudo para baixo e ficaria espremido na coluna de conteúdo.
   * Por isso aparece numa janela própria, larga e centralizada (a mesma em todos os temas),
   * aberta por um aviso abaixo do cabeçalho ou pelo item do menu.
   *
   * Não é um <dialog> modal: o "top layer" ficaria acima das janelas da própria Lattes Metrics
   * (configurações, banco de CVs), que são filhas do <body>. A sobreposição fica dentro do
   * host, que tem z-index baixo, e as janelas dela continuam por cima.
   *
   * A janela fechada usa visibility (e não display: none) para o painel continuar com
   * largura real: a Lattes Metrics mede o espaço ao desenhar gráficos e tabelas.
   */
  function lattesMetrics() {
    const slot = h("slot", { name: "lattes-metrics" });
    let ultimoFoco = null;
    const fechar = () => {
      if (!modal.classList.contains("is-open")) return;
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      document.documentElement.classList.remove("ld-lm-aberto");
      document.removeEventListener("keydown", onKey, true);
      ultimoFoco?.focus?.({ preventScroll: true });
    };
    const abrir = () => {
      if (banner.hidden) return;
      ultimoFoco = modal.getRootNode()?.activeElement || null;
      modal.classList.add("is-open");
      modal.removeAttribute("aria-hidden");
      document.documentElement.classList.add("ld-lm-aberto");
      document.addEventListener("keydown", onKey, true);
      requestAnimationFrame(() => btnFechar.focus({ preventScroll: true }));
    };
    // Esc fecha, a não ser que uma janela da própria Lattes Metrics esteja aberta por cima.
    const onKey = (e) => {
      if (!modal.isConnected) return fechar();
      if (e.key !== "Escape") return;
      // Uma janela da Lattes Metrics aberta por cima (fixa, no painel ou no <body>): o Esc é
      // dela, e a nossa continua aberta. O elemento no centro da tela diz quem está por cima:
      // conteúdo nosso (shadow) aparece como o próprio host.
      const host = modal.getRootNode()?.host;
      for (let n = document.elementFromPoint(innerWidth / 2, innerHeight / 2); n && n !== host && n !== document.body; n = n.parentElement) {
        if (getComputedStyle(n).position === "fixed") return;
      }
      e.stopPropagation(); fechar();
    };

    const btnFechar = h("button", { type: "button", class: "ld-lm-close", "aria-label": "Fechar o painel da Lattes Metrics", title: "Fechar (Esc)", onclick: fechar }, "✕");
    const modal = h("div", { class: "ld-lm-modal", "aria-hidden": "true" },
      h("div", { class: "ld-lm-backdrop", onclick: fechar }),
      h("div", { class: "ld-lm-window", role: "dialog", "aria-modal": "true", "aria-labelledby": "ld-lm-title" },
        h("header", { class: "ld-lm-head" },
          h("span", { class: "ld-lm-mark", "aria-hidden": "true" }, lmIcone()),
          h("div", { class: "ld-lm-titles" },
            h("h2", { id: "ld-lm-title" }, "Lattes Metrics"),
            h("p", null, "JCR, Qualis, SJR, OpenAlex e ficha CAPES deste currículo")),
          btnFechar),
        h("div", { class: "ld-lm-body" }, h("div", { class: "ld-lm-frame" }, slot))));

    const banner = h("section", { class: "ld-lm-banner", id: "ld-lm", dataset: { sec: "lm" }, hidden: true, "aria-label": "Lattes Metrics" },
      h("span", { class: "ld-lm-mark", "aria-hidden": "true" }, lmIcone()),
      h("div", { class: "ld-lm-titles" },
        h("p", { class: "ld-lm-banner-t" }, "Lattes Metrics está ativa neste currículo"),
        h("p", null, "Indicadores de JCR, Qualis, SJR e ficha CAPES, num painel próprio.")),
      h("button", { type: "button", class: "ld-btn ld-lm-open", onclick: abrir }, "Abrir painel"));
    banner._abrir = abrir;

    const sync = () => {
      const on = slot.assignedElements().length > 0;
      if (banner.hidden === !on) return;
      banner.hidden = !on;
      if (!on) fechar();
      banner.getRootNode()?.querySelectorAll?.('[data-target="lm"]').forEach((b) => (b.parentElement.hidden = !on));
    };
    slot.addEventListener("slotchange", sync);
    requestAnimationFrame(sync);
    return { banner, modal };
  }

  // Ícone de barras (o mesmo motivo do corpo do Lattinho), em SVG montado sem innerHTML.
  function lmIcone() {
    const NS = "http://www.w3.org/2000/svg";
    const el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
    const svg = el("svg", { viewBox: "0 0 24 24", width: 22, height: 22, fill: "currentColor" });
    svg.append(el("rect", { x: 4, y: 13, width: 4, height: 7, rx: 1 }), el("rect", { x: 10, y: 8, width: 4, height: 12, rx: 1 }), el("rect", { x: 16, y: 4, width: 4, height: 16, rx: 1 }));
    return svg;
  }

  /* ------------------------------------------------------------------ */
  /* Barra de ferramentas                                                 */
  /* ------------------------------------------------------------------ */

  // Aviso de versão nova (instalação manual): link para a página da versão no GitHub.
  function updateBadge() {
    const u = LD.update?.state;
    if (!u?.newer) return null;
    return h("a", {
      class: "ld-update", href: u.page, target: "_blank", rel: "noopener noreferrer",
      title: `Você tem a versão ${u.current}. Baixe a ${u.latest}, substitua os arquivos da pasta da extensão e recarregue-a em chrome://extensions.`,
    }, h("span", { class: "ld-update-dot", "aria-hidden": "true" }),
      h("span", { class: "ld-update-long" }, `Versão ${u.latest} disponível`),
      h("span", { class: "ld-update-short", "aria-hidden": "true" }, "Atualizar"));
  }

  function toolbar(m, settings, handlers) {
    const themeSel = h("select", { class: "ld-select", "aria-label": "Tema" }, LD.THEMES.map((t) => h("option", { value: t.id, title: t.desc }, t.nome)));
    themeSel.value = settings.theme;
    themeSel.addEventListener("change", () => (handlers.onTheme ? handlers.onTheme(themeSel.value) : handlers.onSettings({ theme: themeSel.value })));
    const citeSel = h("select", { class: "ld-select", "aria-label": "Estilo de referência" }, LD.CITE_STYLES.map((c) => h("option", { value: c.id }, c.nome)));
    citeSel.value = settings.cite;
    citeSel.addEventListener("change", () => handlers.onSettings({ cite: citeSel.value }));

    return h("header", { class: "ld-toolbar" },
      h("div", { class: "ld-brand" }, h("span", { class: "ld-logo", "aria-hidden": "true" }, "L"), h("span", null, "Beautiful Lattes")),
      h("div", { class: "ld-tools" },
        updateBadge(),
        h("label", { class: "ld-tool" }, h("span", null, "Tema"), themeSel),
        h("label", { class: "ld-tool" }, h("span", null, "Referências"), citeSel),
        exportMenu(m, handlers),
        h("button", { type: "button", class: "ld-btn", onclick: () => window.print(), title: "Imprimir ou salvar em PDF (versão própria para papel)" }, "Imprimir"),
        h("button", { type: "button", class: "ld-btn ld-btn-ghost", onclick: handlers.onOriginal, title: "Voltar à interface original do CNPq" }, "Ver original")));
  }

  /**
   * Menu "Exportar": documento (PDF, LaTeX), referências (BibTeX, RIS, CSL-JSON, CSV; todas ou
   * só as filtradas na seção Produção) e dados (JSON, XML).
   */
  function exportMenu(m, handlers) {
    const state = handlers.state || {};
    let escopo = "todos";
    const nBib = (list) => list.filter((p) => p.categoria === "bibliografica").length;
    const btTodos = h("button", { type: "button", "aria-pressed": "true" });
    const btFiltro = h("button", { type: "button", "aria-pressed": "false" });
    const setEscopo = (e) => {
      escopo = e;
      btTodos.setAttribute("aria-pressed", String(e === "todos"));
      btFiltro.setAttribute("aria-pressed", String(e === "filtrados"));
    };
    btTodos.addEventListener("click", () => setEscopo("todos"));
    btFiltro.addEventListener("click", () => setEscopo("filtrados"));
    const escopoBox = h("div", { class: "ld-seg ld-menu-scope", role: "group", "aria-label": "Quais itens exportar" }, btTodos, btFiltro);

    const status = h("p", { class: "ld-menu-status", role: "status", "aria-live": "polite" });
    const item = (rotulo, dica, acao) => h("button", { type: "button", class: "ld-menu-item", role: "menuitem",
      onclick: () => { const r = acao(); status.textContent = typeof r === "string" ? r : ""; if (r !== false && typeof r !== "string") menu.open = false; } },
      h("span", { class: "ld-menu-label" }, rotulo), dica ? h("span", { class: "ld-menu-hint" }, dica) : null);
    const ref = (fmt) => () => {
      const n = handlers.onExport?.("ref", fmt, escopo);
      return n ? undefined : "Nenhum item bibliográfico com esse filtro.";
    };

    const panel = h("div", { class: "ld-menu-panel", role: "menu" },
      h("p", { class: "ld-menu-group" }, "Documento"),
      item("PDF", "versão própria para papel; escolha “Salvar como PDF”", () => window.print()),
      item("LaTeX (.tex)", "documento pronto para compilar", () => handlers.onExport?.("doc", "latex")),
      h("p", { class: "ld-menu-group" }, "Referências da produção bibliográfica"),
      escopoBox,
      item("BibTeX (.bib)", "LaTeX, JabRef, Overleaf", ref("bibtex")),
      item("RIS (.ris)", "Zotero, Mendeley, EndNote", ref("ris")),
      item("CSL-JSON (.json)", "Zotero, Pandoc, citeproc", ref("csl")),
      item("Planilha (.csv)", "Excel, LibreOffice, Google Planilhas", ref("csv")),
      h("p", { class: "ld-menu-group" }, "Dados do currículo"),
      item("JSON", "todos os dados, estruturados", () => handlers.onExport?.("doc", "json")),
      item("XML", "todos os dados, estruturados", () => handlers.onExport?.("doc", "xml")),
      status,
      h("p", { class: "ld-menu-note" },
        "Zotero e Mendeley: com o conector instalado no navegador, clique no ícone dele nesta página para escolher e salvar os artigos. O arquivo RIS também é importado direto pelo Zotero."));

    const menu = h("details", { class: "ld-menu" },
      h("summary", { class: "ld-btn", title: "Exportar o currículo ou as referências" }, "Exportar"), panel);
    menu.addEventListener("toggle", () => {
      if (!menu.open) return;
      status.textContent = "";
      const total = nBib(m.producao);
      btTodos.textContent = `Todos (${total})`;
      const filtrando = LD.render.temFiltro(state);
      btFiltro.textContent = filtrando ? `Filtrados (${nBib(LD.render.filtrarProducao(m.producao, state))})` : "Filtrados";
      btFiltro.disabled = !filtrando;
      btFiltro.title = filtrando ? "Itens que passam pelos filtros da seção Produção" : "Use os filtros da seção Produção para exportar só parte dos itens";
      setEscopo(filtrando ? "filtrados" : "todos");
    });
    // Fecha ao clicar fora ou com Esc.
    const fora = (e) => {
      if (!menu.isConnected) return document.removeEventListener("pointerdown", fora, true);
      if (menu.open && !e.composedPath().includes(menu)) menu.open = false;
    };
    document.addEventListener("pointerdown", fora, true);
    menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { menu.open = false; menu.querySelector("summary").focus(); } });
    return menu;
  }

  /** Menu de seções. cls "ld-nav" = barra lateral/cabeçalho; "ld-mnav" = abas roláveis do layout móvel. */
  function nav(sections, cls = "ld-nav") {
    const labels = {
      resumo: "Resumo", analise: "Análise", formacao: "Formação", atuacao: "Atuação", linhas: "Linhas de pesquisa",
      projetos: "Projetos", producao: "Produção", orientacoes: "Orientações", bancas: "Bancas", eventos: "Eventos",
      inovacao: "Inovação", educacao: "Divulgação", areas: "Áreas e idiomas", premios: "Prêmios", complementar: "Formação compl.",
      outras: "Outras informações", lm: "Lattes Metrics",
    };
    const ul = h("ul", null);
    for (const s of sections) {
      const id = s.dataset.sec;
      ul.append(h("li", { hidden: s.hidden }, h("button", { type: "button", dataset: { target: id }, onclick: () => (s._abrir ? s._abrir() : s.scrollIntoView({ behavior: "smooth", block: "start" })) }, labels[id] || id)));
    }
    const el = h("nav", { class: cls, "aria-label": "Seções do currículo" }, ul);
    let lastActive = null;
    // destaca a seção em leitura: a última cujo topo já passou de ~25% da janela
    let raf = 0;
    const update = () => {
      raf = 0;
      if (!el.isConnected) return window.removeEventListener("scroll", onScroll);
      const limit = window.innerHeight * 0.25;
      const lidas = sections.filter((s) => !s._abrir);
      let active = lidas[0]?.dataset.sec;
      for (const s of lidas) if (!s.hidden && s.getBoundingClientRect().top <= limit) active = s.dataset.sec;
      el.querySelectorAll("button").forEach((b) => b.classList.toggle("is-active", b.dataset.target === active));
      // Nas abas móveis, mantém a aba ativa visível (rolagem horizontal da própria barra).
      if (cls === "ld-mnav" && active !== lastActive && el.offsetParent) {
        const b = el.querySelector(`button[data-target="${active}"]`);
        if (b) ul.scrollTo({ left: b.offsetLeft - 16, behavior: lastActive ? "smooth" : "auto" });
      }
      // Na lateral fixa (que rola por dentro), traz o item ativo para a área visível. Só
      // depois que o leitor saiu da primeira seção, para o perfil continuar visível no topo.
      const side = cls === "ld-nav" ? el.closest(".ld-side") : null;
      if (side && active !== lastActive && lastActive && side.scrollHeight > side.clientHeight + 4) {
        const b = el.querySelector(`button[data-target="${active}"]`);
        if (b) {
          const sb = side.getBoundingClientRect(), bb = b.getBoundingClientRect();
          if (bb.top < sb.top + 8 || bb.bottom > sb.bottom - 8) {
            side.scrollBy({ top: bb.top - sb.top - side.clientHeight / 2, behavior: "smooth" });
          }
        }
      }
      lastActive = active;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    requestAnimationFrame(update);
    return el;
  }

  /* ------------------------------------------------------------------ */
  /* Montagem                                                             */
  /* ------------------------------------------------------------------ */

  function renderApp(m, settings, handlers) {
    const state = handlers.state || {};

    const sections = [
      resumoSection(m, settings, handlers.onSettings),
      LD.analytics.section(m, state),
      formacaoSection(m),
      atuacaoSection(m),
      linhasSection(m),
      projetosSection(m),
      producaoSection(m, settings, state),
      orientacoesSection(m),
      bancasSection(m),
      eventosSection(m),
      inovacaoSection(m),
      educacaoSection(m, settings),
      premiosSection(m),
      areasIdiomasSection(m),
      complementarSection(m),
      outrasSection(m),
    ].filter(Boolean);

    // Lattes Metrics: aviso abaixo do cabeçalho e janela própria (ver lattesMetrics); no menu,
    // é o primeiro item e abre a janela.
    const lm = lattesMetrics();
    const navSecs = [lm.banner, ...sections];

    const app = h("div", { class: "ld-app", "data-theme": settings.theme },
      toolbar(m, settings, handlers),
      nav(navSecs, "ld-mnav"),
      // Cabeçalho de largura total: o nome tem espaço para ficar numa linha (ver fitName).
      h("header", { class: "ld-hero" },
        h("div", { class: "ld-hero-inner" },
          profileCard(m),
          metricsTable(m))),
      h("div", { class: "ld-lm-band" }, lm.banner),
      h("div", { class: "ld-shell" },
        h("aside", { class: "ld-side" },
          nav(navSecs)),
        h("main", { class: "ld-main" },
          sections,
          h("footer", { class: "ld-footer" },
            h("p", null, "Dados obtidos da API pública da Plataforma Lattes (CNPq). Visualização gerada localmente pela extensão Beautiful Lattes; nenhuma informação é enviada a terceiros."),
            h("p", null, ext(LD.api.cvPageUrl(m.id), "Abrir este currículo na interface original"), " · ", ext(LD.api.lattesUrl(m.id), "lattes.cnpq.br/" + m.id))))),
      toTop(),
      lm.modal);
    return app;
  }

  /** Esqueleto com o formato da página final; a mensagem muda se a API demorar. */
  function renderLoading(theme) {
    const bar = (w, cls = "") => h("span", { class: "ld-sk " + cls, style: { width: w } });
    const msg = h("p", { class: "ld-sk-msg", role: "status", "aria-live": "polite" }, "Carregando currículo…");
    const app = h("div", { class: "ld-app ld-skeleton", "data-theme": theme, "aria-busy": "true" },
      h("header", { class: "ld-toolbar" },
        h("div", { class: "ld-brand" }, h("span", { class: "ld-logo", "aria-hidden": "true" }, "L"), h("span", null, "Beautiful Lattes"))),
      h("div", { class: "ld-shell" },
        h("aside", { class: "ld-side" },
          h("div", { class: "ld-profile" },
            h("span", { class: "ld-sk ld-sk-photo" }),
            h("div", { class: "ld-profile-text" }, bar("85%", "ld-sk-h1"), bar("70%"), bar("55%"), bar("40%")))),
        h("main", { class: "ld-main" },
          msg,
          h("div", { class: "ld-sk-tiles" }, [1, 2, 3, 4].map(() => h("span", { class: "ld-sk ld-sk-tile" }))),
          bar("100%", "ld-sk-chart"),
          [92, 80, 88, 64, 90, 72].map((w) => bar(w + "%", "ld-sk-line")))));
    const passos = [
      [4000, "Buscando a produção completa…"],
      [9000, "A API do CNPq está lenta agora. Quase lá…"],
      [20000, "Ainda carregando. Currículos grandes podem levar até um minuto."],
    ];
    for (const [t, txt] of passos) setTimeout(() => { if (msg.isConnected) msg.textContent = txt; }, t);
    return app;
  }

  /** Botão flutuante "voltar ao topo", visível depois de rolar um pouco. */
  function toTop() {
    const b = h("button", { type: "button", class: "ld-totop", title: "Voltar ao topo", "aria-label": "Voltar ao topo",
      onclick: () => window.scrollTo({ top: 0, behavior: "smooth" }) }, "↑");
    let raf = 0;
    const upd = () => {
      raf = 0;
      if (!b.isConnected) return window.removeEventListener("scroll", on);
      b.classList.toggle("is-on", window.scrollY > window.innerHeight * 1.2);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(upd); };
    window.addEventListener("scroll", on, { passive: true });
    requestAnimationFrame(upd);
    return b;
  }

  function renderError(theme, msg, onOriginal, onRetry) {
    return h("div", { class: "ld-app", "data-theme": theme },
      h("div", { class: "ld-loading" },
        h("p", null, h("strong", null, "Não foi possível carregar o currículo.")),
        h("p", { class: "ld-fine" }, msg),
        h("p", null,
          h("button", { type: "button", class: "ld-btn", onclick: onRetry }, "Tentar novamente"), " ",
          h("button", { type: "button", class: "ld-btn ld-btn-ghost", onclick: onOriginal }, "Ver interface original"))));
  }

  /* ------------------------------------------------------------------ */
  /* Versão para impressão (e base do LaTeX)                              */
  /* ------------------------------------------------------------------ */

  /**
   * Monta o currículo completo, sem interatividade, para papel: mesmas seções da tela, mas
   * com todas as listas e autores, grupos abertos, sem análise, filtros nem botões.
   */
  function renderPrint(m, settings) {
    const noop = () => {};
    let sections;
    LD.printMode = true;
    try {
      sections = [
        resumoSection(m, { ...settings, lang: "pt" }, noop),
        formacaoSection(m),
        atuacaoSection(m),
        linhasSection(m),
        projetosSection(m),
        producaoSection(m, settings, { q: "", periodo: "", cat: "", jcr: false }),
        orientacoesSection(m),
        bancasSection(m),
        eventosSection(m),
        inovacaoSection(m),
        educacaoSection(m, settings),
        premiosSection(m),
        areasIdiomasSection(m),
        complementarSection(m),
        outrasSection(m),
      ].filter(Boolean);
    } finally {
      LD.printMode = false;
    }

    const e = m.endereco;
    const afiliacao = e ? [e.orgao, e.unidade !== e.orgao ? e.unidade : "", e.instituicao].filter(Boolean).join(", ") : "";
    const local = e ? [e.cidade, e.uf, e.pais].filter(Boolean).join(" – ") : "";
    const ids = [
      ["Lattes", LD.api.lattesUrl(m.id)],
      m.orcid ? ["ORCID", m.orcid] : null,
      e?.homepage ? ["Página", /^https?:/.test(e.homepage) ? e.homepage : "https://" + e.homepage] : null,
    ].filter(Boolean);
    const metricas = m.metricas.filter((x) => x.citacoes != null || x.h != null);

    const head = h("header", { class: "ld-pr-head" },
      h("div", { class: "ld-pr-id" },
        h("h1", { class: "ld-pr-name" }, m.nome),
        afiliacao ? h("p", { class: "ld-pr-affil" }, afiliacao) : null,
        local ? h("p", { class: "ld-pr-local" }, local) : null,
        h("p", { class: "ld-pr-links" }, ids.map(([k, v], i) => [i ? "  ·  " : "", h("span", null, k + ": "), h("a", { href: v }, v.replace(/^https?:\/\//, ""))]))),
      metricas.length ? h("table", { class: "ld-pr-metrics" },
        h("thead", null, h("tr", null, h("th", null, "Base"), h("th", null, "Citações"), h("th", null, "h"))),
        h("tbody", null, metricas.map((x) => h("tr", null, h("td", null, x.base), h("td", null, x.citacoes ?? "—"), h("td", null, x.h ?? "—"))))) : null);

    const root = h("article", { class: "ld-print" },
      head,
      sections,
      h("footer", { class: "ld-pr-foot" },
        `Currículo Lattes de ${m.nome}`, m.atualizacao ? ` · atualizado em ${m.atualizacao}` : "",
        ` · gerado em ${new Date().toLocaleDateString("pt-BR")} pelo Beautiful Lattes a partir dos dados públicos do CNPq.`));

    // Sem interatividade no papel.
    root.querySelectorAll("details").forEach((d) => (d.open = true));
    root.querySelectorAll(".ld-filters, .ld-copy, .ld-seg, .ld-more, .ld-prod-count, button, input, select, .ld-chart-box, svg")
      .forEach((x) => x.remove());
    return root;
  }

  LD.render = { preencherEtiquetasLM, updateBadge, renderApp, renderLoading, renderError, renderPrint, filtrarProducao, temFiltro };
})();
