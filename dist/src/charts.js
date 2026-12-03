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
