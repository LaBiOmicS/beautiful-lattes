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
