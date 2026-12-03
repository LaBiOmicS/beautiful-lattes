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
