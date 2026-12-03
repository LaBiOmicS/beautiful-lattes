#!/usr/bin/env node
// Confere o dist/manifest.json contra as regras da Chrome Web Store que mais
// reprovam envios. Usado pelo CI e por tools/build_release.sh.
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..', 'dist');
const m = JSON.parse(fs.readFileSync(path.join(raiz, 'manifest.json'), 'utf8'));
const erros = [];
if (m.manifest_version !== 3) erros.push('manifest_version deve ser 3');
if (!/^\d+(\.\d+){0,3}$/.test(m.version || '')) erros.push('version inválida: ' + m.version);
if (!m.description || m.description.length > 132) erros.push(`description com ${(m.description || '').length} caracteres (máx. 132)`);
if (!m.icons || !m.icons['128']) erros.push('falta o ícone 128');
const existe = (f) => fs.existsSync(path.join(raiz, f));
Object.values(m.icons || {}).forEach((f) => existe(f) || erros.push('ícone inexistente: ' + f));
(m.content_scripts || []).forEach((c) => [...(c.js || []), ...(c.css || [])].forEach((f) => existe(f) || erros.push('arquivo inexistente: ' + f)));
(m.web_accessible_resources || []).forEach((w) => (w.resources || []).forEach((r) => {
  if (/\*/.test(r)) erros.push('web_accessible_resources com curinga: ' + r);
  else if (!existe(r)) erros.push('recurso inexistente: ' + r);
}));
const codigo = ['src', 'popup'].flatMap((d) => fs.readdirSync(path.join(raiz, d)).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(raiz, d, f), 'utf8'))).join('\n');
const precisa = { storage: 'chrome.storage', scripting: 'chrome.scripting', downloads: 'chrome.downloads', tabs: 'chrome.tabs' };
(m.permissions || []).forEach((p) => { if (precisa[p] && !codigo.includes(precisa[p])) erros.push(`permissão sem uso: ${p}`); });
(m.host_permissions || []).forEach((h) => { if (!/^https:\/\/[a-z0-9.-]+\.cnpq\.br\/\*$/.test(h)) erros.push('host fora do CNPq: ' + h); });
if (erros.length) { console.error('manifest.json:\n  - ' + erros.join('\n  - ')); process.exit(1); }
console.log(`manifest.json ok (v${m.version}, ${m.description.length}/132 na descrição)`);
