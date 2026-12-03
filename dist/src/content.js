/* Beautiful Lattes — ponto de entrada do content script. */
(function () {
  "use strict";
  const LD = globalThis.LD;
  if (LD.__started) return;
  LD.__started = true;

  const ROUTE = /^\/curriculo\/([A-Za-z0-9]{10,20})\/?$/;
  const FONTS_HREF =
    "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400&family=IBM+Plex+Mono:wght@400;500&display=swap";

  let settings = { ...LD.DEFAULTS };
  let cssText = null;
  let host = null, shadow = null, pill = null;
  let currentId = null;
  let model = null;
  let loadToken = 0;
  const cache = new Map();          // id -> Promise<model>
  const showOriginal = new Set();   // ids em que o usuário pediu a interface original
  const uiState = {};               // estado dos filtros (sobrevive a re-renderizações)

  /* --------------------------- Configurações --------------------------- */

  function loadSettings() {
    return new Promise((resolve) => {
      try {
        chrome.storage.sync.get(LD.DEFAULTS, (s) => resolve({ ...LD.DEFAULTS, ...(s || {}) }));
      } catch {
        resolve({ ...LD.DEFAULTS });
      }
    });
  }

  function saveSettings(partial) {
    settings = { ...settings, ...partial };
    try { chrome.storage.sync.set(partial); } catch { /* contexto invalidado */ }
    apply(Object.keys(partial));
  }

  chrome.storage?.onChanged?.addListener((changes, area) => {
    if (area !== "sync") return;
    const keys = Object.keys(changes).filter((k) => k in LD.DEFAULTS && changes[k].newValue !== settings[k]);
    if (!keys.length) return;
    for (const k of keys) settings[k] = changes[k].newValue;
    if (keys.includes("enabled") && settings.enabled && currentId) showOriginal.delete(currentId);
    apply(keys);
  });

  function apply(keys) {
    if (keys.includes("updateCheck")) checkUpdate();
    if (keys.includes("enabled")) return route(true);
    if (keys.every((k) => k === "updateCheck")) return;
    if (!shadow || !model) return;
    const app = shadow.querySelector(".ld-app");
    if (app && keys.every((k) => k === "theme" || k === "themeMobile")) return applyTheme();
    renderModel();
  }

  // Só troca o tema (sem re-renderizar): considera o tema próprio para celular.
  function applyTheme() {
    const app = shadow?.querySelector(".ld-app");
    if (!app) return;
    const t = LD.effectiveTheme(settings);
    app.dataset.theme = t;
    const sel = shadow.querySelector('.ld-toolbar select[aria-label="Tema"]');
    if (sel) sel.value = t;
  }

  // Ao cruzar o limite do layout móvel (girar o aparelho, redimensionar), aplica o tema certo.
  globalThis.matchMedia?.(`(max-width: ${LD.MOBILE_MAX}px)`).addEventListener?.("change", () => {
    if (settings.themeMobile) applyTheme();
  });

  /* ------------------------------ Estilos ------------------------------ */

  async function loadCss() {
    if (cssText) return cssText;
    const files = ["styles/base.css", "styles/analytics.css", "styles/themes.css", "styles/modern.css", "styles/polish.css", "styles/lattinho.css", "styles/mobile.css", "styles/print.css"];
    const parts = await Promise.all(files.map((f) => fetch(chrome.runtime.getURL(f)).then((r) => r.text())));
    cssText = parts.join("\n");
    return cssText;
  }

  function ensureFonts() {
    if (document.getElementById("ld-fonts")) return;
    const link = document.createElement("link");
    link.id = "ld-fonts";
    link.rel = "stylesheet";
    link.href = FONTS_HREF;
    (document.head || document.documentElement).appendChild(link);
  }

  /* ------------------------- Aviso de versão nova ----------------------- */

  // Pede ao service worker o estado da versão (ele consulta o GitHub no máximo uma vez por dia,
  // e só na instalação manual) e mostra ou tira o aviso da barra, sem re-renderizar.
  function checkUpdate() {
    try {
      chrome.runtime.sendMessage({ bl: "update" }, (info) => {
        void chrome.runtime.lastError; // service worker indisponível: segue sem aviso
        if (!LD.update) return;
        LD.update.state = info || null;
        paintUpdate();
      });
    } catch { /* contexto invalidado (extensão recarregada) */ }
  }

  function paintUpdate() {
    const tools = shadow?.querySelector(".ld-toolbar .ld-tools");
    if (!tools) return;
    tools.querySelector(":scope > .ld-update")?.remove();
    const b = LD.render.updateBadge?.();
    if (b) tools.prepend(b);
  }

  /* ------------------------------ Montagem ----------------------------- */

  function ensureHost() {
    if (host && host.isConnected) return;
    host = document.createElement("div");
    host.id = "beautiful-lattes-host";
    shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = cssText || "";
    shadow.appendChild(style);
    shadow.appendChild(document.createElement("div")).className = "ld-mount";
    // Teclas digitadas nos nossos campos não sobem para os ouvintes do documento: fora do
    // Shadow DOM o alvo aparece como o host (não como um <input>), e atalhos de outras
    // extensões (o "lattes" do Lattinho da Lattes Metrics, por exemplo) disparariam ao buscar.
    const editavel = (el) => !!el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName || ""));
    for (const t of ["keydown", "keypress", "keyup"]) {
      shadow.addEventListener(t, (e) => { if (editavel(e.composedPath()[0])) e.stopPropagation(); });
    }
    document.body.appendChild(host);
    adoptLattesMetrics();
  }

  /* ----------------------- Convivência: Lattes Metrics ------------------ */

  // A Lattes Metrics desenha o painel dela (#annotation-alert-div) dentro da página original,
  // que esta extensão esconde. Aqui o painel é movido para o host e aparece na seção
  // "Lattes Metrics" (um <slot> em render.js). Continua no documento, então a Lattes Metrics
  // segue encontrando, atualizando e estilizando o painel normalmente.
  const LM_PANEL = "annotation-alert-div";
  let lmRaf = 0;

  function adoptLattesMetrics() {
    lmRaf = 0;
    const panel = document.getElementById(LM_PANEL);
    if (!host || !panel || panel.parentNode === host) return;
    panel.setAttribute("slot", "lattes-metrics");
    host.appendChild(panel);
  }

  // Devolve o painel à página original (antes de remover o host), para ele seguir visível em
  // "Ver original" sem que a Lattes Metrics precise redesenhar.
  function releaseLattesMetrics() {
    const panel = document.getElementById(LM_PANEL);
    if (!panel || panel.parentNode !== host) return;
    panel.removeAttribute("slot");
    const area = document.querySelector("main.conteudo-principal") || document.querySelector("main");
    if (area) area.insertBefore(panel, area.firstChild);
    else panel.remove();
  }

  new MutationObserver(() => {
    if (host && !lmRaf && document.getElementById(LM_PANEL)?.parentNode !== host) lmRaf = requestAnimationFrame(adoptLattesMetrics);
    if (shadow && !lmCssRaf) lmCssRaf = requestAnimationFrame(espelharEstilosLM);
  }).observe(document.documentElement, { childList: true, subtree: true });

  // Etiquetas da Lattes Metrics nos artigos (JCR, Qualis, SJR, OpenAlex, DOAJ, discentes,
  // autoria). Na página original ela as põe na lista de artigos, que aqui nunca é desenhada;
  // por isso ela também as publica como dados (JSON em <script id="lm-etiquetas-artigos">,
  // por seqProducao da API) e avisa com o evento de mesmo nome. Desenhamos com h(), sem HTML
  // vindo de fora, em cada item de produção com o mesmo seq.
  const LM_TAGS = "lm-etiquetas-artigos";
  let lmTags = null, lmCssRaf = 0;

  function lerEtiquetasLM() {
    lmTags = null;
    const el = document.getElementById(LM_TAGS);
    if (!el || !model) return;
    try {
      const d = JSON.parse(el.textContent || "{}");
      if (d.cv && String(d.cv) !== String(model.id)) return; // de outro currículo (SPA)
      if (d.artigos && typeof d.artigos === "object") lmTags = d.artigos;
    } catch { /* JSON inválido: sem etiquetas */ }
  }
  LD.lmEtiquetas = (seq) => (lmTags && Array.isArray(lmTags[seq]) ? lmTags[seq] : null);

  function aplicarEtiquetasLM() {
    if (!shadow) return;
    lerEtiquetasLM();
    shadow.querySelectorAll(".ld-lm-tags[data-seq]").forEach((box) => LD.render.preencherEtiquetasLM(box, LD.lmEtiquetas(box.dataset.seq)));
    espelharEstilosLM();
  }
  document.addEventListener(LM_TAGS, aplicarEtiquetasLM);

  // As escolhas da Lattes Metrics (⚙: métricas mostradas; "ocultar anotações") são regras de
  // CSS no documento, que não alcançam o Shadow DOM: copiamos só regras desse formato.
  const REGRA_LM = /^\.(lm-metrica-[a-z]+|lattes-metrics-annotation) \{ display: none !important; \}$/;
  function espelharEstilosLM() {
    lmCssRaf = 0;
    if (!shadow) return;
    const css = ["lm-metricas-css", "lattes-metrics-extra-info-style"]
      .flatMap((id) => (document.getElementById(id)?.textContent || "").split("\n"))
      .map((r) => r.trim()).filter((r) => REGRA_LM.test(r))
      // Etiquetas ocultas: o nosso JCR (que elas substituem) volta.
      .flatMap((r) => (r.startsWith(".lattes-metrics-annotation") ? [r, ".ld-badges > .ld-tag-jcr { display: inline-block !important; }"] : [r]))
      .join("\n");
    let st = shadow.getElementById("ld-lm-espelho");
    if (!st) {
      if (!css) return;
      st = document.createElement("style");
      st.id = "ld-lm-espelho";
      shadow.appendChild(st);
    }
    if (st.textContent !== css) st.textContent = css;
  }

  function mount(node) {
    ensureHost();
    const m = shadow.querySelector(".ld-mount");
    m.replaceChildren(node);
  }

  function activate(on) {
    document.documentElement.classList.toggle("ld-active", on);
  }

  function teardown() {
    activate(false);
    releaseLattesMetrics();
    host?.remove();
    host = shadow = null;
    model = null;
  }

  function showPill(on) {
    if (on && !pill) {
      pill = document.createElement("button");
      pill.id = "beautiful-lattes-pill";
      pill.type = "button";
      pill.textContent = "Ver com Beautiful Lattes";
      pill.title = "Reabrir o currículo com o design da extensão";
      pill.addEventListener("click", () => {
        if (currentId) showOriginal.delete(currentId);
        route(true);
      });
      document.body.appendChild(pill);
    }
    if (pill) pill.hidden = !on;
  }

  /* --------------------------- Dados e render -------------------------- */

  function getModel(id) {
    if (!cache.has(id)) {
      const p = LD.api.fetchCurriculo(id, "pt").then(LD.model.build);
      p.catch(() => cache.delete(id));
      cache.set(id, p);
    }
    return cache.get(id);
  }

  const handlers = {
    state: uiState,
    onSettings: (partial) => saveSettings(partial),
    // No celular, o seletor da barra escolhe o tema do celular; no computador, o tema principal.
    onTheme: (t) => saveSettings(LD.isMobile() ? { themeMobile: t } : { theme: t }),
    onOriginal: () => {
      if (currentId) showOriginal.add(currentId);
      route(true);
    },
    // Exportações (menu "Exportar"). kind "ref": referências; "doc": LaTeX, JSON ou XML.
    onExport: (kind, fmt, escopo) => {
      if (!model) return 0;
      if (kind === "ref") return LD.exportar.exportarReferencias(model, fmt, escopo, uiState);
      LD.exportar.exportarDados(model, fmt, settings);
      return 1;
    },
  };

  function renderModel() {
    if (!model) return;
    const y = window.scrollY;
    lerEtiquetasLM();
    mount(LD.render.renderApp(model, { ...settings, theme: LD.effectiveTheme(settings) }, handlers));
    LD.lattinho?.attach();
    window.scrollTo(0, y);
    putCoins();
    espelharEstilosLM();
  }

  // COinS para Zotero/Mendeley: spans no host (light DOM, sem slot): estão no documento,
  // onde os conectores procuram, mas não aparecem na tela.
  function putCoins() {
    if (!host || !model) return;
    let box = host.querySelector(":scope > .ld-coins");
    if (box?.dataset.id === model.id) return;
    box?.remove();
    box = document.createElement("div");
    box.className = "ld-coins";
    box.dataset.id = model.id;
    box.hidden = true;
    box.append(LD.exportar.coins(model.producao));
    host.appendChild(box);
  }

  async function load(id) {
    const token = ++loadToken;
    mount(LD.render.renderLoading(LD.effectiveTheme(settings)));
    try {
      const m = await getModel(id);
      if (token !== loadToken) return;
      model = m;
      for (const k of Object.keys(uiState)) delete uiState[k];
      Object.assign(uiState, { q: "", periodo: "", cat: "", jcr: false });
      renderModel();
      if (m.nome) document.title = `${m.nome} — Currículo Lattes`;
    } catch (e) {
      if (token !== loadToken) return;
      console.error("[Beautiful Lattes]", e);
      mount(LD.render.renderError(LD.effectiveTheme(settings), String(e.message || e), handlers.onOriginal, () => {
        cache.delete(id);
        load(id);
      }));
    }
  }

  /* ------------------------------ Roteamento --------------------------- */

  async function route(force = false) {
    const m = location.pathname.match(ROUTE);
    const id = m ? m[1] : null;
    if (!force && id === currentId) return;
    currentId = id;

    if (!id || !settings.enabled) {
      showPill(false);
      teardown();
      return;
    }
    if (showOriginal.has(id)) {
      teardown();
      showPill(true);
      return;
    }
    showPill(false);
    ensureFonts();
    await loadCss();
    activate(true);
    ensureHost();
    if (model && model.id === id) renderModel();
    else load(id);
  }

  LD.lattinho?.init({ getShadow: () => (host && host.isConnected ? shadow : null) });

  async function start() {
    settings = await loadSettings();
    if (!document.body) await new Promise((r) => document.addEventListener("DOMContentLoaded", r, { once: true }));
    // Esconde a interface original o quanto antes para evitar "piscar".
    if (settings.enabled && ROUTE.test(location.pathname)) activate(true);
    route(true);
    checkUpdate();
    // O site é uma SPA (Angular): acompanha mudanças de rota.
    let last = location.href;
    setInterval(() => {
      if (location.href !== last) {
        last = location.href;
        route();
      }
    }, 400);
  }

  // Antes de imprimir, expande grupos e listas para que tudo saia no papel/PDF.
  // Impressão (botão, menu Exportar → PDF ou Ctrl+P): troca a tela por uma versão própria
  // para papel (render.renderPrint), que só aparece em @media print (styles/print.css).
  window.addEventListener("beforeprint", () => {
    if (!shadow || !model) return;
    shadow.querySelector(":scope > .ld-print-root")?.remove();
    const root = document.createElement("div");
    root.className = "ld-print-root";
    root.append(LD.render.renderPrint(model, settings));
    shadow.appendChild(root);
    const t = document.title;
    document.title = `Currículo Lattes — ${model.nome}`; // nome sugerido para o PDF
    window.addEventListener("afterprint", () => { document.title = t; }, { once: true });
  });
  window.addEventListener("afterprint", () => shadow?.querySelector(":scope > .ld-print-root")?.remove());

  // Ativa cedo (antes do DOM pronto) para evitar o flash da página original.
  chrome.storage?.sync?.get?.({ enabled: true }, (s) => {
    if (s?.enabled !== false && ROUTE.test(location.pathname)) activate(true);
  });
  start();
})();
