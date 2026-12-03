'use strict';
// Aviso de versão nova (src/update.js): comparação de versões, cache de um dia, falhas e
// instalação pela Chrome Web Store (que não consulta nada).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { DIST } = require('./helpers/carregar.js');

// Contexto com chrome.* e fetch falsos; conta as consultas à rede.
function ambiente({ version = '0.6.0', updateUrl, updateCheck = true, resposta, falha } = {}) {
  const local = {}, sync = { updateCheck };
  const chamadas = [];
  const chrome = {
    runtime: { getManifest: () => ({ version, ...(updateUrl ? { update_url: updateUrl } : {}) }) },
    storage: {
      local: { get: (k, cb) => cb({ [k]: local[k] }), set: (o, cb) => { Object.assign(local, o); cb?.(); } },
      sync: { get: (d, cb) => cb({ ...d, ...sync }) },
    },
  };
  const fetch = async (url) => {
    chamadas.push(url);
    if (falha) throw new Error('offline');
    return { ok: true, json: async () => resposta };
  };
  const ctx = { console, chrome, fetch, Date };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  const f = path.join(DIST, 'src', 'update.js');
  vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
  return { U: ctx.LD.update, local, chamadas };
}

test('compara versões numericamente, com ou sem "v"', () => {
  const { U } = ambiente();
  assert.equal(U.compare('v0.10.0', '0.9.9'), 1);
  assert.equal(U.compare('0.6.0', 'v0.6.0'), 0);
  assert.equal(U.compare('0.6', '0.6.1'), -1);
  assert.equal(U.compare('1.0.0-beta', '0.99.0'), 1);
});

test('avisa quando o GitHub tem versão mais nova e guarda o resultado por um dia', async () => {
  const { U, chamadas } = ambiente({ resposta: { tag_name: 'v0.7.0', html_url: 'https://github.com/LaBiOmicS/beautiful-lattes/releases/tag/v0.7.0' } });
  const a = await U.check();
  assert.equal(a.newer, true);
  assert.equal(a.latest, '0.7.0');
  assert.match(a.page, /releases\/tag\/v0\.7\.0$/);
  assert.match(a.zip, /releases\/latest\/download\/beautiful-lattes\.zip$/);
  await U.check();
  assert.equal(chamadas.length, 1, 'a segunda verificação no mesmo dia não vai à rede');
  await U.check({ force: true });
  assert.equal(chamadas.length, 2, '"Verificar agora" ignora o cache');
});

test('na versão mais recente não há aviso', async () => {
  const { U } = ambiente({ resposta: { tag_name: 'v0.6.0', html_url: 'https://github.com/x' } });
  assert.equal((await U.check()).newer, false);
});

test('falha de rede não quebra nada e mantém a última versão conhecida', async () => {
  const e = ambiente({ falha: true });
  e.local.blUpdate = { checkedAt: 0, latest: '0.7.0' };
  const r = await e.U.check();
  assert.equal(r.error, true);
  assert.equal(r.newer, true);
});

test('link de página estranho na resposta é trocado pela página oficial de versões', async () => {
  const { U } = ambiente({ resposta: { tag_name: 'v9.0.0', html_url: 'https://exemplo.invalid/baixe' } });
  assert.equal((await U.check()).page, U.PAGE);
});

test('instalação pela Chrome Web Store ou aviso desligado: nenhuma consulta', async () => {
  const loja = ambiente({ updateUrl: 'https://clients2.google.com/service/update2/crx', resposta: { tag_name: 'v9.0.0' } });
  assert.equal(await loja.U.check(), null);
  assert.equal(loja.chamadas.length, 0);
  const off = ambiente({ updateCheck: false, resposta: { tag_name: 'v9.0.0' } });
  assert.equal(await off.U.check(), null);
  assert.equal(off.chamadas.length, 0);
});
