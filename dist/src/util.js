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
