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
