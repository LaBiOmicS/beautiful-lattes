#!/usr/bin/env node
'use strict';
// Gera docs/vitrine.js: a interface REAL da extensão (os scripts e estilos de dist/, sem
// alteração) com um currículo FICTÍCIO, para a página do GitHub Pages (docs/index.html e
// docs/demo.html). A página mostra os temas, o celular, a análise e as exportações
// funcionando de verdade, sem buscar nada no CNPq.
//
//   node tools/vitrine_pagina.js
//
// Nenhum dado real: nomes, títulos, periódicos, DOIs (prefixo de teste 10.5555) e números
// são inventados aqui, com um gerador pseudoaleatório de semente fixa (a saída é sempre a
// mesma). A pesquisadora é a mesma da vitrine da Lattes Metrics.
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const DIST = path.join(RAIZ, 'dist');
const ANO = 2026;

// Scripts e estilos da extensão, na ordem do manifesto (sem content.js, que é a cola com o
// site do CNPq; a cola da vitrine está no fim deste arquivo).
const manifesto = JSON.parse(fs.readFileSync(path.join(DIST, 'manifest.json'), 'utf8'));
const SCRIPTS = manifesto.content_scripts[0].js.filter((f) => !/content\.js$/.test(f));
const ESTILOS = manifesto.web_accessible_resources[0].resources.filter((f) => f.endsWith('.css'));

// ---- gerador com semente fixa ------------------------------------------------
let semente = 20261203;
const rnd = () => { semente = (semente * 1664525 + 1013904223) % 4294967296; return semente / 4294967296; };
const escolha = (l) => l[Math.floor(rnd() * l.length)];
const inteiro = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const embaralha = (l) => l.map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

// ---- pesquisadora, coautores, orientandos e periódicos fictícios ------------
const EU = { nome: 'Helena Duarte Moreira', cit: 'MOREIRA, H. D.' };
const COAUTORES = ['SANTOS, R. A.', 'OLIVEIRA, M. P.', 'COSTA, L. F.', 'PEREIRA, A. S.', 'ALMEIDA, T. R.', 'GOMES, V. L.', 'RIBEIRO, C. M.', 'CARVALHO, P. H.', 'MARTINS, F. O.', 'BARBOSA, L. N.'];
const ORIENTANDOS = [
  { nome: 'Bruno Teixeira Lopes', cit: 'LOPES, B. T.', tipo: 'Tese de doutorado', ini: 2022, fim: 2026 },
  { nome: 'Camila Rocha Antunes', cit: 'ANTUNES, C. R.', tipo: 'Tese de doutorado', ini: 2019, fim: 2023 },
  { nome: 'Diego Farias Prado', cit: 'PRADO, D. F.', tipo: 'Dissertação de mestrado', ini: 2023, fim: 2025 },
  { nome: 'Elisa Campos Vieira', cit: 'VIEIRA, E. C.', tipo: 'Dissertação de mestrado', ini: 2019, fim: 2021 },
  { nome: 'Fábio Nunes Rezende', cit: 'REZENDE, F. N.', tipo: 'Dissertação de mestrado', ini: 2025, fim: null },
  { nome: 'Gabriela Mendes Torres', cit: 'TORRES, G. M.', tipo: 'Tese de doutorado', ini: 2024, fim: null },
  { nome: 'Igor Batista Sales', cit: 'SALES, I. B.', tipo: 'Dissertação de mestrado', ini: 2016, fim: 2018 },
  { nome: 'Júlia Freitas Leal', cit: 'LEAL, J. F.', tipo: 'Dissertação de mestrado', ini: 2022, fim: 2024 },
];
// [nome, JCR, Qualis, SJR, quartil SJR, impacto OpenAlex, quartil OpenAlex, DOAJ, ISSN]
const PERIODICOS = [
  ['Journal of Applied Example Sciences', 9.8, 'A1', 2.91, 'Q1', 11.2, 'Q1', false, '00000001'],
  ['Example Microbiology Reports', 7.4, 'A1', 2.12, 'Q1', 8.4, 'Q1', true, '00000002'],
  ['Revista Brasileira de Exemplos', 2.3, 'A3', 0.71, 'Q2', 2.6, 'Q2', true, '00000003'],
  ['International Journal of Sample Data', 4.6, 'A2', 1.35, 'Q1', 5.1, 'Q1', false, '00000004'],
  ['Frontiers in Fictional Biology', 5.2, 'A2', 1.48, 'Q1', 5.9, 'Q1', true, '00000005'],
  ['Computational Example Letters', 3.1, 'A3', 0.95, 'Q2', 3.4, 'Q2', false, '00000006'],
  ['Acta Exemplaria', 1.2, 'B1', 0.38, 'Q3', 1.1, 'Q3', true, '00000007'],
  ['Annals of Imaginary Medicine', 12.6, 'A1', 4.02, 'Q1', 14.8, 'Q1', false, '00000008'],
  ['Example Data Journal', 0, 'A4', 0.52, 'Q2', 1.9, 'Q2', true, '00000009'],
  ['Cadernos de Pesquisa Fictícia', 0, 'B2', 0, '', 0.6, 'Q4', true, '00000010'],
];
const TEMAS = ['microbioma', 'genômica', 'aprendizado de máquina', 'bioinformática', 'metagenoma', 'resistência antimicrobiana', 'proteômica', 'ecologia microbiana'];
const OBJETOS = ['de solos tropicais', 'em ambientes aquáticos', 'de amostras clínicas simuladas', 'em biorreatores de exemplo', 'de comunidades fictícias', 'em modelos computacionais'];
const titulo = (n) => {
  const t = escolha(TEMAS), o = escolha(OBJETOS);
  return escolha([
    `Um estudo de exemplo sobre ${t} ${o}`,
    `Abordagens integradas de ${t} ${o}`,
    `Padrões de ${t} ${o}: uma análise fictícia`,
    `Novas evidências de ${t} ${o}`,
  ]) + (n ? ` (${n})` : '');
};

// ---- produção ---------------------------------------------------------------
let seq = 100;
const autoria = (ano, nAut, euPos) => {
  const outros = embaralha(COAUTORES).slice(0, nAut - 1);
  const ativos = ORIENTANDOS.filter((o) => o.ini <= ano && (o.fim === null || o.fim + 3 >= ano));
  if (ativos.length && rnd() < (ano >= 2022 ? 0.8 : 0.5)) outros[0] = escolha(ativos).cit;
  const pos = euPos || (rnd() < 0.55 ? nAut : rnd() < 0.45 ? 1 : inteiro(2, Math.max(2, nAut - 1)));
  outros.splice(Math.min(pos, nAut) - 1, 0, EU.cit);
  return outros.slice(0, nAut).map((nome) => ({ nome, id: null, self: nome === EU.cit }));
};
const base = (grupo, categoria, subtipo, natureza, ano) => ({
  seq: ++seq, categoria, grupo, tipo: categoria === 'tecnica' ? 'Produção Técnica' : 'Produção Bibliográfica',
  subtipo, natureza, titulo: '', ano: String(ano), autores: [], doi: '', url: '', periodico: '', volume: '', fasciculo: '',
  pagIni: '', pagFim: '', evento: '', anais: '', editora: '', cidade: '', issn: '', jcr: null, jcrAno: '', idioma: 'Português',
  palavrasChave: [], info: '', tema: '', relevante: false, citacoes: {}, refCapitulo: '', refLivro: '',
});

const producao = [];
const etiquetasLM = {}; // seq -> etiquetas no formato que a Lattes Metrics publica
const COR_JCR = { alto: '#009988', medio: '#0077BB', baixo: '#EE7733', sem: '#CC3311' };
const COR_QUALIS = { A1: '#006655', A2: '#009988', A3: '#0077BB', A4: '#33BBEE', B1: '#EE7733', B2: '#F59E0B' };
const COR_Q = { Q1: '#009988', Q2: '#0077BB', Q3: '#EE7733', Q4: '#CC3311' };
const br = (v, c) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: c });

for (let ano = 2010; ano <= ANO; ano++) {
  const n = ano === ANO ? 3 : 2 + Math.floor(rnd() * 3) + (ano >= 2019 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const pj = escolha(PERIODICOS);
    const p = base('Artigos completos publicados em periódicos', 'bibliografica', 'Artigos Completos publicados em periódicos', 'Completo', ano);
    p.titulo = titulo(); p.autores = autoria(ano, inteiro(3, 8));
    p.periodico = pj[0]; p.issn = pj[8]; p.volume = String(10 + (seq % 40)); p.fasciculo = String(inteiro(1, 12));
    p.pagIni = String(seq * 3); p.pagFim = String(seq * 3 + inteiro(8, 20));
    p.doi = `10.5555/exemplo.${ano}.${seq}`; p.url = `https://doi.org/${p.doi}`;
    p.idioma = rnd() < 0.7 ? 'Inglês' : 'Português';
    if (pj[1]) { p.jcr = pj[1]; p.jcrAno = '2025'; }
    const idade = ANO - ano + 1;
    p.citacoes = { 1: { n: Math.floor(rnd() * 9 * idade), url: null }, 3: { n: Math.floor(rnd() * 10 * idade), url: null } };
    p.relevante = pj[1] >= 9 && rnd() < 0.6;
    producao.push(p);

    // Etiquetas da Lattes Metrics (mesmas regras e cores padrão dela).
    const e = [];
    if (pj[1]) e.push({ texto: `JCR: ${pj[1].toFixed(1)}`, fundo: pj[1] >= 7 ? COR_JCR.alto : pj[1] >= 1.5 ? COR_JCR.medio : COR_JCR.baixo, cor: '#ffffff', peso: 'bold', dica: `Fator de Impacto JCR: ${pj[1].toFixed(1)} (2025)` });
    else e.push({ texto: 'Sem JCR', cor: COR_JCR.sem, peso: 'bold' });
    e.push({ texto: `Qualis ${pj[2]}`, fundo: COR_QUALIS[pj[2]], cor: '#ffffff', peso: 'bold', dica: `Qualis Periódicos ${pj[2]} (CAPES, quadriênio 2021-2024)`, classe: 'lm-metrica-qualis' });
    if (pj[3]) e.push({ texto: `SJR ${br(pj[3], 3)} · ${pj[4]}`, fundo: COR_Q[pj[4]], cor: '#ffffff', peso: '500', dica: 'SCImago Journal Rank (fictício)', classe: 'lm-metrica-sjr' });
    e.push({ texto: `OpenAlex ${br(pj[5], 2)} · ${pj[6]}`, fundo: COR_Q[pj[6]], cor: '#ffffff', peso: '500', dica: 'Impacto OpenAlex (fictício)', classe: 'lm-metrica-openalex' });
    if (pj[7]) e.push({ texto: 'DOAJ', fundo: '#AA3377', cor: '#ffffff', peso: '500', dica: 'Periódico de acesso aberto indexado no DOAJ', classe: 'lm-metrica-openalex' });
    if (p.autores.some((a) => ORIENTANDOS.some((o) => o.cit === a.nome))) e.push({ texto: '🎓 Discente', fundo: '#EE3377', cor: '#ffffff', peso: '500', dica: 'Coautor orientado pela pesquisadora (fictício)' });
    const pos = p.autores.findIndex((a) => a.self) + 1;
    const nA = p.autores.length;
    e.push(pos === 1 ? { texto: `${nA} autores`, posicao: 'Primeiro', corPosicao: COR_JCR.medio, cor: '#666', peso: 'bold', margem: true, autoria: true }
      : pos === nA ? { texto: `${nA} autores`, posicao: 'Último', corPosicao: COR_JCR.alto, cor: '#666', peso: 'bold', margem: true, autoria: true }
        : { texto: `${nA} autores, ordem: ${pos}`, cor: '#666', peso: 'bold', margem: true, autoria: true });
    etiquetasLM[p.seq] = e;
  }
}
for (let ano = 2014; ano <= ANO; ano++) {
  for (let i = 0; i < inteiro(1, 3); i++) {
    const nat = rnd() < 0.7 ? ['Resumos publicados em anais de congressos', 'Resumo'] : ['Resumos expandidos publicados em anais de congressos', 'Resumo expandido'];
    const p = base(nat[0], 'bibliografica', 'Trabalhos publicados em anais de congressos', nat[1], ano);
    p.titulo = titulo(); p.autores = autoria(ano, inteiro(2, 6));
    p.evento = `${escolha(['Congresso Brasileiro de Exemplos', 'Simpósio Internacional de Dados Fictícios', 'Encontro Nacional de Bioinformática de Exemplo'])}`;
    p.anais = `Anais do ${p.evento}`; p.cidade = escolha(['Cidade Exemplo', 'Vila Fictícia', 'Porto Imaginário']);
    producao.push(p);
  }
}
[[2018, 'Livros publicados/organizados ou edições', 'Livro publicado', 'Bioinformática de exemplo: um guia prático'],
  [2023, 'Livros publicados/organizados ou edições', 'Livro publicado', 'Dados fictícios em ciências da vida']].forEach(([ano, g, nat, t]) => {
  const p = base(g, 'bibliografica', 'Livros e Capítulos', nat, ano);
  p.titulo = t; p.autores = autoria(ano, 2, 1); p.editora = 'Editora Exemplo'; p.cidade = 'Cidade Exemplo'; p.info = `${inteiro(180, 320)} p.`;
  producao.push(p);
});
[2017, 2020, 2022, 2025].forEach((ano) => {
  const p = base('Capítulos de livros publicados', 'bibliografica', 'Livros e Capítulos', 'Capítulo de livro publicado', ano);
  p.titulo = titulo(); p.autores = autoria(ano, inteiro(2, 4)); p.refLivro = 'Tópicos de Ciências de Exemplo'; p.editora = 'Editora Exemplo'; p.cidade = 'Cidade Exemplo';
  p.pagIni = String(inteiro(10, 90)); p.pagFim = String(Number(p.pagIni) + 18);
  producao.push(p);
});
[2021, 2024].forEach((ano) => {
  const p = base('Textos em jornais de notícias/revistas', 'bibliografica', 'Textos em jornais de notícias/revistas', 'Jornal de Notícias', ano);
  p.titulo = `O que os dados de ${escolha(TEMAS)} contam sobre nós`; p.autores = autoria(ano, 1, 1); p.periodico = 'Jornal da Cidade Exemplo';
  producao.push(p);
});
for (let ano = 2016; ano <= ANO; ano += 2) {
  const p = base('Apresentações de Trabalho', 'bibliografica', 'Apresentações de Trabalho', escolha(['Conferência ou palestra', 'Seminário', 'Congresso']), ano);
  p.titulo = `Palestra: ${titulo()}`; p.autores = autoria(ano, 1, 1);
  producao.push(p);
}
[2019, 2022, 2024, 2026].forEach((ano, i) => {
  const p = base('Programas de Computador sem Registro', 'tecnica', 'Programas de Computador sem Registro', 'Programa de computador', ano);
  p.titulo = ['exemplo-pipeline: análise de sequências fictícias', 'metaexemplo: painel de microbiomas', 'dados-ficticios: gerador de conjuntos de teste', 'helena-tools: utilitários de bioinformática'][i];
  p.autores = autoria(ano, inteiro(1, 3), 1); p.url = '';
  producao.push(p);
});
[2020, 2023].forEach((ano) => {
  const p = base('Cursos de Curta Duração Ministrados', 'tecnica', 'Cursos de Curta Duração Ministrados', 'Outro', ano);
  p.titulo = `Introdução à ${escolha(['bioinformática', 'análise de dados', 'genômica'])} com dados de exemplo`; p.autores = autoria(ano, 1, 1);
  producao.push(p);
});
const educacaoProd = [];
[2023, 2025].forEach((ano) => {
  const p = base('Entrevistas, Mesas Redondas e comentários na mídia', 'tecnica', 'Entrevistas, Mesas Redondas e comentários na mídia', 'Entrevista', ano);
  p.titulo = `Entrevista: a ciência por trás do ${escolha(TEMAS)}`; p.autores = autoria(ano, 1, 1);
  producao.push(p); educacaoProd.push(p);
});
producao.sort((a, b) => Number(b.ano) - Number(a.ano) || b.seq - a.seq);

// ---- currículo fictício (mesmo formato de LD.model.build) -------------------
const periodo = (a, b) => `${a} – ${b || 'atual'}`;
const modelo = {
  id: '0000000000000000',
  nome: EU.nome,
  nomesCitacao: [EU.cit, 'MOREIRA, HELENA D.', 'Moreira, Helena Duarte', 'MOREIRA, H.'],
  resumo: {
    pt: 'Pesquisadora fictícia, criada para demonstrar o Beautiful Lattes. Doutora em Ciências de Exemplo pela Universidade Exemplo, onde coordena o Laboratório de Bioinformática Fictícia e orienta mestrado e doutorado no Programa de Pós-Graduação em Ciências de Exemplo. Trabalha com microbiomas, metagenômica e aprendizado de máquina aplicado a dados biológicos, sempre com conjuntos de dados inventados. Todos os nomes, títulos, periódicos e números deste currículo são fictícios.',
    en: 'Fictitious researcher, created to demonstrate Beautiful Lattes. PhD in Example Sciences from Universidade Exemplo, where she leads the Fictitious Bioinformatics Laboratory and supervises master and doctoral students. She works with microbiomes, metagenomics and machine learning applied to biological data, always with made-up datasets. Every name, title, journal and number in this CV is fictitious.',
  },
  orcid: 'https://orcid.org/0000-0002-1825-0097',
  falecimento: '',
  outrasInfo: 'Currículo de demonstração: nenhum dado aqui pertence a uma pessoa real.',
  atualizacao: '28/11/2026',
  inDGP: true,
  endereco: { instituicao: 'Universidade Exemplo', orgao: 'Instituto de Ciências de Exemplo', unidade: 'Laboratório de Bioinformática Fictícia', cidade: 'Cidade Exemplo', uf: 'SP', pais: 'Brasil', homepage: '' },
  metricas: [
    { base: 'Web of Science', codigo: 1, citacoes: 0, h: 14, trabalhos: 0, data: '2026-11-17', url: '' },
    { base: 'SCOPUS', codigo: 3, citacoes: 0, h: 16, trabalhos: 0, data: '2026-11-17', url: '' },
    { base: 'Google Scholar', codigo: 4, citacoes: 0, h: 19, trabalhos: 0, data: '2026-11-17', url: '' },
  ],
  areas: [
    { grande: 'Ciencias Biologicas', area: 'Microbiologia', sub: 'Microbiologia Aplicada', esp: '' },
    { grande: 'Ciencias Biologicas', area: 'Genética', sub: 'Genética Molecular e de Microorganismos', esp: '' },
    { grande: 'Ciencias Exatas e da Terra', area: 'Ciência da Computação', sub: 'Metodologia e Técnicas da Computação', esp: 'Bioinformática' },
  ],
  idiomas: [
    { idioma: 'Inglês', compreende: 'bem', fala: 'bem', le: 'bem', escreve: 'bem' },
    { idioma: 'Espanhol', compreende: 'bem', fala: 'razoavelmente', le: 'bem', escreve: 'razoavelmente' },
  ],
  premios: [
    { ano: '2025', nome: 'Prêmio Exemplo de Inovação em Bioinformática', entidade: 'Sociedade Brasileira de Exemplos' },
    { ano: '2021', nome: 'Melhor trabalho de pós-graduação orientado', entidade: 'Universidade Exemplo' },
    { ano: '2016', nome: 'Menção honrosa no Congresso Brasileiro de Exemplos', entidade: 'Sociedade Brasileira de Exemplos' },
  ],
  formacao: [
    { nivel: 'POS-DOUTORADO', label: 'Pós-Doutorado', curso: '', instituicao: 'Instituto Internacional de Exemplos', ini: '2013', fim: '2015', status: 'CONCLUIDO', titulo: '', orientador: '', idOrientador: '', coorientador: '', agencia: 'Agência de Fomento Exemplo', cargaHoraria: '', palavras: [] },
    { nivel: 'DOUTORADO', label: 'Doutorado', curso: 'Ciências de Exemplo', instituicao: 'Universidade Exemplo', ini: '2009', fim: '2013', status: 'CONCLUIDO', titulo: 'Microbiomas de exemplo: métodos computacionais para comunidades fictícias', orientador: 'Rafael Augusto Santos', idOrientador: '', coorientador: '', agencia: 'Agência de Fomento Exemplo', cargaHoraria: '', palavras: ['microbioma', 'metagenômica'] },
    { nivel: 'MESTRADO', label: 'Mestrado', curso: 'Biologia de Exemplo', instituicao: 'Universidade Exemplo', ini: '2007', fim: '2009', status: 'CONCLUIDO', titulo: 'Diversidade de bactérias de exemplo em solos fictícios', orientador: 'Marina Paula Oliveira', idOrientador: '', coorientador: '', agencia: 'Agência de Fomento Exemplo', cargaHoraria: '', palavras: [] },
    { nivel: 'GRADUACAO', label: 'Graduação', curso: 'Ciências Biológicas', instituicao: 'Universidade Exemplo', ini: '2003', fim: '2006', status: 'CONCLUIDO', titulo: 'Coleções de microrganismos de exemplo', orientador: 'Lucas Fernandes Costa', idOrientador: '', coorientador: '', agencia: '', cargaHoraria: '', palavras: [] },
  ],
  complementar: [
    { curso: 'Aprendizado de máquina para dados biológicos', instituicao: 'Escola de Verão Exemplo', ini: '2019', fim: '2019', ano: '2019', carga: '40', tipo: 'Curta duração' },
    { curso: 'Boas práticas em dados abertos', instituicao: 'Universidade Exemplo', ini: '2021', fim: '2021', ano: '2021', carga: '20', tipo: 'Extensão universitária' },
    { curso: 'Estatística aplicada a ômicas', instituicao: 'Instituto Internacional de Exemplos', ini: '2014', fim: '2014', ano: '2014', carga: '60', tipo: 'Curta duração' },
  ],
  atuacoes: [
    {
      instituicao: 'Universidade Exemplo', atual: true, ultimoFim: 9999,
      vinculos: [
        { periodo: 'mar. 2016 – atual', ini: 2016, fim: 9999, atual: true, cargo: 'Professora Associada', tipo: 'Servidor Público', carga: '40', dedicacaoExclusiva: true, outras: '' },
        { periodo: 'fev. 2016 – atual', ini: 2016, fim: 9999, atual: true, cargo: 'Coordenadora do Laboratório de Bioinformática Fictícia', tipo: 'Outro', carga: '', dedicacaoExclusiva: false, outras: '' },
      ],
      atividades: [
        { tipo: 'Pesquisa e desenvolvimento', periodo: 'mar. 2016 – atual', atual: true, fim: 9999, titulo: 'Laboratório de Bioinformática Fictícia', itens: ['Microbiomas de exemplo', 'Aprendizado de máquina em dados biológicos', 'Metagenômica de comunidades fictícias'], rotuloItens: 'Linhas de pesquisa' },
        { tipo: 'Ensino', periodo: 'mar. 2017 – atual', atual: true, fim: 9999, titulo: 'Ciências de Exemplo, Pós-graduação', itens: ['Bioinformática Aplicada', 'Análise de Dados Ômicos'] },
        { tipo: 'Ensino', periodo: 'mar. 2016 – atual', atual: true, fim: 9999, titulo: 'Ciências Biológicas, Graduação', itens: ['Microbiologia Geral', 'Introdução à Bioinformática'] },
      ],
    },
    {
      instituicao: 'Instituto Internacional de Exemplos', atual: false, ultimoFim: 2015,
      vinculos: [{ periodo: 'mar. 2013 – dez. 2015', ini: 2013, fim: 2015, atual: false, cargo: 'Pesquisadora de pós-doutorado', tipo: 'Bolsista', carga: '40', dedicacaoExclusiva: true, outras: '' }],
      atividades: [{ tipo: 'Pesquisa e desenvolvimento', periodo: 'mar. 2013 – dez. 2015', atual: false, fim: 2015, titulo: 'Grupo de Genômica de Exemplo', itens: ['Genômica comparativa de microrganismos fictícios'], rotuloItens: 'Linhas de pesquisa' }],
    },
    {
      instituicao: 'Revista Brasileira de Exemplos', atual: true, ultimoFim: 9999,
      vinculos: [{ periodo: 'jan. 2020 – atual', ini: 2020, fim: 9999, atual: true, cargo: '', tipo: 'Membro de corpo editorial', carga: '', dedicacaoExclusiva: false, outras: '' }],
      atividades: [],
    },
  ],
  projetos: [
    { nome: 'Atlas fictício de microbiomas de solos tropicais', ini: '2023', fim: '', ano: '2023', periodo: periodo(2023), situacao: 'Em andamento', emAndamento: true, natureza: 'Pesquisa', descricao: 'Projeto de demonstração: caracteriza comunidades microbianas de exemplo com metagenômica e aprendizado de máquina.', coordenador: true, integrantes: [{ nome: EU.nome, responsavel: true, id: '' }, { nome: 'Bruno Teixeira Lopes', responsavel: false, id: '' }, { nome: 'Gabriela Mendes Torres', responsavel: false, id: '' }], financiadores: [], instituicao: 'Universidade Exemplo' },
    { nome: 'Ferramentas abertas para dados ômicos de exemplo', ini: '2021', fim: '', ano: '2021', periodo: periodo(2021), situacao: 'Em andamento', emAndamento: true, natureza: 'Desenvolvimento', descricao: 'Desenvolvimento de software livre para análise de dados fictícios.', coordenador: true, integrantes: [{ nome: EU.nome, responsavel: true, id: '' }, { nome: 'Diego Farias Prado', responsavel: false, id: '' }], financiadores: [], instituicao: 'Universidade Exemplo' },
    { nome: 'Resistência antimicrobiana em ambientes simulados', ini: '2018', fim: '2022', ano: '2018', periodo: periodo(2018, 2022), situacao: 'Concluido', emAndamento: false, natureza: 'Pesquisa', descricao: 'Estudo de demonstração com dados inventados.', coordenador: false, integrantes: [{ nome: 'Rafael Augusto Santos', responsavel: true, id: '' }, { nome: EU.nome, responsavel: false, id: '' }], financiadores: [], instituicao: 'Universidade Exemplo' },
    { nome: 'Genômica comparativa de microrganismos fictícios', ini: '2013', fim: '2016', ano: '2013', periodo: periodo(2013, 2016), situacao: 'Concluido', emAndamento: false, natureza: 'Pesquisa', descricao: 'Projeto de pós-doutorado, com dados de exemplo.', coordenador: true, integrantes: [{ nome: EU.nome, responsavel: true, id: '' }], financiadores: [], instituicao: 'Instituto Internacional de Exemplos' },
  ],
  linhas: [
    { titulo: 'Microbiomas de exemplo', objetivos: 'Descrever comunidades microbianas fictícias e suas funções.', ativa: true },
    { titulo: 'Aprendizado de máquina em dados biológicos', objetivos: '', ativa: true },
    { titulo: 'Metagenômica de comunidades fictícias', objetivos: '', ativa: true },
    { titulo: 'Software livre para ômicas', objetivos: '', ativa: true },
  ],
  producao,
  orientacoes: [
    ...ORIENTANDOS.map((o) => ({
      situacao: o.fim ? 'Concluída' : 'Em andamento', tipo: o.tipo, papel: 'Orientador principal', orientado: o.nome, idOrientado: '',
      titulo: titulo(), curso: 'Ciências de Exemplo', instituicao: 'Universidade Exemplo', fomento: 'Agência de Fomento Exemplo', ano: String(o.fim || o.ini),
    })),
    ...[2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025].map((ano, i) => ({
      situacao: 'Concluída', tipo: 'Iniciação Científica', papel: '', orientado: `Estudante Fictício ${i + 1}`, idOrientado: '',
      titulo: titulo(), curso: 'Ciências Biológicas', instituicao: 'Universidade Exemplo', fomento: '', ano: String(ano),
    })),
    { situacao: 'Em andamento', tipo: 'Iniciação Científica', papel: '', orientado: 'Estudante Fictícia 9', idOrientado: '', titulo: titulo(), curso: 'Ciências Biológicas', instituicao: 'Universidade Exemplo', fomento: '', ano: '2026' },
  ].sort((a, b) => Number(b.ano) - Number(a.ano)),
  bancas: [2019, 2021, 2023, 2024, 2025].map((ano, i) => ({
    tipo: 'Trabalhos de conclusão', nivel: i % 2 ? 'Doutorado' : 'Mestrado', titulo: titulo(), candidato: `Candidata Fictícia ${i + 1}`,
    curso: 'Ciências de Exemplo', instituicao: escolha(['Universidade Exemplo', 'Universidade Federal de Exemplo']), ano: String(ano),
    membros: [{ nome: EU.nome, self: true }, { nome: 'Rafael Augusto Santos', self: false }, { nome: 'Marina Paula Oliveira', self: false }],
  })).reverse(),
  eventos: [2016, 2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025, 2026].map((ano) => ({
    tipo: 'Participação', natureza: escolha(['Congresso', 'Simpósio', 'Seminário']), titulo: titulo(),
    evento: escolha(['Congresso Brasileiro de Exemplos', 'Simpósio Internacional de Dados Fictícios', 'Encontro Nacional de Bioinformática de Exemplo']), ano: String(ano), url: null,
  })).reverse(),
  patentes: [
    { tipo: 'Programa de computador', titulo: 'metaexemplo: painel de microbiomas', ano: '2024', registro: 'BR000000000000-0', instituto: 'Instituto Nacional de Exemplos', data: '12/03/2024', autores: [{ nome: EU.nome, self: true }, { nome: 'Diego Farias Prado', self: false }], financiadora: '', descricao: '', link: null },
  ],
  projetosInovacao: [],
  educacao: { eventos: [], producao: educacaoProd },
};
// Citações e trabalhos por base, somados dos artigos (coerentes com a lista).
const artigos = producao.filter((p) => p.grupo === 'Artigos completos publicados em periódicos');
modelo.metricas[0].citacoes = artigos.reduce((s, p) => s + p.citacoes[1].n, 0); modelo.metricas[0].trabalhos = artigos.length - 6;
modelo.metricas[1].citacoes = artigos.reduce((s, p) => s + p.citacoes[3].n, 0); modelo.metricas[1].trabalhos = artigos.length - 3;
modelo.metricas[2].citacoes = Math.round(modelo.metricas[1].citacoes * 1.6); modelo.metricas[2].trabalhos = artigos.length + 22;

// O currículo fictício também serve de dado de teste (tests/).
module.exports = { modelo, etiquetasLM, SCRIPTS, ESTILOS };

// ---- monta docs/vitrine.js ----------------------------------------------------
if (require.main === module) {
  const ler = (f) => fs.readFileSync(path.join(DIST, f), 'utf8');
  const css = ESTILOS.map((f) => `/* ${f} */\n` + ler(f)).join('\n');
  const js = SCRIPTS.map((f) => `/* ===== ${f} ===== */\n` + ler(f)).join('\n');
  const cola = fs.readFileSync(path.join(__dirname, 'vitrine_cola.js'), 'utf8');
  // Fontes: as mesmas @font-face de styles/page.css, com caminho relativo a docs/ (os
  // arquivos são copiados para docs/fonts/).
  const fontes = (ler('styles/page.css').match(/@font-face\s*{[^}]*}/g) || [])
    .map((r) => r.replace(/chrome-extension:\/\/__MSG_@@extension_id__\//g, '')).join('\n');
  fs.mkdirSync(path.join(RAIZ, 'docs/fonts'), { recursive: true });
  for (const f of fs.readdirSync(path.join(DIST, 'fonts'))) fs.copyFileSync(path.join(DIST, 'fonts', f), path.join(RAIZ, 'docs/fonts', f));

  const saida = `/* Gerado por tools/vitrine_pagina.js — não editar. Beautiful Lattes ${manifesto.version}:
   * a interface real da extensão (dist/) com um currículo fictício. */
  (function () {
  "use strict";
  // Fora da extensão: o pouco de chrome.* que os scripts usam (versão e o "lattinho").
  const chrome = {
    runtime: { getManifest: () => ({ version: ${JSON.stringify(manifesto.version)} }) },
    storage: { local: {
      get: (padrao, cb) => { let v = {}; try { v = JSON.parse(sessionStorage.getItem("bl-vitrine") || "{}"); } catch (e) {} cb({ ...padrao, ...v }); },
      set: (o) => { try { sessionStorage.setItem("bl-vitrine", JSON.stringify(o)); } catch (e) {} },
    } },
  };
  ${js}
  })();
  window.BLVitrine = window.BLVitrine || {};
  window.BLVitrine.versao = ${JSON.stringify(manifesto.version)};
  window.BLVitrine.css = ${JSON.stringify(css)};
  window.BLVitrine.fontes = ${JSON.stringify(fontes)};
  window.BLVitrine.modelo = ${JSON.stringify(modelo)};
  window.BLVitrine.etiquetasLM = ${JSON.stringify(etiquetasLM)};
  ${cola}
  `;
  fs.writeFileSync(path.join(RAIZ, 'docs/vitrine.js'), saida);
  console.log(`docs/vitrine.js: ${(saida.length / 1024).toFixed(0)} KB, ${producao.length} itens de produção (${artigos.length} artigos), ${Object.keys(etiquetasLM).length} com etiquetas da Lattes Metrics`);
}
