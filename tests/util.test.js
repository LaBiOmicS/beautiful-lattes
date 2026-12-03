'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregar } = require('./helpers/carregar.js');

const LD = carregar(['util']);

test('decode: entidades, inclusive duplamente codificadas, e sem marcação', () => {
  assert.equal(LD.decode('Gen&amp;eacute;tica &amp;quot;molecular&amp;quot;'), 'Genética "molecular"');
  assert.equal(LD.decode('<i>E. coli</i>  em   biofilmes'), 'E. coli em biofilmes');
  assert.equal(LD.decode(null), '');
});

test('decodeDeep: corrige caracteres C1 vindos de Windows-1252', () => {
  const r = LD.decodeDeep({ t: 'Alzheimer\u0092s', l: ['\u0093aspas\u0094'] });
  assert.equal(r.t, 'Alzheimer’s');
  assert.deepEqual(r.l, ['“aspas”']);
});

test('doiFrom: extrai o DOI de URLs e textos, sem pontuação final', () => {
  assert.equal(LD.doiFrom('https://doi.org/10.5555/abc.123.'), '10.5555/abc.123');
  assert.equal(LD.doiFrom('doi: 10.1590/S0100-879X2004000100001;'), '10.1590/S0100-879X2004000100001');
  assert.equal(LD.doiFrom('sem doi'), null);
});

test('titleCase: preposições minúsculas, iniciais preservadas', () => {
  assert.equal(LD.titleCase('CIÊNCIA DA COMPUTAÇÃO E SISTEMAS'), 'Ciência da Computação e Sistemas');
  assert.equal(LD.titleCase('SANTOS, R. A.'), 'Santos, R. A.');
  assert.equal(LD.titleCase('LIMA, J. E. O.'), 'Lima, J. E. O.');
});

test('period e ddmmyyyy', () => {
  assert.equal(LD.period(2019, 3, 2023, 2), 'mar. 2019 – fev. 2023');
  assert.equal(LD.period(2020, '', ''), '2020 – atual');
  assert.equal(LD.period(2021, '', 2021, ''), '2021');
  assert.equal(LD.ddmmyyyy('01122026'), '01/12/2026');
  assert.equal(LD.ddmmyyyy('2026'), '');
});

test('safeUrl: só http, https e mailto', () => {
  assert.equal(LD.safeUrl('https://doi.org/10.5555/x'), 'https://doi.org/10.5555/x');
  assert.equal(LD.safeUrl('javascript:alert(1)'), null);
  assert.equal(LD.safeUrl('mailto:a@exemplo.org'), 'mailto:a@exemplo.org');
});

test('normalizeSearch: sem acentos e em minúsculas', () => {
  assert.equal(LD.normalizeSearch('Ação Genômica'), 'acao genomica');
});
