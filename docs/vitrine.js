/* Gerado por tools/vitrine_pagina.js — não editar. Beautiful Lattes 0.7.0:
   * a interface real da extensão (dist/) com um currículo fictício. */
  (function () {
  "use strict";
  // Fora da extensão: o pouco de chrome.* que os scripts usam (versão e o "lattinho").
  const chrome = {
    runtime: { getManifest: () => ({ version: "0.7.0" }) },
    storage: { local: {
      get: (padrao, cb) => { let v = {}; try { v = JSON.parse(sessionStorage.getItem("bl-vitrine") || "{}"); } catch (e) {} cb({ ...padrao, ...v }); },
      set: (o) => { try { sessionStorage.setItem("bl-vitrine", JSON.stringify(o)); } catch (e) {} },
    } },
  };
  /* ===== src/util.js ===== */
/* Beautiful Lattes — utilitários compartilhados (escopo isolado do content script). */
(function () {
  "use strict";
  const LD = (globalThis.LD = globalThis.LD || {});

  /**
   * Cria elementos DOM de forma segura (texto sempre via textContent).
   * h("div", {class: "x", onclick: fn}, "texto", outroNode, [lista])
   */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k.startsWith("on") && typeof v === "function") {
          el.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (k === "class") {
          el.className = Array.isArray(v) ? v.filter(Boolean).join(" ") : v;
        } else if (k === "style" && typeof v === "object") {
          Object.assign(el.style, v);
        } else if (k === "dataset") {
          Object.assign(el.dataset, v);
        } else if (k === "href") {
          const safe = safeUrl(v);
          if (safe) el.setAttribute("href", safe);
        } else if (v === true) {
          el.setAttribute(k, "");
        } else {
          el.setAttribute(k, String(v));
        }
      }
    }
    append(el, children);
    return el;
  }

  function append(el, children) {
    for (const c of children) {
      if (c == null || c === false || c === "") continue;
      if (Array.isArray(c)) append(el, c);
      else if (c instanceof Node) el.appendChild(c);
      else el.appendChild(document.createTextNode(String(c)));
    }
  }

  /** Só permite http(s), mailto e âncoras. */
  function safeUrl(u) {
    if (!u) return null;
    const s = String(u).trim();
    if (s.startsWith("#")) return s;
    try {
      const url = new URL(s, location.href);
      return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }

  /** Decodifica entidades HTML (inclusive duplamente codificadas, ex.: &amp;quot;). */
  const parser = new DOMParser();
  function decode(s) {
    if (s == null) return "";
    let out = String(s);
    for (let i = 0; i < 3 && out.includes("&"); i++) {
      const next = parser.parseFromString("<!doctype html><body>" + out.replace(/</g, "&lt;"), "text/html").body.textContent;
      if (next === out) break;
      out = next;
    }
    return out.replace(/<\/?[a-z][a-z0-9]*(?:\s[^<>]*)?\/?>/gi, "").replace(/\t/g, " ").replace(/\s+/g, " ").trim();
  }

  /** Decodifica recursivamente todos os strings de um objeto JSON. */
  // Caracteres de controle C1 (U+0080–U+009F) que chegam da API: texto em Windows-1252 lido
  // como Latin-1 (ex.: U+0092 no lugar de ’). Mapeia para o caractere pretendido.
  const CP1252 = { 0x80: "€", 0x82: "‚", 0x83: "ƒ", 0x84: "„", 0x85: "…", 0x86: "†", 0x87: "‡", 0x88: "ˆ", 0x89: "‰",
    0x8a: "Š", 0x8b: "‹", 0x8c: "Œ", 0x8e: "Ž", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–",
    0x97: "—", 0x98: "˜", 0x99: "™", 0x9a: "š", 0x9b: "›", 0x9c: "œ", 0x9e: "ž", 0x9f: "Ÿ" };
  const fixC1 = (s) => (/[\u0080-\u009f]/.test(s) ? s.replace(/[\u0080-\u009f]/g, (c) => CP1252[c.charCodeAt(0)] || "") : s);

  function decodeDeep(o) {
    if (typeof o === "string") return fixC1(o.includes("&") || o.includes("<") ? decode(o) : o.trim());
    if (Array.isArray(o)) return o.map(decodeDeep);
    if (o && typeof o === "object") {
      const r = {};
      for (const [k, v] of Object.entries(o)) r[k] = decodeDeep(v);
      return r;
    }
    return o;
  }

  const asArray = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
  const clean = (s) => decode(s || "");
  const nonEmpty = (...xs) => xs.find((x) => x != null && String(x).trim() !== "" && String(x).trim() !== "---");

  /** Lê atributo de um Element XML já decodificado. */
  function attr(el, name) {
    return el ? clean(el.getAttribute(name)) : "";
  }
  /** Filhos diretos com determinado nome. */
  function kids(el, name) {
    if (!el) return [];
    return Array.from(el.children).filter((c) => !name || c.tagName === name);
  }
  function all(el, name) {
    return el ? Array.from(el.getElementsByTagName(name)) : [];
  }

  function parseXml(text) {
    const t = (text || "").trim();
    if (!t) return null;
    const doc = new DOMParser().parseFromString(t, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) return null;
    return doc.documentElement;
  }

  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  function period(anoIni, mesIni, anoFim, mesFim, atualLabel = "atual") {
    const fmt = (a, m) => {
      if (!a) return "";
      const mi = parseInt(m, 10);
      return mi >= 1 && mi <= 12 ? `${MESES[mi - 1]}. ${a}` : String(a);
    };
    const ini = fmt(anoIni, mesIni);
    const fim = anoFim ? fmt(anoFim, mesFim) : atualLabel;
    if (!ini) return anoFim ? fim : "";
    if (ini === fim) return ini;
    return `${ini} – ${fim}`;
  }

  /** "01122026" -> "01/12/2026" */
  function ddmmyyyy(s) {
    const d = String(s || "").replace(/\D/g, "");
    return d.length === 8 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : "";
  }

  function titleCase(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/(^|[\s(\-/])([a-zà-ú])/g, (m, p, c) => p + c.toUpperCase())
      .replace(/\b(De|Da|Do|Das|Dos|E|Em|Para|A|O|Of|And|In|The)\b(?!\.)/g, (w, _x, off) => (off === 0 ? w : w.toLowerCase()));
  }

  function normalizeSearch(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  }

  function groupBy(list, keyFn) {
    const m = new Map();
    for (const it of list) {
      const k = keyFn(it);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(it);
    }
    return m;
  }

  const byYearDesc = (a, b) => (parseInt(b.ano, 10) || 0) - (parseInt(a.ano, 10) || 0);

  function doiFrom(s) {
    if (!s) return null;
    const m = String(s).match(/10\.\d{4,9}\/[^\s"<>]+/);
    return m ? m[0].replace(/[.,;]+$/, "") : null;
  }

  Object.assign(LD, {
    h, append, safeUrl, decode, decodeDeep, asArray, clean, nonEmpty, attr, kids, all, parseXml,
    period, ddmmyyyy, titleCase, normalizeSearch, groupBy, byYearDesc, doiFrom,
  });
})();

/* ===== src/themes.js ===== */
/* Beautiful Lattes — catálogo de temas (usado pelo content script e pelo popup). */
(function () {
  "use strict";
  const LD = (globalThis.LD = globalThis.LD || {});

  LD.THEMES = [
    { id: "painel", nome: "Painel", desc: "Moderno, em cartões, focado em indicadores", swatch: ["#f3f4f7", "#4f46e5", "#15171c"] },
    { id: "painel-escuro", nome: "Painel escuro", desc: "O Painel em modo escuro", swatch: ["#0e1116", "#8b93ff", "#e7e9ec"] },
    { id: "moderno", nome: "Moderno", desc: "Coluna única, arejado, tipografia editorial", swatch: ["#ffffff", "#0f766e", "#0f172a"] },
    { id: "classico", nome: "Clássico", desc: "Serifado, inspirado em currículos LaTeX", swatch: ["#fbfaf6", "#7a1f2b", "#22201c"] },
    { id: "suico", nome: "Suíço", desc: "Sans-serif minimalista em grade tipográfica", swatch: ["#ffffff", "#e0362c", "#111111"] },
    { id: "periodico", nome: "Periódico", desc: "Barra lateral, estilo revista científica", swatch: ["#f6f8f9", "#0b6e75", "#1c2b33"] },
    { id: "noturno", nome: "Noturno", desc: "Modo escuro, confortável para leitura", swatch: ["#12161c", "#7cc4ff", "#e6e9ee"] },
    { id: "compacto", nome: "Compacto", desc: "Denso e econômico, ideal para impressão", swatch: ["#ffffff", "#2f4b7c", "#202020"] },
    { id: "lattes-antigo", nome: "Lattes antigo", desc: "No estilo da Plataforma Lattes de antes de 2024", swatch: ["#e1eaf2", "#326c99", "#333333"] },
  ];

  LD.CITE_STYLES = [
    { id: "abnt", nome: "ABNT" },
    { id: "apa", nome: "APA" },
    { id: "vancouver", nome: "Vancouver" },
  ];

  // themeMobile: tema usado em telas pequenas ("" = o mesmo do computador).
  // updateCheck: avisar quando houver versão nova (só na instalação manual; ver src/update.js).
  LD.DEFAULTS = { enabled: true, theme: "painel", themeMobile: "", cite: "abnt", lang: "pt", updateCheck: true };

  // Largura máxima (px) em que vale o layout móvel; deve casar com styles/mobile.css.
  LD.MOBILE_MAX = 640;
  LD.isMobile = () => globalThis.matchMedia?.(`(max-width: ${LD.MOBILE_MAX}px)`).matches || false;
  LD.effectiveTheme = (s) => (LD.isMobile() && s.themeMobile) || s.theme;
})();

/* ===== src/api.js ===== */
/* Beautiful Lattes — cliente da API pública da Busca Textual (nova Plataforma Lattes). */
(function () {
  "use strict";
  const LD = globalThis.LD;

  const API = "https://busca-cv-lattes-api.cnpq.br/busca-textual-api/v1/";
  const CV = API + "busca-curriculo/cv/";

  async function get(url, { type = "json", timeout = 60000 } = {}) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        credentials: "omit",
        headers: { Accept: type === "xml" ? "application/xml" : "application/json" },
      });
      if (res.status === 204) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
      if (type === "json") return await res.json();
      return await res.text();
    } finally {
      clearTimeout(t);
    }
  }

  /** Executa a promessa e devolve null em caso de erro (seção opcional). */
  const soft = (p) =>
    p.catch((e) => {
      console.warn("[Beautiful Lattes]", e.message);
      return null;
    });

  /**
   * Busca tudo de um currículo em paralelo.
   * lang: "pt" | "en" (afeta rótulos vindos da API).
   */
  async function fetchCurriculo(id, lang = "pt") {
    const enc = encodeURIComponent(id);
    const q = `?idiomaAplicacao=${lang === "en" ? 2 : 1}`;
    const base = CV + enc + "/";
    const secao = (s) => soft(get(`${base}secao.xml?secao=${encodeURIComponent(s)}`, { type: "xml" }));

    // Tudo em paralelo: com a página original (e, às vezes, outra extensão) pedindo os mesmos
    // dados, a API fica lenta, e esperar a "estrutura" antes do resto somava ~10 s.
    const [
      estrutura,
      producao, orientacoes, bancas, eventos, patentes, inovacao, educacao,
      citacoes, presence,
      xFormacao, xAtuacoes, xEnderecos, xIdiomas, xAreas, xPremios,
    ] = await Promise.all([
      get(base + "estrutura"),
      soft(get(base + "producao" + q, { timeout: 150000 })),
      soft(get(base + "orientacoes" + q)),
      soft(get(base + "bancas" + q)),
      soft(get(base + "eventos" + q)),
      soft(get(base + "patentes" + q)),
      soft(get(base + "inovacao" + q)),
      soft(get(base + "educacao-popularizacao" + q)),
      soft(get(base + "citacoes")),
      soft(get(base + "secoes/has-content" + q)),
      secao("formacao"),
      secao("atuacoes"),
      secao("enderecos"),
      secao("idiomas"),
      secao("areas-atuacao"),
      secao("premios-titulos"),
    ]);

    return {
      id,
      estrutura,
      producao, orientacoes, bancas, eventos, patentes, inovacao, educacao,
      citacoes, presence,
      xml: {
        formacao: xFormacao, atuacoes: xAtuacoes, enderecos: xEnderecos,
        idiomas: xIdiomas, areas: xAreas, premios: xPremios,
      },
    };
  }

  LD.api = {
    API,
    fetchCurriculo,
    fotoUrl: (id) => `${API}foto-perfil/${encodeURIComponent(id)}`,
    lattesUrl: (id) => `https://lattes.cnpq.br/${encodeURIComponent(id)}`,
    cvPageUrl: (id) => `https://busca-cv-lattes.cnpq.br/curriculo/${encodeURIComponent(id)}`,
  };
})();

/* ===== src/model.js ===== */
/* Beautiful Lattes — normaliza as respostas da API num modelo limpo e estável. */
(function () {
  "use strict";
  const LD = globalThis.LD;
  const { asArray, attr, kids, all, parseXml, period, decodeDeep, nonEmpty, titleCase, clean } = LD;

  /* ------------------------------------------------------------------ */
  /* Rótulos e ordenações                                                 */
  /* ------------------------------------------------------------------ */

  const NIVEIS_FORMACAO = {
    "LIVRE-DOCENCIA": "Livre-docência",
    "POS-DOUTORADO": "Pós-doutorado",
    DOUTORADO: "Doutorado",
    "MESTRADO-PROFISSIONALIZANTE": "Mestrado profissional",
    MESTRADO: "Mestrado",
    ESPECIALIZACAO: "Especialização",
    APERFEICOAMENTO: "Aperfeiçoamento",
    "RESIDENCIA-MEDICA": "Residência médica",
    GRADUACAO: "Graduação",
    "CURSO-TECNICO-PROFISSIONALIZANTE": "Curso técnico",
    "ENSINO-MEDIO-SEGUNDO-GRAU": "Ensino médio",
    "ENSINO-FUNDAMENTAL-PRIMEIRO-GRAU": "Ensino fundamental",
  };
  const ORDEM_FORMACAO = Object.keys(NIVEIS_FORMACAO);

  const ATIVIDADES = {
    "DIRECAO-E-ADMINISTRACAO": "Direção e administração",
    "PESQUISA-E-DESENVOLVIMENTO": "Pesquisa e desenvolvimento",
    ENSINO: "Ensino",
    "EXTENSAO-UNIVERSITARIA": "Extensão universitária",
    "CONSELHO-COMISSAO-E-CONSULTORIA": "Conselhos, comissões e consultoria",
    "SERVICO-TECNICO-ESPECIALIZADO": "Serviços técnicos especializados",
    "TREINAMENTO-MINISTRADO": "Treinamentos ministrados",
    ESTAGIO: "Estágio",
    "OUTRA-ATIVIDADE-TECNICO-CIENTIFICA": "Outras atividades técnico-científicas",
  };

  const TIPO_ENSINO = {
    GRADUACAO: "Graduação",
    POS_GRADUACAO: "Pós-graduação",
    "POS-GRADUACAO": "Pós-graduação",
    ESPECIALIZACAO: "Especialização",
    APERFEICOAMENTO: "Aperfeiçoamento",
    ENSINO_MEDIO: "Ensino médio",
    ENSINO_FUNDAMENTAL: "Ensino fundamental",
  };

  const NATUREZA_PROJETO = {
    PESQUISA: "Pesquisa",
    EXTENSAO: "Extensão",
    DESENVOLVIMENTO: "Desenvolvimento",
    ENSINO: "Ensino",
    OUTRA: "Outra",
  };

  /** Ordem de exibição dos grupos de produção. */
  const ORDEM_PRODUCAO = [
    "Artigos completos publicados em periódicos",
    "Livros publicados/organizados ou edições",
    "Capítulos de livros publicados",
    "Textos em jornais de notícias/revistas",
    "Trabalhos completos publicados em anais de congressos",
    "Resumos expandidos publicados em anais de congressos",
    "Resumos publicados em anais de congressos",
    "Artigos aceitos para publicação",
    "Apresentações de trabalho",
    "Outras produções bibliográficas",
  ];

  function grupoProducao(p) {
    const sub = (p.subTipoproducao || "").trim();
    const nt = (p.producaoNomeTipo || "").trim();
    if (/livros e cap/i.test(sub)) return /cap[ií]tulo/i.test(nt) ? "Capítulos de livros publicados" : "Livros publicados/organizados ou edições";
    if (/anais de congressos/i.test(sub)) {
      if (/expandido/i.test(nt)) return "Resumos expandidos publicados em anais de congressos";
      if (/resumo/i.test(nt)) return "Resumos publicados em anais de congressos";
      return "Trabalhos completos publicados em anais de congressos";
    }
    if (/artigos completos/i.test(sub)) return "Artigos completos publicados em periódicos";
    if (/aceitos/i.test(sub)) return "Artigos aceitos para publicação";
    return sub || nt || "Outras produções";
  }

  function categoriaProducao(p) {
    const t = (p.tipoProducao || "").toLowerCase();
    if (t.includes("bibliogr")) return "bibliografica";
    if (t.includes("técnica") || t.includes("tecnica")) return "tecnica";
    if (t.includes("art")) return "artistica";
    return "outra";
  }

  const sentence = (s) => {
    const t = String(s || "").replace(/_/g, " ").trim().toLowerCase();
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
  };

  /* ------------------------------------------------------------------ */
  /* Construção do modelo                                                 */
  /* ------------------------------------------------------------------ */

  function build(raw) {
    const id = raw.id;
    const est = decodeDeep(raw.estrutura || {});
    let cv = est.cvdoc;
    if (typeof cv === "string") {
      try { cv = decodeDeep(JSON.parse(cv)); } catch { cv = {}; }
    }
    cv = cv || {};
    const dg = cv["DADOS-GERAIS"] || {};

    const nome = dg["NOME-COMPLETO"] || "";
    const nomesCitacao = String(dg["NOME-EM-CITACOES-BIBLIOGRAFICAS"] || "")
      .split(";").map((s) => s.trim()).filter(Boolean);

    selfId = id;
    selfKeys = new Set([...nomesCitacao, nome].map(keyName).filter(Boolean));

    const model = {
      id,
      nome,
      nomesCitacao,
      resumo: {
        pt: dg["RESUMO-CV"]?.["TEXTO-RESUMO-CV-RH"] || "",
        en: dg["RESUMO-CV"]?.["TEXTO-RESUMO-CV-RH-EN"] || "",
      },
      orcid: dg["ORCID-ID"] || "",
      falecimento: dg["DATA-FALECIMENTO"] || "",
      outrasInfo: dg["OUTRAS-INFORMACOES-RELEVANTES"] || "",
      atualizacao: LD.ddmmyyyy(cv["DATA-ATUALIZACAO"]),
      inDGP: !!cv["IN-DGP"],
      endereco: parseEndereco(parseXml(raw.xml.enderecos)),
      metricas: parseMetricas(raw.citacoes),
      areas: parseAreas(parseXml(raw.xml.areas)),
      idiomas: parseIdiomas(parseXml(raw.xml.idiomas)),
      premios: parsePremios(parseXml(raw.xml.premios)),
      ...parseFormacao(parseXml(raw.xml.formacao)),
      ...parseAtuacoes(parseXml(raw.xml.atuacoes), nome),
      producao: parseProducao(raw.producao),
      orientacoes: parseOrientacoes(raw.orientacoes),
      bancas: parseBancas(raw.bancas),
      eventos: parseEventos(raw.eventos),
      patentes: parsePatentes(
        asArray(raw.patentes).length >= asArray(raw.inovacao?.patentes).length ? raw.patentes : raw.inovacao.patentes),
      projetosInovacao: parseProjetosInovacao(raw.inovacao?.projetos),
      educacao: {
        eventos: parseEventos(raw.educacao?.eventos),
        producao: parseProducao(raw.educacao?.producoesGenericas),
      },
    };
    model.stats = computeStats(model);
    return model;
  }

  function parseEndereco(root) {
    if (!root) return null;
    const p = all(root, "ENDERECO-PROFISSIONAL")[0];
    if (!p) return null;
    return {
      instituicao: attr(p, "NOME-INSTITUICAO-EMPRESA"),
      orgao: attr(p, "NOME-ORGAO"),
      unidade: attr(p, "NOME-UNIDADE"),
      cidade: attr(p, "CIDADE"),
      uf: attr(p, "UF"),
      pais: attr(p, "PAIS"),
      homepage: attr(p, "HOME-PAGE"),
    };
  }

  function parseMetricas(list) {
    return asArray(decodeDeep(list)).map((c) => {
      const nome = c.codBaseBibliog === 99 ? c.txtDescBaseOutra || c.nomeBase : c.nomeBase;
      let url = c.txtUriPesquisadorBase || null;
      if (!url && /^https?:\/\//.test(c.txtArgumento || "")) url = c.txtArgumento;
      return {
        base: nome,
        codigo: c.codBaseBibliog,
        citacoes: c.nroCitacoes,
        h: c.nroIndiceH,
        trabalhos: c.nroTrabalhos,
        data: c.dtaCitacao,
        url,
      };
    }).filter((m) => m.citacoes != null || m.trabalhos != null)
      .map((m, i, arr) => {
        // Bases repetidas (ex.: "Outras" = Google Scholar): diferencia pelo ano da coleta.
        const dup = arr.filter((x) => x.base === m.base).length > 1;
        return dup && m.data ? { ...m, base: `${m.base} (${String(m.data).slice(0, 4)})` } : m;
      });
  }

  function parseAreas(root) {
    if (!root) return [];
    return all(root, "AREA-DE-ATUACAO").map((a) => ({
      grande: titleCase(attr(a, "NOME-GRANDE-AREA-DO-CONHECIMENTO").replace(/_/g, " ")),
      area: attr(a, "NOME-DA-AREA-DO-CONHECIMENTO"),
      sub: attr(a, "NOME-DA-SUB-AREA-DO-CONHECIMENTO"),
      esp: attr(a, "NOME-DA-ESPECIALIDADE"),
    }));
  }

  const PROF = { BEM: "bem", RAZOAVELMENTE: "razoavelmente", POUCO: "pouco" };
  function parseIdiomas(root) {
    if (!root) return [];
    return all(root, "IDIOMA").map((i) => ({
      idioma: attr(i, "DESCRICAO-DO-IDIOMA"),
      compreende: PROF[attr(i, "PROFICIENCIA-DE-COMPREENSAO")] || "",
      fala: PROF[attr(i, "PROFICIENCIA-DE-FALA")] || "",
      le: PROF[attr(i, "PROFICIENCIA-DE-LEITURA")] || "",
      escreve: PROF[attr(i, "PROFICIENCIA-DE-ESCRITA")] || "",
    }));
  }

  function parsePremios(root) {
    if (!root) return [];
    return all(root, "PREMIO-TITULO").map((p) => ({
      ano: attr(p, "ANO-DA-PREMIACAO"),
      nome: attr(p, "NOME-DO-PREMIO-OU-TITULO"),
      entidade: attr(p, "NOME-DA-ENTIDADE-PROMOTORA"),
    })).sort(LD.byYearDesc);
  }

  function parseFormacao(root) {
    const out = { formacao: [], complementar: [] };
    if (!root) return out;
    const tit = all(root, "FORMACAO-ACADEMICA-TITULACAO")[0];
    if (tit) {
      for (const el of kids(tit)) {
        const nivel = el.tagName;
        const kw = all(el, "PALAVRAS-CHAVE")[0];
        const palavras = kw ? Array.from(kw.attributes).map((a) => clean(a.value)).filter(Boolean) : [];
        out.formacao.push({
          nivel,
          label: NIVEIS_FORMACAO[nivel] || titleCase(nivel.replace(/-/g, " ")),
          curso: nonEmpty(attr(el, "NOME-CURSO"), "") || "",
          instituicao: attr(el, "NOME-INSTITUICAO"),
          ini: attr(el, "ANO-DE-INICIO"),
          fim: attr(el, "ANO-DE-CONCLUSAO") || attr(el, "ANO-DE-OBTENCAO-DO-TITULO"),
          status: attr(el, "STATUS-DO-CURSO"),
          titulo: nonEmpty(
            attr(el, "TITULO-DA-DISSERTACAO-TESE"),
            attr(el, "TITULO-DO-TRABALHO-DE-CONCLUSAO-DE-CURSO"),
            attr(el, "TITULO-DA-MONOGRAFIA"),
            attr(el, "TITULO-DO-TRABALHO"),
          ) || "",
          orientador: nonEmpty(attr(el, "NOME-COMPLETO-DO-ORIENTADOR"), attr(el, "NOME-DO-ORIENTADOR")) || "",
          idOrientador: attr(el, "NUMERO-ID-ORIENTADOR"),
          coorientador: attr(el, "NOME-DO-CO-ORIENTADOR"),
          agencia: attr(el, "FLAG-BOLSA") === "SIM" ? attr(el, "NOME-AGENCIA") : "",
          cargaHoraria: attr(el, "CARGA-HORARIA"),
          palavras,
        });
      }
      out.formacao.sort((a, b) => {
        const ia = ORDEM_FORMACAO.indexOf(a.nivel), ib = ORDEM_FORMACAO.indexOf(b.nivel);
        if (ia !== ib) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
        return (parseInt(b.fim || "9999", 10) || 9999) - (parseInt(a.fim || "9999", 10) || 9999);
      });
    }
    const comp = all(root, "FORMACAO-COMPLEMENTAR")[0];
    const fonteComp = comp ? kids(comp) : [];
    const outros = all(root, "OUTROS");
    for (const el of [...fonteComp, ...outros]) {
      out.complementar.push({
        curso: attr(el, "NOME-CURSO"),
        instituicao: attr(el, "NOME-INSTITUICAO"),
        ini: attr(el, "ANO-DE-INICIO"),
        fim: attr(el, "ANO-DE-CONCLUSAO"),
        ano: attr(el, "ANO-DE-CONCLUSAO") || attr(el, "ANO-DE-INICIO"),
        carga: attr(el, "CARGA-HORARIA"),
        tipo: /EXTENSAO/.test(el.tagName) ? "Extensão universitária" : /CURTA/.test(el.tagName) ? "Curta duração" : "Outros",
      });
    }
    const seen = new Set();
    out.complementar = out.complementar.filter((c) => {
      const k = c.curso + "|" + c.ano + "|" + c.instituicao;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).sort(LD.byYearDesc);
    return out;
  }

  function vinculoCargo(v) {
    const enq = attr(v, "ENQUADRAMENTO-FUNCIONAL");
    const outro = attr(v, "OUTRO-ENQUADRAMENTO-FUNCIONAL-INFORMADO");
    if (outro) return outro;
    if (!enq || enq === "LIVRE" || enq === "OUTRO") return "";
    return titleCase(enq.replace(/_/g, " "));
  }
  function vinculoTipo(v) {
    const t = attr(v, "TIPO-DE-VINCULO");
    const outro = attr(v, "OUTRO-VINCULO-INFORMADO");
    if (outro) return outro;
    const map = { SERVIDOR_PUBLICO: "Servidor público", CELETISTA: "Celetista", COLABORADOR: "Colaborador",
      BOLSISTA: "Bolsista", PROFESSOR_VISITANTE: "Professor visitante", AUTONOMO: "Autônomo" };
    return map[t] || (t && t !== "LIVRE" && t !== "OUTRO" ? titleCase(t.replace(/_/g, " ")) : "");
  }

  function atividadeDesc(el) {
    const tag = el.tagName;
    if (tag === "ENSINO") {
      const disc = all(el, "DISCIPLINA").map((d) => clean(d.textContent)).filter(Boolean);
      const tipo = TIPO_ENSINO[attr(el, "TIPO-ENSINO")] || titleCase(attr(el, "TIPO-ENSINO").replace(/_/g, " "));
      return { titulo: [tipo, attr(el, "NOME-CURSO")].filter(Boolean).join(" · "), itens: disc };
    }
    if (tag === "PESQUISA-E-DESENVOLVIMENTO") {
      const linhas = all(el, "LINHA-DE-PESQUISA").map((l) => attr(l, "TITULO-DA-LINHA-DE-PESQUISA")).filter(Boolean);
      return { titulo: attr(el, "NOME-ORGAO") || attr(el, "NOME-UNIDADE"), itens: linhas, rotuloItens: "Linhas de pesquisa" };
    }
    if (tag === "DIRECAO-E-ADMINISTRACAO") {
      return { titulo: [attr(el, "CARGO-OU-FUNCAO"), attr(el, "NOME-ORGAO")].filter(Boolean).join(" — "), itens: [] };
    }
    const desc = nonEmpty(
      attr(el, "ESTAGIO-REALIZADO"), attr(el, "ATIVIDADE-DE-EXTENSAO-REALIZADA"), attr(el, "SERVICO-REALIZADO"),
      attr(el, "ATIVIDADE-REALIZADA"), attr(el, "ESPECIFICACAO"),
    );
    const especs = [...all(el, "TREINAMENTO"), ...all(el, "ESPECIFICACAO")].map((d) => clean(d.textContent)).filter(Boolean);
    return { titulo: attr(el, "NOME-ORGAO") || attr(el, "NOME-UNIDADE") || "", texto: desc || "", itens: especs };
  }

  function parseAtuacoes(root, nomePesquisador) {
    const out = { atuacoes: [], projetos: [], linhas: [] };
    if (!root) return out;
    const linhasSet = new Map();
    const projMap = new Map();

    for (const ap of all(root, "ATUACAO-PROFISSIONAL")) {
      const vinculos = kids(ap, "VINCULOS").map((v) => {
        const atual = !attr(v, "ANO-FIM");
        return {
          periodo: period(attr(v, "ANO-INICIO"), attr(v, "MES-INICIO"), attr(v, "ANO-FIM"), attr(v, "MES-FIM")),
          ini: parseInt(attr(v, "ANO-INICIO"), 10) || 0,
          fim: parseInt(attr(v, "ANO-FIM"), 10) || (atual ? 9999 : 0),
          atual,
          cargo: vinculoCargo(v),
          tipo: vinculoTipo(v),
          carga: attr(v, "CARGA-HORARIA-SEMANAL"),
          dedicacaoExclusiva: attr(v, "FLAG-DEDICACAO-EXCLUSIVA") === "SIM",
          outras: attr(v, "OUTRAS-INFORMACOES"),
        };
      }).sort((a, b) => b.fim - a.fim || b.ini - a.ini);

      const atividades = [];
      for (const grp of kids(ap).filter((k) => k.tagName.startsWith("ATIVIDADES-DE-"))) {
        for (const el of kids(grp)) {
          if (el.tagName === "PARTICIPACAO-EM-PROJETO") continue; // vai para "Projetos"
          const d = atividadeDesc(el);
          atividades.push({
            tipo: ATIVIDADES[el.tagName] || titleCase(el.tagName.replace(/-/g, " ")),
            periodo: period(attr(el, "ANO-INICIO"), attr(el, "MES-INICIO"), attr(el, "ANO-FIM"), attr(el, "MES-FIM")),
            atual: attr(el, "FLAG-PERIODO") === "ATUAL" || !attr(el, "ANO-FIM"),
            fim: parseInt(attr(el, "ANO-FIM"), 10) || 9999,
            ...d,
          });
          if (el.tagName === "PESQUISA-E-DESENVOLVIMENTO") {
            for (const l of all(el, "LINHA-DE-PESQUISA")) {
              const t = attr(l, "TITULO-DA-LINHA-DE-PESQUISA");
              if (t && !linhasSet.has(t.toLowerCase())) {
                linhasSet.set(t.toLowerCase(), { titulo: t, objetivos: attr(l, "OBJETIVOS-LINHA-DE-PESQUISA"), ativa: attr(l, "FLAG-LINHA-DE-PESQUISA-ATIVA") !== "NAO" });
              }
            }
          }
        }
      }
      atividades.sort((a, b) => b.fim - a.fim);

      const atual = vinculos.some((v) => v.atual);
      const ultimoFim = Math.max(0, ...vinculos.map((v) => v.fim), ...atividades.map((a) => (a.fim === 9999 ? 0 : a.fim)));
      out.atuacoes.push({
        instituicao: attr(ap, "NOME-INSTITUICAO"),
        atual,
        ultimoFim,
        vinculos,
        atividades,
      });

      for (const pe of all(ap, "PARTICIPACAO-EM-PROJETO")) {
        for (const pr of all(pe, "PROJETO-DE-PESQUISA")) {
          const nomeProj = attr(pr, "NOME-DO-PROJETO");
          const key = (nomeProj + "|" + attr(pr, "ANO-INICIO")).toLowerCase();
          if (projMap.has(key)) continue;
          const integrantes = all(pr, "INTEGRANTES-DO-PROJETO").map((i) => ({
            nome: attr(i, "NOME-COMPLETO"),
            responsavel: attr(i, "FLAG-RESPONSAVEL") === "SIM",
            id: attr(i, "NRO-ID-CNPQ"),
          }));
          const eu = integrantes.find((i) => i.nome && nomePesquisador && i.nome.toLowerCase() === nomePesquisador.toLowerCase());
          const financiadores = all(pr, "FINANCIADOR-DO-PROJETO").map((f) => attr(f, "NOME-INSTITUICAO")).filter(Boolean);
          projMap.set(key, {
            nome: nomeProj,
            ini: attr(pr, "ANO-INICIO"),
            fim: attr(pr, "ANO-FIM"),
            ano: attr(pr, "ANO-INICIO"),
            periodo: period(attr(pr, "ANO-INICIO"), "", attr(pr, "ANO-FIM"), ""),
            situacao: sentence(attr(pr, "SITUACAO")),
            emAndamento: attr(pr, "SITUACAO") === "EM_ANDAMENTO",
            natureza: NATUREZA_PROJETO[attr(pr, "NATUREZA")] || titleCase(attr(pr, "NATUREZA")),
            descricao: attr(pr, "DESCRICAO-DO-PROJETO"),
            coordenador: !!eu?.responsavel,
            integrantes,
            financiadores: [...new Set(financiadores)],
            instituicao: attr(ap, "NOME-INSTITUICAO"),
          });
        }
      }
    }

    out.atuacoes.sort((a, b) => (b.atual - a.atual) || (b.ultimoFim - a.ultimoFim));
    out.projetos = [...projMap.values()].sort((a, b) =>
      (b.emAndamento - a.emAndamento) || (parseInt(b.ini, 10) || 0) - (parseInt(a.ini, 10) || 0));
    out.linhas = [...linhasSet.values()];
    return out;
  }

  /** Identifica o próprio pesquisador numa lista de autores (por ID ou nome de citação). */
  const keyName = (n) => LD.normalizeSearch(n).replace(/[^a-z]/g, "");
  let selfKeys = new Set();
  let selfId = null;
  const isSelf = (nome, idAutor) => (!!idAutor && idAutor === selfId) || selfKeys.has(keyName(nome));

  /** Normaliza um item de produção (bibliográfica, técnica, etc.). */
  function parseProducao(list) {
    return asArray(decodeDeep(list)).map((p) => {
      const autores = asArray(p.coautores).map((a) => {
        const nome = (a.nomeCitacaoBibliografica || "").replace(/\s*;\s*$/, "").trim();
        return { nome, id: a.nroIdCnpq || null, self: isSelf(nome, a.nroIdCnpq) };
      }).filter((a) => a.nome);
      const cits = {};
      for (const c of asArray(p.citacoes)) {
        if (c.nroCitacoes != null) cits[c.codBaseBibliografica] = { n: c.nroCitacoes, url: c.urlPaginaCitacoes };
      }
      const url = p.urlProducao || p.complementos?.homepage || null;
      const doi = LD.doiFrom(p.urlProducao);
      const cap = asArray(p.capitulosLivro)[0] || null;
      return {
        seq: p.seqProducao,
        categoria: categoriaProducao(p),
        grupo: grupoProducao(p),
        tipo: p.tipoProducao || "",
        subtipo: p.subTipoproducao || "",
        natureza: p.producaoNomeTipo || "",
        titulo: p.tituloProducao || "",
        ano: p.anoProducao || "",
        autores,
        doi,
        url: doi ? `https://doi.org/${doi}` : /^https?:\/\//i.test(url || "") ? url : url && /^www\./i.test(url) ? "https://" + url : null,
        periodico: p.tituloPeriodicoPublic || p.nmePeriodico || "",
        volume: p.numeroVolume || "",
        fasciculo: p.numeroFasciculo || "",
        pagIni: p.numeroPaginaInicial && p.numeroPaginaInicial !== "-" ? p.numeroPaginaInicial : "",
        pagFim: p.numeroPaginaFinal || "",
        evento: p.nomeEvento || "",
        anais: p.tituloDosAnaisOuProcedings || "",
        editora: p.nomeEditora || "",
        cidade: p.cidadeEditora || "",
        issn: p.codIssn || p.complementos?.issnIsbn || "",
        jcr: p.vlrImpacto != null ? Number(p.vlrImpacto) : null,
        jcrAno: p.anoJcr || "",
        idioma: p.complementos?.idioma || "",
        palavrasChave: asArray(p.complementos?.palavrasChave),
        info: p.complementos?.informacoesAdicionais || "",
        tema: p.temaMidiaSocial || "",
        relevante: p.staRelevancia === "SIM",
        citacoes: cits,
        refCapitulo: cap?.referenciaCapituloFormatada || "",
        refLivro: cap?.referenciaLivroFormatada || "",
      };
    }).sort((a, b) => LD.byYearDesc(a, b) || (b.seq || 0) - (a.seq || 0));
  }

  const PAPEL = { ORIENTADOR_PRINCIPAL: "Orientador principal", CO_ORIENTADOR: "Coorientador" };
  function parseOrientacoes(list) {
    return asArray(decodeDeep(list)).map((o) => ({
      situacao: /andamento/i.test(o.tipoOrientacao) ? "Em andamento" : "Concluída",
      tipo: o.tipoProducao || o.codTipoProducao || "Orientação",
      papel: PAPEL[o.tpoOrientacao] || "",
      orientado: o.nomeOrientado || o.nmeAutor || "",
      idOrientado: o.idOrientado || null,
      titulo: o.tituloProducao || "",
      curso: o.curso || "",
      instituicao: o.nomeInstituicaoTese || "",
      fomento: o.nomeInstituicaoFomentoTese || "",
      ano: o.anoProducao || "",
    })).sort(LD.byYearDesc);
  }

  function parseBancas(list) {
    return asArray(decodeDeep(list)).map((b) => ({
      tipo: (b.tipoBanca || "Bancas").replace(/^Participação em bancas? de /i, "").replace(/^./, (c) => c.toUpperCase()),
      nivel: b.tipoProducao || "",
      titulo: b.tituloProducao || "",
      candidato: b.nomeOrientado || "",
      curso: b.curso || "",
      instituicao: b.nomeInstituicaoTese || "",
      ano: b.anoProducao || "",
      membros: asArray(b.coautores).map((a) => ({ nome: a.nomeCitacaoBibliografica, self: isSelf(a.nomeCitacaoBibliografica, a.nroIdCnpq) })),
    })).sort(LD.byYearDesc);
  }

  function parseEventos(list) {
    return asArray(decodeDeep(list)).map((e) => ({
      tipo: e.tipoEvento || "Participação",
      natureza: e.tipoProducao || "",
      titulo: e.tituloProducao || "",
      evento: e.nomeEvento || "",
      ano: e.anoProducao || "",
      url: e.complementos?.homepage || null,
    })).sort(LD.byYearDesc);
  }

  function parsePatentes(list) {
    return asArray(decodeDeep(list)).map((p) => ({
      tipo: p.tpoProducao || "",
      titulo: p.tituloProducao || "",
      ano: p.anoProducao || "",
      registro: p.numeroRegistro || "",
      instituto: p.institutoDeRegistro || "",
      data: p.dataRegistro ? new Date(p.dataRegistro).toLocaleDateString("pt-BR") : "",
      autores: asArray(p.coautores).map((a) => ({ nome: a.nomeCitacaoBibliografica, self: isSelf(a.nomeCitacaoBibliografica, a.nroIdCnpq) })),
      financiadora: p.instituicaoFinanciadora || "",
      descricao: p.complementos?.informacoesAdicionais || "",
      link: p.linkInpi || null,
    })).sort(LD.byYearDesc);
  }

  function parseProjetosInovacao(list) {
    return asArray(decodeDeep(list)).map((p) => ({
      nome: p.txtNomeProjeto || "",
      ini: p.anoInic || "",
      fim: p.anoFim || "",
      ano: p.anoInic || "",
      periodo: period(p.anoInic, "", p.anoFim, ""),
      situacao: sentence(p.tpoSituacao),
      natureza: p.descricaoNatureza || "",
      descricao: p.dscProjeto || "",
    })).sort(LD.byYearDesc);
  }

  function computeStats(m) {
    const bib = m.producao.filter((p) => p.categoria === "bibliografica");
    const artigos = bib.filter((p) => p.grupo === "Artigos completos publicados em periódicos");
    const livrosCap = bib.filter((p) => /Livros|Capítulos/.test(p.grupo));
    const orientConc = m.orientacoes.filter((o) => o.situacao === "Concluída");
    const mestDout = m.orientacoes.filter((o) => /mestrado|doutorado/i.test(o.tipo));
    return {
      artigos: artigos.length,
      livrosCap: livrosCap.length,
      bibliografica: bib.length,
      tecnica: m.producao.filter((p) => p.categoria === "tecnica").length,
      orientacoes: m.orientacoes.length,
      orientacoesConcluidas: orientConc.length,
      orientacoesEmAndamento: m.orientacoes.length - orientConc.length,
      mestradoDoutorado: mestDout.length,
      projetos: m.projetos.length,
      patentes: m.patentes.length,
      artigosComJcr: artigos.filter((a) => a.jcr != null).length,
    };
  }

  LD.model = { build, computeStats, ORDEM_PRODUCAO };
})();

/* ===== src/cite.js ===== */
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

/* ===== src/charts.js ===== */
/* Beautiful Lattes — componentes de visualização (SVG/HTML puros, cores vindas do tema).
 *
 * Regras seguidas (skill dataviz): barras <= 24px com ponta arredondada de 4px e base reta,
 * 2px de espaço entre segmentos empilhados, grade/eixos em linhas finas, legenda sempre que
 * há 2+ séries, rótulos diretos seletivos, tooltip em todas as marcas e visão em tabela.
 * Cores categóricas em ordem fixa: --ld-s1..--ld-s4 (paleta validada para CVD).
 */
(function () {
  "use strict";
  const LD = globalThis.LD;
  const { h } = LD;
  const NS = "http://www.w3.org/2000/svg";

  function s(tag, attrs, ...children) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, String(v));
    for (const c of children) if (c != null) el.append(c);
    return el;
  }

  const fmt = (n) => (n == null || Number.isNaN(n) ? "—" : Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 }));

  /** Passo "bonito" para eixos. */
  function niceStep(max, ticks = 4) {
    if (max <= 0) return 1;
    const raw = max / ticks;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / p;
    const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
    return Math.max(1, step);
  }

  /** Retângulo com pontas superiores arredondadas e base reta. */
  function topRounded(x, y, w, hgt, r) {
    r = Math.min(r, w / 2, hgt);
    return `M${x},${y + hgt}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hgt}Z`;
  }

  /** Redesenha o SVG na largura real do contêiner (texto nunca escala). */
  function responsive(draw, height) {
    const box = h("div", { class: "ld-viz", style: { height: height + "px" } });
    let lastW = 0;
    const render = () => {
      const w = Math.floor(box.clientWidth);
      if (!w || w === lastW) return;
      lastW = w;
      box.replaceChildren(draw(w, height));
    };
    const ro = new ResizeObserver(() => requestAnimationFrame(render));
    ro.observe(box);
    return box;
  }

  function legend(series) {
    return h("div", { class: "ld-legend" },
      series.map((se) => h("span", null, h("i", { style: { background: `var(${se.color})` } }), se.label)));
  }

  /* ------------------------------------------------------------------ */
  /* Colunas (empilhadas ou simples)                                      */
  /* ------------------------------------------------------------------ */

  /**
   * rows: [{x, [key]: n}], series: [{key, label, color}]
   * opts: {height, onSelect(x), tip(row), labelMax}
   */
  function columns(rows, series, opts = {}) {
    const height = opts.height || 200;
    const draw = (W, H) => {
      const padL = 34, padR = 8, padT = 18, padB = 24;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const totals = rows.map((r) => series.reduce((a, se) => a + (r[se.key] || 0), 0));
      const maxV = Math.max(1, ...totals);
      const step = niceStep(maxV);
      const top = Math.ceil(maxV / step) * step;
      const y = (v) => padT + plotH * (1 - v / top);
      const band = plotW / Math.max(1, rows.length);
      const bw = Math.max(2, Math.min(24, band * 0.68));

      const svg = s("svg", { width: W, height: H, class: "ld-svg", role: "img", "aria-label": opts.label || "Gráfico de colunas" });
      for (let v = 0; v <= top + 1e-9; v += step) {
        svg.append(
          s("line", { x1: padL, x2: W - padR, y1: y(v), y2: y(v), class: v === 0 ? "ld-axis" : "ld-grid" }),
          s("text", { x: padL - 6, y: y(v) + 3.5, class: "ld-tick", "text-anchor": "end" }, fmt(v)));
      }
      const every = Math.max(1, Math.ceil((rows.length * 34) / plotW));
      const imax = totals.indexOf(Math.max(...totals));

      rows.forEach((r, i) => {
        const cx = padL + band * i + band / 2;
        const x = cx - bw / 2;
        const g = s("g", { class: "ld-col", tabindex: 0, "data-tip": opts.tip ? opts.tip(r) : "" });
        g.append(s("rect", { x: padL + band * i, y: padT, width: band, height: plotH, class: "ld-hit" }));
        let acc = 0;
        const segs = series.filter((se) => (r[se.key] || 0) > 0);
        segs.forEach((se, k) => {
          const v = r[se.key];
          const y0 = y(acc + v), y1 = y(acc);
          let hh = y1 - y0;
          if (k > 0) hh -= 2; // espaço de 2px entre segmentos
          if (hh <= 0.5) { acc += v; return; }
          const isTop = k === segs.length - 1;
          g.append(isTop
            ? s("path", { d: topRounded(x, y0, bw, hh, 4), style: `fill:var(${se.color})` })
            : s("rect", { x, y: y0, width: bw, height: hh, style: `fill:var(${se.color})` }));
          acc += v;
        });
        if (i % every === 0 || i === rows.length - 1) {
          g.append(s("text", { x: cx, y: H - 7, class: "ld-tick", "text-anchor": "middle" }, String(r.x)));
        }
        if (opts.labelMax !== false && i === imax && totals[i] > 0) {
          g.append(s("text", { x: cx, y: y(totals[i]) - 5, class: "ld-vlabel", "text-anchor": "middle" }, fmt(totals[i])));
        }
        if (opts.onSelect) {
          g.classList.add("is-clickable");
          g.addEventListener("click", () => opts.onSelect(r.x));
          g.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), opts.onSelect(r.x)));
        }
        svg.append(g);
      });
      return svg;
    };
    return h("div", null, responsive(draw, height), series.length > 1 ? legend(series) : null);
  }

  /* ------------------------------------------------------------------ */
  /* Barras horizontais ranqueadas (HTML)                                 */
  /* ------------------------------------------------------------------ */

  /** items: [{label, value, tip, onClick, sub}] — série única (cor --ld-s1). */
  function hbars(items, opts = {}) {
    const max = Math.max(1, ...items.map((i) => i.value));
    return h("ol", { class: "ld-hbars" }, items.map((it) => {
      const row = h("li", { class: "ld-hbar" + (it.onClick ? " is-clickable" : ""), tabindex: 0, "data-tip": it.tip || "" },
        h("span", { class: "ld-hbar-label", title: it.label }, it.label),
        h("span", { class: "ld-hbar-track" }, h("span", { class: "ld-hbar-fill", style: { width: `${(it.value / max) * 100}%`, background: `var(${opts.color || "--ld-s1"})` } })),
        h("span", { class: "ld-hbar-val" }, fmt(it.value)));
      if (it.onClick) {
        row.addEventListener("click", it.onClick);
        row.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), it.onClick()));
      }
      return row;
    }));
  }

  /* ------------------------------------------------------------------ */
  /* Barra segmentada (parte de um todo, <= 6 partes)                     */
  /* ------------------------------------------------------------------ */

  /** parts: [{label, value, color}] */
  function segmented(parts) {
    const total = parts.reduce((a, p) => a + p.value, 0);
    if (!total) return null;
    const bar = h("div", { class: "ld-seg-bar", role: "img",
      "aria-label": parts.map((p) => `${p.label}: ${p.value} (${Math.round((p.value / total) * 100)}%)`).join("; ") });
    for (const p of parts) {
      if (!p.value) continue;
      const pct = (p.value / total) * 100;
      const label = `${Math.round(pct)}%`;
      // só imprime o rótulo se couber (~8px por caractere + respiro)
      bar.append(h("div", {
        class: "ld-seg-part", tabindex: 0, style: { flexGrow: String(p.value), background: `var(${p.color})` }, "data-c": p.color,
        "data-tip": `${p.label}\n${p.value} de ${total} (${label})`, "data-w": pct,
      }, h("span", { class: "ld-seg-txt", dataset: { need: String(label.length * 8 + 14) } }, label)));
    }
    // esconde rótulos que não cabem, após o layout
    requestAnimationFrame(function fit() {
      if (!bar.isConnected) return requestAnimationFrame(fit);
      bar.querySelectorAll(".ld-seg-part").forEach((el) => {
        const t = el.firstChild;
        t.style.visibility = el.clientWidth >= Number(t.dataset.need) ? "visible" : "hidden";
      });
    });
    // legenda com a contagem de cada parte (as porcentagens já estão na barra)
    return h("div", null, bar, legend(parts.filter((p) => p.value).map((p) => ({ ...p, label: `${p.label} · ${p.value}` }))));
  }

  /* ------------------------------------------------------------------ */
  /* Linha do tempo (projetos)                                            */
  /* ------------------------------------------------------------------ */

  /** rows: [{label, ini, fim, color, strong, tip}], from/to: anos */
  function gantt(rows, from, to, cats) {
    const span = Math.max(1, to - from + 1);
    const pos = (y) => ((y - from) / span) * 100;
    const ticks = [];
    const every = Math.max(1, Math.ceil(span / 10));
    for (let y = from; y <= to; y += every) ticks.push(y);
    return h("div", { class: "ld-gantt" },
      h("div", { class: "ld-gantt-axis" },
        h("span", { class: "ld-gantt-label" }),
        h("span", { class: "ld-gantt-track" }, ticks.map((t) => h("span", { class: "ld-gantt-tick", style: { left: pos(t) + "%" } }, String(t))))),
      rows.map((r) =>
        h("div", { class: "ld-gantt-row", tabindex: 0, "data-tip": r.tip || "" },
          h("span", { class: "ld-gantt-label" + (r.strong ? " is-strong" : ""), title: r.label }, r.label),
          h("span", { class: "ld-gantt-track" },
            ticks.map((t) => h("span", { class: "ld-gantt-grid", style: { left: pos(t) + "%" } })),
            h("span", { class: "ld-gantt-bar" + (r.open ? " is-open" : ""), style: {
              left: pos(Math.max(from, r.ini)) + "%",
              width: Math.max(1.2, pos(Math.min(to, r.fim) + 1) - pos(Math.max(from, r.ini))) + "%",
              background: `var(${r.color})`,
            } })))),
      cats && cats.length > 1 ? legend(cats) : null);
  }

  /* ------------------------------------------------------------------ */
  /* Sparkline (tendência num cartão de indicador)                        */
  /* ------------------------------------------------------------------ */

  function sparkline(values, { w = 96, h: H = 28 } = {}) {
    if (values.length < 2) return null;
    const max = Math.max(1, ...values);
    const step = (w - 4) / (values.length - 1);
    const pts = values.map((v, i) => [2 + i * step, 2 + (H - 4) * (1 - v / max)]);
    const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join("");
    const last = pts[pts.length - 1];
    return s("svg", { width: w, height: H, class: "ld-spark", "aria-hidden": "true" },
      s("path", { d: d + `L${last[0]},${H}L2,${H}Z`, class: "ld-spark-area" }),
      s("path", { d, class: "ld-spark-line" }),
      s("circle", { cx: last[0], cy: last[1], r: 3, class: "ld-spark-dot" }));
  }

  /* ------------------------------------------------------------------ */
  /* Tooltip compartilhado                                                */
  /* ------------------------------------------------------------------ */

  /** Liga um tooltip a todos os [data-tip] dentro de root (mouse e teclado). */
  function attachTooltip(root) {
    const tip = h("div", { class: "ld-tip", role: "tooltip", hidden: true });
    root.append(tip);
    let current = null;
    const show = (el, x, y) => {
      const txt = el.getAttribute("data-tip");
      if (!txt) return hide();
      if (current !== el) {
        current = el;
        tip.replaceChildren(...txt.split("\n").map((line, i) => h(i ? "div" : "strong", null, line)));
      }
      tip.hidden = false;
      const r = tip.getBoundingClientRect();
      let left = x + 14, top = y + 14;
      if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
      if (top + r.height > window.innerHeight - 8) top = y - r.height - 14;
      tip.style.left = Math.max(8, left) + "px";
      tip.style.top = Math.max(8, top) + "px";
    };
    const hide = () => { tip.hidden = true; current = null; };
    root.addEventListener("pointermove", (e) => {
      const el = e.target.closest?.("[data-tip]");
      if (el && root.contains(el)) show(el, e.clientX, e.clientY);
      else hide();
    });
    root.addEventListener("pointerleave", hide);
    // Toque: um toque simples não gera pointermove, então mostra o tooltip no pointerdown.
    root.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      const el = e.target.closest?.("[data-tip]");
      if (el && root.contains(el)) show(el, e.clientX, e.clientY);
      else hide();
    });
    root.addEventListener("focusin", (e) => {
      const el = e.target.closest?.("[data-tip]");
      if (!el) return;
      const b = el.getBoundingClientRect();
      show(el, b.left + b.width / 2, b.top + b.height / 2);
    });
    root.addEventListener("focusout", hide);
    window.addEventListener("scroll", hide, { passive: true });
  }

  LD.charts = { columns, hbars, segmented, gantt, sparkline, attachTooltip, fmt };
})();

/* ===== src/analytics.js ===== */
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

/* ===== src/lattinho.js ===== */
/* Beautiful Lattes — easter egg: o Lattinho do Beautiful Lattes.
 *
 * O mesmo personagem da Lattes Metrics (uma folha de currículo de capelo e óculos, com um
 * gráfico de barras no corpo), em outra ferramenta: aqui ele dá dicas do Beautiful Lattes e é
 * desenhado com as cores do tema ativo. Acorda com:
 *   - "lattes" digitado fora de um campo de texto;
 *   - o código Konami (↑ ↑ ↓ ↓ ← → ← → B A);
 *   - 5 cliques rápidos no nome do pesquisador ou na marca da barra superior.
 * Fica ligado (chrome.storage.local "lattinho") até ouvir um "Tchau, Lattinho".
 *
 * Convivência: se a Lattes Metrics também está na página, o teclado acorda o Lattinho dela
 * (ela escuta as mesmas teclas) e os 5 cliques acordam este. Nunca aparecem os dois juntos.
 */
(function () {
  "use strict";
  const LD = globalThis.LD;
  const { h } = LD;

  const DICAS = [
    "Oi! Eu sou o Lattinho do Beautiful Lattes. Vim mostrar como deixar o seu currículo bonito.",
    "São 8 temas, do Painel ao Compacto. Troque na barra de cima e veja o currículo mudar de roupa.",
    "Na Análise, alterne entre os últimos 5 anos, 10 anos ou a carreira toda, como fazem os comitês.",
    "Clique numa coluna de “Produção por ano” e eu mostro só os itens daquele ano.",
    "Clique num periódico ou coautor da Análise para filtrar a lista de produção.",
    "Cada gráfico tem um botão “Tabela” com os números por trás das barras.",
    "Em “Exportar” saem BibTeX, RIS e CSL-JSON para Zotero, Mendeley e EndNote, além de JSON, XML e LaTeX.",
    "Com o Zotero Connector instalado, o ícone dele no navegador já salva todos os artigos desta página.",
    "ABNT, APA ou Vancouver? Escolha em “Referências”, na barra de cima. O “copiar” de cada item segue a escolha.",
    "No celular dá para usar outro tema: escolha “Tema no celular” no ícone da extensão.",
    "“Imprimir” usa uma versão feita para o papel: tudo aberto, fundo branco e numeração de páginas, seja qual for o tema.",
    "Tudo é montado aqui no seu navegador, com a API pública do CNPq. Nada vai para terceiros.",
    "Psiu: com a Lattes Metrics instalada, um aviso abaixo do seu nome abre o painel dela (JCR, Qualis, ficha CAPES) numa janela.",
  ];

  const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  const SVG_NS = "http://www.w3.org/2000/svg";

  // SVG montado com createElementNS (sem innerHTML). Cores vêm de variáveis do tema.
  function svg(tag, attrs, ...kids) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, String(v));
    for (const k of kids) if (k) el.append(k);
    return el;
  }

  function boneco() {
    const ink = "var(--ld-lt-ink)";
    return svg("svg", { viewBox: "0 0 120 150", width: 96, height: 120, "aria-hidden": "true", class: "ld-lt-svg" },
      svg("ellipse", { cx: 60, cy: 144, rx: 30, ry: 5, fill: "rgba(0,0,0,0.14)" }),
      svg("g", { class: "ld-lt-corpo" },
        svg("path", { d: "M28 40 h56 l14 14 v78 a6 6 0 0 1 -6 6 h-64 a6 6 0 0 1 -6 -6 v-86 a6 6 0 0 1 6 -6 z", fill: "var(--ld-lt-paper)", stroke: "var(--ld-lt-line)", "stroke-width": 3 }),
        svg("path", { d: "M84 40 v14 h14", fill: "var(--ld-lt-fold)", stroke: "var(--ld-lt-line)", "stroke-width": 3, "stroke-linejoin": "round" }),
        svg("rect", { x: 38, y: 112, width: 9, height: 16, rx: 1.5, fill: "var(--ld-s2)" }),
        svg("rect", { x: 51, y: 104, width: 9, height: 24, rx: 1.5, fill: "var(--ld-s1)" }),
        svg("rect", { x: 64, y: 94, width: 9, height: 34, rx: 1.5, fill: "var(--ld-s3)" }),
        svg("line", { x1: 34, y1: 129, x2: 80, y2: 129, stroke: "#999", "stroke-width": 1.5 }),
        svg("g", { class: "ld-lt-olhos" },
          svg("circle", { cx: 47, cy: 70, r: 9, fill: "#fff", stroke: ink, "stroke-width": 2.5 }),
          svg("circle", { cx: 73, cy: 70, r: 9, fill: "#fff", stroke: ink, "stroke-width": 2.5 }),
          svg("line", { x1: 56, y1: 70, x2: 64, y2: 70, stroke: ink, "stroke-width": 2.5 }),
          svg("circle", { cx: 49, cy: 71, r: 3.5, fill: "#222" }),
          svg("circle", { cx: 75, cy: 71, r: 3.5, fill: "#222" })),
        svg("path", { d: "M50 86 q10 8 20 0", fill: "none", stroke: ink, "stroke-width": 2.5, "stroke-linecap": "round" }),
        svg("g", { transform: "rotate(-8 60 34)" },
          svg("polygon", { points: "60,18 96,30 60,42 24,30", fill: "#263238" }),
          svg("rect", { x: 46, y: 34, width: 28, height: 9, rx: 2, fill: "#263238" }),
          svg("line", { x1: 90, y1: 30, x2: 92, y2: 46, stroke: "#FFC107", "stroke-width": 2.5 }),
          svg("circle", { cx: 92, cy: 48, r: 3, fill: "#FFC107" }))));
  }

  let ligado = false;
  let getShadow = () => null;
  let indice = 0;

  // A Lattes Metrics marca o <html> ao instalar os gatilhos do Lattinho dela.
  const lmPresente = () => document.documentElement.hasAttribute("data-lm-mascote-ligado");
  const lmVisivel = () => !!document.getElementById("lm-mascote");

  function salvar(v) {
    ligado = v;
    try { chrome.storage.local.set({ lattinho: v }); } catch { /* contexto invalidado */ }
  }

  function remover() {
    getShadow()?.querySelector(".ld-lattinho")?.remove();
  }

  /** Desenha o Lattinho dentro da interface (se ligado e se o da Lattes Metrics não estiver na tela). */
  function attach() {
    const app = getShadow()?.querySelector(".ld-app");
    if (!ligado || !app || app.querySelector(".ld-lattinho") || lmVisivel()) return;
    const dica = h("p", { class: "ld-lt-dica", "aria-live": "polite" });
    const mostrar = () => { dica.textContent = DICAS[indice % DICAS.length]; };
    const proxima = () => { indice++; mostrar(); };
    mostrar();
    const corpo = h("button", { type: "button", class: "ld-lt-boneco", title: "Clique para outra dica", "aria-label": "Outra dica do Lattinho", onclick: proxima });
    corpo.append(boneco());
    const box = h("aside", { class: "ld-lattinho", "aria-label": "Lattinho, o ajudante da extensão" },
      h("div", { class: "ld-lt-balao" },
        dica,
        h("div", { class: "ld-lt-acoes" },
          h("button", { type: "button", class: "ld-btn", onclick: proxima }, "Outra dica"),
          h("button", { type: "button", class: "ld-btn ld-btn-ghost", onclick: () => { salvar(false); box.classList.add("is-saindo"); setTimeout(() => box.remove(), 260); } }, "Tchau, Lattinho"))),
      corpo);
    app.append(box);
  }

  function acordar() {
    if (lmVisivel()) return;
    salvar(true);
    attach();
  }

  const editavel = (el) => !!el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName || ""));

  function init(opts) {
    getShadow = opts.getShadow;
    try {
      chrome.storage.local.get({ lattinho: false }, (s) => { ligado = !!s?.lattinho; attach(); });
    } catch { /* sem storage */ }

    let seq = [], digitado = "";
    document.addEventListener("keydown", (e) => {
      if (!getShadow()) return;
      if (editavel(e.composedPath()[0])) return;
      const k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
      seq = seq.concat(k).slice(-KONAMI.length);
      const konami = seq.join(",") === KONAMI.join(",");
      if (k && k.length === 1) digitado = (digitado + k).slice(-6);
      const palavra = digitado === "lattes";
      if (!konami && !palavra) return;
      seq = []; digitado = "";
      // A Lattes Metrics ouve as mesmas teclas e acorda o Lattinho dela.
      if (lmPresente()) return;
      acordar();
    });

    let cliques = [];
    document.addEventListener("click", (e) => {
      const alvo = e.composedPath()[0];
      if (!alvo?.closest?.(".ld-brand, .ld-name")) return;
      const agora = Date.now();
      cliques = cliques.filter((t) => agora - t < 1500).concat(agora);
      if (cliques.length >= 5) { cliques = []; acordar(); }
    });
  }

  LD.lattinho = { init, attach, remove: remover, DICAS, boneco };
})();

/* ===== src/export.js ===== */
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

/* ===== src/update.js ===== */
/* Beautiful Lattes — aviso de versão nova (instalação manual).
 *
 * Quem instala pela Chrome Web Store recebe as atualizações sozinho: o Chrome põe um
 * "update_url" no manifesto e aqui não se faz nada. Na instalação manual (pasta ou .zip) não
 * há atualização automática, então, no máximo uma vez por dia, a extensão pergunta à API do
 * GitHub qual é a última versão publicada e avisa se houver uma mais nova. Só vai a pergunta
 * (sem dados do usuário nem do currículo), e o aviso pode ser desligado no popup.
 *
 * Usado pelo service worker (que faz a consulta), pelo popup e pelo content script (que só
 * desenha o aviso).
 */
(function () {
  "use strict";
  const LD = (globalThis.LD = globalThis.LD || {});

  const REPO = "LaBiOmicS/beautiful-lattes";
  const API = `https://api.github.com/repos/${REPO}/releases/latest`;
  const PAGE = `https://github.com/${REPO}/releases/latest`;
  const ZIP = `https://github.com/${REPO}/releases/latest/download/beautiful-lattes.zip`;
  const KEY = "blUpdate";            // em chrome.storage.local
  const TTL = 24 * 60 * 60 * 1000;   // uma consulta por dia
  const RETRY = 6 * 60 * 60 * 1000;  // depois de uma falha, tenta de novo em 6 h

  const current = () => globalThis.chrome?.runtime?.getManifest?.().version || "0.0.0";
  const isStoreInstall = () => !!globalThis.chrome?.runtime?.getManifest?.().update_url;

  // "v0.10.1" > "0.9.3"; partes ausentes valem 0; sufixos (-beta) são ignorados.
  function parse(v) {
    return String(v || "").trim().replace(/^v/i, "").split(/[.+-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
  }
  function compare(a, b) {
    const x = parse(a), y = parse(b);
    for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) ? 1 : -1;
    return 0;
  }

  const store = {
    get: () => new Promise((r) => { try { chrome.storage.local.get(KEY, (o) => r(o?.[KEY] || null)); } catch { r(null); } }),
    set: (v) => new Promise((r) => { try { chrome.storage.local.set({ [KEY]: v }, r); } catch { r(); } }),
  };
  const enabled = () => new Promise((r) => {
    try { chrome.storage.sync.get({ updateCheck: true }, (s) => r(s?.updateCheck !== false)); } catch { r(true); }
  });

  // Resultado que as interfaces usam: null quando não se aplica (loja ou aviso desligado).
  function describe(c) {
    if (!c) return null;
    const latest = c.latest || null;
    return {
      current: current(), latest, checkedAt: c.checkedAt || 0, error: !!c.error,
      newer: !!latest && compare(latest, current()) > 0,
      page: c.page || PAGE, zip: ZIP,
    };
  }

  /** Consulta o GitHub (só no service worker ou no popup). force ignora o intervalo de um dia. */
  async function check({ force = false } = {}) {
    if (isStoreInstall() || !(await enabled())) return null;
    const c = await store.get();
    const wait = c?.error ? RETRY : TTL;
    if (!force && c && Date.now() - (c.checkedAt || 0) < wait) return describe(c);
    try {
      const r = await fetch(API, { headers: { Accept: "application/vnd.github+json" }, cache: "no-store", credentials: "omit" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json();
      if (!j?.tag_name) throw new Error("resposta sem tag_name");
      const next = { checkedAt: Date.now(), latest: String(j.tag_name).replace(/^v/i, ""), page: /^https:\/\/github\.com\//.test(j.html_url || "") ? j.html_url : PAGE };
      await store.set(next);
      return describe(next);
    } catch (e) {
      // Sem rede ou limite da API: guarda a falha (mantendo a última versão conhecida).
      const next = { ...(c || {}), checkedAt: Date.now(), error: String(e?.message || e) };
      await store.set(next);
      return describe(next);
    }
  }

  /** Lê o último resultado guardado, sem rede. */
  async function cached() {
    if (isStoreInstall() || !(await enabled())) return null;
    return describe(await store.get());
  }

  // Estado conhecido pela página (preenchido pelo content script); o render desenha o aviso.
  let state = null;

  LD.update = {
    REPO, PAGE, ZIP, KEY, TTL,
    parse, compare, current, isStoreInstall, check, cached, describe,
    get state() { return state; },
    set state(v) { state = v; },
  };
})();

/* ===== src/render.js ===== */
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

  })();
  window.BLVitrine = window.BLVitrine || {};
  window.BLVitrine.versao = "0.7.0";
  window.BLVitrine.css = "/* styles/base.css */\n/* Beautiful Lattes — estilos base (dentro do Shadow DOM). Temas ajustam as variáveis em themes.css. */\n\n:host { all: initial; display: block; }\n\n.ld-app {\n  /* Paleta (padrão = Periódico) */\n  --ld-bg: #f6f8f9;\n  --ld-surface: #ffffff;\n  --ld-text: #1c2b33;\n  --ld-muted: #5d6b73;\n  --ld-faint: #8a979e;\n  --ld-border: #e1e7ea;\n  --ld-accent: #0b6e75;\n  --ld-accent-ink: #ffffff;\n  --ld-accent-soft: #e3f1f2;\n  --ld-link: #0b6e75;\n  --ld-self: #0b4f54;\n  --ld-c1: #0b6e75;\n  --ld-c2: #7fb7bb;\n  --ld-c3: #e0a458;\n  --ld-toolbar-bg: #1c2b33;\n  --ld-toolbar-ink: #e9eef0;\n\n  /* Tipografia */\n  --ld-font-body: \"BL Source Serif\", \"Source Serif 4\", \"Source Serif Pro\", Charter, \"Iowan Old Style\", Georgia, serif;\n  --ld-font-head: \"BL Inter\", Inter, \"Helvetica Neue\", \"Segoe UI\", system-ui, -apple-system, Arial, sans-serif;\n  --ld-font-ui: \"BL Inter\", Inter, \"Segoe UI\", system-ui, -apple-system, Arial, sans-serif;\n  --ld-font-mono: \"IBM Plex Mono\", ui-monospace, \"SFMono-Regular\", Menlo, Consolas, monospace;\n  --ld-size: 16px;\n  --ld-small: 0.86em;\n  --ld-lh: 1.6;\n  --ld-h1: 2rem;\n  --ld-h2: 1.05rem;\n  --ld-h2-transform: uppercase;\n  --ld-h2-spacing: 0.08em;\n\n  /* Medidas */\n  --ld-radius: 10px;\n  --ld-maxw: 1240px;\n  --ld-side-w: 300px;\n  --ld-gap: 40px;\n  --ld-section-gap: 44px;\n  --ld-item-gap: 12px;\n  --ld-year-w: 3.4em;\n  --ld-photo: 132px;\n\n  font-family: var(--ld-font-body);\n  font-size: var(--ld-size);\n  line-height: var(--ld-lh);\n  color: var(--ld-text);\n  background: var(--ld-bg);\n  min-height: 100vh;\n  -webkit-font-smoothing: antialiased;\n  text-rendering: optimizeLegibility;\n  font-feature-settings: \"kern\", \"liga\", \"onum\" 0;\n}\n\n.ld-app *, .ld-app *::before, .ld-app *::after { box-sizing: border-box; }\n.ld-app a { color: var(--ld-link); text-decoration: none; }\n.ld-app a:hover { text-decoration: underline; text-underline-offset: 2px; }\n.ld-app button { font: inherit; color: inherit; }\n.ld-app p { margin: 0 0 0.75em; }\n.ld-app code { font-family: var(--ld-font-mono); font-size: 0.92em; }\n.ld-app :focus-visible { outline: 2px solid var(--ld-accent); outline-offset: 2px; border-radius: 3px; }\n\n/* ------------------------------------------------------------------ */\n/* Barra de ferramentas                                                 */\n/* ------------------------------------------------------------------ */\n\n.ld-toolbar {\n  position: sticky; top: 0; z-index: 10;\n  display: flex; align-items: center; justify-content: space-between; gap: 16px;\n  padding: 8px 24px;\n  background: var(--ld-toolbar-bg);\n  color: var(--ld-toolbar-ink);\n  font-family: var(--ld-font-ui);\n  font-size: 13px;\n  border-bottom: 1px solid var(--ld-border);\n}\n.ld-brand { display: flex; align-items: center; gap: 10px; font-weight: 600; letter-spacing: 0.01em; white-space: nowrap; }\n.ld-logo {\n  display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 6px;\n  background: var(--ld-accent); color: var(--ld-accent-ink); font-family: var(--ld-font-body); font-weight: 700; font-size: 15px;\n}\n.ld-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }\n.ld-tool { display: inline-flex; align-items: center; gap: 6px; opacity: 0.95; }\n.ld-tool > span { opacity: 0.7; }\n.ld-toolbar .ld-select {\n  background: transparent; color: inherit; border: 1px solid color-mix(in srgb, currentColor 30%, transparent);\n}\n.ld-toolbar .ld-select option { color: #111; background: #fff; }\n.ld-btn {\n  appearance: none; cursor: pointer;\n  border: 1px solid color-mix(in srgb, currentColor 30%, transparent);\n  background: transparent; color: inherit;\n  padding: 5px 12px; border-radius: 6px; font-family: var(--ld-font-ui); font-size: 13px; font-weight: 500;\n}\n.ld-btn:hover { background: color-mix(in srgb, currentColor 12%, transparent); }\n.ld-btn-ghost { border-color: transparent; text-decoration: underline; text-underline-offset: 3px; }\n/* Aviso de versão nova (instalação manual): pílula discreta na barra, com ponto vermelho. */\n.ld-app a.ld-update {\n  display: inline-flex; align-items: center; gap: 6px; white-space: nowrap;\n  padding: 4px 10px; border-radius: 999px; font-family: var(--ld-font-ui); font-size: 12px; font-weight: 600;\n  color: inherit; border: 1px solid color-mix(in srgb, #d93025 45%, transparent);\n  background: color-mix(in srgb, #d93025 9%, transparent); text-decoration: none;\n}\n.ld-app a.ld-update:hover { background: color-mix(in srgb, #d93025 16%, transparent); text-decoration: none; }\n.ld-update-dot { width: 7px; height: 7px; border-radius: 50%; background: #d93025; flex: none; }\n.ld-update-short { display: none; }\n\n/* ------------------------------------------------------------------ */\n/* Layout                                                               */\n/* ------------------------------------------------------------------ */\n\n/* Cabeçalho (perfil + citações), largura total acima da grade. */\n.ld-hero { max-width: var(--ld-maxw); margin: 0 auto; padding: 32px 28px 0; }\n.ld-hero-inner {\n  display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, 340px);\n  gap: 18px 48px; align-items: center;\n}\n.ld-hero-inner > :only-child { grid-column: 1 / -1; }\n\n.ld-shell {\n  max-width: var(--ld-maxw);\n  margin: 0 auto;\n  padding: 28px 28px 60px;\n  display: grid;\n  grid-template-columns: var(--ld-side-w) minmax(0, 1fr);\n  gap: var(--ld-gap);\n  align-items: start;\n}\n.ld-side {\n  position: sticky; top: 64px;\n  max-height: calc(100vh - 80px);\n  overflow: auto;\n  scrollbar-width: thin;\n  display: flex; flex-direction: column; gap: 20px;\n}\n.ld-main { min-width: 0; }\n\n/* ------------------------------------------------------------------ */\n/* Perfil                                                               */\n/* ------------------------------------------------------------------ */\n\n.ld-profile { display: flex; flex-direction: row; align-items: center; gap: 24px; min-width: 0; }\n.ld-profile-text { flex: 1; min-width: 0; }\n.ld-photo-wrap:empty { display: none; }\n/* Foto: ver styles/polish.css (formato por tema). */\n.ld-name {\n  margin: 0; font-family: var(--ld-font-head); font-size: var(--ld-h1); line-height: 1.15; font-weight: 700; letter-spacing: -0.015em;\n  text-wrap: balance; overflow-wrap: normal; hyphens: manual;\n}\n/* fitName (render.js): numa linha enquanto couber; senão, linhas equilibradas. */\n.ld-name { min-width: 0; max-width: 100%; }\n.ld-name.is-oneline { white-space: nowrap; }\n.ld-name.is-wrapped { line-height: 1.12; }\n.ld-memoriam { font-weight: 400; font-size: 0.6em; color: var(--ld-muted); }\n.ld-affil { font-family: var(--ld-font-ui); font-size: 14px; color: var(--ld-text); margin-top: 6px; line-height: 1.45; }\n.ld-local { font-family: var(--ld-font-ui); font-size: 13px; color: var(--ld-muted); }\n.ld-ids { display: flex; flex-direction: column; gap: 2px; margin-top: 8px; font-family: var(--ld-font-ui); font-size: 12px; color: var(--ld-muted); }\n.ld-links { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }\n.ld-chip {\n  font-family: var(--ld-font-ui); font-size: 12px; font-weight: 500;\n  padding: 3px 9px; border-radius: 999px; border: 1px solid var(--ld-border); background: var(--ld-surface); color: var(--ld-text) !important;\n}\n.ld-chip:hover { border-color: var(--ld-accent); text-decoration: none !important; }\n.ld-chip-orcid::before { content: \"\"; display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #a6ce39; margin-right: 6px; vertical-align: 1px; }\n\n.ld-metrics { font-family: var(--ld-font-ui); font-size: 12.5px; }\n.ld-metrics table { width: 100%; border-collapse: collapse; }\n.ld-metrics th { text-align: left; font-weight: 600; color: var(--ld-muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; padding: 4px 4px 6px; border-bottom: 1px solid var(--ld-border); }\n.ld-metrics td { padding: 5px 4px; border-bottom: 1px solid var(--ld-border); }\n.ld-metrics a { color: var(--ld-text); }\n.ld-num { text-align: right; font-variant-numeric: tabular-nums; font-family: var(--ld-font-ui); font-size: 12.5px; }\n.ld-metrics th:not(:first-child) { text-align: right; }\n.ld-fine { font-family: var(--ld-font-ui); font-size: 11.5px; color: var(--ld-faint); margin-top: 6px; }\n\n/* Navegação */\n.ld-nav ul { list-style: none; margin: 0; padding: 0; border-left: 1px solid var(--ld-border); }\n.ld-nav button {\n  display: block; width: 100%; text-align: left; cursor: pointer;\n  background: none; border: 0; border-left: 2px solid transparent; margin-left: -1px;\n  padding: 4px 12px; font-family: var(--ld-font-ui); font-size: 13px; color: var(--ld-muted);\n}\n.ld-nav button:hover { color: var(--ld-text); }\n.ld-nav button.is-active { color: var(--ld-accent); border-left-color: var(--ld-accent); font-weight: 600; }\n\n/* ------------------------------------------------------------------ */\n/* Seções                                                               */\n/* ------------------------------------------------------------------ */\n\n.ld-section { margin-bottom: var(--ld-section-gap); scroll-margin-top: 70px; }\n.ld-h2 {\n  display: flex; align-items: baseline; gap: 10px;\n  margin: 0 0 18px; padding-bottom: 8px; border-bottom: 1px solid var(--ld-border);\n  font-family: var(--ld-font-head); font-size: var(--ld-h2); font-weight: 700;\n  text-transform: var(--ld-h2-transform); letter-spacing: var(--ld-h2-spacing); color: var(--ld-text);\n}\n.ld-h3, .ld-cat {\n  display: flex; align-items: baseline; gap: 8px;\n  margin: 22px 0 10px; font-family: var(--ld-font-head); font-size: 1rem; font-weight: 600; color: var(--ld-text);\n}\n.ld-cat { font-size: 1.02rem; margin-top: 26px; }\n.ld-count {\n  font-family: var(--ld-font-ui); font-size: 11px; font-weight: 600; letter-spacing: 0; text-transform: none; font-variant-numeric: tabular-nums;\n  color: var(--ld-muted); background: var(--ld-accent-soft); padding: 1px 7px; border-radius: 999px;\n}\n.ld-prose { max-width: 72ch; }\n.ld-prose p { text-align: justify; hyphens: auto; }\n\n.ld-seg { display: inline-flex; border: 1px solid var(--ld-border); border-radius: 6px; overflow: hidden; margin-bottom: 12px; font-family: var(--ld-font-ui); font-size: 12px; }\n.ld-seg button { background: var(--ld-surface); border: 0; padding: 3px 10px; cursor: pointer; color: var(--ld-muted); }\n.ld-seg button.is-on { background: var(--ld-accent); color: var(--ld-accent-ink); }\n\n/* Indicadores */\n.ld-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; margin-bottom: 18px; }\n.ld-tile { background: var(--ld-surface); border: 1px solid var(--ld-border); border-radius: var(--ld-radius); padding: 12px 14px; }\n.ld-tile-n { font-family: var(--ld-font-head); font-size: 1.7rem; font-weight: 700; line-height: 1.1; color: var(--ld-accent); font-variant-numeric: tabular-nums; }\n.ld-tile-k { font-family: var(--ld-font-ui); font-size: 12px; color: var(--ld-muted); margin-top: 4px; line-height: 1.3; }\n.ld-chart-box { background: var(--ld-surface); border: 1px solid var(--ld-border); border-radius: var(--ld-radius); padding: 14px 16px 10px; }\n.ld-chart-fig { margin: 0; }\n.ld-chart { width: 100%; height: auto; display: block; font-family: var(--ld-font-ui); }\n.ld-chart-grid { stroke: var(--ld-border); stroke-width: 1; }\n.ld-chart-tick { fill: var(--ld-faint); font-size: 10px; }\n.ld-chart-val { fill: var(--ld-muted); font-size: 9.5px; }\n.ld-chart-hit { fill: transparent; }\n.ld-chart-col { cursor: pointer; outline: none; }\n.ld-chart-col:hover .ld-chart-hit, .ld-chart-col:focus .ld-chart-hit { fill: var(--ld-accent-soft); opacity: 0.6; }\n.ld-chart-legend { display: flex; flex-wrap: wrap; gap: 14px; font-family: var(--ld-font-ui); font-size: 12px; color: var(--ld-muted); margin-top: 6px; }\n.ld-chart-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 6px; vertical-align: -1px; }\n\n/* Linha do tempo (formação) */\n.ld-timeline { list-style: none; margin: 0; padding: 0; }\n.ld-tl-item { display: grid; grid-template-columns: 8.5em minmax(0, 1fr); gap: 18px; padding: 10px 0; border-bottom: 1px dashed var(--ld-border); }\n.ld-tl-item:last-child { border-bottom: 0; }\n.ld-tl-when { font-family: var(--ld-font-ui); font-size: 13px; color: var(--ld-muted); font-variant-numeric: tabular-nums; padding-top: 2px; }\n.ld-tl-title { font-family: var(--ld-font-head); font-size: 1rem; }\n.ld-tl-inst { color: var(--ld-text); }\n.ld-tl-desc { margin-top: 2px; color: var(--ld-text); }\n.ld-kw { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }\n\n/* Listas e itens */\n.ld-list { list-style: none; margin: 0; padding: 0; }\n.ld-list-plain li { padding: 6px 0; border-bottom: 1px dashed var(--ld-border); }\n.ld-list-plain li:last-child { border-bottom: 0; }\n.ld-item {\n  display: grid; grid-template-columns: var(--ld-year-w) minmax(0, 1fr); gap: 14px;\n  padding: var(--ld-item-gap) 0; border-bottom: 1px solid color-mix(in srgb, var(--ld-border) 70%, transparent);\n}\n.ld-item:last-child { border-bottom: 0; }\n.ld-year-col { font-family: var(--ld-font-ui); font-size: 12.5px; font-weight: 500; color: var(--ld-faint); padding-top: 3px; font-variant-numeric: tabular-nums; }\n.ld-item-title { font-weight: 600; }\n.ld-item-body { min-width: 0; overflow-wrap: anywhere; }\n.ld-meta { font-family: var(--ld-font-ui); font-size: 12.5px; color: var(--ld-muted); margin-top: 3px; }\n.ld-sep { color: var(--ld-faint); }\n.ld-muted { color: var(--ld-muted); }\n.ld-small { font-size: var(--ld-small); }\n.ld-person { font-weight: 600; color: var(--ld-text); }\na.ld-person { color: var(--ld-link); }\n.ld-crumb { color: var(--ld-faint); }\n.ld-empty { color: var(--ld-muted); font-style: italic; }\n\n/* Referências */\n.ld-ref { display: block; }\n.ld-authors { color: var(--ld-text); }\n.ld-self { color: var(--ld-self); font-weight: 700; }\n.ld-author-link { color: inherit !important; border-bottom: 1px dotted var(--ld-faint); }\n.ld-author-link:hover { text-decoration: none !important; border-bottom-color: var(--ld-accent); }\n.ld-title { font-weight: 600; }\n.ld-venue { font-weight: inherit; }\nstrong.ld-venue { font-weight: 700; }\n/* DOI: parte da referência, mas discreto (cinza, na fonte da interface); a cor do link volta no hover. */\n.ld-doi { font-family: var(--ld-font-ui); font-size: 0.82em; word-break: break-all; color: var(--ld-muted) !important; }\n.ld-doi:hover { color: var(--ld-link) !important; }\n.ld-etal {\n  background: none; border: 0; padding: 0; cursor: pointer; color: var(--ld-link); font-style: italic;\n}\n.ld-badges { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; margin-top: 5px; }\n.ld-tag {\n  display: inline-block; font-family: var(--ld-font-ui); font-size: 11px; font-weight: 500; line-height: 1.5;\n  padding: 0 7px; border-radius: 4px; background: color-mix(in srgb, var(--ld-border) 55%, transparent); color: var(--ld-muted);\n  white-space: nowrap; vertical-align: 1px;\n}\n.ld-tag-accent { background: var(--ld-accent-soft); color: var(--ld-accent); }\n.ld-tag-metric { font-family: var(--ld-font-ui); font-size: 11px; font-variant-numeric: tabular-nums; background: transparent; border: 1px solid var(--ld-border); }\n/* JCR em destaque leve: é o número que mais se procura numa lista de artigos. */\n.ld-tag-metric.ld-tag-jcr { color: var(--ld-accent); border-color: color-mix(in srgb, var(--ld-accent) 30%, var(--ld-border)); background: color-mix(in srgb, var(--ld-accent-soft) 60%, transparent); font-weight: 600; }\na.ld-tag-metric:hover { border-color: var(--ld-accent); text-decoration: none; }\n.ld-copy {\n  margin-left: auto; opacity: 0; transition: opacity 0.15s;\n  font-family: var(--ld-font-ui); font-size: 11px; color: var(--ld-muted);\n  background: none; border: 1px solid var(--ld-border); border-radius: 4px; padding: 0 7px; cursor: pointer;\n}\n.ld-item:hover .ld-copy, .ld-copy:focus { opacity: 1; }\n\n/* Grupos recolhíveis */\n.ld-group { margin: 4px 0 8px; }\n.ld-group > summary, .ld-details > summary { cursor: pointer; list-style: none; }\n.ld-group > summary::-webkit-details-marker, .ld-details > summary::-webkit-details-marker { display: none; }\n.ld-h4 {\n  display: flex; align-items: baseline; gap: 8px; padding: 6px 0;\n  font-family: var(--ld-font-head); font-size: 0.95rem; font-weight: 600; color: var(--ld-text);\n}\n.ld-h4::before, .ld-details > summary::before {\n  content: \"▸\"; display: inline-block; width: 1em; color: var(--ld-faint); transition: transform 0.15s; font-size: 0.85em;\n}\n.ld-group[open] > .ld-h4::before, .ld-details[open] > summary::before { transform: rotate(90deg); }\n.ld-details > summary { font-family: var(--ld-font-ui); font-size: 12.5px; color: var(--ld-muted); padding: 4px 0; }\n.ld-details-inline > summary { display: inline-block; }\n.ld-details-block { margin-top: 10px; }\n.ld-details-block > summary { font-size: 13px; font-weight: 600; color: var(--ld-text); }\n\n.ld-pubs { counter-reset: none; }\n\n.ld-more {\n  margin: 8px 0 0 calc(var(--ld-year-w) + 14px); cursor: pointer;\n  background: none; border: 1px solid var(--ld-border); border-radius: 6px; padding: 4px 12px;\n  font-family: var(--ld-font-ui); font-size: 12px; color: var(--ld-link);\n}\n.ld-more:hover { border-color: var(--ld-accent); }\n\n/* Atuação */\n.ld-job { padding: 14px 0; border-bottom: 1px solid var(--ld-border); }\n.ld-job:last-child { border-bottom: 0; }\n.ld-job-head { display: flex; align-items: baseline; gap: 10px; }\n.ld-job-inst { margin: 0; font-family: var(--ld-font-head); font-size: 1rem; font-weight: 600; }\n.ld-job-vinc { list-style: none; margin: 6px 0 0; padding: 0; }\n.ld-job-vinc li { display: grid; grid-template-columns: 11em minmax(0, 1fr); gap: 14px; padding: 2px 0; }\n.ld-when { font-family: var(--ld-font-ui); font-size: 12.5px; color: var(--ld-muted); font-variant-numeric: tabular-nums; white-space: nowrap; }\n.ld-acts { list-style: none; margin: 4px 0 0; padding: 0 0 0 1em; border-left: 2px solid var(--ld-border); }\n.ld-acts li { padding: 5px 0 5px 10px; }\n\n/* Filtros */\n.ld-filters {\n  position: sticky; top: 46px; z-index: 5;\n  display: flex; flex-wrap: wrap; gap: 8px; align-items: center;\n  padding: 10px 0; margin: -6px 0 4px; background: var(--ld-bg);\n  border-bottom: 1px solid var(--ld-border);\n  font-family: var(--ld-font-ui); font-size: 13px;\n}\n.ld-input, .ld-select {\n  font-family: var(--ld-font-ui); font-size: 13px; color: var(--ld-text);\n  background: var(--ld-surface); border: 1px solid var(--ld-border); border-radius: 6px; padding: 5px 9px;\n}\n.ld-input { flex: 1 1 220px; min-width: 160px; }\n/* Seta própria (na cor do texto, também na barra escura) no lugar da seta nativa, que destoa\n   dos botões ao lado e muda de sistema para sistema. */\n.ld-app .ld-select {\n  appearance: none; -webkit-appearance: none; cursor: pointer; padding-right: 28px;\n  background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%);\n  background-position: calc(100% - 15px) 55%, calc(100% - 10.5px) 55%;\n  background-size: 4.5px 4.5px; background-repeat: no-repeat;\n}\n.ld-input:focus, .ld-select:focus { outline: none; border-color: var(--ld-accent); box-shadow: 0 0 0 3px var(--ld-accent-soft); }\n.ld-check { display: inline-flex; align-items: center; gap: 4px; color: var(--ld-muted); cursor: pointer; }\n.ld-check input { accent-color: var(--ld-accent); }\n.ld-prod-count { margin-left: auto; color: var(--ld-faint); font-size: 12px; font-family: var(--ld-font-ui); font-variant-numeric: tabular-nums; white-space: nowrap; }\n\n/* Tabelas */\n.ld-table { border-collapse: collapse; font-family: var(--ld-font-ui); font-size: 13px; min-width: 60%; }\n.ld-table th, .ld-table td { text-align: left; padding: 5px 14px 5px 0; border-bottom: 1px solid var(--ld-border); }\n.ld-table th { font-size: 11px; color: var(--ld-muted); text-transform: uppercase; letter-spacing: 0.04em; font-weight: 600; }\n\n/* Rodapé */\n.ld-footer { margin-top: 60px; padding-top: 16px; border-top: 1px solid var(--ld-border); font-family: var(--ld-font-ui); font-size: 12px; color: var(--ld-faint); }\n\n/* Carregamento */\n.ld-loading { display: grid; place-items: center; align-content: center; gap: 6px; min-height: 70vh; font-family: var(--ld-font-ui); text-align: center; padding: 20px; }\n.ld-spinner { width: 34px; height: 34px; border-radius: 50%; border: 3px solid var(--ld-border); border-top-color: var(--ld-accent); animation: ld-spin 0.9s linear infinite; margin-bottom: 8px; }\n.ld-loading .ld-btn { color: var(--ld-text); }\n@keyframes ld-spin { to { transform: rotate(360deg); } }\n\n/* ------------------------------------------------------------------ */\n/* Responsivo                                                           */\n/* ------------------------------------------------------------------ */\n\n@media (max-width: 960px) {\n  .ld-hero { padding: 24px 16px 0; }\n  .ld-hero-inner { grid-template-columns: 1fr; }\n  .ld-shell { grid-template-columns: 1fr; padding: 20px 16px 40px; gap: 24px; }\n  .ld-side { position: static; max-height: none; overflow: visible; }\n  .ld-nav { display: none; }\n  .ld-toolbar { flex-direction: column; align-items: flex-start; padding: 8px 16px; }\n  .ld-filters { top: 0; position: static; }\n  .ld-tl-item { grid-template-columns: 1fr; gap: 2px; }\n  .ld-job-vinc li { grid-template-columns: 1fr; gap: 0; }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .ld-app * { transition: none !important; animation: none !important; scroll-behavior: auto !important; }\n}\n\n/* ------------------------------------------------------------------ */\n/* Impressão                                                            */\n/* ------------------------------------------------------------------ */\n\n@media print {\n  .ld-app { background: #fff !important; color: #000; font-size: 10.5pt; min-height: 0; }\n  .ld-toolbar, .ld-nav, .ld-filters, .ld-more, .ld-copy, .ld-seg, .ld-fine, .ld-chart-box { display: none !important; }\n  .ld-shell { display: block; max-width: none; padding: 0; }\n  .ld-side { display: none !important; }\n  .ld-hero { padding: 0 0 14px; max-width: none; }\n  .ld-profile { flex-direction: row; align-items: center; gap: 18px; }\n  .ld-section { break-inside: auto; margin-bottom: 22px; }\n  .ld-h2, .ld-h3, .ld-h4 { break-after: avoid; }\n  .ld-item, .ld-tl-item, .ld-job { break-inside: avoid; }\n  .ld-tile { border-color: #ccc; }\n  .ld-app a { color: inherit; }\n  .ld-group > summary::before, .ld-details > summary::before { display: none; }\n}\n\n/* --- Ajustes de referências e listas --- */\n.ld-item { position: relative; }\n.ld-pub .ld-item-body { padding-right: 56px; }\n.ld-copy { position: absolute; right: 0; top: calc(var(--ld-item-gap) + 2px); margin: 0; }\n.ld-ref-abnt .ld-title { font-weight: 400; }\n.ld-ref-apa .ld-title, .ld-ref-vancouver .ld-title { font-weight: 600; }\n.ld-doi { word-break: normal; overflow-wrap: anywhere; }\n.ld-prose p { text-align: left; }\n.ld-linhas { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); column-gap: 28px; }\n.ld-linhas li { font-size: 0.95em; }\n.ld-bullets { margin: 0 0 8px; padding-left: 1.2em; }\n.ld-bullets li { margin: 3px 0; }\n.ld-bullets li::marker { color: var(--ld-accent); }\n\n/* styles/analytics.css */\n/* Beautiful Lattes — painel de análise (indicadores, cartões, gráficos, tooltip). */\n\n.ld-app {\n  /* Séries categóricas em ordem fixa — paleta validada (CVD ΔE >= 11 entre vizinhas). */\n  --ld-s1: #257de0;\n  --ld-s2: #f47230;\n  --ld-s3: #00b894;\n  --ld-s4: #f2a600;\n  --ld-on-s: #ffffff;      /* texto dentro de s1..s3 */\n  --ld-on-s4: #0b0b0b;     /* texto dentro de s4 (amarelo) */\n  --ld-gridline: #e7e7e7;\n  --ld-axisline: #c2c2c2;\n  --ld-tip-bg: #191919;\n  --ld-tip-ink: #f5f5f5;\n  --ld-card-bg: var(--ld-surface);\n  --ld-card-border: var(--ld-border);\n  --ld-card-radius: var(--ld-radius);\n}\n\n/* ------------------------------ Cabeçalho ------------------------------ */\n\n.ld-analytics-head {\n  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 20px;\n  margin-bottom: 16px; border-bottom: 1px solid var(--ld-border); padding-bottom: 10px;\n}\n.ld-analytics-head .ld-h2 { border: 0; margin: 0; padding: 0; }\n.ld-window-wrap { display: flex; align-items: center; gap: 10px; font-family: var(--ld-font-ui); }\n.ld-window { margin: 0; }\n.ld-app .ld-window button { padding: 4px 12px; font-size: 12.5px; }\n.ld-window-range { font-family: var(--ld-font-ui); font-size: 12px; font-weight: 500; color: var(--ld-faint); font-variant-numeric: tabular-nums; }\n\n/* ------------------------------ Indicadores ---------------------------- */\n\n/* 4 colunas (8 indicadores = 4 + 4) ou 2 em espaços estreitos, para não sobrar cartão órfão. */\n.ld-section-analytics { container-type: inline-size; }\n.ld-kpis { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }\n@container (min-width: 720px) { .ld-kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); } }\n.ld-kpi {\n  background: var(--ld-card-bg); border: 1px solid var(--ld-card-border); border-radius: var(--ld-card-radius);\n  padding: 14px 16px 12px; font-family: var(--ld-font-ui); min-width: 0;\n}\n.ld-kpi-label { font-size: 12.5px; color: var(--ld-muted); font-weight: 500; }\n.ld-kpi-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; margin-top: 4px; }\n.ld-kpi-value { font-size: 28px; line-height: 1.1; font-weight: 650; color: var(--ld-text); letter-spacing: -0.02em; }\n.ld-kpi-sub { font-size: 11.5px; color: var(--ld-faint); margin-top: 6px; line-height: 1.35; }\n.ld-spark { flex: none; overflow: visible; }\n.ld-spark-line { fill: none; stroke: var(--ld-s1); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }\n.ld-spark-area { fill: var(--ld-s1); opacity: 0.1; }\n.ld-spark-dot { fill: var(--ld-s1); stroke: var(--ld-card-bg); stroke-width: 2; }\n\n/* ------------------------------ Cartões -------------------------------- */\n\n.ld-bento { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 14px; }\n.ld-span-12 { grid-column: span 12; }\n.ld-span-6 { grid-column: span 6; }\n.ld-span-4 { grid-column: span 4; }\n@media (max-width: 1100px) { .ld-span-6, .ld-span-4 { grid-column: span 12; } }\n\n.ld-card {\n  background: var(--ld-card-bg); border: 1px solid var(--ld-card-border); border-radius: var(--ld-card-radius);\n  padding: 16px 18px 14px; min-width: 0; font-family: var(--ld-font-ui);\n}\n.ld-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 12px; }\n.ld-card-title { margin: 0; font-family: var(--ld-font-ui); font-size: 14px; font-weight: 600; color: var(--ld-text); }\n.ld-card-sub { margin: 2px 0 0 !important; font-size: 12px; color: var(--ld-muted); }\n.ld-app .ld-card-toggle {\n  flex: none; cursor: pointer; font-family: var(--ld-font-ui); font-size: 11.5px; color: var(--ld-muted);\n  background: transparent; border: 1px solid var(--ld-border); border-radius: 6px; padding: 2px 9px;\n}\n.ld-card-toggle:hover { color: var(--ld-text); border-color: var(--ld-faint); }\n.ld-card-empty { color: var(--ld-faint); font-size: 13px; font-style: italic; margin: 8px 0; }\n.ld-card-table { max-height: 320px; overflow: auto; }\n.ld-table-data { width: 100%; min-width: 0; font-size: 12.5px; }\n.ld-table-data td.ld-num, .ld-table-data th.ld-num { text-align: right; padding-right: 4px; }\n.ld-card [hidden] { display: none !important; }\n\n/* ------------------------------ SVG ------------------------------------ */\n\n.ld-viz { width: 100%; position: relative; }\n.ld-svg { display: block; overflow: visible; font-family: var(--ld-font-ui); }\n.ld-svg .ld-grid { stroke: var(--ld-gridline); stroke-width: 1; shape-rendering: crispEdges; }\n.ld-svg .ld-axis { stroke: var(--ld-axisline); stroke-width: 1; shape-rendering: crispEdges; }\n.ld-svg .ld-tick { fill: var(--ld-muted); font-size: 11px; font-variant-numeric: tabular-nums; }\n.ld-svg .ld-vlabel { fill: var(--ld-text); font-size: 11px; font-weight: 600; }\n.ld-svg .ld-hit { fill: transparent; }\n.ld-col { outline: none; }\n.ld-col.is-clickable { cursor: pointer; }\n.ld-col:hover .ld-hit, .ld-col:focus .ld-hit { fill: color-mix(in srgb, var(--ld-text) 6%, transparent); }\n.ld-col:focus-visible .ld-hit { stroke: var(--ld-accent); stroke-width: 1.5; }\n\n.ld-legend { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-top: 10px; font-family: var(--ld-font-ui); font-size: 12px; color: var(--ld-muted); }\n.ld-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }\n\n/* ------------------------------ Barras ranqueadas ---------------------- */\n\n.ld-hbars { list-style: none; margin: 0; padding: 0; }\n.ld-hbar {\n  display: grid; grid-template-columns: minmax(0, 40%) minmax(0, 1fr) 2.6em; align-items: center; gap: 10px;\n  padding: 4px 6px; margin: 0 -6px; border-radius: 6px; font-size: 12.5px; outline: none;\n}\n.ld-hbar.is-clickable { cursor: pointer; }\n.ld-hbar:hover, .ld-hbar:focus-visible { background: color-mix(in srgb, var(--ld-text) 5%, transparent); }\n.ld-hbar-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ld-text); }\n.ld-hbar-track { height: 12px; display: block; }\n.ld-hbar-fill { display: block; height: 12px; min-width: 3px; border-radius: 0 4px 4px 0; }\n.ld-hbar-val { text-align: right; font-family: var(--ld-font-ui); font-size: 12px; font-weight: 500; color: var(--ld-muted); font-variant-numeric: tabular-nums; }\n\n/* ------------------------------ Barra segmentada ----------------------- */\n\n.ld-seg-bar { display: flex; gap: 2px; height: 28px; margin-top: 8px; }\n.ld-seg-part {\n  min-width: 4px; border-radius: 4px; display: flex; align-items: center; outline: none; flex-basis: 0;\n}\n.ld-seg-part:focus-visible { box-shadow: 0 0 0 2px var(--ld-card-bg), 0 0 0 4px var(--ld-accent); }\n.ld-seg-txt { padding-left: 8px; font-size: 12px; font-weight: 600; color: var(--ld-on-s); white-space: nowrap; visibility: hidden; }\n.ld-seg-part[data-c=\"--ld-s4\"] .ld-seg-txt { color: var(--ld-on-s4); }\n\n/* ------------------------------ Linha do tempo ------------------------- */\n\n.ld-gantt { font-size: 12.5px; }\n.ld-gantt-axis, .ld-gantt-row { display: grid; grid-template-columns: minmax(0, 36%) minmax(0, 1fr); gap: 12px; align-items: center; }\n.ld-gantt-axis { height: 20px; color: var(--ld-muted); font-size: 11px; font-variant-numeric: tabular-nums; }\n.ld-gantt-row { padding: 0 6px; margin: 0 -6px; border-radius: 6px; outline: none; }\n.ld-gantt-row:hover, .ld-gantt-row:focus-visible { background: color-mix(in srgb, var(--ld-text) 5%, transparent); }\n.ld-gantt-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ld-muted); }\n.ld-gantt-label.is-strong { color: var(--ld-text); font-weight: 600; }\n.ld-gantt-track { position: relative; height: 24px; display: block; }\n.ld-gantt-axis .ld-gantt-track { height: 20px; }\n.ld-gantt-tick { position: absolute; top: 2px; transform: translateX(-50%); white-space: nowrap; }\n.ld-gantt-tick:first-child { transform: none; }\n.ld-gantt-grid { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--ld-gridline); }\n.ld-gantt-bar { position: absolute; top: 7px; height: 10px; border-radius: 4px; min-width: 6px; }\n.ld-gantt-bar.is-open { border-radius: 4px 0 0 4px; }\n\n/* ------------------------------ Tooltip -------------------------------- */\n\n.ld-tip {\n  position: fixed; z-index: 1000; pointer-events: none; max-width: 340px;\n  background: var(--ld-tip-bg); color: var(--ld-tip-ink); border-radius: 8px; padding: 8px 11px;\n  font-family: var(--ld-font-ui); font-size: 12px; line-height: 1.45; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);\n}\n.ld-tip strong { display: block; font-weight: 600; margin-bottom: 2px; }\n.ld-tip[hidden] { display: none; }\n\n/* ------------------------------ Impressão ------------------------------ */\n\n@media print {\n  .ld-card-toggle, .ld-window, .ld-tip { display: none !important; }\n  .ld-card, .ld-kpi { break-inside: avoid; }\n  .ld-bento { display: block; }\n  .ld-card { margin-bottom: 10px; }\n}\n\n/* styles/themes.css */\n/* Beautiful Lattes — temas. Cada tema ajusta variáveis e, quando preciso, o layout. */\n\n/* ================================================================== */\n/* Layout \"cabeçalho\" compartilhado (temas de coluna única)            */\n/* ================================================================== */\n\n.ld-app:is([data-theme=\"classico\"], [data-theme=\"suico\"], [data-theme=\"compacto\"], [data-theme=\"moderno\"]) .ld-shell {\n  display: block; padding-top: 20px;\n}\n/* A \"lateral\" vira a linha de seções logo abaixo do cabeçalho. */\n.ld-app:is([data-theme=\"classico\"], [data-theme=\"suico\"], [data-theme=\"compacto\"], [data-theme=\"moderno\"]) .ld-side {\n  position: static; max-height: none; overflow: visible; display: block;\n  margin-bottom: 32px;\n}\n.ld-app:is([data-theme=\"classico\"], [data-theme=\"suico\"], [data-theme=\"compacto\"], [data-theme=\"moderno\"]) .ld-nav ul {\n  display: flex; flex-wrap: wrap; gap: 2px 4px; border: 0; padding-top: 10px; border-top: 1px solid var(--ld-border);\n}\n.ld-app:is([data-theme=\"classico\"], [data-theme=\"suico\"], [data-theme=\"compacto\"], [data-theme=\"moderno\"]) .ld-nav button {\n  border: 0; margin: 0; padding: 2px 8px; border-radius: 4px; width: auto;\n}\n.ld-app:is([data-theme=\"classico\"], [data-theme=\"suico\"], [data-theme=\"compacto\"], [data-theme=\"moderno\"]) .ld-nav button.is-active {\n  background: var(--ld-accent-soft);\n}\n\n/* ================================================================== */\n/* Clássico — serifado, inspirado em currículos LaTeX                   */\n/* ================================================================== */\n\n.ld-app[data-theme=\"classico\"] {\n  --ld-bg: #fbfaf6;\n  --ld-surface: #fffefb;\n  --ld-text: #22201c;\n  --ld-muted: #5f5a52;\n  --ld-faint: #8f887c;\n  --ld-border: #e5e0d5;\n  --ld-accent: #7a1f2b;\n  --ld-accent-soft: #f3e6e3;\n  --ld-link: #7a1f2b;\n  --ld-self: #22201c;\n  --ld-c1: #7a1f2b;\n  --ld-c2: #c69a8f;\n  --ld-c3: #8c8c6a;\n  --ld-toolbar-bg: #22201c;\n  --ld-toolbar-ink: #efe9dd;\n\n  --ld-font-head: \"BL Source Serif\", \"Source Serif 4\", \"Source Serif Pro\", Charter, Georgia, serif;\n  --ld-font-ui: \"BL Source Serif\", \"Source Serif 4\", Charter, Georgia, serif;\n  --ld-size: 17px;\n  --ld-h1: 2.4rem;\n  --ld-h2: 1.15rem;\n  --ld-h2-transform: none;\n  --ld-h2-spacing: 0.06em;\n  --ld-maxw: 920px;\n  --ld-radius: 2px;\n  --ld-photo: 112px;\n  font-feature-settings: \"kern\", \"liga\", \"onum\";\n}\n.ld-app[data-theme=\"classico\"] .ld-name { font-weight: 600; letter-spacing: -0.01em; }\n.ld-app[data-theme=\"classico\"] .ld-h2 {\n  font-variant: small-caps; font-weight: 600; font-size: 1.35rem; color: var(--ld-accent);\n  border-bottom: 0; padding-bottom: 0; display: grid; grid-template-columns: auto auto 1fr; align-items: center;\n}\n.ld-app[data-theme=\"classico\"] .ld-h2::after { content: \"\"; height: 1px; background: var(--ld-accent); opacity: 0.35; margin-left: 6px; }\n.ld-app[data-theme=\"classico\"] .ld-count { background: transparent; color: var(--ld-faint); font-variant: normal; }\n.ld-app[data-theme=\"classico\"] .ld-tile { background: transparent; border: 0; border-left: 2px solid var(--ld-accent); border-radius: 0; padding: 2px 12px; }\n.ld-app[data-theme=\"classico\"] .ld-tile-n { font-weight: 600; }\n.ld-app[data-theme=\"classico\"] .ld-chart-box { background: transparent; border: 0; padding: 0; }\n.ld-app[data-theme=\"classico\"] .ld-title { font-weight: 400; font-style: italic; }\n.ld-app[data-theme=\"classico\"] .ld-item { border-bottom: 0; padding: 6px 0; }\n.ld-app[data-theme=\"classico\"] .ld-year-col { font-family: var(--ld-font-body); font-size: 0.9em; }\n.ld-app[data-theme=\"classico\"] .ld-tag { font-family: var(--ld-font-body); font-style: italic; background: transparent; padding: 0 3px; }\n.ld-app[data-theme=\"classico\"] .ld-tag-metric { border: 0; font-style: normal; font-family: var(--ld-font-ui); }\n.ld-app[data-theme=\"classico\"] .ld-filters { background: var(--ld-bg); }\n\n/* ================================================================== */\n/* Suíço — sans-serif minimalista em grade tipográfica                  */\n/* ================================================================== */\n\n.ld-app[data-theme=\"suico\"] {\n  --ld-bg: #ffffff;\n  --ld-surface: #ffffff;\n  --ld-text: #111111;\n  --ld-muted: #555555;\n  --ld-faint: #8c8c8c;\n  --ld-border: #e6e6e6;\n  --ld-accent: #e0362c;\n  --ld-accent-soft: #fdeceb;\n  --ld-link: #111111;\n  --ld-self: #e0362c;\n  --ld-c1: #111111;\n  --ld-c2: #9e9e9e;\n  --ld-c3: #e0362c;\n  --ld-toolbar-bg: #ffffff;\n  --ld-toolbar-ink: #111111;\n\n  --ld-font-body: \"BL Inter\", Inter, \"Helvetica Neue\", Helvetica, Arial, sans-serif;\n  --ld-font-head: \"BL Inter\", Inter, \"Helvetica Neue\", Helvetica, Arial, sans-serif;\n  --ld-size: 15px;\n  --ld-lh: 1.55;\n  --ld-h1: 2.9rem;\n  --ld-h2: 0.78rem;\n  --ld-h2-spacing: 0.14em;\n  --ld-maxw: 1160px;\n  --ld-radius: 0;\n  --ld-photo: 110px;\n}\n.ld-app[data-theme=\"suico\"] a { text-decoration: underline; text-decoration-color: var(--ld-border); text-underline-offset: 3px; }\n.ld-app[data-theme=\"suico\"] a:hover { text-decoration-color: var(--ld-accent); }\n.ld-app[data-theme=\"suico\"] .ld-name { font-weight: 700; letter-spacing: -0.035em; line-height: 1; }\n.ld-app[data-theme=\"suico\"] .ld-section {\n  display: grid; grid-template-columns: 210px minmax(0, 1fr); column-gap: 32px;\n  border-top: 2px solid var(--ld-text); padding-top: 14px;\n}\n.ld-app[data-theme=\"suico\"] .ld-section > * { grid-column: 2; }\n.ld-app[data-theme=\"suico\"] .ld-section > .ld-h2 {\n  grid-column: 1; grid-row: 1 / span 60; align-self: start; position: sticky; top: 60px;\n  border: 0; margin: 0; padding: 0; color: var(--ld-accent); flex-direction: column; gap: 6px;\n}\n.ld-app[data-theme=\"suico\"] .ld-section > .ld-filters { grid-column: 2; }\n.ld-app[data-theme=\"suico\"] .ld-count { background: transparent; padding: 0; color: var(--ld-faint); }\n.ld-app[data-theme=\"suico\"] .ld-tile { border: 0; border-top: 1px solid var(--ld-text); border-radius: 0; padding: 8px 0 0; }\n.ld-app[data-theme=\"suico\"] .ld-tile-n { color: var(--ld-text); font-size: 2.2rem; letter-spacing: -0.03em; }\n.ld-app[data-theme=\"suico\"] .ld-chart-box { border: 0; padding: 0; }\n.ld-app[data-theme=\"suico\"] .ld-item { border-bottom: 1px solid var(--ld-border); }\n.ld-app[data-theme=\"suico\"] .ld-author-link { text-decoration: none; }\n.ld-app[data-theme=\"suico\"] .ld-tag { border-radius: 0; }\n.ld-app[data-theme=\"suico\"] .ld-toolbar { border-bottom: 2px solid #111; }\n.ld-app[data-theme=\"suico\"] .ld-logo { border-radius: 0; background: var(--ld-accent); }\n.ld-app[data-theme=\"suico\"] .ld-btn, .ld-app[data-theme=\"suico\"] .ld-input, .ld-app[data-theme=\"suico\"] .ld-select { border-radius: 0; }\n@media (max-width: 960px) {\n  .ld-app[data-theme=\"suico\"] .ld-section { display: block; }\n  .ld-app[data-theme=\"suico\"] .ld-section > .ld-h2 { position: static; flex-direction: row; margin-bottom: 12px; }\n}\n\n/* ================================================================== */\n/* Periódico — barra lateral, estilo revista científica (padrão)        */\n/* ================================================================== */\n\n.ld-app[data-theme=\"periodico\"] .ld-main {\n  background: var(--ld-surface); border: 1px solid var(--ld-border); border-radius: var(--ld-radius);\n  padding: 32px 40px;\n}\n.ld-app[data-theme=\"periodico\"] .ld-filters { background: var(--ld-surface); }\n.ld-app[data-theme=\"periodico\"] .ld-h2 { color: var(--ld-accent); border-bottom: 2px solid var(--ld-accent-soft); }\n.ld-app[data-theme=\"periodico\"] .ld-tile { background: var(--ld-bg); border-color: transparent; }\n.ld-app[data-theme=\"periodico\"] .ld-chart-box { background: var(--ld-bg); border-color: transparent; }\n@media (max-width: 960px) {\n  .ld-app[data-theme=\"periodico\"] .ld-main { padding: 20px 16px; }\n}\n\n/* ================================================================== */\n/* Noturno — modo escuro                                                */\n/* ================================================================== */\n\n.ld-app[data-theme=\"noturno\"] {\n  --ld-bg: #12161c;\n  --ld-surface: #181d25;\n  --ld-text: #e6e9ee;\n  --ld-muted: #a3acb9;\n  --ld-faint: #6f7a88;\n  --ld-border: #262d38;\n  --ld-accent: #7cc4ff;\n  --ld-accent-ink: #0d1117;\n  --ld-accent-soft: #1b2b3c;\n  --ld-link: #8fcbff;\n  --ld-self: #ffd28a;\n  --ld-c1: #7cc4ff;\n  --ld-c2: #3e6d93;\n  --ld-c3: #ffb86b;\n  --ld-toolbar-bg: #0d1117;\n  --ld-toolbar-ink: #d7dde5;\n\n  --ld-font-body: \"BL Inter\", Inter, \"Segoe UI\", system-ui, sans-serif;\n  --ld-size: 15.5px;\n  color-scheme: dark;\n  --ld-s1: #338ced;\n  --ld-s2: #e76624;\n  --ld-s3: #00a888;\n  --ld-s4: #d28e05;\n  --ld-on-s4: #ffffff;\n  --ld-gridline: #262d38;\n  --ld-axisline: #3a4250;\n  --ld-tip-bg: #eef0f3;\n  --ld-tip-ink: #12161c;\n}\n.ld-app[data-theme=\"noturno\"] .ld-chip { background: var(--ld-surface); }\n.ld-app[data-theme=\"noturno\"] .ld-h2 { color: var(--ld-text); }\n.ld-app[data-theme=\"noturno\"] .ld-tile-n { color: var(--ld-accent); }\n.ld-app[data-theme=\"noturno\"] .ld-title { color: #f2f4f7; }\n\n/* ================================================================== */\n/* Compacto — denso, ideal para impressão                               */\n/* ================================================================== */\n\n.ld-app[data-theme=\"compacto\"] {\n  --ld-bg: #ffffff;\n  --ld-surface: #ffffff;\n  --ld-text: #202020;\n  --ld-muted: #555b63;\n  --ld-faint: #8a9099;\n  --ld-border: #e4e6ea;\n  --ld-accent: #2f4b7c;\n  --ld-accent-soft: #e8edf6;\n  --ld-link: #2f4b7c;\n  --ld-self: #2f4b7c;\n  --ld-c1: #2f4b7c;\n  --ld-c2: #8fa3c7;\n  --ld-c3: #c9a25a;\n  --ld-toolbar-bg: #2f4b7c;\n  --ld-toolbar-ink: #ffffff;\n\n  --ld-font-body: \"BL Source Serif\", \"Source Serif 4\", Charter, Georgia, serif;\n  --ld-size: 13.5px;\n  --ld-small: 0.92em;\n  --ld-lh: 1.42;\n  --ld-h1: 1.6rem;\n  --ld-h2: 0.82rem;\n  --ld-maxw: 1080px;\n  --ld-section-gap: 22px;\n  --ld-item-gap: 3px;\n  --ld-year-w: 2.9em;\n  --ld-photo: 72px;\n  --ld-radius: 4px;\n}\n.ld-app[data-theme=\"compacto\"] .ld-hero { padding-top: 20px; }\n.ld-app[data-theme=\"compacto\"] .ld-shell { padding-top: 14px; }\n.ld-app[data-theme=\"compacto\"] .ld-side { margin-bottom: 18px; }\n.ld-app[data-theme=\"compacto\"] .ld-h2 { margin-bottom: 8px; padding-bottom: 4px; background: var(--ld-accent-soft); padding: 4px 8px; border: 0; color: var(--ld-accent); }\n.ld-app[data-theme=\"compacto\"] .ld-h3, .ld-app[data-theme=\"compacto\"] .ld-cat { margin: 10px 0 4px; font-size: 0.95rem; }\n.ld-app[data-theme=\"compacto\"] .ld-h4 { padding: 2px 0; font-size: 0.9rem; }\n.ld-app[data-theme=\"compacto\"] .ld-item { border-bottom: 0; }\n.ld-app[data-theme=\"compacto\"] .ld-tiles { grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 6px; }\n.ld-app[data-theme=\"compacto\"] .ld-tile { padding: 6px 8px; }\n.ld-app[data-theme=\"compacto\"] .ld-tile-n { font-size: 1.2rem; }\n.ld-app[data-theme=\"compacto\"] .ld-tl-item { padding: 4px 0; grid-template-columns: 7.5em minmax(0, 1fr); }\n.ld-app[data-theme=\"compacto\"] .ld-job { padding: 6px 0; }\n.ld-app[data-theme=\"compacto\"] .ld-badges { margin-top: 1px; }\n.ld-app[data-theme=\"compacto\"] .ld-prose p { margin-bottom: 0.4em; }\n.ld-app[data-theme=\"compacto\"] .ld-chart-box { padding: 8px 10px 4px; }\n\n/* ================================================================== */\n/* Lattes antigo — o visual da Plataforma Lattes de antes de 2024       */\n/* (fundo azul-acinzentado, cartão branco com sombra, Tahoma, títulos   */\n/* em #326C99). Mesma estrutura dos outros temas; só muda o estilo.     */\n/* ================================================================== */\n\n.ld-app[data-theme=\"lattes-antigo\"] {\n  --ld-bg: #e1eaf2;\n  --ld-surface: #ffffff;\n  --ld-text: #333333;\n  --ld-muted: #666666;\n  --ld-faint: #888888;\n  --ld-border: #c5d8e6;\n  --ld-accent: #326c99;\n  --ld-accent-ink: #ffffff;\n  --ld-accent-soft: #e1eaf2;\n  --ld-link: #1d66ad;\n  --ld-self: #000000;\n  --ld-c1: #326c99;\n  --ld-c2: #a6c0d9;\n  --ld-c3: #ffb515;\n  --ld-toolbar-bg: #ffffff;\n  --ld-toolbar-ink: #333333;\n  /* séries dos gráficos: as cores das legendas dos gráficos antigos, escurecidas para leitura */\n  --ld-s1: #326c99;\n  --ld-s2: #d62f2f;\n  --ld-s3: #5f8a00;\n  --ld-s4: #ffb515;\n  --ld-on-s4: #0b0b0b;\n  --ld-gridline: #dde6ee;\n  --ld-axisline: #a6c0d9;\n  --ld-card-bg: #f4f8fb;\n  --ld-card-border: #c5d8e6;\n\n  --ld-font-body: Tahoma, Geneva, Verdana, \"DejaVu Sans\", sans-serif;\n  --ld-font-head: Tahoma, Geneva, Verdana, \"DejaVu Sans\", sans-serif;\n  --ld-font-ui: Tahoma, Geneva, Verdana, \"DejaVu Sans\", sans-serif;\n  --ld-size: 13px;\n  --ld-lh: 1.5;\n  --ld-h1: 1.55rem;\n  --ld-h2: 18px;\n  --ld-h2-transform: none;\n  --ld-h2-spacing: 0;\n  --ld-radius: 4px;\n  --ld-maxw: 1180px;\n  --ld-side-w: 240px;\n  --ld-gap: 16px;\n  --ld-section-gap: 30px;\n  --ld-item-gap: 5px;\n  --ld-year-w: 3.6em;\n  /* foto: 95 px, cantos de 8 px e filete azul, como era */\n  --ld-photo: 95px;\n  --ld-photo-radius: 8px;\n  --ld-photo-pad: 0px;\n  --ld-photo-ring: #a0bad5;\n  -webkit-font-smoothing: auto;\n}\n.ld-app[data-theme=\"lattes-antigo\"] .ld-photo { border: 1px solid #a0bad5; box-shadow: none; }\n\n/* Cabeçalho: faixa branca com filete azul embaixo. */\n.ld-app[data-theme=\"lattes-antigo\"] .ld-toolbar { border-bottom: 2px solid #01629b; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-brand { color: #326c99; font-weight: 700; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-logo { border-radius: 4px; background: #326c99; font-family: var(--ld-font-ui); font-size: 13px; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-toolbar .ld-btn {\n  background: #efefef; border: 1px solid #aeaeae; border-radius: 3px; color: #555;\n  text-shadow: 1px 1px 0 rgba(255, 255, 255, 0.5); font-size: 12px; padding: 4px 10px;\n}\n.ld-app[data-theme=\"lattes-antigo\"] .ld-toolbar .ld-btn:hover { background: #e2e8ee; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-toolbar .ld-btn-ghost { background: transparent; border-color: transparent; color: #326c99; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-toolbar .ld-select { border-color: #8dafcd; border-radius: 5px; }\n\n/* Perfil, lateral e conteúdo em cartões brancos com a sombra de antes. */\n.ld-app[data-theme=\"lattes-antigo\"] .ld-hero { padding-top: 18px; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-hero-inner,\n.ld-app[data-theme=\"lattes-antigo\"] .ld-side,\n.ld-app[data-theme=\"lattes-antigo\"] .ld-main {\n  background: #ffffff; border-radius: 4px; box-shadow: 1px 1px 3px #a6a6a6;\n}\n.ld-app[data-theme=\"lattes-antigo\"] .ld-hero-inner { padding: 18px 22px; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-shell { padding-top: 16px; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-side { padding: 12px 10px; gap: 14px; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-main { padding: 18px 26px 26px; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-name { font-weight: 700; letter-spacing: 0; color: #333; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-affil { font-size: 12px; color: #333; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-chip { border-radius: 3px; border-color: #a6c0d9; background: #f4f8fb; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-metrics th { text-transform: none; letter-spacing: 0; color: #326c99; border-bottom: 2px solid #d1e0f5; }\n\n/* Menu de seções: links azuis; o item atual em \"botão afundado\", como no menu antigo. */\n.ld-app[data-theme=\"lattes-antigo\"] .ld-nav ul { border-left: 0; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-nav button {\n  border-left: 0; margin: 1px 0; padding: 4px 9px; border-radius: 4px; font-size: 12px; color: #326c99;\n}\n.ld-app[data-theme=\"lattes-antigo\"] .ld-nav button:hover { background: #f0f4f8; color: #2e5469; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-nav button.is-active {\n  background: #d6dfe4; color: #2e5469; font-weight: 700;\n  box-shadow: inset 1px 1px 3px rgba(46, 84, 105, 0.55); text-shadow: -1px 1px 0 #e6ecef;\n}\n\n/* Títulos: o \"title-wrapper\" (18 px, normal, azul) e as faixas de subtítulo. */\n.ld-app[data-theme=\"lattes-antigo\"] .ld-h2 {\n  font-weight: 400; color: #326c99; border-bottom: 1px solid #a6c0d9; padding-bottom: 5px; margin-bottom: 14px;\n}\n.ld-app[data-theme=\"lattes-antigo\"] :is(.ld-h3, .ld-cat) {\n  background: #e1eaf2; color: #326c99; font-size: 12.5px; font-weight: 700; padding: 3px 8px; border-radius: 2px; margin: 18px 0 8px;\n}\n.ld-app[data-theme=\"lattes-antigo\"] .ld-h4 { font-size: 12.5px; font-weight: 700; color: #006699; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-count { background: transparent; color: var(--ld-muted); font-weight: 400; padding: 0; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-count::before { content: \"(\"; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-count::after { content: \")\"; }\n\n/* Resumo: justificado e com recuo de primeira linha. */\n.ld-app[data-theme=\"lattes-antigo\"] .ld-prose p { text-align: justify; text-indent: 20px; line-height: 1.6; }\n\n/* Listas: o ano (ou período) em negrito, alinhado à direita da coluna, sem filetes entre itens. */\n.ld-app[data-theme=\"lattes-antigo\"] .ld-item { border-bottom: 0; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-year-col { text-align: right; font-weight: 700; color: #333; font-size: 12px; padding-top: 1px; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-tl-item { border-bottom: 1px dashed #c8c8c8; }\n.ld-app[data-theme=\"lattes-antigo\"] :is(.ld-tl-when, .ld-when) { font-weight: 700; color: #333; font-size: 12px; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-tl-when { text-align: right; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-tl-title,\n.ld-app[data-theme=\"lattes-antigo\"] .ld-job-inst { font-size: 13px; font-weight: 700; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-job { border-bottom: 1px solid #e1eaf2; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-acts { border-left-color: #c5d8e6; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-title { font-weight: 400; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-author-link { border-bottom: 0; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-author-link:hover { color: #0f8bc8 !important; text-decoration: underline !important; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-tag { border-radius: 3px; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-tag-metric { border-color: #a6c0d9; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-bullets li::marker { color: #326c99; }\n\n/* Indicadores e gráficos: as caixas claras dos antigos \"Indicadores de produção\". */\n.ld-app[data-theme=\"lattes-antigo\"] .ld-analytics-head { border-bottom-color: #a6c0d9; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-analytics-head .ld-h2 { border: 0; padding: 0; margin: 0; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-kpi-value { font-weight: 400; color: #326c99; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-card-title { font-size: 15px; font-weight: 400; color: #337999; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-tile,\n.ld-app[data-theme=\"lattes-antigo\"] .ld-chart-box { background: #f4f8fb; border-color: #c5d8e6; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-tile-n { font-weight: 400; color: #326c99; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-table th { text-transform: none; letter-spacing: 0; color: #333; background: #b3daf3; padding-left: 6px; font-size: 11px; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-table td { padding-left: 6px; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-table tr:hover td { background: #dbeaf9; }\n\n/* Filtros, campos e botões: bordas azuis arredondadas e o botão azul de antes. */\n.ld-app[data-theme=\"lattes-antigo\"] .ld-filters { background: #ffffff; border-bottom-color: #a6c0d9; }\n.ld-app[data-theme=\"lattes-antigo\"] :is(.ld-input, .ld-select) { border-color: #8dafcd; border-radius: 5px; }\n.ld-app[data-theme=\"lattes-antigo\"] :is(.ld-input, .ld-select):focus { box-shadow: 0 0 3px 2px #a6d0eb; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-more {\n  background: #2b9de1; color: #fff; border: 0; border-radius: 4px; box-shadow: 1px 1px 1px #2e5469; font-size: 11px;\n}\n.ld-app[data-theme=\"lattes-antigo\"] .ld-more:hover { background: #2e5469; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-seg { border-color: #8dafcd; }\n.ld-app[data-theme=\"lattes-antigo\"] .ld-footer { border-top-color: #a6c0d9; }\n\n@media (max-width: 960px) {\n  .ld-app[data-theme=\"lattes-antigo\"] .ld-side { background: transparent; box-shadow: none; padding: 0; }\n  .ld-app[data-theme=\"lattes-antigo\"] .ld-main { padding: 14px 14px 20px; }\n}\n\n/* Impressão: os temas escuros imprimem claros. */\n@media print {\n  .ld-app[data-theme=\"noturno\"] {\n    --ld-bg: #fff; --ld-surface: #fff; --ld-text: #111; --ld-muted: #444; --ld-faint: #777; --ld-border: #ddd;\n    --ld-accent: #1f4e79; --ld-accent-soft: #eef3f8; --ld-link: #111; --ld-self: #111;\n  }\n  .ld-app[data-theme=\"periodico\"] .ld-main { border: 0; padding: 0; }\n  .ld-app[data-theme=\"lattes-antigo\"] :is(.ld-hero-inner, .ld-main, .ld-side) { box-shadow: none; padding: 0; }\n  .ld-app[data-theme=\"suico\"] .ld-section > .ld-h2 { position: static; }\n}\n\n/* O painel de análise ocupa a largura toda no tema Suíço. */\n.ld-app[data-theme=\"suico\"] .ld-section-analytics { display: block; }\n.ld-app[data-theme=\"suico\"] .ld-analytics-head .ld-h2 { color: var(--ld-accent); }\n\n/* styles/modern.css */\n/* Beautiful Lattes — temas modernos orientados a dados: Painel, Painel escuro e Moderno. */\n\n/* ================================================================== */\n/* Painel (claro) e Painel escuro — barra lateral + seções em cartões   */\n/* ================================================================== */\n\n.ld-app[data-theme=\"painel\"],\n.ld-app[data-theme=\"painel-escuro\"] {\n  --ld-font-body: \"BL Inter\", Inter, \"Segoe UI\", system-ui, -apple-system, sans-serif;\n  --ld-font-head: \"BL Inter\", Inter, \"Segoe UI\", system-ui, -apple-system, sans-serif;\n  --ld-size: 14.5px;\n  --ld-lh: 1.55;\n  --ld-h1: 1.75rem;\n  --ld-h2: 1.08rem;\n  --ld-h2-transform: none;\n  --ld-h2-spacing: -0.005em;\n  --ld-radius: 14px;\n  --ld-maxw: 1440px;\n  --ld-side-w: 290px;\n  --ld-gap: 24px;\n  --ld-section-gap: 20px;\n  --ld-photo: 96px;\n  --ld-year-w: 3em;\n  font-feature-settings: \"kern\", \"liga\", \"cv11\";\n}\n\n.ld-app[data-theme=\"painel\"] {\n  --ld-bg: #f3f4f7;\n  --ld-surface: #ffffff;\n  --ld-text: #15171c;\n  --ld-muted: #5a6170;\n  --ld-faint: #8a909b;\n  --ld-border: #e3e6eb;\n  --ld-accent: #4f46e5;\n  --ld-accent-ink: #ffffff;\n  --ld-accent-soft: #eef0ff;\n  --ld-link: #4338ca;\n  --ld-self: #4338ca;\n  --ld-toolbar-bg: #ffffff;\n  --ld-toolbar-ink: #15171c;\n}\n\n.ld-app[data-theme=\"painel-escuro\"] {\n  color-scheme: dark;\n  --ld-bg: #0e1116;\n  --ld-surface: #161a21;\n  --ld-text: #e7e9ec;\n  --ld-muted: #a1a9b4;\n  --ld-faint: #6f7884;\n  --ld-border: #262c36;\n  --ld-accent: #8b93ff;\n  --ld-accent-ink: #0e1116;\n  --ld-accent-soft: #1f2340;\n  --ld-link: #a8aeff;\n  --ld-self: #c9ccff;\n  --ld-toolbar-bg: #0e1116;\n  --ld-toolbar-ink: #e7e9ec;\n  /* séries: os mesmos 4 matizes, degraus do modo escuro (validados na superfície #161a21) */\n  --ld-s1: #338ced;\n  --ld-s2: #e76624;\n  --ld-s3: #00a888;\n  --ld-s4: #d28e05;\n  --ld-on-s4: #ffffff;\n  --ld-gridline: #262c36;\n  --ld-axisline: #3a414d;\n  --ld-tip-bg: #eef0f3;\n  --ld-tip-ink: #15171c;\n}\n\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-toolbar {\n  border-bottom: 1px solid var(--ld-border);\n  backdrop-filter: saturate(1.4) blur(8px);\n  background: color-mix(in srgb, var(--ld-toolbar-bg) 88%, transparent);\n}\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-logo { border-radius: 7px; font-family: var(--ld-font-ui); font-size: 13px; }\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-hero { padding-top: 24px; }\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-shell { padding-top: 18px; }\n\n/* Cabeçalho como cartão largo (perfil à esquerda, citações à direita). */\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-hero-inner {\n  background: var(--ld-surface); border: 1px solid var(--ld-border); border-radius: var(--ld-radius);\n  padding: 24px 28px;\n}\n/* Lateral: cartão só com o menu de seções (cabe inteiro na tela). */\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-side {\n  top: 72px; max-height: calc(100vh - 92px);\n  background: var(--ld-surface); border: 1px solid var(--ld-border); border-radius: var(--ld-radius);\n  padding: 12px 10px;\n}\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-name { letter-spacing: -0.025em; }\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-nav ul { border-left: 0; }\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-nav button {\n  border-left: 0; margin: 0; border-radius: 8px; padding: 6px 10px;\n}\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-nav button.is-active { background: var(--ld-accent-soft); }\n\n/* Seções como cartões (o painel de análise já é composto de cartões) */\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-section:not(.ld-section-analytics) {\n  background: var(--ld-surface); border: 1px solid var(--ld-border); border-radius: var(--ld-radius);\n  padding: 22px 26px;\n}\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-h2 { border-bottom: 0; margin-bottom: 12px; padding-bottom: 0; }\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-analytics-head { border-bottom: 0; padding-bottom: 0; }\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-filters { background: var(--ld-surface); top: 56px; }\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-count { background: color-mix(in srgb, var(--ld-text) 7%, transparent); }\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-title { font-weight: 600; }\n/* Painel e Moderno destacam o título (seminegrito) para a lista ser lida de relance; na ABNT o\n   periódico vai em itálico em vez de negrito (a NBR 6023 aceita negrito, itálico ou grifo,\n   desde que uniforme), para não formar uma parede de negrito. */\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"], [data-theme=\"moderno\"]) .ld-ref-abnt strong.ld-venue { font-weight: 500; font-style: italic; }\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-ref { font-size: 14px; }\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-tl-title,\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-job-inst { font-size: 14.5px; }\n.ld-app[data-theme=\"painel\"] .ld-card,\n.ld-app[data-theme=\"painel\"] .ld-kpi { box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04); }\n.ld-app[data-theme=\"painel-escuro\"] .ld-chip { background: var(--ld-surface); }\n\n@media (max-width: 960px) {\n  .ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-section:not(.ld-section-analytics) { padding: 18px 16px; }\n}\n\n/* ================================================================== */\n/* Moderno — coluna única, cabeçalho amplo, leitura arejada             */\n/* ================================================================== */\n\n.ld-app[data-theme=\"moderno\"] {\n  --ld-bg: #ffffff;\n  --ld-surface: #ffffff;\n  --ld-text: #0f172a;\n  --ld-muted: #475569;\n  --ld-faint: #94a3b8;\n  --ld-border: #e2e8f0;\n  --ld-accent: #0f766e;\n  --ld-accent-ink: #ffffff;\n  --ld-accent-soft: #e6f4f2;\n  --ld-link: #0f766e;\n  --ld-self: #0f172a;\n  --ld-toolbar-bg: #ffffff;\n  --ld-toolbar-ink: #0f172a;\n  --ld-card-bg: #f8fafc;\n  --ld-card-border: #eef2f6;\n\n  --ld-font-body: \"BL Source Serif\", \"Source Serif 4\", Charter, Georgia, serif;\n  --ld-font-head: \"BL Inter\", Inter, \"Segoe UI\", system-ui, sans-serif;\n  --ld-size: 16px;\n  --ld-h1: 3rem;\n  --ld-h2: 1.4rem;\n  --ld-h2-transform: none;\n  --ld-h2-spacing: -0.02em;\n  --ld-radius: 12px;\n  --ld-maxw: 1120px;\n  --ld-section-gap: 64px;\n  --ld-photo: 120px;\n}\n.ld-app[data-theme=\"moderno\"] .ld-toolbar {\n  border-bottom: 1px solid var(--ld-border);\n  backdrop-filter: saturate(1.4) blur(8px);\n  background: rgba(255, 255, 255, 0.86);\n}\n.ld-app[data-theme=\"moderno\"] .ld-name { font-size: clamp(2rem, 4vw, 3rem); letter-spacing: -0.035em; line-height: 1.05; }\n.ld-app[data-theme=\"moderno\"] .ld-h2 { border-bottom: 0; padding-bottom: 0; margin-bottom: 20px; }\n.ld-app[data-theme=\"moderno\"] .ld-section > .ld-h2::before,\n.ld-app[data-theme=\"moderno\"] .ld-analytics-head .ld-h2::before {\n  content: \"\"; width: 22px; height: 4px; border-radius: 2px; background: var(--ld-accent); align-self: center; margin-right: 2px;\n}\n.ld-app[data-theme=\"moderno\"] .ld-analytics-head { border-bottom: 0; }\n.ld-app[data-theme=\"moderno\"] .ld-count { background: var(--ld-accent-soft); color: var(--ld-accent); }\n.ld-app[data-theme=\"moderno\"] .ld-nav ul { position: relative; }\n.ld-app[data-theme=\"moderno\"] .ld-item { border-bottom-color: #f1f5f9; }\n.ld-app[data-theme=\"moderno\"] .ld-ref-abnt .ld-title { font-weight: 600; }\n.ld-app[data-theme=\"moderno\"] .ld-filters { background: rgba(255, 255, 255, 0.92); backdrop-filter: blur(6px); top: 48px; }\n.ld-app[data-theme=\"moderno\"] .ld-metrics { background: var(--ld-card-bg); border-radius: var(--ld-radius); padding: 12px 14px; }\n.ld-app[data-theme=\"moderno\"] .ld-hero { padding-top: 48px; }\n.ld-app[data-theme=\"moderno\"] .ld-profile { gap: 28px; }\n\n/* styles/polish.css */\n/* Beautiful Lattes — acabamento: foto, carregamento, detalhes de interação e o painel da\n * Lattes Metrics. Carregado depois dos temas (e antes de mobile.css).\n */\n\n/* ================================================================== */\n/* Foto                                                                 */\n/* ================================================================== */\n/* A foto do Lattes é um retrato pequeno (≈135×170 px). Exibida em 4:5, com o enquadramento\n   puxado para o rosto e largura de até ~108 px, quase sem ampliar. Cada tema muda só o\n   formato (cantos, círculo, moldura), por variáveis. */\n.ld-app {\n  --ld-photo: 108px;\n  --ld-photo-ratio: 4 / 5;\n  --ld-photo-radius: 14px;\n  --ld-photo-pad: 0px;\n  --ld-photo-frame: transparent;\n  --ld-photo-ring: color-mix(in srgb, var(--ld-text) 12%, transparent);\n}\n.ld-photo {\n  display: block; box-sizing: border-box;\n  width: var(--ld-photo); height: auto; aspect-ratio: var(--ld-photo-ratio);\n  object-fit: cover; object-position: 50% 22%;\n  padding: var(--ld-photo-pad); background: var(--ld-photo-frame);\n  border-radius: var(--ld-photo-radius);\n  box-shadow: 0 0 0 1px var(--ld-photo-ring), 0 10px 24px -14px rgba(0, 0, 0, 0.45);\n  opacity: 0; transition: opacity 0.35s ease;\n}\n.ld-photo.is-loaded, .ld-photo-initials { opacity: 1; }\n.ld-photo-initials {\n  display: grid; place-items: center;\n  font-family: var(--ld-font-head); font-weight: 700; font-size: calc(var(--ld-photo) * 0.34);\n  letter-spacing: 0.02em; color: var(--ld-accent); background: var(--ld-accent-soft);\n}\n\n/* Painel / Painel escuro: retrato de cantos suaves, como um cartão. */\n.ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) { --ld-photo: 96px; --ld-photo-radius: 16px; }\n/* Moderno: retrato editorial um pouco maior. */\n.ld-app[data-theme=\"moderno\"] { --ld-photo: 112px; --ld-photo-radius: 18px; }\n/* Clássico: foto 3×4 com moldura de papel, como num currículo impresso. */\n.ld-app[data-theme=\"classico\"] {\n  --ld-photo: 100px; --ld-photo-ratio: 3 / 4; --ld-photo-radius: 2px;\n  --ld-photo-pad: 4px; --ld-photo-frame: #fffdf8; --ld-photo-ring: #d8d0c0;\n}\n/* Suíço: retângulo seco, cores originais. */\n.ld-app[data-theme=\"suico\"] { --ld-photo: 100px; --ld-photo-radius: 0; --ld-photo-ring: transparent; }\n.ld-app[data-theme=\"suico\"] .ld-photo { box-shadow: none; }\n/* Periódico e Noturno: círculo centrado no rosto, com anel na cor do tema. */\n.ld-app:is([data-theme=\"periodico\"], [data-theme=\"noturno\"]) {\n  --ld-photo: 112px; --ld-photo-ratio: 1; --ld-photo-radius: 50%;\n  --ld-photo-pad: 3px; --ld-photo-frame: var(--ld-surface); --ld-photo-ring: var(--ld-accent);\n}\n.ld-app:is([data-theme=\"periodico\"], [data-theme=\"noturno\"]) .ld-photo { object-position: 50% 18%; }\n/* Compacto: miniatura circular. */\n.ld-app[data-theme=\"compacto\"] { --ld-photo: 64px; --ld-photo-ratio: 1; --ld-photo-radius: 50%; }\n.ld-app[data-theme=\"compacto\"] .ld-photo { object-position: 50% 18%; }\n\n/* ================================================================== */\n/* Carregamento (esqueleto)                                             */\n/* ================================================================== */\n.ld-skeleton { min-height: 100vh; }\n.ld-sk {\n  display: block; height: 12px; margin: 0 0 10px; border-radius: 6px;\n  background: linear-gradient(90deg, var(--ld-border) 0%, color-mix(in srgb, var(--ld-border) 40%, var(--ld-surface)) 50%, var(--ld-border) 100%);\n  background-size: 200% 100%;\n  animation: ld-sk-brilho 1.3s ease-in-out infinite;\n}\n.ld-sk-photo { width: var(--ld-photo); aspect-ratio: var(--ld-photo-ratio); height: auto; border-radius: var(--ld-photo-radius); margin: 0; }\n.ld-sk-h1 { height: 26px; margin-bottom: 14px; }\n.ld-sk-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: 6px 0 16px; }\n.ld-sk-tile { height: 86px; margin: 0; border-radius: var(--ld-radius); }\n.ld-sk-chart { height: 220px; border-radius: var(--ld-radius); margin-bottom: 22px; }\n.ld-sk-line { height: 14px; margin-bottom: 14px; }\n.ld-sk-msg { font-family: var(--ld-font-ui); font-size: 13.5px; color: var(--ld-muted); margin: 0 0 14px !important; }\n@keyframes ld-sk-brilho { from { background-position: 100% 0; } to { background-position: -100% 0; } }\n\n/* ================================================================== */\n/* Detalhes de interação                                                */\n/* ================================================================== */\n.ld-app { transition: background-color 0.25s ease, color 0.25s ease; }\n.ld-app ::selection { background: color-mix(in srgb, var(--ld-accent) 26%, transparent); }\n\n/* Item de lista: realce discreto ao passar o mouse (ajuda a ler referências longas). */\n@media (hover: hover) {\n  .ld-app .ld-item { transition: background-color 0.15s ease; border-radius: 6px; }\n  .ld-app .ld-item:hover { background: color-mix(in srgb, var(--ld-accent-soft) 45%, transparent); }\n}\n\n/* Botões e chips: resposta ao toque/clique. */\n.ld-app :is(.ld-btn, .ld-chip, .ld-nav button, .ld-mnav button, .ld-seg button) { transition: background-color 0.15s, border-color 0.15s, color 0.15s, transform 0.1s; }\n.ld-app :is(.ld-btn, .ld-chip, .ld-mnav button):active { transform: translateY(1px); }\n\n/* Voltar ao topo. */\n.ld-totop {\n  position: fixed; left: 18px; bottom: 18px; z-index: 40;\n  width: 40px; height: 40px; border-radius: 50%;\n  display: grid; place-items: center; cursor: pointer;\n  font: 600 18px/1 var(--ld-font-ui); color: var(--ld-accent);\n  background: var(--ld-surface); border: 1px solid var(--ld-border);\n  box-shadow: 0 8px 20px -10px rgba(0, 0, 0, 0.35);\n  opacity: 0; transform: translateY(12px); pointer-events: none;\n  transition: opacity 0.2s, transform 0.2s, border-color 0.15s;\n}\n.ld-totop.is-on { opacity: 1; transform: none; pointer-events: auto; }\n.ld-totop:hover { border-color: var(--ld-accent); }\n\n/* ================================================================== */\n/* Lattes Metrics (painel de outra extensão, via <slot>)                */\n/* ================================================================== */\n/* O painel traz o próprio visual (claro); a moldura o apresenta como um cartão e garante\n   fundo claro também nos temas escuros. */\n/* Aviso: cartão na largura do cabeçalho, logo abaixo dele, com as mesmas bordas. */\n.ld-lm-band { max-width: var(--ld-maxw); margin: 0 auto; padding: 18px 28px 0; }\n.ld-lm-band:has(> .ld-lm-banner[hidden]) { display: none; }\n.ld-lm-banner {\n  display: flex; align-items: center; gap: 14px;\n  padding: 12px 14px 12px 12px;\n  font-family: var(--ld-font-ui); color: var(--ld-text);\n  background: color-mix(in srgb, var(--ld-accent-soft) 70%, var(--ld-surface));\n  border: 1px solid color-mix(in srgb, var(--ld-accent) 22%, var(--ld-border));\n  border-radius: max(var(--ld-radius), 10px);\n}\n.ld-lm-banner[hidden] { display: none !important; }\n.ld-lm-mark {\n  flex: none; display: grid; place-items: center; width: 40px; height: 40px;\n  color: var(--ld-accent-ink); background: var(--ld-accent); border-radius: max(calc(var(--ld-radius) - 2px), 8px);\n}\n.ld-lm-titles { flex: 1; min-width: 0; }\n.ld-lm-titles > * { margin: 0 !important; }\n.ld-lm-banner-t { font-weight: 650; font-size: 14.5px; line-height: 1.3; }\n.ld-lm-titles p:not(.ld-lm-banner-t) { font-size: 12.5px; line-height: 1.4; color: var(--ld-muted); }\n.ld-app .ld-lm-banner .ld-lm-open {\n  flex: none; font-weight: 600; white-space: nowrap;\n  color: var(--ld-accent-ink); background: var(--ld-accent); border-color: var(--ld-accent);\n}\n.ld-app .ld-lm-banner .ld-lm-open:hover { background: color-mix(in srgb, var(--ld-accent) 86%, #000); }\n\n/* Janela: larga, centralizada e igual em todos os temas (só a barra segue as cores do tema). */\n.ld-lm-modal {\n  position: fixed; inset: 0; z-index: 80;\n  display: grid; place-items: center; padding: 24px;\n  visibility: hidden; opacity: 0; pointer-events: none;\n  transition: opacity 0.18s ease, visibility 0s linear 0.18s;\n}\n.ld-lm-modal.is-open { visibility: visible; opacity: 1; pointer-events: auto; transition: opacity 0.18s ease; }\n.ld-lm-backdrop { position: absolute; inset: 0; background: rgba(10, 14, 20, 0.55); backdrop-filter: blur(2px); }\n.ld-lm-window {\n  position: relative; display: flex; flex-direction: column;\n  width: min(1280px, 100%); height: min(100%, 1100px);\n  background: #ffffff; border-radius: 16px; overflow: hidden;\n  box-shadow: 0 30px 80px -20px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(0, 0, 0, 0.08);\n  transform: translateY(10px) scale(0.985); transition: transform 0.2s ease;\n}\n/* Aberta, sem transform: um transform viraria o bloco de contenção dos elementos fixos do\n   painel (as janelas de configurações e relatórios da Lattes Metrics ficam dentro dele). */\n.ld-lm-modal.is-open .ld-lm-window { transform: none; }\n.ld-lm-head {\n  flex: none; display: flex; align-items: center; gap: 12px;\n  padding: 12px 14px 12px 16px; font-family: var(--ld-font-ui);\n  color: var(--ld-text); background: var(--ld-surface); border-bottom: 1px solid var(--ld-border);\n}\n.ld-lm-head h2 { font: 650 16px/1.25 var(--ld-font-ui); letter-spacing: 0; text-transform: none; color: inherit; border: 0; padding: 0; }\n.ld-lm-head h2::before, .ld-lm-head h2::after { display: none !important; }\n.ld-lm-head .ld-lm-mark { width: 34px; height: 34px; }\n.ld-lm-close {\n  flex: none; width: 36px; height: 36px; display: grid; place-items: center; cursor: pointer;\n  font: 500 16px/1 var(--ld-font-ui); color: var(--ld-muted);\n  background: transparent; border: 1px solid var(--ld-border); border-radius: 10px;\n}\n.ld-lm-close:hover { color: var(--ld-text); border-color: var(--ld-accent); }\n.ld-lm-body { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; background: #ffffff; }\n.ld-lm-frame {\n  color-scheme: light; accent-color: auto; caret-color: auto;\n  color: #1b2533; background: #ffffff;\n  font: 400 14px/1.5 Rawline, Raleway, -apple-system, \"Segoe UI\", Roboto, Arial, sans-serif; /* a fonte do Lattes */\n  font-variant: normal; font-feature-settings: normal; font-variation-settings: normal;\n  letter-spacing: normal; word-spacing: normal; text-transform: none; text-align: left;\n  text-indent: 0; text-shadow: none; white-space: normal; hyphens: manual; text-wrap: wrap;\n  -webkit-font-smoothing: auto; forced-color-adjust: auto;\n  padding: 18px 22px 28px; overflow-x: auto;\n}\n\n@media (max-width: 640px) {\n  .ld-sk-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n  .ld-totop { left: 12px; bottom: 12px; width: 38px; height: 38px; }\n  .ld-lm-band { padding: 12px 14px 0; }\n  .ld-lm-banner { flex-wrap: wrap; }\n  .ld-app .ld-lm-banner .ld-lm-open { width: 100%; }\n  .ld-lm-modal { padding: 0; }\n  .ld-lm-window { width: 100%; height: 100%; border-radius: 0; }\n  .ld-lm-frame { padding: 12px 12px 24px; }\n}\n@media (prefers-reduced-motion: reduce) {\n  .ld-sk { animation: none; }\n  .ld-app, .ld-photo, .ld-totop, .ld-lm-modal, .ld-lm-window { transition: none; }\n}\n@media print {\n  .ld-totop, .ld-lm-band, .ld-lm-modal { display: none !important; }\n}\n\n/* ================================================================== */\n/* Menu \"Exportar\"                                                      */\n/* ================================================================== */\n.ld-menu { position: relative; }\n.ld-menu > summary { list-style: none; cursor: pointer; user-select: none; display: inline-flex; align-items: center; gap: 6px; }\n.ld-menu > summary::-webkit-details-marker { display: none; }\n.ld-menu > summary::after { content: \"\"; width: 6px; height: 6px; border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: translateY(-2px) rotate(45deg); opacity: 0.7; }\n.ld-menu[open] > summary::after { transform: translateY(1px) rotate(-135deg); }\n.ld-menu-panel {\n  position: absolute; right: 0; top: calc(100% + 8px); z-index: 60;\n  width: 330px; max-height: min(78vh, 640px); overflow: auto;\n  padding: 8px; color: var(--ld-text); background: var(--ld-surface);\n  border: 1px solid var(--ld-border); border-radius: 12px;\n  box-shadow: 0 18px 40px -16px rgba(0, 0, 0, 0.35), 0 2px 6px rgba(0, 0, 0, 0.06);\n  font-family: var(--ld-font-ui); font-size: 13px; text-align: left;\n  animation: ld-menu-in 0.14s ease-out;\n}\n@keyframes ld-menu-in { from { opacity: 0; transform: translateY(-4px); } }\n.ld-menu-group {\n  margin: 10px 8px 4px !important; font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em;\n  text-transform: uppercase; color: var(--ld-faint);\n}\n.ld-menu-group:first-child { margin-top: 4px !important; }\n.ld-menu-item {\n  display: flex; flex-direction: column; align-items: flex-start; gap: 1px; width: 100%;\n  padding: 7px 10px; border: 0; border-radius: 8px; background: none; color: var(--ld-text); cursor: pointer; text-align: left;\n}\n.ld-menu-item:hover, .ld-menu-item:focus-visible { background: var(--ld-accent-soft); }\n.ld-menu-label { font-weight: 600; font-size: 13px; }\n.ld-menu-hint { font-size: 11.5px; color: var(--ld-muted); }\n.ld-menu-scope { margin: 2px 8px 6px !important; display: flex; }\n.ld-menu-scope button { flex: 1; padding: 5px 8px; font-size: 12px; }\n.ld-menu-scope button[aria-pressed=\"true\"] { background: var(--ld-accent); color: var(--ld-accent-ink); }\n.ld-menu-scope button:disabled { opacity: 0.45; cursor: not-allowed; }\n.ld-menu-status:empty { display: none; }\n.ld-menu-status { margin: 6px 8px 0 !important; font-size: 12px; color: var(--ld-accent); }\n.ld-menu-note {\n  margin: 8px 8px 4px !important; padding-top: 8px; border-top: 1px solid var(--ld-border);\n  font-size: 11.5px; line-height: 1.45; color: var(--ld-muted);\n}\n\n@media (max-width: 640px) {\n  .ld-menu-panel {\n    position: fixed; left: 8px; right: 8px; top: 54px; width: auto; max-height: calc(100vh - 70px);\n  }\n}\n\n/* ================================================================== */\n/* Etiquetas da Lattes Metrics nos artigos                              */\n/* ================================================================== */\n/* Cores vêm da Lattes Metrics (faixas de JCR, estratos Qualis, quartis), como na página\n   original; a forma segue a das nossas etiquetas. */\n.ld-lm-tags { display: contents; }\n.ld-lm-tag {\n  display: inline-block; vertical-align: 1px;\n  padding: 1px 7px; border-radius: 5px;\n  font: 600 11px/1.55 var(--ld-font-ui); letter-spacing: 0.01em;\n  color: #fff; white-space: nowrap; cursor: default;\n}\n.ld-lm-tag.is-texto { padding: 1px 2px; background: none; }\n.ld-lm-tag.is-autoria { font-weight: 500 !important; }\n.ld-lm-tag b { font-weight: 700; }\n/* O JCR da Lattes Metrics (colorido pela faixa) substitui o nosso. */\n.ld-badges:has(> .ld-lm-tags > *) > .ld-tag-jcr { display: none; }\n.ld-badges.is-so-lm:has(> .ld-lm-tags:empty) { display: none; }\n/* Temas escuros: as etiquetas só de texto (Sem JCR, autoria) usam o cinza do tema. */\n.ld-app:is([data-theme=\"painel-escuro\"], [data-theme=\"noturno\"]) .ld-lm-tag.is-texto { color: var(--ld-muted) !important; }\n\n/* styles/lattinho.css */\n/* Beautiful Lattes — o Lattinho (easter egg). Cores derivadas do tema ativo. */\n\n.ld-app {\n  --ld-lt-paper: #ffffff;\n  --ld-lt-line: var(--ld-accent);\n  --ld-lt-fold: var(--ld-accent-soft);\n  --ld-lt-ink: #333333;\n}\n.ld-app:is([data-theme=\"noturno\"], [data-theme=\"painel-escuro\"]) {\n  --ld-lt-paper: #f3f5f8;\n  --ld-lt-fold: #dfe6f0;\n}\n\n.ld-lattinho {\n  position: fixed; right: 18px; bottom: 18px; z-index: 50;\n  display: flex; align-items: flex-end; gap: 4px;\n  font-family: var(--ld-font-ui); font-size: 13px; line-height: 1.45;\n  animation: ld-lt-entra 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.2);\n}\n.ld-lattinho.is-saindo { animation: ld-lt-sai 0.26s ease-in forwards; }\n\n.ld-lt-balao {\n  position: relative; max-width: 250px; margin-bottom: 64px;\n  padding: 12px 14px 10px;\n  color: var(--ld-text); background: var(--ld-surface);\n  border: 1px solid var(--ld-border); border-radius: 14px;\n  box-shadow: 0 10px 30px -8px rgba(0, 0, 0, 0.28), 0 2px 6px rgba(0, 0, 0, 0.06);\n}\n.ld-lt-balao::after {\n  content: \"\"; position: absolute; right: -7px; bottom: 18px; width: 12px; height: 12px;\n  background: var(--ld-surface); border-right: 1px solid var(--ld-border); border-top: 1px solid var(--ld-border);\n  transform: rotate(45deg);\n}\n.ld-lt-dica { margin: 0 0 8px !important; }\n.ld-lt-acoes { display: flex; flex-wrap: wrap; gap: 6px; }\n.ld-lt-acoes .ld-btn { font-size: 12px; padding: 3px 10px; }\n\n.ld-lt-boneco {\n  padding: 0; border: 0; background: none; cursor: pointer; line-height: 0;\n  animation: ld-lt-balanca 3s ease-in-out infinite; transform-origin: 50% 100%;\n}\n.ld-lt-boneco:hover { animation-duration: 1.2s; }\n.ld-lt-olhos { animation: ld-lt-pisca 4s infinite; transform-origin: 60px 70px; transform-box: view-box; }\n\n@keyframes ld-lt-balanca { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg) translateY(-3px); } }\n@keyframes ld-lt-pisca { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.1); } }\n@keyframes ld-lt-entra { from { transform: translateY(170px); } to { transform: translateY(0); } }\n@keyframes ld-lt-sai { to { transform: translateY(170px); opacity: 0; } }\n\n@media (max-width: 640px) {\n  .ld-lattinho { right: 10px; bottom: 10px; }\n  .ld-lt-svg { width: 72px; height: 90px; }\n  .ld-lt-balao { max-width: 210px; margin-bottom: 48px; font-size: 12.5px; }\n}\n@media (prefers-reduced-motion: reduce) {\n  .ld-lattinho, .ld-lattinho * { animation: none !important; }\n}\n@media print { .ld-lattinho { display: none !important; } }\n\n/* styles/mobile.css */\n/* Beautiful Lattes — layout móvel (telas de até 640px), comum a todos os temas.\n *\n * Carregado por último, depois dos temas, para valer sobre os ajustes de cada um.\n * Cada tema mantém cores e tipografia; aqui muda só a organização da página:\n *   - barra superior numa linha (rola com a página);\n *   - menu de seções em abas roláveis, fixo no topo;\n *   - ano acima da referência (a coluna do ano roubava largura do texto);\n *   - botão \"copiar\" sempre visível (não há hover no toque);\n *   - controles com alvo de toque maior.\n * O limite de 640px deve casar com LD.MOBILE_MAX (src/themes.js).\n */\n\n/* Abas de seções: existem só no layout móvel. */\n.ld-mnav { display: none; }\n\n@media (max-width: 640px) {\n  .ld-app { --ld-section-gap: 32px; --ld-gap: 18px; }\n\n  /* ---------------------------- Barra superior --------------------------- */\n  .ld-app .ld-toolbar {\n    position: static; flex-direction: row; align-items: center; gap: 10px;\n    padding: 8px 12px;\n  }\n  .ld-app .ld-brand > span:not(.ld-logo) { display: none; }\n  .ld-app .ld-tools {\n    display: flex; flex-wrap: nowrap; gap: 6px; min-width: 0;\n    overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch;\n  }\n  .ld-app .ld-tools::-webkit-scrollbar { display: none; }\n  .ld-app .ld-tools > * { flex: none; }\n  .ld-app .ld-tool > span { display: none; }      /* os selects têm aria-label */\n  .ld-app .ld-toolbar .ld-select, .ld-app .ld-toolbar .ld-btn { min-height: 34px; }\n\n  /* ------------------------- Abas de seções (fixas) ----------------------- */\n  .ld-app .ld-mnav {\n    display: block; position: sticky; top: 0; z-index: 9;\n    background: var(--ld-bg);\n    border-bottom: 1px solid var(--ld-border);\n    font-family: var(--ld-font-ui);\n  }\n  .ld-app .ld-mnav ul {\n    position: relative; /* referência de offsetLeft para centralizar a aba ativa */\n    display: flex; gap: 6px; margin: 0; padding: 8px 12px; list-style: none;\n    overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch;\n    scroll-snap-type: x proximity;\n  }\n  .ld-app .ld-mnav ul::-webkit-scrollbar { display: none; }\n  .ld-app .ld-mnav li { flex: none; scroll-snap-align: start; }\n  .ld-app .ld-mnav button {\n    display: block; white-space: nowrap; cursor: pointer;\n    font-size: 13px; font-weight: 500; line-height: 1; color: var(--ld-muted);\n    background: var(--ld-surface); border: 1px solid var(--ld-border); border-radius: 999px;\n    padding: 8px 13px;\n  }\n  .ld-app .ld-mnav button.is-active {\n    color: var(--ld-accent); background: var(--ld-accent-soft); border-color: var(--ld-accent);\n  }\n  .ld-app .ld-section { scroll-margin-top: 58px; }\n\n  /* O menu da lateral/cabeçalho dá lugar às abas. */\n  .ld-app .ld-nav { display: none !important; }\n\n  /* -------------------------------- Página ------------------------------- */\n  .ld-app .ld-shell { display: block; padding: 16px 14px 36px; }\n  .ld-app .ld-side { display: none !important; }   /* só tinha o menu, que vira as abas */\n  .ld-app .ld-hero { padding: 16px 14px 0; }\n  .ld-app .ld-hero-inner { grid-template-columns: 1fr; gap: 16px; }\n  /* Perfil em grade: foto ao lado de nome, afiliação e cidade; ID e links na largura toda. */\n  .ld-app .ld-profile {\n    display: grid; grid-template-columns: var(--ld-photo) minmax(0, 1fr);\n    column-gap: 14px; row-gap: 2px; align-items: center;\n  }\n  .ld-app .ld-photo-wrap { grid-row: 1 / span 3; align-self: center; }\n  .ld-app .ld-profile-text { display: contents; }\n  .ld-app .ld-profile-text > :is(.ld-name, .ld-affil, .ld-local) { grid-column: 2; margin-top: 0; }\n  .ld-app .ld-profile-text > :is(.ld-ids, .ld-links) { grid-column: 1 / -1; }\n  .ld-app .ld-ids { flex-direction: row; flex-wrap: wrap; gap: 2px 12px; margin-top: 10px; }\n  .ld-app .ld-affil { font-size: 13px; }\n  .ld-app[data-theme] { --ld-photo: 72px; }\n  .ld-app .ld-name { font-size: 1.75rem; line-height: 1.12; }\n\n  /* Seções em cartão (Painel) com menos respiro lateral. */\n  .ld-app .ld-section:not(.ld-section-analytics) { padding-left: 14px; padding-right: 14px; }\n  .ld-app:is([data-theme=\"classico\"], [data-theme=\"suico\"], [data-theme=\"compacto\"], [data-theme=\"moderno\"], [data-theme=\"periodico\"], [data-theme=\"noturno\"], [data-theme=\"lattes-antigo\"]) .ld-section:not(.ld-section-analytics) {\n    padding-left: 0; padding-right: 0;\n  }\n  .ld-app[data-theme=\"periodico\"] .ld-main { padding: 0; border: 0; background: transparent; }\n  .ld-app[data-theme=\"lattes-antigo\"] .ld-hero-inner { padding: 14px; }\n  /* Aviso de versão nova: só \"Atualizar\" (a versão fica no title e no popup). */\n  .ld-app a.ld-update { padding: 4px 9px; font-size: 11.5px; }\n  .ld-app .ld-update-long { display: none; }\n  .ld-app .ld-update-short { display: inline; }\n  .ld-app[data-theme=\"lattes-antigo\"] .ld-mnav button { border-radius: 4px; color: #326c99; border-color: #a6c0d9; }\n  .ld-app[data-theme=\"lattes-antigo\"] .ld-mnav button.is-active { background: #d6dfe4; color: #2e5469; border-color: #8dafcd; box-shadow: inset 1px 1px 3px rgba(46, 84, 105, 0.5); }\n  .ld-app:is([data-theme=\"painel\"], [data-theme=\"painel-escuro\"]) .ld-hero-inner { padding: 16px; }\n\n  /* Suíço: título da seção acima do conteúdo (a grade de 2 colunas não cabe). */\n  .ld-app[data-theme=\"suico\"] .ld-section { display: block; }\n  .ld-app[data-theme=\"suico\"] .ld-section > .ld-h2 { position: static; flex-direction: row; margin-bottom: 12px; }\n\n  /* ------------------------------- Listas -------------------------------- */\n  .ld-app .ld-item { display: block; }\n  .ld-app .ld-year-col { display: block; padding: 0 0 2px; font-size: 12px; }\n  .ld-app .ld-pub .ld-item-body { padding-right: 0; }\n  .ld-app .ld-copy {\n    opacity: 1; top: var(--ld-item-gap); font-size: 11.5px; padding: 3px 9px;\n  }\n  .ld-app .ld-tl-item, .ld-app .ld-job-vinc li { grid-template-columns: 1fr; gap: 2px; }\n\n  /* Filtros da produção: busca em linha própria, selects lado a lado. */\n  .ld-app .ld-filters { position: static; gap: 8px; }\n  .ld-app .ld-input { flex: 1 1 100%; min-width: 0; padding: 8px 10px; font-size: 15px; } /* 15px+: iOS não dá zoom */\n  .ld-app .ld-filters .ld-select { flex: 1 1 40%; min-width: 0; padding: 7px 26px 7px 8px; }\n  .ld-app .ld-prod-count { margin-left: 0; }\n\n  /* Tabelas largas rolam dentro do próprio bloco. */\n  .ld-app .ld-table {\n    display: block; max-width: 100%; overflow-x: auto;\n  }\n\n  /* -------------------------------- Análise ------------------------------ */\n  .ld-app .ld-analytics-head { align-items: stretch; flex-direction: column; gap: 8px; }\n  .ld-app .ld-window-wrap { justify-content: space-between; }\n  .ld-app .ld-window { display: flex; flex: 1; }\n  .ld-app .ld-window button { flex: 1; padding: 7px 6px; white-space: nowrap; font-size: 12.5px; }\n  .ld-app .ld-window-range { white-space: nowrap; }\n  .ld-app .ld-kpis { gap: 8px; }\n  .ld-app .ld-kpi { padding: 11px 12px 10px; }\n  .ld-app .ld-bento { gap: 10px; }\n}\n\n/* Telas muito estreitas (≤ 360px): indicadores em coluna única. */\n@media (max-width: 360px) {\n  .ld-app .ld-kpis { grid-template-columns: 1fr; }\n}\n\n@media print {\n  .ld-mnav { display: none !important; }\n}\n\n/* styles/print.css */\n/* Beautiful Lattes — versão para impressão / PDF.\n *\n * Em @media print a interface (qualquer tema) some e entra .ld-print-root, montada por\n * render.renderPrint no \"beforeprint\": o currículo completo, com tipografia de documento,\n * independente do tema escolhido (temas escuros não gastam tinta). Margens, numeração de\n * páginas e cabeçalho de página ficam em page.css (@page vale só no documento).\n */\n\n.ld-print-root { display: none; }\n\n@media print {\n  .ld-mount { display: none !important; }\n  .ld-print-root { display: block; }\n}\n\n.ld-print-root {\n  /* Variáveis usadas pelas regras de base (listas, metadados, tags). */\n  --ld-bg: #ffffff;\n  --ld-surface: #ffffff;\n  --ld-text: #161616;\n  --ld-muted: #4a4a4a;\n  --ld-faint: #6e6e6e;\n  --ld-border: #cfcfcf;\n  --ld-accent: #1f3a5f;\n  --ld-accent-ink: #ffffff;\n  --ld-accent-soft: #eef2f7;\n  --ld-link: #161616;\n  --ld-self: #000000;\n  --ld-font-body: \"BL Source Serif\", \"Source Serif 4\", \"Source Serif Pro\", Charter, Georgia, serif;\n  --ld-font-head: \"BL Inter\", Inter, \"Helvetica Neue\", Arial, sans-serif;\n  --ld-font-ui: \"BL Inter\", Inter, \"Helvetica Neue\", Arial, sans-serif;\n  --ld-font-mono: \"IBM Plex Mono\", ui-monospace, Menlo, monospace;\n  --ld-size: 10pt;\n  --ld-small: 0.88em;\n  --ld-lh: 1.38;\n  --ld-h2: 11pt;\n  --ld-radius: 0;\n  --ld-item-gap: 3pt;\n  --ld-year-w: 5.2em;\n  --ld-section-gap: 14pt;\n\n  color: var(--ld-text); background: #fff;\n  font-family: var(--ld-font-body); font-size: var(--ld-size); line-height: var(--ld-lh);\n  -webkit-print-color-adjust: exact; print-color-adjust: exact;\n}\n.ld-print-root *, .ld-print-root *::before, .ld-print-root *::after { box-sizing: border-box; }\n.ld-print-root a { color: inherit; text-decoration: none; }\n.ld-print-root p { margin: 0 0 4pt; orphans: 3; widows: 3; }\n\n/* ------------------------------ Cabeçalho ------------------------------ */\n.ld-pr-head {\n  display: flex; justify-content: space-between; align-items: flex-end; gap: 18pt;\n  padding-bottom: 8pt; margin-bottom: 10pt; border-bottom: 1.6pt solid var(--ld-accent);\n}\n.ld-pr-name { margin: 0 0 3pt; font: 700 20pt/1.1 var(--ld-font-head); letter-spacing: -0.01em; color: #000; }\n.ld-pr-affil { margin: 0 0 1pt !important; font-size: 10.5pt; }\n.ld-pr-local { margin: 0 0 4pt !important; color: var(--ld-muted); font-size: 9.5pt; }\n.ld-pr-links { margin: 0 !important; font: 8.5pt/1.4 var(--ld-font-ui); color: var(--ld-muted); }\n.ld-pr-links span { color: var(--ld-faint); }\n.ld-pr-metrics { border-collapse: collapse; font: 8pt/1.3 var(--ld-font-ui); white-space: nowrap; }\n.ld-pr-metrics th { text-align: left; font-weight: 600; color: var(--ld-muted); text-transform: uppercase; letter-spacing: 0.04em; font-size: 7pt; border-bottom: 0.6pt solid var(--ld-border); padding: 0 6pt 2pt 0; }\n.ld-pr-metrics td { padding: 1.5pt 6pt 1.5pt 0; border-bottom: 0.4pt solid #e6e6e6; }\n.ld-pr-metrics td:not(:first-child), .ld-pr-metrics th:not(:first-child) { text-align: right; font-variant-numeric: tabular-nums; }\n\n/* ------------------------------- Seções -------------------------------- */\n.ld-print .ld-section { margin: 0 0 var(--ld-section-gap); padding: 0 !important; border: 0 !important; background: none !important; display: block !important; }\n/* padding-top: o til de \"Ã\" maiúsculo passa da altura da linha; sem folga, o Chromium o\n   desenha no pé da página anterior quando o título é empurrado para a seguinte. */\n.ld-print .ld-h2 {\n  display: block;\n  margin: 0 0 5pt; padding: 3pt 0 2pt; border: 0; border-bottom: 0.6pt solid var(--ld-accent);\n  font: 700 var(--ld-h2)/1.2 var(--ld-font-head); color: var(--ld-accent);\n  text-transform: uppercase; letter-spacing: 0.06em;\n  break-after: avoid; page-break-after: avoid; break-inside: avoid;\n}\n.ld-print .ld-h2 .ld-count { margin-left: 5pt; }\n.ld-print .ld-h2::before, .ld-print .ld-h2::after { display: none !important; }\n.ld-print .ld-h3, .ld-print .ld-cat { margin: 7pt 0 3pt; font: 700 10pt/1.25 var(--ld-font-head); color: #000; break-after: avoid; }\n.ld-print .ld-h4 { margin: 5pt 0 2pt; font: 600 9.5pt/1.25 var(--ld-font-head); break-after: avoid; }\n.ld-print .ld-count {\n  font: 500 7.5pt/1 var(--ld-font-ui); color: var(--ld-faint); background: none; padding: 0; border: 0;\n}\n.ld-print details > summary { list-style: none; display: block; margin: 6pt 0 2pt; font: 600 9.5pt/1.25 var(--ld-font-head); color: var(--ld-muted); break-after: avoid; }\n.ld-print details > summary::-webkit-details-marker { display: none; }\n.ld-print details > summary::before { display: none !important; }\n\n/* Listas: ano na margem, texto alinhado. */\n.ld-print ul, .ld-print ol { margin: 0; padding: 0; list-style: none; }\n.ld-print .ld-item {\n  display: grid; grid-template-columns: var(--ld-year-w) minmax(0, 1fr); gap: 6pt;\n  padding: var(--ld-item-gap) 0; border: 0 !important; background: none !important;\n  break-inside: avoid; page-break-inside: avoid;\n}\n.ld-print .ld-year-col, .ld-print .ld-when { font: 8.5pt/1.5 var(--ld-font-ui); color: var(--ld-muted); font-variant-numeric: tabular-nums; padding-top: 0.5pt; white-space: normal; }\n.ld-print .ld-tl-item { display: grid; grid-template-columns: var(--ld-year-w) minmax(0, 1fr); gap: 6pt; padding: 3pt 0; border: 0 !important; break-inside: avoid; }\n/* Vínculos: o bloco de uma instituição pode ser longo; quebra entre páginas, mas o nome da\n   instituição não fica sozinho no pé da página. */\n.ld-print .ld-job { display: block; padding: 4pt 0; border: 0 !important; }\n.ld-print .ld-job-head { break-after: avoid; page-break-after: avoid; }\n.ld-print .ld-job-inst { font: 700 10pt/1.25 var(--ld-font-head); margin: 0; }\n.ld-print .ld-job-vinc li, .ld-print .ld-acts li { break-inside: avoid; }\n.ld-print .ld-acts { margin: 2pt 0 0; padding-left: 8pt; border-left: 0.6pt solid var(--ld-border); }\n.ld-print .ld-job-vinc li { grid-template-columns: 10.5em minmax(0, 1fr); gap: 6pt; }\n.ld-print .ld-item-body, .ld-print .ld-ref { font-size: 9.5pt; }\n.ld-print .ld-meta { font: 8.5pt/1.4 var(--ld-font-ui); color: var(--ld-muted); }\n.ld-print .ld-self { color: #000; font-weight: 700; }\n.ld-print .ld-badges { margin-top: 1pt; }\n.ld-print .ld-tag { font: 7.5pt/1.3 var(--ld-font-ui); padding: 0 3pt; border: 0.5pt solid var(--ld-border); border-radius: 2pt; background: none; color: var(--ld-muted); }\n.ld-print .ld-doi, .ld-print .ld-url { font: 7.5pt/1.3 var(--ld-font-mono); color: var(--ld-muted); }\n.ld-print .ld-prose p { text-align: justify; hyphens: auto; }\n.ld-print .ld-linhas { display: block; columns: 2; column-gap: 16pt; }\n.ld-print .ld-list-plain li { border: 0; padding: 1pt 0; }\n.ld-print .ld-person { color: inherit; }\n\n.ld-pr-foot {\n  margin-top: 16pt; padding-top: 4pt; border-top: 0.5pt solid var(--ld-border);\n  font: 7.5pt/1.4 var(--ld-font-ui); color: var(--ld-faint);\n}\n";
  window.BLVitrine.fontes = "@font-face { font-family: \"BL Inter\"; font-style: normal; font-weight: 100 900; font-display: swap;\n  src: url(\"fonts/inter-latin-wght-normal.woff2\") format(\"woff2\"); }\n@font-face { font-family: \"BL Inter\"; font-style: italic; font-weight: 100 900; font-display: swap;\n  src: url(\"fonts/inter-latin-wght-italic.woff2\") format(\"woff2\"); }\n@font-face { font-family: \"BL Source Serif\"; font-style: normal; font-weight: 200 900; font-display: swap;\n  src: url(\"fonts/source-serif-4-latin-wght-normal.woff2\") format(\"woff2\"); }\n@font-face { font-family: \"BL Source Serif\"; font-style: italic; font-weight: 200 900; font-display: swap;\n  src: url(\"fonts/source-serif-4-latin-wght-italic.woff2\") format(\"woff2\"); }";
  window.BLVitrine.modelo = {"id":"0000000000000000","nome":"Helena Duarte Moreira","nomesCitacao":["MOREIRA, H. D.","MOREIRA, HELENA D.","Moreira, Helena Duarte","MOREIRA, H."],"resumo":{"pt":"Pesquisadora fictícia, criada para demonstrar o Beautiful Lattes. Doutora em Ciências de Exemplo pela Universidade Exemplo, onde coordena o Laboratório de Bioinformática Fictícia e orienta mestrado e doutorado no Programa de Pós-Graduação em Ciências de Exemplo. Trabalha com microbiomas, metagenômica e aprendizado de máquina aplicado a dados biológicos, sempre com conjuntos de dados inventados. Todos os nomes, títulos, periódicos e números deste currículo são fictícios.","en":"Fictitious researcher, created to demonstrate Beautiful Lattes. PhD in Example Sciences from Universidade Exemplo, where she leads the Fictitious Bioinformatics Laboratory and supervises master and doctoral students. She works with microbiomes, metagenomics and machine learning applied to biological data, always with made-up datasets. Every name, title, journal and number in this CV is fictitious."},"orcid":"https://orcid.org/0000-0002-1825-0097","falecimento":"","outrasInfo":"Currículo de demonstração: nenhum dado aqui pertence a uma pessoa real.","atualizacao":"28/11/2026","inDGP":true,"endereco":{"instituicao":"Universidade Exemplo","orgao":"Instituto de Ciências de Exemplo","unidade":"Laboratório de Bioinformática Fictícia","cidade":"Cidade Exemplo","uf":"SP","pais":"Brasil","homepage":""},"metricas":[{"base":"Web of Science","codigo":1,"citacoes":1855,"h":14,"trabalhos":52,"data":"2026-11-17","url":""},{"base":"SCOPUS","codigo":3,"citacoes":2762,"h":16,"trabalhos":55,"data":"2026-11-17","url":""},{"base":"Google Scholar","codigo":4,"citacoes":4419,"h":19,"trabalhos":80,"data":"2026-11-17","url":""}],"areas":[{"grande":"Ciencias Biologicas","area":"Microbiologia","sub":"Microbiologia Aplicada","esp":""},{"grande":"Ciencias Biologicas","area":"Genética","sub":"Genética Molecular e de Microorganismos","esp":""},{"grande":"Ciencias Exatas e da Terra","area":"Ciência da Computação","sub":"Metodologia e Técnicas da Computação","esp":"Bioinformática"}],"idiomas":[{"idioma":"Inglês","compreende":"bem","fala":"bem","le":"bem","escreve":"bem"},{"idioma":"Espanhol","compreende":"bem","fala":"razoavelmente","le":"bem","escreve":"razoavelmente"}],"premios":[{"ano":"2025","nome":"Prêmio Exemplo de Inovação em Bioinformática","entidade":"Sociedade Brasileira de Exemplos"},{"ano":"2021","nome":"Melhor trabalho de pós-graduação orientado","entidade":"Universidade Exemplo"},{"ano":"2016","nome":"Menção honrosa no Congresso Brasileiro de Exemplos","entidade":"Sociedade Brasileira de Exemplos"}],"formacao":[{"nivel":"POS-DOUTORADO","label":"Pós-Doutorado","curso":"","instituicao":"Instituto Internacional de Exemplos","ini":"2013","fim":"2015","status":"CONCLUIDO","titulo":"","orientador":"","idOrientador":"","coorientador":"","agencia":"Agência de Fomento Exemplo","cargaHoraria":"","palavras":[]},{"nivel":"DOUTORADO","label":"Doutorado","curso":"Ciências de Exemplo","instituicao":"Universidade Exemplo","ini":"2009","fim":"2013","status":"CONCLUIDO","titulo":"Microbiomas de exemplo: métodos computacionais para comunidades fictícias","orientador":"Rafael Augusto Santos","idOrientador":"","coorientador":"","agencia":"Agência de Fomento Exemplo","cargaHoraria":"","palavras":["microbioma","metagenômica"]},{"nivel":"MESTRADO","label":"Mestrado","curso":"Biologia de Exemplo","instituicao":"Universidade Exemplo","ini":"2007","fim":"2009","status":"CONCLUIDO","titulo":"Diversidade de bactérias de exemplo em solos fictícios","orientador":"Marina Paula Oliveira","idOrientador":"","coorientador":"","agencia":"Agência de Fomento Exemplo","cargaHoraria":"","palavras":[]},{"nivel":"GRADUACAO","label":"Graduação","curso":"Ciências Biológicas","instituicao":"Universidade Exemplo","ini":"2003","fim":"2006","status":"CONCLUIDO","titulo":"Coleções de microrganismos de exemplo","orientador":"Lucas Fernandes Costa","idOrientador":"","coorientador":"","agencia":"","cargaHoraria":"","palavras":[]}],"complementar":[{"curso":"Aprendizado de máquina para dados biológicos","instituicao":"Escola de Verão Exemplo","ini":"2019","fim":"2019","ano":"2019","carga":"40","tipo":"Curta duração"},{"curso":"Boas práticas em dados abertos","instituicao":"Universidade Exemplo","ini":"2021","fim":"2021","ano":"2021","carga":"20","tipo":"Extensão universitária"},{"curso":"Estatística aplicada a ômicas","instituicao":"Instituto Internacional de Exemplos","ini":"2014","fim":"2014","ano":"2014","carga":"60","tipo":"Curta duração"}],"atuacoes":[{"instituicao":"Universidade Exemplo","atual":true,"ultimoFim":9999,"vinculos":[{"periodo":"mar. 2016 – atual","ini":2016,"fim":9999,"atual":true,"cargo":"Professora Associada","tipo":"Servidor Público","carga":"40","dedicacaoExclusiva":true,"outras":""},{"periodo":"fev. 2016 – atual","ini":2016,"fim":9999,"atual":true,"cargo":"Coordenadora do Laboratório de Bioinformática Fictícia","tipo":"Outro","carga":"","dedicacaoExclusiva":false,"outras":""}],"atividades":[{"tipo":"Pesquisa e desenvolvimento","periodo":"mar. 2016 – atual","atual":true,"fim":9999,"titulo":"Laboratório de Bioinformática Fictícia","itens":["Microbiomas de exemplo","Aprendizado de máquina em dados biológicos","Metagenômica de comunidades fictícias"],"rotuloItens":"Linhas de pesquisa"},{"tipo":"Ensino","periodo":"mar. 2017 – atual","atual":true,"fim":9999,"titulo":"Ciências de Exemplo, Pós-graduação","itens":["Bioinformática Aplicada","Análise de Dados Ômicos"]},{"tipo":"Ensino","periodo":"mar. 2016 – atual","atual":true,"fim":9999,"titulo":"Ciências Biológicas, Graduação","itens":["Microbiologia Geral","Introdução à Bioinformática"]}]},{"instituicao":"Instituto Internacional de Exemplos","atual":false,"ultimoFim":2015,"vinculos":[{"periodo":"mar. 2013 – dez. 2015","ini":2013,"fim":2015,"atual":false,"cargo":"Pesquisadora de pós-doutorado","tipo":"Bolsista","carga":"40","dedicacaoExclusiva":true,"outras":""}],"atividades":[{"tipo":"Pesquisa e desenvolvimento","periodo":"mar. 2013 – dez. 2015","atual":false,"fim":2015,"titulo":"Grupo de Genômica de Exemplo","itens":["Genômica comparativa de microrganismos fictícios"],"rotuloItens":"Linhas de pesquisa"}]},{"instituicao":"Revista Brasileira de Exemplos","atual":true,"ultimoFim":9999,"vinculos":[{"periodo":"jan. 2020 – atual","ini":2020,"fim":9999,"atual":true,"cargo":"","tipo":"Membro de corpo editorial","carga":"","dedicacaoExclusiva":false,"outras":""}],"atividades":[]}],"projetos":[{"nome":"Atlas fictício de microbiomas de solos tropicais","ini":"2023","fim":"","ano":"2023","periodo":"2023 – atual","situacao":"Em andamento","emAndamento":true,"natureza":"Pesquisa","descricao":"Projeto de demonstração: caracteriza comunidades microbianas de exemplo com metagenômica e aprendizado de máquina.","coordenador":true,"integrantes":[{"nome":"Helena Duarte Moreira","responsavel":true,"id":""},{"nome":"Bruno Teixeira Lopes","responsavel":false,"id":""},{"nome":"Gabriela Mendes Torres","responsavel":false,"id":""}],"financiadores":[],"instituicao":"Universidade Exemplo"},{"nome":"Ferramentas abertas para dados ômicos de exemplo","ini":"2021","fim":"","ano":"2021","periodo":"2021 – atual","situacao":"Em andamento","emAndamento":true,"natureza":"Desenvolvimento","descricao":"Desenvolvimento de software livre para análise de dados fictícios.","coordenador":true,"integrantes":[{"nome":"Helena Duarte Moreira","responsavel":true,"id":""},{"nome":"Diego Farias Prado","responsavel":false,"id":""}],"financiadores":[],"instituicao":"Universidade Exemplo"},{"nome":"Resistência antimicrobiana em ambientes simulados","ini":"2018","fim":"2022","ano":"2018","periodo":"2018 – 2022","situacao":"Concluido","emAndamento":false,"natureza":"Pesquisa","descricao":"Estudo de demonstração com dados inventados.","coordenador":false,"integrantes":[{"nome":"Rafael Augusto Santos","responsavel":true,"id":""},{"nome":"Helena Duarte Moreira","responsavel":false,"id":""}],"financiadores":[],"instituicao":"Universidade Exemplo"},{"nome":"Genômica comparativa de microrganismos fictícios","ini":"2013","fim":"2016","ano":"2013","periodo":"2013 – 2016","situacao":"Concluido","emAndamento":false,"natureza":"Pesquisa","descricao":"Projeto de pós-doutorado, com dados de exemplo.","coordenador":true,"integrantes":[{"nome":"Helena Duarte Moreira","responsavel":true,"id":""}],"financiadores":[],"instituicao":"Instituto Internacional de Exemplos"}],"linhas":[{"titulo":"Microbiomas de exemplo","objetivos":"Descrever comunidades microbianas fictícias e suas funções.","ativa":true},{"titulo":"Aprendizado de máquina em dados biológicos","objetivos":"","ativa":true},{"titulo":"Metagenômica de comunidades fictícias","objetivos":"","ativa":true},{"titulo":"Software livre para ômicas","objetivos":"","ativa":true}],"producao":[{"seq":202,"categoria":"tecnica","grupo":"Programas de Computador sem Registro","tipo":"Produção Técnica","subtipo":"Programas de Computador sem Registro","natureza":"Programa de computador","titulo":"helena-tools: utilitários de bioinformática","ano":"2026","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"PRADO, D. F.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":198,"categoria":"bibliografica","grupo":"Apresentações de Trabalho","tipo":"Produção Bibliográfica","subtipo":"Apresentações de Trabalho","natureza":"Seminário","titulo":"Palestra: Novas evidências de aprendizado de máquina em modelos computacionais","ano":"2026","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":184,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Novas evidências de bioinformática em ambientes aquáticos","ano":"2026","autores":[{"nome":"PRADO, D. F.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Porto Imaginário","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":183,"categoria":"bibliografica","grupo":"Resumos expandidos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo expandido","titulo":"Novas evidências de metagenoma em modelos computacionais","ano":"2026","autores":[{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Simpósio Internacional de Dados Fictícios","anais":"Anais do Simpósio Internacional de Dados Fictícios","editora":"","cidade":"Vila Fictícia","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":182,"categoria":"bibliografica","grupo":"Resumos expandidos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo expandido","titulo":"Novas evidências de bioinformática de amostras clínicas simuladas","ano":"2026","autores":[{"nome":"LEAL, J. F.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Simpósio Internacional de Dados Fictícios","anais":"Anais do Simpósio Internacional de Dados Fictícios","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":158,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de metagenoma de comunidades fictícias","ano":"2026","autores":[{"nome":"LEAL, J. F.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"GOMES, V. L.","id":null,"self":false}],"doi":"10.5555/exemplo.2026.158","url":"https://doi.org/10.5555/exemplo.2026.158","periodico":"Computational Example Letters","volume":"48","fasciculo":"4","pagIni":"474","pagFim":"492","evento":"","anais":"","editora":"","cidade":"","issn":"00000006","jcr":3.1,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":6,"url":null},"3":{"n":0,"url":null}},"refCapitulo":"","refLivro":""},{"seq":157,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de metagenoma de solos tropicais: uma análise fictícia","ano":"2026","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false}],"doi":"10.5555/exemplo.2026.157","url":"https://doi.org/10.5555/exemplo.2026.157","periodico":"International Journal of Sample Data","volume":"47","fasciculo":"4","pagIni":"471","pagFim":"486","evento":"","anais":"","editora":"","cidade":"","issn":"00000004","jcr":4.6,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":2,"url":null},"3":{"n":3,"url":null}},"refCapitulo":"","refLivro":""},{"seq":156,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de resistência antimicrobiana de solos tropicais: uma análise fictícia","ano":"2026","autores":[{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2026.156","url":"https://doi.org/10.5555/exemplo.2026.156","periodico":"Frontiers in Fictional Biology","volume":"46","fasciculo":"5","pagIni":"468","pagFim":"480","evento":"","anais":"","editora":"","cidade":"","issn":"00000005","jcr":5.2,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":7,"url":null},"3":{"n":9,"url":null}},"refCapitulo":"","refLivro":""},{"seq":206,"categoria":"tecnica","grupo":"Entrevistas, Mesas Redondas e comentários na mídia","tipo":"Produção Técnica","subtipo":"Entrevistas, Mesas Redondas e comentários na mídia","natureza":"Entrevista","titulo":"Entrevista: a ciência por trás do metagenoma","ano":"2025","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":190,"categoria":"bibliografica","grupo":"Capítulos de livros publicados","tipo":"Produção Bibliográfica","subtipo":"Livros e Capítulos","natureza":"Capítulo de livro publicado","titulo":"Novas evidências de resistência antimicrobiana de solos tropicais","ano":"2025","autores":[{"nome":"TORRES, G. M.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"53","pagFim":"71","evento":"","anais":"","editora":"Editora Exemplo","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":"Tópicos de Ciências de Exemplo"},{"seq":181,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Padrões de aprendizado de máquina em modelos computacionais: uma análise fictícia","ano":"2025","autores":[{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"GOMES, V. L.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":180,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Abordagens integradas de aprendizado de máquina em modelos computacionais","ano":"2025","autores":[{"nome":"ANTUNES, C. R.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Simpósio Internacional de Dados Fictícios","anais":"Anais do Simpósio Internacional de Dados Fictícios","editora":"","cidade":"Vila Fictícia","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":155,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre microbioma de amostras clínicas simuladas","ano":"2025","autores":[{"nome":"TORRES, G. M.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false}],"doi":"10.5555/exemplo.2025.155","url":"https://doi.org/10.5555/exemplo.2025.155","periodico":"Example Data Journal","volume":"45","fasciculo":"7","pagIni":"465","pagFim":"474","evento":"","anais":"","editora":"","cidade":"","issn":"00000009","jcr":null,"jcrAno":"","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":4,"url":null},"3":{"n":1,"url":null}},"refCapitulo":"","refLivro":""},{"seq":154,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de bioinformática de comunidades fictícias","ano":"2025","autores":[{"nome":"ANTUNES, C. R.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2025.154","url":"https://doi.org/10.5555/exemplo.2025.154","periodico":"Annals of Imaginary Medicine","volume":"44","fasciculo":"6","pagIni":"462","pagFim":"474","evento":"","anais":"","editora":"","cidade":"","issn":"00000008","jcr":12.6,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":10,"url":null},"3":{"n":6,"url":null}},"refCapitulo":"","refLivro":""},{"seq":153,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Abordagens integradas de ecologia microbiana de amostras clínicas simuladas","ano":"2025","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"ANTUNES, C. R.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false}],"doi":"10.5555/exemplo.2025.153","url":"https://doi.org/10.5555/exemplo.2025.153","periodico":"Revista Brasileira de Exemplos","volume":"43","fasciculo":"6","pagIni":"459","pagFim":"477","evento":"","anais":"","editora":"","cidade":"","issn":"00000003","jcr":2.3,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":5,"url":null},"3":{"n":10,"url":null}},"refCapitulo":"","refLivro":""},{"seq":152,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Abordagens integradas de genômica de amostras clínicas simuladas","ano":"2025","autores":[{"nome":"TORRES, G. M.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2025.152","url":"https://doi.org/10.5555/exemplo.2025.152","periodico":"Frontiers in Fictional Biology","volume":"42","fasciculo":"4","pagIni":"456","pagFim":"470","evento":"","anais":"","editora":"","cidade":"","issn":"00000005","jcr":5.2,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":5,"url":null},"3":{"n":14,"url":null}},"refCapitulo":"","refLivro":""},{"seq":151,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de microbioma de solos tropicais","ano":"2025","autores":[{"nome":"REZENDE, F. N.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2025.151","url":"https://doi.org/10.5555/exemplo.2025.151","periodico":"Journal of Applied Example Sciences","volume":"41","fasciculo":"5","pagIni":"453","pagFim":"471","evento":"","anais":"","editora":"","cidade":"","issn":"00000001","jcr":9.8,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":8,"url":null},"3":{"n":3,"url":null}},"refCapitulo":"","refLivro":""},{"seq":201,"categoria":"tecnica","grupo":"Programas de Computador sem Registro","tipo":"Produção Técnica","subtipo":"Programas de Computador sem Registro","natureza":"Programa de computador","titulo":"dados-ficticios: gerador de conjuntos de teste","ano":"2024","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"OLIVEIRA, M. P.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":197,"categoria":"bibliografica","grupo":"Apresentações de Trabalho","tipo":"Produção Bibliográfica","subtipo":"Apresentações de Trabalho","natureza":"Conferência ou palestra","titulo":"Palestra: Novas evidências de bioinformática em modelos computacionais","ano":"2024","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":192,"categoria":"bibliografica","grupo":"Textos em jornais de notícias/revistas","tipo":"Produção Bibliográfica","subtipo":"Textos em jornais de notícias/revistas","natureza":"Jornal de Notícias","titulo":"O que os dados de genômica contam sobre nós","ano":"2024","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"Jornal da Cidade Exemplo","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":179,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Novas evidências de bioinformática de solos tropicais","ano":"2024","autores":[{"nome":"ANTUNES, C. R.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":150,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de genômica de solos tropicais","ano":"2024","autores":[{"nome":"LEAL, J. F.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2024.150","url":"https://doi.org/10.5555/exemplo.2024.150","periodico":"Cadernos de Pesquisa Fictícia","volume":"40","fasciculo":"5","pagIni":"450","pagFim":"460","evento":"","anais":"","editora":"","cidade":"","issn":"00000010","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":16,"url":null},"3":{"n":12,"url":null}},"refCapitulo":"","refLivro":""},{"seq":149,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de bioinformática de amostras clínicas simuladas: uma análise fictícia","ano":"2024","autores":[{"nome":"LOPES, B. T.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2024.149","url":"https://doi.org/10.5555/exemplo.2024.149","periodico":"Annals of Imaginary Medicine","volume":"39","fasciculo":"6","pagIni":"447","pagFim":"463","evento":"","anais":"","editora":"","cidade":"","issn":"00000008","jcr":12.6,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":11,"url":null},"3":{"n":9,"url":null}},"refCapitulo":"","refLivro":""},{"seq":148,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de bioinformática em biorreatores de exemplo: uma análise fictícia","ano":"2024","autores":[{"nome":"LOPES, B. T.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2024.148","url":"https://doi.org/10.5555/exemplo.2024.148","periodico":"Journal of Applied Example Sciences","volume":"38","fasciculo":"11","pagIni":"444","pagFim":"456","evento":"","anais":"","editora":"","cidade":"","issn":"00000001","jcr":9.8,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":1,"url":null},"3":{"n":29,"url":null}},"refCapitulo":"","refLivro":""},{"seq":205,"categoria":"tecnica","grupo":"Entrevistas, Mesas Redondas e comentários na mídia","tipo":"Produção Técnica","subtipo":"Entrevistas, Mesas Redondas e comentários na mídia","natureza":"Entrevista","titulo":"Entrevista: a ciência por trás do resistência antimicrobiana","ano":"2023","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":204,"categoria":"tecnica","grupo":"Cursos de Curta Duração Ministrados","tipo":"Produção Técnica","subtipo":"Cursos de Curta Duração Ministrados","natureza":"Outro","titulo":"Introdução à bioinformática com dados de exemplo","ano":"2023","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":186,"categoria":"bibliografica","grupo":"Livros publicados/organizados ou edições","tipo":"Produção Bibliográfica","subtipo":"Livros e Capítulos","natureza":"Livro publicado","titulo":"Dados fictícios em ciências da vida","ano":"2023","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"LOPES, B. T.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"Editora Exemplo","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"262 p.","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":178,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Padrões de bioinformática de amostras clínicas simuladas: uma análise fictícia","ano":"2023","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"ANTUNES, C. R.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":177,"categoria":"bibliografica","grupo":"Resumos expandidos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo expandido","titulo":"Um estudo de exemplo sobre bioinformática em biorreatores de exemplo","ano":"2023","autores":[{"nome":"LEAL, J. F.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Simpósio Internacional de Dados Fictícios","anais":"Anais do Simpósio Internacional de Dados Fictícios","editora":"","cidade":"Vila Fictícia","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":147,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de metagenoma em modelos computacionais: uma análise fictícia","ano":"2023","autores":[{"nome":"LOPES, B. T.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2023.147","url":"https://doi.org/10.5555/exemplo.2023.147","periodico":"Journal of Applied Example Sciences","volume":"37","fasciculo":"2","pagIni":"441","pagFim":"456","evento":"","anais":"","editora":"","cidade":"","issn":"00000001","jcr":9.8,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":4,"url":null},"3":{"n":33,"url":null}},"refCapitulo":"","refLivro":""},{"seq":146,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre genômica em ambientes aquáticos","ano":"2023","autores":[{"nome":"PRADO, D. F.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2023.146","url":"https://doi.org/10.5555/exemplo.2023.146","periodico":"Revista Brasileira de Exemplos","volume":"36","fasciculo":"7","pagIni":"438","pagFim":"454","evento":"","anais":"","editora":"","cidade":"","issn":"00000003","jcr":2.3,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":7,"url":null},"3":{"n":10,"url":null}},"refCapitulo":"","refLivro":""},{"seq":145,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de ecologia microbiana de solos tropicais: uma análise fictícia","ano":"2023","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"LEAL, J. F.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false}],"doi":"10.5555/exemplo.2023.145","url":"https://doi.org/10.5555/exemplo.2023.145","periodico":"Frontiers in Fictional Biology","volume":"35","fasciculo":"9","pagIni":"435","pagFim":"449","evento":"","anais":"","editora":"","cidade":"","issn":"00000005","jcr":5.2,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":16,"url":null},"3":{"n":17,"url":null}},"refCapitulo":"","refLivro":""},{"seq":200,"categoria":"tecnica","grupo":"Programas de Computador sem Registro","tipo":"Produção Técnica","subtipo":"Programas de Computador sem Registro","natureza":"Programa de computador","titulo":"metaexemplo: painel de microbiomas","ano":"2022","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"VIEIRA, E. C.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":196,"categoria":"bibliografica","grupo":"Apresentações de Trabalho","tipo":"Produção Bibliográfica","subtipo":"Apresentações de Trabalho","natureza":"Conferência ou palestra","titulo":"Palestra: Abordagens integradas de proteômica em biorreatores de exemplo","ano":"2022","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":189,"categoria":"bibliografica","grupo":"Capítulos de livros publicados","tipo":"Produção Bibliográfica","subtipo":"Livros e Capítulos","natureza":"Capítulo de livro publicado","titulo":"Um estudo de exemplo sobre resistência antimicrobiana em modelos computacionais","ano":"2022","autores":[{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"21","pagFim":"39","evento":"","anais":"","editora":"Editora Exemplo","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":"Tópicos de Ciências de Exemplo"},{"seq":176,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Um estudo de exemplo sobre bioinformática de solos tropicais","ano":"2022","autores":[{"nome":"VIEIRA, E. C.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Simpósio Internacional de Dados Fictícios","anais":"Anais do Simpósio Internacional de Dados Fictícios","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":175,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Abordagens integradas de bioinformática de solos tropicais","ano":"2022","autores":[{"nome":"LEAL, J. F.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Simpósio Internacional de Dados Fictícios","anais":"Anais do Simpósio Internacional de Dados Fictícios","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":144,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Abordagens integradas de genômica de comunidades fictícias","ano":"2022","autores":[{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2022.144","url":"https://doi.org/10.5555/exemplo.2022.144","periodico":"Journal of Applied Example Sciences","volume":"34","fasciculo":"1","pagIni":"432","pagFim":"449","evento":"","anais":"","editora":"","cidade":"","issn":"00000001","jcr":9.8,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":21,"url":null},"3":{"n":41,"url":null}},"refCapitulo":"","refLivro":""},{"seq":143,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Abordagens integradas de metagenoma de amostras clínicas simuladas","ano":"2022","autores":[{"nome":"LEAL, J. F.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false}],"doi":"10.5555/exemplo.2022.143","url":"https://doi.org/10.5555/exemplo.2022.143","periodico":"Revista Brasileira de Exemplos","volume":"33","fasciculo":"8","pagIni":"429","pagFim":"447","evento":"","anais":"","editora":"","cidade":"","issn":"00000003","jcr":2.3,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":30,"url":null},"3":{"n":0,"url":null}},"refCapitulo":"","refLivro":""},{"seq":142,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de aprendizado de máquina em modelos computacionais","ano":"2022","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"ANTUNES, C. R.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false}],"doi":"10.5555/exemplo.2022.142","url":"https://doi.org/10.5555/exemplo.2022.142","periodico":"Acta Exemplaria","volume":"32","fasciculo":"11","pagIni":"426","pagFim":"444","evento":"","anais":"","editora":"","cidade":"","issn":"00000007","jcr":1.2,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":21,"url":null},"3":{"n":15,"url":null}},"refCapitulo":"","refLivro":""},{"seq":141,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre ecologia microbiana de comunidades fictícias","ano":"2022","autores":[{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2022.141","url":"https://doi.org/10.5555/exemplo.2022.141","periodico":"Journal of Applied Example Sciences","volume":"31","fasciculo":"4","pagIni":"423","pagFim":"434","evento":"","anais":"","editora":"","cidade":"","issn":"00000001","jcr":9.8,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":18,"url":null},"3":{"n":2,"url":null}},"refCapitulo":"","refLivro":""},{"seq":191,"categoria":"bibliografica","grupo":"Textos em jornais de notícias/revistas","tipo":"Produção Bibliográfica","subtipo":"Textos em jornais de notícias/revistas","natureza":"Jornal de Notícias","titulo":"O que os dados de microbioma contam sobre nós","ano":"2021","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"Jornal da Cidade Exemplo","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":174,"categoria":"bibliografica","grupo":"Resumos expandidos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo expandido","titulo":"Abordagens integradas de resistência antimicrobiana de comunidades fictícias","ano":"2021","autores":[{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Vila Fictícia","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":140,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de metagenoma de comunidades fictícias: uma análise fictícia","ano":"2021","autores":[{"nome":"ANTUNES, C. R.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2021.140","url":"https://doi.org/10.5555/exemplo.2021.140","periodico":"Computational Example Letters","volume":"30","fasciculo":"9","pagIni":"420","pagFim":"436","evento":"","anais":"","editora":"","cidade":"","issn":"00000006","jcr":3.1,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":7,"url":null},"3":{"n":34,"url":null}},"refCapitulo":"","refLivro":""},{"seq":139,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de genômica em ambientes aquáticos: uma análise fictícia","ano":"2021","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"VIEIRA, E. C.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false}],"doi":"10.5555/exemplo.2021.139","url":"https://doi.org/10.5555/exemplo.2021.139","periodico":"Computational Example Letters","volume":"29","fasciculo":"10","pagIni":"417","pagFim":"429","evento":"","anais":"","editora":"","cidade":"","issn":"00000006","jcr":3.1,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":33,"url":null},"3":{"n":15,"url":null}},"refCapitulo":"","refLivro":""},{"seq":138,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre metagenoma em biorreatores de exemplo","ano":"2021","autores":[{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2021.138","url":"https://doi.org/10.5555/exemplo.2021.138","periodico":"Example Data Journal","volume":"28","fasciculo":"5","pagIni":"414","pagFim":"434","evento":"","anais":"","editora":"","cidade":"","issn":"00000009","jcr":null,"jcrAno":"","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":12,"url":null},"3":{"n":40,"url":null}},"refCapitulo":"","refLivro":""},{"seq":137,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de bioinformática em ambientes aquáticos: uma análise fictícia","ano":"2021","autores":[{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false}],"doi":"10.5555/exemplo.2021.137","url":"https://doi.org/10.5555/exemplo.2021.137","periodico":"Acta Exemplaria","volume":"27","fasciculo":"9","pagIni":"411","pagFim":"426","evento":"","anais":"","editora":"","cidade":"","issn":"00000007","jcr":1.2,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":3,"url":null},"3":{"n":16,"url":null}},"refCapitulo":"","refLivro":""},{"seq":136,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de metagenoma em ambientes aquáticos","ano":"2021","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false}],"doi":"10.5555/exemplo.2021.136","url":"https://doi.org/10.5555/exemplo.2021.136","periodico":"Computational Example Letters","volume":"26","fasciculo":"6","pagIni":"408","pagFim":"426","evento":"","anais":"","editora":"","cidade":"","issn":"00000006","jcr":3.1,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":29,"url":null},"3":{"n":48,"url":null}},"refCapitulo":"","refLivro":""},{"seq":203,"categoria":"tecnica","grupo":"Cursos de Curta Duração Ministrados","tipo":"Produção Técnica","subtipo":"Cursos de Curta Duração Ministrados","natureza":"Outro","titulo":"Introdução à análise de dados com dados de exemplo","ano":"2020","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":195,"categoria":"bibliografica","grupo":"Apresentações de Trabalho","tipo":"Produção Bibliográfica","subtipo":"Apresentações de Trabalho","natureza":"Seminário","titulo":"Palestra: Padrões de genômica de amostras clínicas simuladas: uma análise fictícia","ano":"2020","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":188,"categoria":"bibliografica","grupo":"Capítulos de livros publicados","tipo":"Produção Bibliográfica","subtipo":"Livros e Capítulos","natureza":"Capítulo de livro publicado","titulo":"Novas evidências de genômica em modelos computacionais","ano":"2020","autores":[{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"76","pagFim":"94","evento":"","anais":"","editora":"Editora Exemplo","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":"Tópicos de Ciências de Exemplo"},{"seq":173,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Padrões de metagenoma em biorreatores de exemplo: uma análise fictícia","ano":"2020","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"VIEIRA, E. C.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Congresso Brasileiro de Exemplos","anais":"Anais do Congresso Brasileiro de Exemplos","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":172,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Abordagens integradas de resistência antimicrobiana em ambientes aquáticos","ano":"2020","autores":[{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Vila Fictícia","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":171,"categoria":"bibliografica","grupo":"Resumos expandidos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo expandido","titulo":"Abordagens integradas de microbioma de solos tropicais","ano":"2020","autores":[{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":135,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre aprendizado de máquina de solos tropicais","ano":"2020","autores":[{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2020.135","url":"https://doi.org/10.5555/exemplo.2020.135","periodico":"Computational Example Letters","volume":"25","fasciculo":"10","pagIni":"405","pagFim":"413","evento":"","anais":"","editora":"","cidade":"","issn":"00000006","jcr":3.1,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":28,"url":null},"3":{"n":51,"url":null}},"refCapitulo":"","refLivro":""},{"seq":134,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre metagenoma de solos tropicais","ano":"2020","autores":[{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false}],"doi":"10.5555/exemplo.2020.134","url":"https://doi.org/10.5555/exemplo.2020.134","periodico":"Journal of Applied Example Sciences","volume":"24","fasciculo":"1","pagIni":"402","pagFim":"416","evento":"","anais":"","editora":"","cidade":"","issn":"00000001","jcr":9.8,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":51,"url":null},"3":{"n":26,"url":null}},"refCapitulo":"","refLivro":""},{"seq":133,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de bioinformática em biorreatores de exemplo","ano":"2020","autores":[{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2020.133","url":"https://doi.org/10.5555/exemplo.2020.133","periodico":"Computational Example Letters","volume":"23","fasciculo":"1","pagIni":"399","pagFim":"409","evento":"","anais":"","editora":"","cidade":"","issn":"00000006","jcr":3.1,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":54,"url":null},"3":{"n":9,"url":null}},"refCapitulo":"","refLivro":""},{"seq":199,"categoria":"tecnica","grupo":"Programas de Computador sem Registro","tipo":"Produção Técnica","subtipo":"Programas de Computador sem Registro","natureza":"Programa de computador","titulo":"exemplo-pipeline: análise de sequências fictícias","ano":"2019","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"ANTUNES, C. R.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":170,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Abordagens integradas de proteômica de solos tropicais","ano":"2019","autores":[{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Congresso Brasileiro de Exemplos","anais":"Anais do Congresso Brasileiro de Exemplos","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":169,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Novas evidências de microbioma em ambientes aquáticos","ano":"2019","autores":[{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Simpósio Internacional de Dados Fictícios","anais":"Anais do Simpósio Internacional de Dados Fictícios","editora":"","cidade":"Vila Fictícia","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":132,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre aprendizado de máquina em modelos computacionais","ano":"2019","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false}],"doi":"10.5555/exemplo.2019.132","url":"https://doi.org/10.5555/exemplo.2019.132","periodico":"International Journal of Sample Data","volume":"22","fasciculo":"6","pagIni":"396","pagFim":"404","evento":"","anais":"","editora":"","cidade":"","issn":"00000004","jcr":4.6,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":12,"url":null},"3":{"n":50,"url":null}},"refCapitulo":"","refLivro":""},{"seq":131,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de genômica de comunidades fictícias: uma análise fictícia","ano":"2019","autores":[{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false}],"doi":"10.5555/exemplo.2019.131","url":"https://doi.org/10.5555/exemplo.2019.131","periodico":"Example Data Journal","volume":"21","fasciculo":"9","pagIni":"393","pagFim":"413","evento":"","anais":"","editora":"","cidade":"","issn":"00000009","jcr":null,"jcrAno":"","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":9,"url":null},"3":{"n":56,"url":null}},"refCapitulo":"","refLivro":""},{"seq":130,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Abordagens integradas de proteômica de solos tropicais","ano":"2019","autores":[{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2019.130","url":"https://doi.org/10.5555/exemplo.2019.130","periodico":"Cadernos de Pesquisa Fictícia","volume":"20","fasciculo":"1","pagIni":"390","pagFim":"398","evento":"","anais":"","editora":"","cidade":"","issn":"00000010","jcr":null,"jcrAno":"","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":66,"url":null},"3":{"n":5,"url":null}},"refCapitulo":"","refLivro":""},{"seq":129,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de genômica em biorreatores de exemplo: uma análise fictícia","ano":"2019","autores":[{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2019.129","url":"https://doi.org/10.5555/exemplo.2019.129","periodico":"Cadernos de Pesquisa Fictícia","volume":"19","fasciculo":"1","pagIni":"387","pagFim":"406","evento":"","anais":"","editora":"","cidade":"","issn":"00000010","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":19,"url":null},"3":{"n":53,"url":null}},"refCapitulo":"","refLivro":""},{"seq":128,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Abordagens integradas de bioinformática de comunidades fictícias","ano":"2019","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false}],"doi":"10.5555/exemplo.2019.128","url":"https://doi.org/10.5555/exemplo.2019.128","periodico":"International Journal of Sample Data","volume":"18","fasciculo":"11","pagIni":"384","pagFim":"394","evento":"","anais":"","editora":"","cidade":"","issn":"00000004","jcr":4.6,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":16,"url":null},"3":{"n":53,"url":null}},"refCapitulo":"","refLivro":""},{"seq":194,"categoria":"bibliografica","grupo":"Apresentações de Trabalho","tipo":"Produção Bibliográfica","subtipo":"Apresentações de Trabalho","natureza":"Congresso","titulo":"Palestra: Abordagens integradas de ecologia microbiana de solos tropicais","ano":"2018","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":185,"categoria":"bibliografica","grupo":"Livros publicados/organizados ou edições","tipo":"Produção Bibliográfica","subtipo":"Livros e Capítulos","natureza":"Livro publicado","titulo":"Bioinformática de exemplo: um guia prático","ano":"2018","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"SALES, I. B.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"Editora Exemplo","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"189 p.","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":168,"categoria":"bibliografica","grupo":"Resumos expandidos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo expandido","titulo":"Novas evidências de proteômica de amostras clínicas simuladas","ano":"2018","autores":[{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Congresso Brasileiro de Exemplos","anais":"Anais do Congresso Brasileiro de Exemplos","editora":"","cidade":"Vila Fictícia","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":167,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Abordagens integradas de microbioma de comunidades fictícias","ano":"2018","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Simpósio Internacional de Dados Fictícios","anais":"Anais do Simpósio Internacional de Dados Fictícios","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":166,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Um estudo de exemplo sobre microbioma em modelos computacionais","ano":"2018","autores":[{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Simpósio Internacional de Dados Fictícios","anais":"Anais do Simpósio Internacional de Dados Fictícios","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":127,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de proteômica de amostras clínicas simuladas","ano":"2018","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false}],"doi":"10.5555/exemplo.2018.127","url":"https://doi.org/10.5555/exemplo.2018.127","periodico":"Revista Brasileira de Exemplos","volume":"17","fasciculo":"8","pagIni":"381","pagFim":"395","evento":"","anais":"","editora":"","cidade":"","issn":"00000003","jcr":2.3,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":29,"url":null},"3":{"n":65,"url":null}},"refCapitulo":"","refLivro":""},{"seq":126,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre aprendizado de máquina de amostras clínicas simuladas","ano":"2018","autores":[{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false}],"doi":"10.5555/exemplo.2018.126","url":"https://doi.org/10.5555/exemplo.2018.126","periodico":"Annals of Imaginary Medicine","volume":"16","fasciculo":"11","pagIni":"378","pagFim":"389","evento":"","anais":"","editora":"","cidade":"","issn":"00000008","jcr":12.6,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":10,"url":null},"3":{"n":69,"url":null}},"refCapitulo":"","refLivro":""},{"seq":125,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Abordagens integradas de genômica em biorreatores de exemplo","ano":"2018","autores":[{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2018.125","url":"https://doi.org/10.5555/exemplo.2018.125","periodico":"International Journal of Sample Data","volume":"15","fasciculo":"12","pagIni":"375","pagFim":"386","evento":"","anais":"","editora":"","cidade":"","issn":"00000004","jcr":4.6,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":69,"url":null},"3":{"n":52,"url":null}},"refCapitulo":"","refLivro":""},{"seq":187,"categoria":"bibliografica","grupo":"Capítulos de livros publicados","tipo":"Produção Bibliográfica","subtipo":"Livros e Capítulos","natureza":"Capítulo de livro publicado","titulo":"Novas evidências de genômica de solos tropicais","ano":"2017","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"76","pagFim":"94","evento":"","anais":"","editora":"Editora Exemplo","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":"Tópicos de Ciências de Exemplo"},{"seq":165,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Padrões de aprendizado de máquina em modelos computacionais: uma análise fictícia","ano":"2017","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Porto Imaginário","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":164,"categoria":"bibliografica","grupo":"Resumos expandidos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo expandido","titulo":"Padrões de proteômica em ambientes aquáticos: uma análise fictícia","ano":"2017","autores":[{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Simpósio Internacional de Dados Fictícios","anais":"Anais do Simpósio Internacional de Dados Fictícios","editora":"","cidade":"Vila Fictícia","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":124,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre ecologia microbiana de comunidades fictícias","ano":"2017","autores":[{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false}],"doi":"10.5555/exemplo.2017.124","url":"https://doi.org/10.5555/exemplo.2017.124","periodico":"Journal of Applied Example Sciences","volume":"14","fasciculo":"3","pagIni":"372","pagFim":"391","evento":"","anais":"","editora":"","cidade":"","issn":"00000001","jcr":9.8,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":11,"url":null},"3":{"n":37,"url":null}},"refCapitulo":"","refLivro":""},{"seq":123,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de ecologia microbiana de comunidades fictícias","ano":"2017","autores":[{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2017.123","url":"https://doi.org/10.5555/exemplo.2017.123","periodico":"Acta Exemplaria","volume":"13","fasciculo":"3","pagIni":"369","pagFim":"385","evento":"","anais":"","editora":"","cidade":"","issn":"00000007","jcr":1.2,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":63,"url":null},"3":{"n":59,"url":null}},"refCapitulo":"","refLivro":""},{"seq":122,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de resistência antimicrobiana em biorreatores de exemplo","ano":"2017","autores":[{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2017.122","url":"https://doi.org/10.5555/exemplo.2017.122","periodico":"International Journal of Sample Data","volume":"12","fasciculo":"2","pagIni":"366","pagFim":"374","evento":"","anais":"","editora":"","cidade":"","issn":"00000004","jcr":4.6,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":74,"url":null},"3":{"n":47,"url":null}},"refCapitulo":"","refLivro":""},{"seq":193,"categoria":"bibliografica","grupo":"Apresentações de Trabalho","tipo":"Produção Bibliográfica","subtipo":"Apresentações de Trabalho","natureza":"Seminário","titulo":"Palestra: Abordagens integradas de genômica em ambientes aquáticos","ano":"2016","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":163,"categoria":"bibliografica","grupo":"Resumos expandidos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo expandido","titulo":"Padrões de metagenoma em biorreatores de exemplo: uma análise fictícia","ano":"2016","autores":[{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Porto Imaginário","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":121,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de resistência antimicrobiana de amostras clínicas simuladas: uma análise fictícia","ano":"2016","autores":[{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false}],"doi":"10.5555/exemplo.2016.121","url":"https://doi.org/10.5555/exemplo.2016.121","periodico":"Annals of Imaginary Medicine","volume":"11","fasciculo":"6","pagIni":"363","pagFim":"382","evento":"","anais":"","editora":"","cidade":"","issn":"00000008","jcr":12.6,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":24,"url":null},"3":{"n":3,"url":null}},"refCapitulo":"","refLivro":""},{"seq":120,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de aprendizado de máquina em modelos computacionais","ano":"2016","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false}],"doi":"10.5555/exemplo.2016.120","url":"https://doi.org/10.5555/exemplo.2016.120","periodico":"Frontiers in Fictional Biology","volume":"10","fasciculo":"2","pagIni":"360","pagFim":"376","evento":"","anais":"","editora":"","cidade":"","issn":"00000005","jcr":5.2,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":40,"url":null},"3":{"n":9,"url":null}},"refCapitulo":"","refLivro":""},{"seq":119,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Abordagens integradas de microbioma em biorreatores de exemplo","ano":"2016","autores":[{"nome":"SALES, I. B.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2016.119","url":"https://doi.org/10.5555/exemplo.2016.119","periodico":"Acta Exemplaria","volume":"49","fasciculo":"3","pagIni":"357","pagFim":"366","evento":"","anais":"","editora":"","cidade":"","issn":"00000007","jcr":1.2,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":19,"url":null},"3":{"n":46,"url":null}},"refCapitulo":"","refLivro":""},{"seq":162,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Um estudo de exemplo sobre aprendizado de máquina em modelos computacionais","ano":"2015","autores":[{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Vila Fictícia","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":161,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Padrões de microbioma de solos tropicais: uma análise fictícia","ano":"2015","autores":[{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":160,"categoria":"bibliografica","grupo":"Resumos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo","titulo":"Um estudo de exemplo sobre aprendizado de máquina de solos tropicais","ano":"2015","autores":[{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Congresso Brasileiro de Exemplos","anais":"Anais do Congresso Brasileiro de Exemplos","editora":"","cidade":"Cidade Exemplo","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":118,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Abordagens integradas de proteômica em ambientes aquáticos","ano":"2015","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false}],"doi":"10.5555/exemplo.2015.118","url":"https://doi.org/10.5555/exemplo.2015.118","periodico":"Example Microbiology Reports","volume":"48","fasciculo":"5","pagIni":"354","pagFim":"372","evento":"","anais":"","editora":"","cidade":"","issn":"00000002","jcr":7.4,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":43,"url":null},"3":{"n":36,"url":null}},"refCapitulo":"","refLivro":""},{"seq":117,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de genômica de comunidades fictícias","ano":"2015","autores":[{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2015.117","url":"https://doi.org/10.5555/exemplo.2015.117","periodico":"Computational Example Letters","volume":"47","fasciculo":"12","pagIni":"351","pagFim":"367","evento":"","anais":"","editora":"","cidade":"","issn":"00000006","jcr":3.1,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":65,"url":null},"3":{"n":46,"url":null}},"refCapitulo":"","refLivro":""},{"seq":116,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de proteômica de solos tropicais","ano":"2015","autores":[{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false}],"doi":"10.5555/exemplo.2015.116","url":"https://doi.org/10.5555/exemplo.2015.116","periodico":"Revista Brasileira de Exemplos","volume":"46","fasciculo":"12","pagIni":"348","pagFim":"356","evento":"","anais":"","editora":"","cidade":"","issn":"00000003","jcr":2.3,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":41,"url":null},"3":{"n":112,"url":null}},"refCapitulo":"","refLivro":""},{"seq":159,"categoria":"bibliografica","grupo":"Resumos expandidos publicados em anais de congressos","tipo":"Produção Bibliográfica","subtipo":"Trabalhos publicados em anais de congressos","natureza":"Resumo expandido","titulo":"Novas evidências de bioinformática em modelos computacionais","ano":"2014","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"Encontro Nacional de Bioinformática de Exemplo","anais":"Anais do Encontro Nacional de Bioinformática de Exemplo","editora":"","cidade":"Vila Fictícia","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":115,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de bioinformática em modelos computacionais","ano":"2014","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false}],"doi":"10.5555/exemplo.2014.115","url":"https://doi.org/10.5555/exemplo.2014.115","periodico":"Example Data Journal","volume":"45","fasciculo":"1","pagIni":"345","pagFim":"357","evento":"","anais":"","editora":"","cidade":"","issn":"00000009","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":69,"url":null},"3":{"n":63,"url":null}},"refCapitulo":"","refLivro":""},{"seq":114,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de bioinformática de comunidades fictícias","ano":"2014","autores":[{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2014.114","url":"https://doi.org/10.5555/exemplo.2014.114","periodico":"Journal of Applied Example Sciences","volume":"44","fasciculo":"9","pagIni":"342","pagFim":"355","evento":"","anais":"","editora":"","cidade":"","issn":"00000001","jcr":9.8,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":15,"url":null},"3":{"n":122,"url":null}},"refCapitulo":"","refLivro":""},{"seq":113,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de metagenoma em biorreatores de exemplo","ano":"2014","autores":[{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2014.113","url":"https://doi.org/10.5555/exemplo.2014.113","periodico":"Acta Exemplaria","volume":"43","fasciculo":"11","pagIni":"339","pagFim":"348","evento":"","anais":"","editora":"","cidade":"","issn":"00000007","jcr":1.2,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":111,"url":null},"3":{"n":90,"url":null}},"refCapitulo":"","refLivro":""},{"seq":112,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de metagenoma de amostras clínicas simuladas","ano":"2013","autores":[{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2013.112","url":"https://doi.org/10.5555/exemplo.2013.112","periodico":"Revista Brasileira de Exemplos","volume":"42","fasciculo":"12","pagIni":"336","pagFim":"354","evento":"","anais":"","editora":"","cidade":"","issn":"00000003","jcr":2.3,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":102,"url":null},"3":{"n":68,"url":null}},"refCapitulo":"","refLivro":""},{"seq":111,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de metagenoma de amostras clínicas simuladas: uma análise fictícia","ano":"2013","autores":[{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2013.111","url":"https://doi.org/10.5555/exemplo.2013.111","periodico":"Journal of Applied Example Sciences","volume":"41","fasciculo":"5","pagIni":"333","pagFim":"350","evento":"","anais":"","editora":"","cidade":"","issn":"00000001","jcr":9.8,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":4,"url":null},"3":{"n":130,"url":null}},"refCapitulo":"","refLivro":""},{"seq":110,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Abordagens integradas de proteômica de solos tropicais","ano":"2013","autores":[{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2013.110","url":"https://doi.org/10.5555/exemplo.2013.110","periodico":"Annals of Imaginary Medicine","volume":"40","fasciculo":"4","pagIni":"330","pagFim":"346","evento":"","anais":"","editora":"","cidade":"","issn":"00000008","jcr":12.6,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":88,"url":null},"3":{"n":109,"url":null}},"refCapitulo":"","refLivro":""},{"seq":109,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de bioinformática em modelos computacionais: uma análise fictícia","ano":"2013","autores":[{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"PEREIRA, A. S.","id":null,"self":false}],"doi":"10.5555/exemplo.2013.109","url":"https://doi.org/10.5555/exemplo.2013.109","periodico":"International Journal of Sample Data","volume":"39","fasciculo":"9","pagIni":"327","pagFim":"343","evento":"","anais":"","editora":"","cidade":"","issn":"00000004","jcr":4.6,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":1,"url":null},"3":{"n":110,"url":null}},"refCapitulo":"","refLivro":""},{"seq":108,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre bioinformática em biorreatores de exemplo","ano":"2012","autores":[{"nome":"CARVALHO, P. H.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2012.108","url":"https://doi.org/10.5555/exemplo.2012.108","periodico":"Acta Exemplaria","volume":"38","fasciculo":"6","pagIni":"324","pagFim":"334","evento":"","anais":"","editora":"","cidade":"","issn":"00000007","jcr":1.2,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":64,"url":null},"3":{"n":39,"url":null}},"refCapitulo":"","refLivro":""},{"seq":107,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre metagenoma em ambientes aquáticos","ano":"2012","autores":[{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false}],"doi":"10.5555/exemplo.2012.107","url":"https://doi.org/10.5555/exemplo.2012.107","periodico":"Example Data Journal","volume":"37","fasciculo":"5","pagIni":"321","pagFim":"333","evento":"","anais":"","editora":"","cidade":"","issn":"00000009","jcr":null,"jcrAno":"","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":73,"url":null},"3":{"n":92,"url":null}},"refCapitulo":"","refLivro":""},{"seq":106,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de bioinformática em ambientes aquáticos","ano":"2012","autores":[{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2012.106","url":"https://doi.org/10.5555/exemplo.2012.106","periodico":"Frontiers in Fictional Biology","volume":"36","fasciculo":"11","pagIni":"318","pagFim":"336","evento":"","anais":"","editora":"","cidade":"","issn":"00000005","jcr":5.2,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":29,"url":null},"3":{"n":93,"url":null}},"refCapitulo":"","refLivro":""},{"seq":105,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Um estudo de exemplo sobre aprendizado de máquina em modelos computacionais","ano":"2011","autores":[{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"ALMEIDA, T. R.","id":null,"self":false}],"doi":"10.5555/exemplo.2011.105","url":"https://doi.org/10.5555/exemplo.2011.105","periodico":"Cadernos de Pesquisa Fictícia","volume":"35","fasciculo":"3","pagIni":"315","pagFim":"327","evento":"","anais":"","editora":"","cidade":"","issn":"00000010","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":96,"url":null},"3":{"n":103,"url":null}},"refCapitulo":"","refLivro":""},{"seq":104,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Novas evidências de aprendizado de máquina em modelos computacionais","ano":"2011","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false}],"doi":"10.5555/exemplo.2011.104","url":"https://doi.org/10.5555/exemplo.2011.104","periodico":"Example Microbiology Reports","volume":"34","fasciculo":"9","pagIni":"312","pagFim":"326","evento":"","anais":"","editora":"","cidade":"","issn":"00000002","jcr":7.4,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":19,"url":null},"3":{"n":88,"url":null}},"refCapitulo":"","refLivro":""},{"seq":103,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de proteômica de amostras clínicas simuladas: uma análise fictícia","ano":"2010","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"RIBEIRO, C. M.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false}],"doi":"10.5555/exemplo.2010.103","url":"https://doi.org/10.5555/exemplo.2010.103","periodico":"Frontiers in Fictional Biology","volume":"33","fasciculo":"3","pagIni":"309","pagFim":"326","evento":"","anais":"","editora":"","cidade":"","issn":"00000005","jcr":5.2,"jcrAno":"2025","idioma":"Inglês","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":87,"url":null},"3":{"n":89,"url":null}},"refCapitulo":"","refLivro":""},{"seq":102,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Abordagens integradas de aprendizado de máquina de solos tropicais","ano":"2010","autores":[{"nome":"BARBOSA, L. N.","id":null,"self":false},{"nome":"OLIVEIRA, M. P.","id":null,"self":false},{"nome":"MARTINS, F. O.","id":null,"self":false},{"nome":"PEREIRA, A. S.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"ALMEIDA, T. R.","id":null,"self":false},{"nome":"CARVALHO, P. H.","id":null,"self":false}],"doi":"10.5555/exemplo.2010.102","url":"https://doi.org/10.5555/exemplo.2010.102","periodico":"Journal of Applied Example Sciences","volume":"32","fasciculo":"9","pagIni":"306","pagFim":"324","evento":"","anais":"","editora":"","cidade":"","issn":"00000001","jcr":9.8,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":true,"citacoes":{"1":{"n":47,"url":null},"3":{"n":168,"url":null}},"refCapitulo":"","refLivro":""},{"seq":101,"categoria":"bibliografica","grupo":"Artigos completos publicados em periódicos","tipo":"Produção Bibliográfica","subtipo":"Artigos Completos publicados em periódicos","natureza":"Completo","titulo":"Padrões de microbioma de comunidades fictícias: uma análise fictícia","ano":"2010","autores":[{"nome":"COSTA, L. F.","id":null,"self":false},{"nome":"GOMES, V. L.","id":null,"self":false},{"nome":"SANTOS, R. A.","id":null,"self":false},{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"10.5555/exemplo.2010.101","url":"https://doi.org/10.5555/exemplo.2010.101","periodico":"Acta Exemplaria","volume":"31","fasciculo":"11","pagIni":"303","pagFim":"320","evento":"","anais":"","editora":"","cidade":"","issn":"00000007","jcr":1.2,"jcrAno":"2025","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{"1":{"n":31,"url":null},"3":{"n":147,"url":null}},"refCapitulo":"","refLivro":""}],"orientacoes":[{"situacao":"Concluída","tipo":"Tese de doutorado","papel":"Orientador principal","orientado":"Bruno Teixeira Lopes","idOrientado":"","titulo":"Padrões de microbioma em biorreatores de exemplo: uma análise fictícia","curso":"Ciências de Exemplo","instituicao":"Universidade Exemplo","fomento":"Agência de Fomento Exemplo","ano":"2026"},{"situacao":"Em andamento","tipo":"Iniciação Científica","papel":"","orientado":"Estudante Fictícia 9","idOrientado":"","titulo":"Um estudo de exemplo sobre aprendizado de máquina de amostras clínicas simuladas","curso":"Ciências Biológicas","instituicao":"Universidade Exemplo","fomento":"","ano":"2026"},{"situacao":"Concluída","tipo":"Dissertação de mestrado","papel":"Orientador principal","orientado":"Diego Farias Prado","idOrientado":"","titulo":"Novas evidências de proteômica de amostras clínicas simuladas","curso":"Ciências de Exemplo","instituicao":"Universidade Exemplo","fomento":"Agência de Fomento Exemplo","ano":"2025"},{"situacao":"Em andamento","tipo":"Dissertação de mestrado","papel":"Orientador principal","orientado":"Fábio Nunes Rezende","idOrientado":"","titulo":"Abordagens integradas de microbioma de solos tropicais","curso":"Ciências de Exemplo","instituicao":"Universidade Exemplo","fomento":"Agência de Fomento Exemplo","ano":"2025"},{"situacao":"Concluída","tipo":"Iniciação Científica","papel":"","orientado":"Estudante Fictício 8","idOrientado":"","titulo":"Novas evidências de resistência antimicrobiana em ambientes aquáticos","curso":"Ciências Biológicas","instituicao":"Universidade Exemplo","fomento":"","ano":"2025"},{"situacao":"Em andamento","tipo":"Tese de doutorado","papel":"Orientador principal","orientado":"Gabriela Mendes Torres","idOrientado":"","titulo":"Novas evidências de proteômica em ambientes aquáticos","curso":"Ciências de Exemplo","instituicao":"Universidade Exemplo","fomento":"Agência de Fomento Exemplo","ano":"2024"},{"situacao":"Concluída","tipo":"Dissertação de mestrado","papel":"Orientador principal","orientado":"Júlia Freitas Leal","idOrientado":"","titulo":"Padrões de ecologia microbiana de solos tropicais: uma análise fictícia","curso":"Ciências de Exemplo","instituicao":"Universidade Exemplo","fomento":"Agência de Fomento Exemplo","ano":"2024"},{"situacao":"Concluída","tipo":"Iniciação Científica","papel":"","orientado":"Estudante Fictício 7","idOrientado":"","titulo":"Padrões de ecologia microbiana em ambientes aquáticos: uma análise fictícia","curso":"Ciências Biológicas","instituicao":"Universidade Exemplo","fomento":"","ano":"2024"},{"situacao":"Concluída","tipo":"Tese de doutorado","papel":"Orientador principal","orientado":"Camila Rocha Antunes","idOrientado":"","titulo":"Um estudo de exemplo sobre proteômica em ambientes aquáticos","curso":"Ciências de Exemplo","instituicao":"Universidade Exemplo","fomento":"Agência de Fomento Exemplo","ano":"2023"},{"situacao":"Concluída","tipo":"Iniciação Científica","papel":"","orientado":"Estudante Fictício 6","idOrientado":"","titulo":"Abordagens integradas de genômica de amostras clínicas simuladas","curso":"Ciências Biológicas","instituicao":"Universidade Exemplo","fomento":"","ano":"2023"},{"situacao":"Concluída","tipo":"Iniciação Científica","papel":"","orientado":"Estudante Fictício 5","idOrientado":"","titulo":"Novas evidências de proteômica de solos tropicais","curso":"Ciências Biológicas","instituicao":"Universidade Exemplo","fomento":"","ano":"2022"},{"situacao":"Concluída","tipo":"Dissertação de mestrado","papel":"Orientador principal","orientado":"Elisa Campos Vieira","idOrientado":"","titulo":"Abordagens integradas de bioinformática de amostras clínicas simuladas","curso":"Ciências de Exemplo","instituicao":"Universidade Exemplo","fomento":"Agência de Fomento Exemplo","ano":"2021"},{"situacao":"Concluída","tipo":"Iniciação Científica","papel":"","orientado":"Estudante Fictício 4","idOrientado":"","titulo":"Novas evidências de ecologia microbiana em modelos computacionais","curso":"Ciências Biológicas","instituicao":"Universidade Exemplo","fomento":"","ano":"2021"},{"situacao":"Concluída","tipo":"Iniciação Científica","papel":"","orientado":"Estudante Fictício 3","idOrientado":"","titulo":"Novas evidências de proteômica de comunidades fictícias","curso":"Ciências Biológicas","instituicao":"Universidade Exemplo","fomento":"","ano":"2019"},{"situacao":"Concluída","tipo":"Dissertação de mestrado","papel":"Orientador principal","orientado":"Igor Batista Sales","idOrientado":"","titulo":"Padrões de proteômica de solos tropicais: uma análise fictícia","curso":"Ciências de Exemplo","instituicao":"Universidade Exemplo","fomento":"Agência de Fomento Exemplo","ano":"2018"},{"situacao":"Concluída","tipo":"Iniciação Científica","papel":"","orientado":"Estudante Fictício 2","idOrientado":"","titulo":"Padrões de aprendizado de máquina de solos tropicais: uma análise fictícia","curso":"Ciências Biológicas","instituicao":"Universidade Exemplo","fomento":"","ano":"2018"},{"situacao":"Concluída","tipo":"Iniciação Científica","papel":"","orientado":"Estudante Fictício 1","idOrientado":"","titulo":"Um estudo de exemplo sobre aprendizado de máquina de solos tropicais","curso":"Ciências Biológicas","instituicao":"Universidade Exemplo","fomento":"","ano":"2017"}],"bancas":[{"tipo":"Trabalhos de conclusão","nivel":"Mestrado","titulo":"Abordagens integradas de genômica de amostras clínicas simuladas","candidato":"Candidata Fictícia 5","curso":"Ciências de Exemplo","instituicao":"Universidade Federal de Exemplo","ano":"2025","membros":[{"nome":"Helena Duarte Moreira","self":true},{"nome":"Rafael Augusto Santos","self":false},{"nome":"Marina Paula Oliveira","self":false}]},{"tipo":"Trabalhos de conclusão","nivel":"Doutorado","titulo":"Um estudo de exemplo sobre metagenoma de solos tropicais","candidato":"Candidata Fictícia 4","curso":"Ciências de Exemplo","instituicao":"Universidade Federal de Exemplo","ano":"2024","membros":[{"nome":"Helena Duarte Moreira","self":true},{"nome":"Rafael Augusto Santos","self":false},{"nome":"Marina Paula Oliveira","self":false}]},{"tipo":"Trabalhos de conclusão","nivel":"Mestrado","titulo":"Padrões de metagenoma de amostras clínicas simuladas: uma análise fictícia","candidato":"Candidata Fictícia 3","curso":"Ciências de Exemplo","instituicao":"Universidade Federal de Exemplo","ano":"2023","membros":[{"nome":"Helena Duarte Moreira","self":true},{"nome":"Rafael Augusto Santos","self":false},{"nome":"Marina Paula Oliveira","self":false}]},{"tipo":"Trabalhos de conclusão","nivel":"Doutorado","titulo":"Abordagens integradas de metagenoma de solos tropicais","candidato":"Candidata Fictícia 2","curso":"Ciências de Exemplo","instituicao":"Universidade Federal de Exemplo","ano":"2021","membros":[{"nome":"Helena Duarte Moreira","self":true},{"nome":"Rafael Augusto Santos","self":false},{"nome":"Marina Paula Oliveira","self":false}]},{"tipo":"Trabalhos de conclusão","nivel":"Mestrado","titulo":"Novas evidências de ecologia microbiana em ambientes aquáticos","candidato":"Candidata Fictícia 1","curso":"Ciências de Exemplo","instituicao":"Universidade Federal de Exemplo","ano":"2019","membros":[{"nome":"Helena Duarte Moreira","self":true},{"nome":"Rafael Augusto Santos","self":false},{"nome":"Marina Paula Oliveira","self":false}]}],"eventos":[{"tipo":"Participação","natureza":"Congresso","titulo":"Abordagens integradas de aprendizado de máquina de amostras clínicas simuladas","evento":"Encontro Nacional de Bioinformática de Exemplo","ano":"2026","url":null},{"tipo":"Participação","natureza":"Seminário","titulo":"Padrões de proteômica em biorreatores de exemplo: uma análise fictícia","evento":"Congresso Brasileiro de Exemplos","ano":"2025","url":null},{"tipo":"Participação","natureza":"Seminário","titulo":"Novas evidências de microbioma em modelos computacionais","evento":"Encontro Nacional de Bioinformática de Exemplo","ano":"2024","url":null},{"tipo":"Participação","natureza":"Seminário","titulo":"Um estudo de exemplo sobre resistência antimicrobiana de solos tropicais","evento":"Encontro Nacional de Bioinformática de Exemplo","ano":"2023","url":null},{"tipo":"Participação","natureza":"Simpósio","titulo":"Abordagens integradas de proteômica de solos tropicais","evento":"Congresso Brasileiro de Exemplos","ano":"2022","url":null},{"tipo":"Participação","natureza":"Seminário","titulo":"Abordagens integradas de proteômica de amostras clínicas simuladas","evento":"Congresso Brasileiro de Exemplos","ano":"2021","url":null},{"tipo":"Participação","natureza":"Simpósio","titulo":"Abordagens integradas de bioinformática de solos tropicais","evento":"Simpósio Internacional de Dados Fictícios","ano":"2019","url":null},{"tipo":"Participação","natureza":"Seminário","titulo":"Padrões de aprendizado de máquina em ambientes aquáticos: uma análise fictícia","evento":"Simpósio Internacional de Dados Fictícios","ano":"2018","url":null},{"tipo":"Participação","natureza":"Seminário","titulo":"Padrões de proteômica de comunidades fictícias: uma análise fictícia","evento":"Congresso Brasileiro de Exemplos","ano":"2017","url":null},{"tipo":"Participação","natureza":"Congresso","titulo":"Um estudo de exemplo sobre bioinformática em modelos computacionais","evento":"Simpósio Internacional de Dados Fictícios","ano":"2016","url":null}],"patentes":[{"tipo":"Programa de computador","titulo":"metaexemplo: painel de microbiomas","ano":"2024","registro":"BR000000000000-0","instituto":"Instituto Nacional de Exemplos","data":"12/03/2024","autores":[{"nome":"Helena Duarte Moreira","self":true},{"nome":"Diego Farias Prado","self":false}],"financiadora":"","descricao":"","link":null}],"projetosInovacao":[],"educacao":{"eventos":[],"producao":[{"seq":205,"categoria":"tecnica","grupo":"Entrevistas, Mesas Redondas e comentários na mídia","tipo":"Produção Técnica","subtipo":"Entrevistas, Mesas Redondas e comentários na mídia","natureza":"Entrevista","titulo":"Entrevista: a ciência por trás do resistência antimicrobiana","ano":"2023","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""},{"seq":206,"categoria":"tecnica","grupo":"Entrevistas, Mesas Redondas e comentários na mídia","tipo":"Produção Técnica","subtipo":"Entrevistas, Mesas Redondas e comentários na mídia","natureza":"Entrevista","titulo":"Entrevista: a ciência por trás do metagenoma","ano":"2025","autores":[{"nome":"MOREIRA, H. D.","id":null,"self":true}],"doi":"","url":"","periodico":"","volume":"","fasciculo":"","pagIni":"","pagFim":"","evento":"","anais":"","editora":"","cidade":"","issn":"","jcr":null,"jcrAno":"","idioma":"Português","palavrasChave":[],"info":"","tema":"","relevante":false,"citacoes":{},"refCapitulo":"","refLivro":""}]}};
  window.BLVitrine.etiquetasLM = {"101":[{"texto":"JCR: 1.2","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 1.2 (2025)"},{"texto":"Qualis B1","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos B1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,38 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,1 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"4 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"102":[{"texto":"JCR: 9.8","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 9.8 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,91 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 11,2 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"8 autores, ordem: 5","cor":"#666","peso":"bold","margem":true,"autoria":true}],"103":[{"texto":"JCR: 5.2","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 5.2 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,48 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,9 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"7 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"104":[{"texto":"JCR: 7.4","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 7.4 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,12 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 8,4 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"8 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"105":[{"texto":"Sem JCR","cor":"#CC3311","peso":"bold"},{"texto":"Qualis B2","fundo":"#F59E0B","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos B2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"OpenAlex 0,6 · Q4","fundo":"#CC3311","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"3 autores, ordem: 2","cor":"#666","peso":"bold","margem":true,"autoria":true}],"106":[{"texto":"JCR: 5.2","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 5.2 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,48 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,9 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"8 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"107":[{"texto":"Sem JCR","cor":"#CC3311","peso":"bold"},{"texto":"Qualis A4","fundo":"#33BBEE","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A4 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,52 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,9 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"5 autores, ordem: 2","cor":"#666","peso":"bold","margem":true,"autoria":true}],"108":[{"texto":"JCR: 1.2","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 1.2 (2025)"},{"texto":"Qualis B1","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos B1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,38 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,1 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"6 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"109":[{"texto":"JCR: 4.6","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 4.6 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,35 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,1 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"3 autores, ordem: 2","cor":"#666","peso":"bold","margem":true,"autoria":true}],"110":[{"texto":"JCR: 12.6","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 12.6 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 4,02 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 14,8 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"5 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"111":[{"texto":"JCR: 9.8","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 9.8 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,91 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 11,2 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"3 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"112":[{"texto":"JCR: 2.3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 2.3 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,71 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 2,6 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"3 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"113":[{"texto":"JCR: 1.2","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 1.2 (2025)"},{"texto":"Qualis B1","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos B1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,38 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,1 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"8 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"114":[{"texto":"JCR: 9.8","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 9.8 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,91 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 11,2 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"4 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"115":[{"texto":"Sem JCR","cor":"#CC3311","peso":"bold"},{"texto":"Qualis A4","fundo":"#33BBEE","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A4 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,52 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,9 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"5 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"116":[{"texto":"JCR: 2.3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 2.3 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,71 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 2,6 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"7 autores, ordem: 5","cor":"#666","peso":"bold","margem":true,"autoria":true}],"117":[{"texto":"JCR: 3.1","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 3.1 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,95 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 3,4 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"6 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"118":[{"texto":"JCR: 7.4","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 7.4 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,12 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 8,4 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"4 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"119":[{"texto":"JCR: 1.2","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 1.2 (2025)"},{"texto":"Qualis B1","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos B1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,38 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,1 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"7 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"120":[{"texto":"JCR: 5.2","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 5.2 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,48 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,9 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"5 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"121":[{"texto":"JCR: 12.6","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 12.6 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 4,02 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 14,8 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"5 autores, ordem: 2","cor":"#666","peso":"bold","margem":true,"autoria":true}],"122":[{"texto":"JCR: 4.6","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 4.6 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,35 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,1 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"8 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"123":[{"texto":"JCR: 1.2","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 1.2 (2025)"},{"texto":"Qualis B1","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos B1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,38 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,1 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"5 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"124":[{"texto":"JCR: 9.8","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 9.8 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,91 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 11,2 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"4 autores, ordem: 2","cor":"#666","peso":"bold","margem":true,"autoria":true}],"125":[{"texto":"JCR: 4.6","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 4.6 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,35 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,1 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"7 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"126":[{"texto":"JCR: 12.6","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 12.6 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 4,02 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 14,8 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"6 autores, ordem: 2","cor":"#666","peso":"bold","margem":true,"autoria":true}],"127":[{"texto":"JCR: 2.3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 2.3 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,71 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 2,6 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"7 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"128":[{"texto":"JCR: 4.6","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 4.6 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,35 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,1 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"6 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"129":[{"texto":"Sem JCR","cor":"#CC3311","peso":"bold"},{"texto":"Qualis B2","fundo":"#F59E0B","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos B2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"OpenAlex 0,6 · Q4","fundo":"#CC3311","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"8 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"130":[{"texto":"Sem JCR","cor":"#CC3311","peso":"bold"},{"texto":"Qualis B2","fundo":"#F59E0B","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos B2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"OpenAlex 0,6 · Q4","fundo":"#CC3311","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"5 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"131":[{"texto":"Sem JCR","cor":"#CC3311","peso":"bold"},{"texto":"Qualis A4","fundo":"#33BBEE","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A4 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,52 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,9 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"6 autores, ordem: 3","cor":"#666","peso":"bold","margem":true,"autoria":true}],"132":[{"texto":"JCR: 4.6","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 4.6 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,35 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,1 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"3 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"133":[{"texto":"JCR: 3.1","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 3.1 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,95 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 3,4 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"8 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"134":[{"texto":"JCR: 9.8","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 9.8 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,91 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 11,2 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"5 autores, ordem: 2","cor":"#666","peso":"bold","margem":true,"autoria":true}],"135":[{"texto":"JCR: 3.1","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 3.1 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,95 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 3,4 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"7 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"136":[{"texto":"JCR: 3.1","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 3.1 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,95 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 3,4 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"6 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"137":[{"texto":"JCR: 1.2","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 1.2 (2025)"},{"texto":"Qualis B1","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos B1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,38 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,1 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"5 autores, ordem: 2","cor":"#666","peso":"bold","margem":true,"autoria":true}],"138":[{"texto":"Sem JCR","cor":"#CC3311","peso":"bold"},{"texto":"Qualis A4","fundo":"#33BBEE","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A4 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,52 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,9 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"6 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"139":[{"texto":"JCR: 3.1","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 3.1 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,95 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 3,4 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"6 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"140":[{"texto":"JCR: 3.1","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 3.1 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,95 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 3,4 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"4 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"141":[{"texto":"JCR: 9.8","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 9.8 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,91 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 11,2 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"8 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"142":[{"texto":"JCR: 1.2","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 1.2 (2025)"},{"texto":"Qualis B1","fundo":"#EE7733","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos B1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,38 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,1 · Q3","fundo":"#EE7733","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"7 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"143":[{"texto":"JCR: 2.3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 2.3 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,71 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 2,6 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"7 autores, ordem: 2","cor":"#666","peso":"bold","margem":true,"autoria":true}],"144":[{"texto":"JCR: 9.8","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 9.8 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,91 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 11,2 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"4 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"145":[{"texto":"JCR: 5.2","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 5.2 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,48 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,9 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"3 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"146":[{"texto":"JCR: 2.3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 2.3 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,71 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 2,6 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"8 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"147":[{"texto":"JCR: 9.8","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 9.8 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,91 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 11,2 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"6 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"148":[{"texto":"JCR: 9.8","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 9.8 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,91 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 11,2 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"4 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"149":[{"texto":"JCR: 12.6","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 12.6 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 4,02 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 14,8 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"8 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"150":[{"texto":"Sem JCR","cor":"#CC3311","peso":"bold"},{"texto":"Qualis B2","fundo":"#F59E0B","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos B2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"OpenAlex 0,6 · Q4","fundo":"#CC3311","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"8 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"151":[{"texto":"JCR: 9.8","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 9.8 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 2,91 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 11,2 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"6 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"152":[{"texto":"JCR: 5.2","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 5.2 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,48 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,9 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"6 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"153":[{"texto":"JCR: 2.3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 2.3 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,71 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 2,6 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"3 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"154":[{"texto":"JCR: 12.6","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 12.6 (2025)"},{"texto":"Qualis A1","fundo":"#006655","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A1 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 4,02 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 14,8 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"5 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"155":[{"texto":"Sem JCR","cor":"#CC3311","peso":"bold"},{"texto":"Qualis A4","fundo":"#33BBEE","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A4 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,52 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 1,9 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"7 autores, ordem: 2","cor":"#666","peso":"bold","margem":true,"autoria":true}],"156":[{"texto":"JCR: 5.2","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 5.2 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,48 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,9 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"DOAJ","fundo":"#AA3377","cor":"#ffffff","peso":"500","dica":"Periódico de acesso aberto indexado no DOAJ","classe":"lm-metrica-openalex"},{"texto":"7 autores","posicao":"Último","corPosicao":"#009988","cor":"#666","peso":"bold","margem":true,"autoria":true}],"157":[{"texto":"JCR: 4.6","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 4.6 (2025)"},{"texto":"Qualis A2","fundo":"#009988","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A2 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 1,35 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 5,1 · Q1","fundo":"#009988","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"6 autores","posicao":"Primeiro","corPosicao":"#0077BB","cor":"#666","peso":"bold","margem":true,"autoria":true}],"158":[{"texto":"JCR: 3.1","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Fator de Impacto JCR: 3.1 (2025)"},{"texto":"Qualis A3","fundo":"#0077BB","cor":"#ffffff","peso":"bold","dica":"Qualis Periódicos A3 (CAPES, quadriênio 2021-2024)","classe":"lm-metrica-qualis"},{"texto":"SJR 0,95 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"SCImago Journal Rank (fictício)","classe":"lm-metrica-sjr"},{"texto":"OpenAlex 3,4 · Q2","fundo":"#0077BB","cor":"#ffffff","peso":"500","dica":"Impacto OpenAlex (fictício)","classe":"lm-metrica-openalex"},{"texto":"🎓 Discente","fundo":"#EE3377","cor":"#ffffff","peso":"500","dica":"Coautor orientado pela pesquisadora (fictício)"},{"texto":"5 autores, ordem: 4","cor":"#666","peso":"bold","margem":true,"autoria":true}]};
  /* Cola da vitrine (entra no fim de docs/vitrine.js, por tools/vitrine_pagina.js).
 * Faz o papel de dist/src/content.js fora do site do CNPq: monta a interface real num
 * Shadow DOM com o currículo fictício, troca de tema, imprime e exporta. Parâmetros de
 * docs/demo.html: ?tema=<id>&cite=<abnt|apa|vancouver>&lm=1&secao=<id>&fixo=1
 *   lm=1     mostra as etiquetas da Lattes Metrics nos artigos (dados fictícios);
 *   secao    rola até uma seção (producao, analise, formacao...);
 *   fixo=1   sem animações (capturas de tela).
 * A página principal (docs/index.html) troca o tema com postMessage({ blTema }).
 */
(function () {
  "use strict";
  const V = window.BLVitrine;
  const LD = window.LD;
  const modelo = V.modelo;
  modelo.stats = LD.model.computeStats(modelo);
  LD.api.fotoUrl = () => V.foto || "img/retrato.svg";

  V.pagina = function (alvo) {
    const q = new URLSearchParams(location.search);
    const settings = { ...LD.DEFAULTS, theme: q.get("tema") || "painel", cite: q.get("cite") || "abnt" };
    if (q.get("lm")) LD.lmEtiquetas = (seq) => V.etiquetasLM[seq] || null;
    if (q.get("fixo")) document.documentElement.classList.add("bl-fixo");

    // @font-face só vale no documento (não dentro do Shadow DOM), como em styles/page.css.
    if (V.fontes && !document.getElementById("bl-fontes")) {
      const f = document.createElement("style");
      f.id = "bl-fontes";
      f.textContent = V.fontes;
      document.head.append(f);
    }
    const host = alvo || document.getElementById("app");
    const shadow = host.attachShadow({ mode: "open" });
    const estilo = document.createElement("style");
    estilo.textContent = V.css + (q.get("fixo") ? "\n*,*::before,*::after{transition:none!important;animation:none!important}" : "");
    shadow.append(estilo);
    const mount = document.createElement("div");
    mount.className = "ld-mount";
    shadow.append(mount);

    const state = {};
    const aviso = (texto) => {
      let t = shadow.querySelector(".bl-aviso");
      if (!t) {
        t = document.createElement("div");
        t.className = "bl-aviso";
        t.setAttribute("role", "status");
        t.style.cssText = "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:99;max-width:min(520px,90vw);padding:10px 16px;border-radius:10px;background:#15171c;color:#fff;font:500 13.5px/1.45 system-ui,sans-serif;box-shadow:0 12px 30px -10px rgba(0,0,0,.5)";
        shadow.append(t);
      }
      t.textContent = texto;
      clearTimeout(t._fim);
      t._fim = setTimeout(() => t.remove(), 4200);
    };
    const handlers = {
      state,
      onSettings: (parcial) => { Object.assign(settings, parcial); render(); },
      onTheme: (t) => { settings.theme = t; render(); parent?.postMessage?.({ blTemaEscolhido: t }, "*"); },
      onOriginal: () => aviso("Na extensão, “Ver original” volta à página do CNPq; um botão flutuante traz o Beautiful Lattes de volta."),
      onExport: (kind, fmt, escopo) => {
        if (kind === "ref") return LD.exportar.exportarReferencias(modelo, fmt, escopo, state);
        LD.exportar.exportarDados(modelo, fmt, settings);
        return 1;
      },
    };

    function render() {
      const y = window.scrollY;
      mount.replaceChildren(LD.render.renderApp(modelo, { ...settings, theme: LD.effectiveTheme(settings) }, handlers));
      LD.lattinho.attach();
      window.scrollTo(0, y);
    }
    render();
    LD.lattinho.init({ getShadow: () => shadow });

    // Rolagem inicial até uma seção pedida.
    const sec = q.get("secao");
    if (sec) requestAnimationFrame(() => shadow.querySelector("#ld-" + sec)?.scrollIntoView({ block: "start" }));

    // Impressão: a mesma versão para papel da extensão.
    window.addEventListener("beforeprint", () => {
      shadow.querySelector(":scope > .ld-print-root")?.remove();
      const root = document.createElement("div");
      root.className = "ld-print-root";
      root.append(LD.render.renderPrint(modelo, settings));
      shadow.append(root);
    });
    window.addEventListener("afterprint", () => shadow.querySelector(":scope > .ld-print-root")?.remove());

    // A página principal escolhe o tema (seletor de temas da vitrine).
    window.addEventListener("message", (e) => {
      const d = e.data || {};
      if (d.blTema && LD.THEMES.some((t) => t.id === d.blTema)) { settings.theme = d.blTema; settings.themeMobile = ""; render(); }
      if (d.blSecao) shadow.querySelector("#ld-" + d.blSecao)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    // Ao cruzar o limite do celular, o layout muda (como na extensão).
    matchMedia(`(max-width: ${LD.MOBILE_MAX}px)`).addEventListener?.("change", render);
    return { settings, render, shadow };
  };
})();

  