/* Beautiful Lattes — service worker: aviso de versão nova (só na instalação manual).
 * Consulta o GitHub no máximo uma vez por dia (ver src/update.js), marca o ícone da extensão
 * com "1" quando há versão nova e responde ao content script, que mostra o aviso na barra.
 */
importScripts("update.js");

const LD = globalThis.LD;

function badge(info) {
  const on = !!info?.newer;
  chrome.action.setBadgeText({ text: on ? "1" : "" });
  if (on) {
    chrome.action.setBadgeBackgroundColor({ color: "#d93025" });
    chrome.action.setTitle({ title: `Beautiful Lattes — versão ${info.latest} disponível (você tem a ${info.current})` });
  } else {
    chrome.action.setTitle({ title: "Beautiful Lattes" });
  }
}

async function run(force) {
  const info = await LD.update.check({ force });
  badge(info);
  return info;
}

chrome.runtime.onInstalled.addListener(() => run(false));
chrome.runtime.onStartup.addListener(() => run(false));

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.bl !== "update") return false;
  run(!!msg.force).then(reply, () => reply(null));
  return true; // resposta assíncrona
});

// Ligar ou desligar o aviso no popup atualiza (ou limpa) a marca no ícone.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && "updateCheck" in changes) run(false);
  if (area === "local" && LD.update.KEY in changes) LD.update.cached().then(badge);
});
