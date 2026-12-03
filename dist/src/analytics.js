/* Beautiful Lattes — painel de análise: indicadores e gráficos para avaliar o currículo.
 *
 * Tudo é calculado a partir dos dados públicos do Lattes dentro de uma janela de
 * avaliação (últimos 5 anos, 10 anos ou carreira), como fazem comitês do CNPq/CAPES.
 */
(function () {
  "use strict";
  const LD = globalThis.LD;
  const { h } = LD;
  const C = () => LD.charts;
  const ARTIGOS = "Artigos completos publicados em periódicos";

  const JANELAS = [
    { id: "5", nome: "Últimos 5 anos" },
    { id: "10", nome: "Últimos 10 anos" },
    { id: "all", nome: "Carreira" },
  ];

  const median = (xs) => {
    if (!xs.length) return null;
    const a = [...xs].sort((x, y) => x - y);
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  };
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const keyName = (n) => LD.normalizeSearch(n).replace(/[^a-z]/g, "");
  const yearOf = (x) => parseInt(x, 10) || 0;

  /* ------------------------------------------------------------------ */
  /* Cálculo                                                              */
  /* ------------------------------------------------------------------ */

  function compute(m, janela) {
    const thisYear = new Date().getFullYear();
    const anos = m.producao.map((p) => yearOf(p.ano)).filter((y) => y > 1950 && y <= thisYear + 1);
    const minData = anos.length ? Math.min(...anos) : thisYear;
    const to = Math.max(thisYear, ...anos);
    const from = janela === "all" ? minData : thisYear - parseInt(janela, 10) + 1;
    const inWin = (y) => { const v = yearOf(y); return v >= from && v <= to; };
    const nAnos = to - from + 1;

    const prod = m.producao.filter((p) => inWin(p.ano));
    const bib = prod.filter((p) => p.categoria === "bibliografica");
    const artigos = bib.filter((p) => p.grupo === ARTIGOS);

    // Produção por ano
    const porAno = [];
    for (let y = from; y <= to; y++) porAno.push({ x: y, artigos: 0, outrasBib: 0, tecnica: 0 });
    for (const p of prod) {
      const r = porAno[yearOf(p.ano) - from];
      if (!r) continue;
      if (p.grupo === ARTIGOS) r.artigos++;
      else if (p.categoria === "bibliografica") r.outrasBib++;
      else r.tecnica++;
    }

    // JCR
    const jcrs = artigos.map((a) => a.jcr).filter((v) => v != null && !Number.isNaN(v));
    const faixas = [
      { x: "< 1", min: 0, max: 1 }, { x: "1–2", min: 1, max: 2 }, { x: "2–3", min: 2, max: 3 },
      { x: "3–5", min: 3, max: 5 }, { x: "5–10", min: 5, max: 10 }, { x: "≥ 10", min: 10, max: Infinity },
    ].map((f) => ({ ...f, n: jcrs.filter((v) => v >= f.min && v < f.max).length }));
    while (faixas.length > 3 && faixas[faixas.length - 1].n === 0) faixas.pop();

    // Posição de autoria nos artigos
    const autoria = { primeiro: 0, meio: 0, ultimo: 0, unico: 0, nd: 0 };
    for (const a of artigos) {
      const n = a.autores.length;
      const i = a.autores.findIndex((x) => x.self);
      if (i < 0) autoria.nd++;
      else if (n === 1) autoria.unico++;
      else if (i === 0) autoria.primeiro++;
      else if (i === n - 1) autoria.ultimo++;
      else autoria.meio++;
    }
    const identificados = artigos.length - autoria.nd;

    // Coautores (produção bibliográfica da janela)
    const coaut = new Map();
    for (const p of bib) {
      const vistos = new Set();
      for (const a of p.autores) {
        if (a.self) continue;
        const k = a.id || keyName(a.nome);
        if (!k || vistos.has(k)) continue;
        vistos.add(k);
        const c = coaut.get(k) || { n: 0, nomes: new Map(), id: a.id };
        c.n++;
        c.nomes.set(a.nome, (c.nomes.get(a.nome) || 0) + 1);
        coaut.set(k, c);
      }
    }
    const coautores = [...coaut.values()].map((c) => ({
      nome: [...c.nomes.entries()].sort((a, b) => b[1] - a[1])[0][0], n: c.n, id: c.id,
    })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, "pt"));

    // Periódicos
    const per = new Map();
    for (const a of artigos) {
      if (!a.periodico) continue;
      const k = keyName(a.periodico);
      const e = per.get(k) || { nome: a.periodico, n: 0, jcr: null };
      e.n++;
      if (a.jcr != null) e.jcr = Math.max(e.jcr ?? 0, a.jcr);
      per.set(k, e);
    }
    const periodicos = [...per.values()].sort((a, b) => b.n - a.n || (b.jcr ?? 0) - (a.jcr ?? 0));

    // Orientações concluídas por ano e tipo
    const tipoOri = (t) => /doutorado|pós-doutorado|pos-doutorado/i.test(t) ? "dout"
      : /mestrado/i.test(t) ? "mest" : /inicia[cç][aã]o/i.test(t) ? "ic" : "outra";
    const conc = m.orientacoes.filter((o) => o.situacao === "Concluída" && inWin(o.ano));
    const oriAno = [];
    for (let y = from; y <= to; y++) oriAno.push({ x: y, dout: 0, mest: 0, ic: 0, outra: 0 });
    for (const o of conc) { const r = oriAno[yearOf(o.ano) - from]; if (r) r[tipoOri(o.tipo)]++; }
    const md = conc.filter((o) => /mestrado|doutorado/i.test(o.tipo)).length;
    const andamento = m.orientacoes.filter((o) => o.situacao !== "Concluída");

    // Projetos que se sobrepõem à janela
    const projetos = m.projetos.filter((p) => {
      const ini = yearOf(p.ini) || to, fim = yearOf(p.fim) || to;
      return fim >= from && ini <= to;
    });

    // Índice h (melhor base informada)
    const comH = m.metricas.filter((x) => x.h != null).sort((a, b) => b.h - a.h)[0] || null;
    const maisCit = [...m.metricas].sort((a, b) => (b.citacoes || 0) - (a.citacoes || 0))[0] || null;

    return {
      janela, from, to, nAnos, prod, bib, artigos, porAno, jcrs, faixas, autoria, identificados,
      coautores, periodicos, oriAno, conc, md, andamento, projetos, comH, maisCit,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Componentes                                                          */
  /* ------------------------------------------------------------------ */

  function kpi(label, value, sub, extra) {
    return h("div", { class: "ld-kpi" },
      h("div", { class: "ld-kpi-label" }, label),
      h("div", { class: "ld-kpi-row" }, h("div", { class: "ld-kpi-value" }, value), extra || null),
      sub ? h("div", { class: "ld-kpi-sub" }, sub) : null);
  }

  /** Cartão com alternância gráfico ⇄ tabela. */
  function card(title, subtitle, viz, table, { span = 6, empty } = {}) {
    const body = h("div", { class: "ld-card-body" });
    const tbl = table ? h("div", { class: "ld-card-table", hidden: true }, tableNode(table)) : null;
    const btn = table ? h("button", { type: "button", class: "ld-card-toggle", "aria-pressed": "false" }, "Tabela") : null;
    btn?.addEventListener("click", () => {
      const on = tbl.hidden;
      tbl.hidden = !on;
      body.hidden = on;
      btn.textContent = on ? "Gráfico" : "Tabela";
      btn.setAttribute("aria-pressed", String(on));
    });
    body.append(viz || h("p", { class: "ld-card-empty" }, empty || "Sem dados no período."));
    return h("section", { class: `ld-card ld-span-${span}` },
      h("header", { class: "ld-card-head" },
        h("div", null, h("h3", { class: "ld-card-title" }, title), subtitle ? h("p", { class: "ld-card-sub" }, subtitle) : null),
        viz ? btn : null),
      body, tbl);
  }

  function tableNode({ cols, rows }) {
    return h("table", { class: "ld-table ld-table-data" },
      h("thead", null, h("tr", null, cols.map((c, i) => h("th", { class: i ? "ld-num" : "" }, c)))),
      h("tbody", null, rows.map((r) => h("tr", null, r.map((v, i) => h("td", { class: i ? "ld-num" : "" }, typeof v === "number" ? C().fmt(v) : v ?? "—"))))));
  }

  /* ------------------------------------------------------------------ */
  /* Painel                                                               */
  /* ------------------------------------------------------------------ */

  function build(m, d, state) {
    const ch = C();
    const fmt = ch.fmt;
    const periodo = d.from === d.to ? String(d.from) : `${d.from}–${d.to}`;

    /* Indicadores */
    const serieArt = d.porAno.map((r) => r.artigos);
    const lider = d.autoria.primeiro + d.autoria.ultimo + d.autoria.unico;
    const projCoord = d.projetos.filter((p) => p.coordenador);
    const kpis = h("div", { class: "ld-kpis" },
      kpi("Artigos em periódicos", fmt(d.artigos.length), `${fmt(d.artigos.length / d.nAnos)} por ano`, ch.sparkline(serieArt)),
      kpi("Produção bibliográfica", fmt(d.bib.length), `${fmt(d.prod.length - d.bib.length)} itens de produção técnica`),
      kpi("JCR mediano", d.jcrs.length ? fmt(median(d.jcrs)) : "—", `${d.jcrs.length} de ${d.artigos.length} artigos com JCR`),
      kpi("Autoria principal", d.identificados ? `${pct(lider, d.identificados)}%` : "—", "dos artigos como 1º, último ou único autor"),
      kpi("Coautores distintos", fmt(d.coautores.length), "na produção bibliográfica"),
      kpi("Orientações concluídas", fmt(d.conc.length), `${d.md} de mestrado ou doutorado · ${m.orientacoes.length - m.orientacoes.filter((o) => o.situacao === "Concluída").length} em andamento`),
      kpi("Projetos", fmt(d.projetos.length), `${projCoord.length} como coordenador · ${d.projetos.filter((p) => p.emAndamento).length} em andamento`),
      d.comH ? kpi("Índice h", fmt(d.comH.h), `${d.comH.base} · ${fmt(d.comH.citacoes)} citações`)
        : d.maisCit ? kpi("Citações", fmt(d.maisCit.citacoes), d.maisCit.base) : null,
    );

    const cards = [];

    /* 1. Produção por ano */
    const seriesProd = [
      { key: "artigos", label: "Artigos em periódicos", color: "--ld-s1" },
      { key: "outrasBib", label: "Outras bibliográficas", color: "--ld-s2" },
      { key: "tecnica", label: "Produção técnica", color: "--ld-s3" },
    ];
    const temProd = d.porAno.some((r) => r.artigos + r.outrasBib + r.tecnica > 0);
    cards.push(card("Produção por ano", "Clique numa coluna para listar os itens do ano.",
      temProd ? ch.columns(d.porAno, seriesProd, {
        height: 230, label: "Produção por ano",
        onSelect: (y) => state.setYear?.(y),
        tip: (r) => `${r.x}\nArtigos em periódicos: ${r.artigos}\nOutras bibliográficas: ${r.outrasBib}\nProdução técnica: ${r.tecnica}\nTotal: ${r.artigos + r.outrasBib + r.tecnica}`,
      }) : null,
      { cols: ["Ano", "Artigos", "Outras bibl.", "Técnica"], rows: d.porAno.map((r) => [String(r.x), r.artigos, r.outrasBib, r.tecnica]) },
      { span: 12 }));

    /* 2. Posição de autoria (faixa larga: é uma barra só) */
    const partes = [
      { label: "Primeiro autor", value: d.autoria.primeiro, color: "--ld-s1" },
      { label: "Coautor intermediário", value: d.autoria.meio, color: "--ld-s2" },
      { label: "Último autor", value: d.autoria.ultimo, color: "--ld-s3" },
      { label: "Autor único", value: d.autoria.unico, color: "--ld-s4" },
    ];
    cards.push(card("Posição de autoria nos artigos",
      d.identificados ? `${d.identificados} artigos com o pesquisador identificado na lista de autores${d.autoria.nd ? ` (${d.autoria.nd} não identificados)` : ""}` : null,
      d.identificados ? ch.segmented(partes) : null,
      { cols: ["Posição", "Artigos", "%"], rows: partes.map((p) => [p.label, p.value, `${pct(p.value, d.identificados)}%`]) },
      { span: 12 }));

    /* 3. Faixas de JCR (ao lado dos periódicos: os dois cartões tratam de onde publica) */
    cards.push(card("Artigos por faixa de JCR",
      d.jcrs.length ? `Mediana ${fmt(median(d.jcrs))} · ${d.artigos.length - d.jcrs.length} artigos sem JCR informado` : null,
      d.jcrs.length ? ch.columns(d.faixas, [{ key: "n", label: "Artigos", color: "--ld-s1" }], {
        height: 190, label: "Artigos por faixa de fator de impacto",
        tip: (r) => `JCR ${r.x}\n${r.n} artigo${r.n === 1 ? "" : "s"}`,
      }) : null,
      { cols: ["Faixa de JCR", "Artigos"], rows: d.faixas.map((f) => [f.x, f.n]) },
      { span: 6, empty: "Nenhum artigo com JCR informado no período." }));

    /* 4. Periódicos */
    const topPer = d.periodicos.slice(0, 8);
    cards.push(card("Principais periódicos", d.periodicos.length ? `${d.periodicos.length} periódicos distintos · clique para filtrar` : null,
      topPer.length ? ch.hbars(topPer.map((p) => ({
        label: LD.titleCase(p.nome), value: p.n,
        tip: `${LD.titleCase(p.nome)}\n${p.n} artigo${p.n === 1 ? "" : "s"}${p.jcr != null ? `\nJCR ${fmt(p.jcr)}` : ""}`,
        onClick: () => state.setQuery?.(p.nome),
      }))) : null,
      { cols: ["Periódico", "Artigos", "JCR"], rows: d.periodicos.map((p) => [LD.titleCase(p.nome), p.n, p.jcr ?? "—"]) },
      { span: 6 }));

    /* 5. Coautores (ao lado das orientações: os dois cartões tratam de pessoas) */
    const topCo = d.coautores.slice(0, 10);
    cards.push(card("Principais coautores", d.coautores.length ? `${d.coautores.length} coautores distintos · clique para filtrar` : null,
      topCo.length ? ch.hbars(topCo.map((c) => ({
        label: c.nome, value: c.n,
        tip: `${c.nome}\n${c.n} trabalho${c.n === 1 ? "" : "s"} em coautoria${c.id ? "\nPossui currículo Lattes vinculado" : ""}`,
        onClick: () => state.setQuery?.(c.nome),
      }))) : null,
      { cols: ["Coautor", "Trabalhos"], rows: d.coautores.slice(0, 50).map((c) => [c.nome, c.n]) },
      { span: 6 }));

    /* 6. Orientações concluídas */
    const seriesOri = [
      { key: "dout", label: "Doutorado e pós-doc", color: "--ld-s1" },
      { key: "mest", label: "Mestrado", color: "--ld-s2" },
      { key: "ic", label: "Iniciação científica", color: "--ld-s3" },
      { key: "outra", label: "Outras", color: "--ld-s4" },
    ].filter((se) => d.oriAno.some((r) => r[se.key] > 0));
    cards.push(card("Orientações concluídas por ano", d.conc.length ? `${d.conc.length} concluídas no período` : null,
      d.conc.length ? ch.columns(d.oriAno, seriesOri, {
        height: 190, label: "Orientações concluídas por ano",
        tip: (r) => [String(r.x), ...seriesOri.map((se) => `${se.label}: ${r[se.key]}`)].join("\n"),
      }) : null,
      { cols: ["Ano", ...seriesOri.map((s) => s.label)], rows: d.oriAno.map((r) => [String(r.x), ...seriesOri.map((s) => r[s.key])]) },
      { span: 6, empty: "Nenhuma orientação concluída no período." }));

    /* 7. Projetos (linha do tempo) */
    const natCor = { Pesquisa: "--ld-s1", Desenvolvimento: "--ld-s2", "Extensão": "--ld-s3" };
    const corDe = (n) => natCor[n] || "--ld-s4";
    const usados = [...new Set(d.projetos.map((p) => (natCor[p.natureza] ? p.natureza : "Outras")))];
    const ordem = ["Pesquisa", "Desenvolvimento", "Extensão", "Outras"];
    const projRows = d.projetos.map((p) => {
      const ini = yearOf(p.ini) || d.to;
      const fim = yearOf(p.fim) || d.to;
      return {
        label: p.nome, ini, fim, open: !yearOf(p.fim), strong: p.coordenador, color: corDe(p.natureza),
        tip: `${p.nome}\n${p.periodo} · ${p.natureza || "—"} · ${p.situacao || "—"}${p.coordenador ? "\nCoordenador" : ""}${p.financiadores?.length ? `\nFinanciamento: ${p.financiadores.join(", ")}` : ""}`,
      };
    }).sort((a, b) => a.ini - b.ini || a.fim - b.fim);
    const gFrom = Math.min(d.from, ...projRows.map((r) => r.ini));
    cards.push(card("Projetos ao longo do tempo",
      d.projetos.length ? `${d.projetos.length} projetos · nomes em negrito: coordenação` : null,
      projRows.length ? ch.gantt(projRows, d.janela === "all" ? Math.min(gFrom, d.from) : d.from, d.to,
        ordem.filter((o) => usados.includes(o)).map((o) => ({ label: o, color: o === "Outras" ? "--ld-s4" : natCor[o] }))) : null,
      { cols: ["Projeto", "Início", "Fim"], rows: d.projetos.map((p) => [p.nome, p.ini || "—", p.fim || "atual"]) },
      { span: 12, empty: "Nenhum projeto no período." }));

    return { kpis, cards, periodo };
  }

  /** Seção "Análise" completa, com seletor de janela de avaliação. */
  function section(m, state) {
    if (!state.janela) state.janela = "all";
    const sec = h("section", { class: "ld-section ld-section-analytics", id: "ld-analise", dataset: { sec: "analise" } });
    const content = h("div", { class: "ld-analytics" });
    const periodoEl = h("span", { class: "ld-window-range" });
    const seg = h("div", { class: "ld-seg ld-window", role: "group", "aria-label": "Janela de avaliação" });

    const draw = () => {
      const d = compute(m, state.janela);
      const { kpis, cards, periodo } = build(m, d, state);
      periodoEl.textContent = periodo;
      content.replaceChildren(kpis, h("div", { class: "ld-bento" }, cards));
      seg.querySelectorAll("button").forEach((b) => b.classList.toggle("is-on", b.dataset.j === state.janela));
    };
    for (const j of JANELAS) {
      seg.append(h("button", { type: "button", dataset: { j: j.id }, onclick: () => { state.janela = j.id; draw(); } }, j.nome));
    }

    sec.append(
      h("div", { class: "ld-analytics-head" },
        h("h2", { class: "ld-h2" }, h("span", null, "Análise")),
        h("div", { class: "ld-window-wrap" }, seg, periodoEl)),
      content,
      h("p", { class: "ld-fine" }, "Indicadores calculados pela extensão a partir dos dados informados no Lattes. JCR e citações dependem do que o CNPq associa a cada item."));
    draw();
    C().attachTooltip(sec);
    return sec;
  }

  LD.analytics = { section, compute };
})();
