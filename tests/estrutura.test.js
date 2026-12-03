'use strict';
// Confere que manifesto, scripts, estilos e temas estão de acordo entre si.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { carregar, DIST } = require('./helpers/carregar.js');

const m = JSON.parse(fs.readFileSync(path.join(DIST, 'manifest.json'), 'utf8'));
const ler = (f) => fs.readFileSync(path.join(DIST, f), 'utf8');
const LD = carregar(['util', 'themes']);

test('todo arquivo citado no manifesto existe', () => {
  const arquivos = [
    ...Object.values(m.icons),
    m.action.default_popup,
    m.background.service_worker,
    ...m.content_scripts.flatMap((c) => [...(c.js || []), ...(c.css || [])]),
    ...m.web_accessible_resources.flatMap((w) => w.resources),
  ];
  for (const f of arquivos) assert.ok(fs.existsSync(path.join(DIST, f)), f);
});

test('os estilos que o content.js carrega são os mesmos expostos no manifesto, na mesma ordem', () => {
  const lista = ler('src/content.js').match(/const files = \[([^\]]+)\]/)[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1));
  assert.deepEqual(lista, m.web_accessible_resources[0].resources);
  assert.equal(lista.at(-1), 'styles/print.css', 'print.css precisa vir por último');
});

test('o service worker carrega o update.js, que também vai para a página e o popup', () => {
  assert.match(ler(m.background.service_worker), /importScripts\("update\.js"\)/);
  assert.ok(m.content_scripts[0].js.includes('src/update.js'));
  assert.match(ler('popup/popup.html'), /src\/update\.js/);
});

test('content.js é o último script (depende de todos os outros)', () => {
  assert.equal(m.content_scripts[0].js.at(-1), 'src/content.js');
});

test('cada tema tem nome, descrição, amostra de cores e regras de CSS', () => {
  const css = ['styles/themes.css', 'styles/modern.css'].map(ler).join('\n');
  assert.equal(LD.THEMES.length, 9);
  for (const t of LD.THEMES) {
    assert.ok(t.nome && t.desc && t.swatch?.length >= 2, t.id);
    assert.ok(css.includes(`[data-theme="${t.id}"]`), `sem CSS para o tema ${t.id}`);
  }
  assert.ok(LD.THEMES.some((t) => t.id === LD.DEFAULTS.theme), 'tema padrão inexistente');
});

test('o popup oferece todos os temas e estilos de referência', () => {
  const popup = ler('popup/popup.html') + ler('popup/popup.js');
  assert.match(popup, /themes\.js/);
  assert.match(popup, /CITE_STYLES|cite/);
});

test('sem innerHTML com dados nos scripts da extensão', () => {
  for (const f of fs.readdirSync(path.join(DIST, 'src'))) {
    const s = ler('src/' + f);
    assert.doesNotMatch(s, /\.innerHTML\s*=(?!\s*["'`]{2})/, `${f} usa innerHTML`);
    assert.doesNotMatch(s, /\beval\(|new Function\(/, `${f} usa eval`);
  }
});

test('a página do GitHub Pages está em dia com a versão do manifesto', () => {
  const v = fs.readFileSync(path.join(__dirname, '..', 'docs', 'vitrine.js'), 'utf8').match(/Beautiful Lattes ([\d.]+)/)[1];
  assert.equal(v, m.version, 'rode node tools/vitrine_pagina.js');
});
