'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregar, modeloFicticio } = require('./helpers/carregar.js');

const LD = carregar(['util', 'themes', 'api', 'model', 'cite', 'export']);
const { modelo } = modeloFicticio();
const prod = modelo.producao;
const bib = prod.filter((p) => p.categoria === 'bibliografica');
const artigos = bib.filter((p) => /periódicos/i.test(p.grupo));

test('bibliografica: só a produção bibliográfica', () => {
  assert.equal(LD.exportar.bibliografica(prod).length, bib.length);
});

test('RIS: um registro por item, tipos certos e autores no formato Sobrenome, Iniciais', () => {
  const ris = LD.exportar.ris(prod);
  const regs = ris.trim().split(/\r\n\r\n/);
  assert.equal(regs.length, bib.length);
  assert.ok(regs.every((r) => /^TY  - [A-Z]+/.test(r) && /\r\nER  -\s*$/.test(r)));
  assert.equal((ris.match(/^TY  - JOUR/gm) || []).length, artigos.length);
  assert.match(ris, /^AU  - Moreira, H\. D\.$/m);
  assert.doesNotMatch(ris, /^AU  - .*, [A-Z]\. [a-z]\.$/m, 'inicial em minúscula');
  assert.match(ris, /^DO  - 10\.5555\//m);
});

test('BibTeX: chaves únicas e tipos por grupo', () => {
  const b = LD.cite.bibtex(prod);
  const chaves = [...b.matchAll(/^@\w+\{([^,]+),/gm)].map((m) => m[1]);
  assert.equal(chaves.length, bib.length);
  assert.equal(new Set(chaves).size, chaves.length);
  assert.equal((b.match(/^@article\{/gm) || []).length, artigos.length);
  assert.match(b, /author = \{[^}]*Moreira, H\. D\./);
  // Chaves e colchetes equilibrados em cada entrada.
  for (const e of b.trim().split(/\n\n(?=@)/)) {
    assert.equal((e.match(/\{/g) || []).length, (e.match(/\}/g) || []).length, e.slice(0, 60));
  }
});

test('CSL-JSON: JSON válido, um item por referência, ids únicos', () => {
  const l = JSON.parse(LD.exportar.cslJson(prod));
  assert.equal(l.length, bib.length);
  assert.equal(new Set(l.map((x) => x.id)).size, l.length);
  const art = l.filter((x) => x.type === 'article-journal');
  assert.equal(art.length, artigos.length);
  assert.ok(art.every((x) => x['container-title'] && x.issued?.['date-parts']?.[0]?.[0]));
});

test('CSV: cabeçalho, BOM para o Excel, uma linha por item e aspas escapadas', () => {
  const c = LD.exportar.csv(prod);
  assert.equal(c.charCodeAt(0), 0xfeff);
  const linhas = c.replace(/^﻿/, '').trim().split(/\r?\n/);
  assert.match(linhas[0], /^Ano;Tipo;Título;Autores;Veículo/);
  const esperado = LD.exportar.csv([{ ...bib[0], titulo: 'Um "teste"; com ponto e vírgula' }]);
  assert.match(esperado, /"Um ""teste""; com ponto e vírgula"/);
  assert.ok(linhas.length > 1);
});

test('JSON: o currículo inteiro com origem e identificação', () => {
  const j = JSON.parse(LD.exportar.json(modelo));
  assert.equal(j.gerador, 'Beautiful Lattes');
  assert.equal(j.curriculo.id, modelo.id);
  assert.equal(j.curriculo.nome, 'Helena Duarte Moreira');
  assert.ok(Array.isArray(j.curriculo.producao) && j.curriculo.producao.length === prod.length);
});

test('referências: os três estilos existem', () => {
  assert.deepEqual([...LD.CITE_STYLES.map((s) => s.id)].sort(), ['abnt', 'apa', 'vancouver']);
});
