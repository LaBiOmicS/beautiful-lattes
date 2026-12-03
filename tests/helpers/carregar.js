'use strict';
// Carrega scripts de dist/src num contexto isolado (como o content script do Chrome),
// sem navegador: só o que as funções puras precisam.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIST = path.join(__dirname, '..', '..', 'dist');

// O util.js cria um DOMParser ao carregar; para os testes basta decodificar entidades
// (ele troca "<" por "&lt;" antes de chamar, então não há marcação a interpretar).
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', aacute: 'á', eacute: 'é', ccedil: 'ç', atilde: 'ã', otilde: 'õ' };
class DOMParser {
  parseFromString(s) {
    const txt = String(s).replace(/^<!doctype html><body>/i, '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
      return ENT[e.toLowerCase()] ?? m;
    });
    return { body: { textContent: txt }, getElementsByTagName: () => [] };
  }
}

function carregar(arquivos = ['util', 'themes', 'model', 'cite', 'export']) {
  const ctx = { console, DOMParser, location: { href: 'https://busca-cv-lattes.cnpq.br/' }, URL, URLSearchParams, TextEncoder, setTimeout, clearTimeout };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const a of arquivos) {
    const f = path.join(DIST, 'src', a + '.js');
    vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
  }
  return ctx.LD;
}

// Uma cópia nova do currículo fictício da vitrine a cada chamada.
function modeloFicticio() {
  const { modelo, etiquetasLM } = require('../../tools/vitrine_pagina.js');
  return { modelo: JSON.parse(JSON.stringify(modelo)), etiquetasLM };
}

module.exports = { carregar, modeloFicticio, DIST };
