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

  /* ------------------------- Versão e atualização ------------------------- */

  const U = LD.update;
  const dataBR = (t) => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  function showUpdate(info, checking) {
    const v = U.current();
    const box = $("#update"), ver = $("#version"), now = $("#update-now");
    if (U.isStoreInstall()) {
      ver.textContent = `Versão ${v}, atualizada automaticamente pela Chrome Web Store.`;
      box.hidden = true; now.hidden = true;
      return;
    }
    $("#update-opt").hidden = false;
    now.hidden = !current.updateCheck;
    box.hidden = !info?.newer;
    if (info?.newer) {
      $("#update-msg").textContent = `Versão ${info.latest} disponível (você tem a ${info.current})`;
      $("#update-zip").href = info.zip;
      $("#update-page").href = info.page;
    }
    if (checking) ver.textContent = `Versão ${v} · verificando…`;
    else if (!current.updateCheck) ver.textContent = `Versão ${v} (instalação manual).`;
    else if (!info?.checkedAt) ver.textContent = `Versão ${v}.`;
    else if (info.newer) ver.textContent = `Versão ${v}.`;
    else if (info.error && !info.latest) ver.textContent = `Versão ${v} · não foi possível verificar agora.`;
    else ver.textContent = `Versão ${v} · em dia (verificado em ${dataBR(info.checkedAt)}).`;
  }

  function askUpdate(force) {
    showUpdate(null, true);
    try {
      chrome.runtime.sendMessage({ bl: "update", force }, (info) => {
        void chrome.runtime.lastError;
        showUpdate(info || null, false);
      });
    } catch { showUpdate(null, false); }
  }

  $("#update-now").addEventListener("click", () => askUpdate(true));
  $("#update-reload").addEventListener("click", () => chrome.runtime.reload());
  $("#updateCheck").addEventListener("change", (e) => {
    save({ updateCheck: e.target.checked });
    if (e.target.checked) askUpdate(false);
    else showUpdate(null, false);
  });

  $("#enabled").addEventListener("change", (e) => save({ enabled: e.target.checked }));
  $("#themeMobile").addEventListener("change", (e) => save({ themeMobile: e.target.value }));

  chrome.storage.sync.get(LD.DEFAULTS, (s) => {
    current = { ...LD.DEFAULTS, ...s };
    render(current);
    $("#updateCheck").checked = current.updateCheck !== false;
    if (U.isStoreInstall() || current.updateCheck === false) showUpdate(null, false);
    else askUpdate(false);
  });
})();
