/* Beautiful Lattes — popup de configurações. */
(function () {
  "use strict";
  const LD = globalThis.LD;
  const $ = (s) => document.querySelector(s);

  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const k of kids) e.append(k);
    return e;
  }

  function render(s) {
    $("#enabled").checked = !!s.enabled;

    const themes = $("#themes");
    themes.textContent = "";
    for (const t of LD.THEMES) {
      const [bg, accent, ink] = t.swatch;
      const prev = el("span", { class: "preview" });
      prev.style.background = bg;
      prev.append(
        Object.assign(el("i", { class: "pv-title" }), { style: `background:${ink}` }),
        Object.assign(el("i", { class: "pv-accent" }), { style: `background:${accent}` }),
        Object.assign(el("i", { class: "pv-line" }), { style: `background:${ink}` }),
        Object.assign(el("i", { class: "pv-line short" }), { style: `background:${ink}` }),
      );
      const btn = el("button", {
        class: "theme" + (s.theme === t.id ? " on" : ""),
        role: "radio",
        "aria-checked": String(s.theme === t.id),
        title: t.desc,
        onclick: () => save({ theme: t.id }),
      }, prev, el("span", { class: "tname" }, t.nome), el("span", { class: "tdesc" }, t.desc));
      themes.append(btn);
    }

    const mob = $("#themeMobile");
    mob.textContent = "";
    mob.append(el("option", { value: "" }, "Igual ao computador"));
    for (const t of LD.THEMES) mob.append(el("option", { value: t.id }, t.nome));
    mob.value = s.themeMobile || "";

    const cite = $("#cite");
    cite.textContent = "";
    for (const c of LD.CITE_STYLES) {
      cite.append(el("button", {
        class: s.cite === c.id ? "on" : "",
        role: "radio",
        "aria-checked": String(s.cite === c.id),
        onclick: () => save({ cite: c.id }),
      }, c.nome));
    }
  }

  let current = { ...LD.DEFAULTS };
  function save(partial) {
    current = { ...current, ...partial };
    chrome.storage.sync.set(partial);
    render(current);
  }

  $("#enabled").addEventListener("change", (e) => save({ enabled: e.target.checked }));
  $("#themeMobile").addEventListener("change", (e) => save({ themeMobile: e.target.value }));

  chrome.storage.sync.get(LD.DEFAULTS, (s) => {
    current = { ...LD.DEFAULTS, ...s };
    render(current);
  });
})();
