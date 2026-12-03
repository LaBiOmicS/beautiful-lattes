/* Beautiful Lattes — normaliza as respostas da API num modelo limpo e estável. */
(function () {
  "use strict";
  const LD = globalThis.LD;
  const { asArray, attr, kids, all, parseXml, period, decodeDeep, nonEmpty, titleCase, clean } = LD;

  /* ------------------------------------------------------------------ */
  /* Rótulos e ordenações                                                 */
  /* ------------------------------------------------------------------ */

  const NIVEIS_FORMACAO = {
    "LIVRE-DOCENCIA": "Livre-docência",
    "POS-DOUTORADO": "Pós-doutorado",
    DOUTORADO: "Doutorado",
    "MESTRADO-PROFISSIONALIZANTE": "Mestrado profissional",
    MESTRADO: "Mestrado",
    ESPECIALIZACAO: "Especialização",
    APERFEICOAMENTO: "Aperfeiçoamento",
    "RESIDENCIA-MEDICA": "Residência médica",
    GRADUACAO: "Graduação",
    "CURSO-TECNICO-PROFISSIONALIZANTE": "Curso técnico",
    "ENSINO-MEDIO-SEGUNDO-GRAU": "Ensino médio",
    "ENSINO-FUNDAMENTAL-PRIMEIRO-GRAU": "Ensino fundamental",
  };
  const ORDEM_FORMACAO = Object.keys(NIVEIS_FORMACAO);

  const ATIVIDADES = {
    "DIRECAO-E-ADMINISTRACAO": "Direção e administração",
    "PESQUISA-E-DESENVOLVIMENTO": "Pesquisa e desenvolvimento",
    ENSINO: "Ensino",
    "EXTENSAO-UNIVERSITARIA": "Extensão universitária",
    "CONSELHO-COMISSAO-E-CONSULTORIA": "Conselhos, comissões e consultoria",
    "SERVICO-TECNICO-ESPECIALIZADO": "Serviços técnicos especializados",
    "TREINAMENTO-MINISTRADO": "Treinamentos ministrados",
    ESTAGIO: "Estágio",
    "OUTRA-ATIVIDADE-TECNICO-CIENTIFICA": "Outras atividades técnico-científicas",
  };

  const TIPO_ENSINO = {
    GRADUACAO: "Graduação",
    POS_GRADUACAO: "Pós-graduação",
    "POS-GRADUACAO": "Pós-graduação",
    ESPECIALIZACAO: "Especialização",
    APERFEICOAMENTO: "Aperfeiçoamento",
    ENSINO_MEDIO: "Ensino médio",
    ENSINO_FUNDAMENTAL: "Ensino fundamental",
  };

  const NATUREZA_PROJETO = {
    PESQUISA: "Pesquisa",
    EXTENSAO: "Extensão",
    DESENVOLVIMENTO: "Desenvolvimento",
    ENSINO: "Ensino",
    OUTRA: "Outra",
  };

  /** Ordem de exibição dos grupos de produção. */
  const ORDEM_PRODUCAO = [
    "Artigos completos publicados em periódicos",
    "Livros publicados/organizados ou edições",
    "Capítulos de livros publicados",
    "Textos em jornais de notícias/revistas",
    "Trabalhos completos publicados em anais de congressos",
    "Resumos expandidos publicados em anais de congressos",
    "Resumos publicados em anais de congressos",
    "Artigos aceitos para publicação",
    "Apresentações de trabalho",
    "Outras produções bibliográficas",
  ];

  function grupoProducao(p) {
    const sub = (p.subTipoproducao || "").trim();
    const nt = (p.producaoNomeTipo || "").trim();
    if (/livros e cap/i.test(sub)) return /cap[ií]tulo/i.test(nt) ? "Capítulos de livros publicados" : "Livros publicados/organizados ou edições";
    if (/anais de congressos/i.test(sub)) {
      if (/expandido/i.test(nt)) return "Resumos expandidos publicados em anais de congressos";
      if (/resumo/i.test(nt)) return "Resumos publicados em anais de congressos";
      return "Trabalhos completos publicados em anais de congressos";
    }
    if (/artigos completos/i.test(sub)) return "Artigos completos publicados em periódicos";
    if (/aceitos/i.test(sub)) return "Artigos aceitos para publicação";
    return sub || nt || "Outras produções";
  }

  function categoriaProducao(p) {
    const t = (p.tipoProducao || "").toLowerCase();
    if (t.includes("bibliogr")) return "bibliografica";
    if (t.includes("técnica") || t.includes("tecnica")) return "tecnica";
    if (t.includes("art")) return "artistica";
    return "outra";
  }

  const sentence = (s) => {
    const t = String(s || "").replace(/_/g, " ").trim().toLowerCase();
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
  };

  /* ------------------------------------------------------------------ */
  /* Construção do modelo                                                 */
  /* ------------------------------------------------------------------ */

  function build(raw) {
    const id = raw.id;
    const est = decodeDeep(raw.estrutura || {});
    let cv = est.cvdoc;
    if (typeof cv === "string") {
      try { cv = decodeDeep(JSON.parse(cv)); } catch { cv = {}; }
    }
    cv = cv || {};
    const dg = cv["DADOS-GERAIS"] || {};

    const nome = dg["NOME-COMPLETO"] || "";
    const nomesCitacao = String(dg["NOME-EM-CITACOES-BIBLIOGRAFICAS"] || "")
      .split(";").map((s) => s.trim()).filter(Boolean);

    selfId = id;
    selfKeys = new Set([...nomesCitacao, nome].map(keyName).filter(Boolean));

    const model = {
      id,
      nome,
      nomesCitacao,
      resumo: {
        pt: dg["RESUMO-CV"]?.["TEXTO-RESUMO-CV-RH"] || "",
        en: dg["RESUMO-CV"]?.["TEXTO-RESUMO-CV-RH-EN"] || "",
      },
      orcid: dg["ORCID-ID"] || "",
      falecimento: dg["DATA-FALECIMENTO"] || "",
      outrasInfo: dg["OUTRAS-INFORMACOES-RELEVANTES"] || "",
      atualizacao: LD.ddmmyyyy(cv["DATA-ATUALIZACAO"]),
      inDGP: !!cv["IN-DGP"],
      endereco: parseEndereco(parseXml(raw.xml.enderecos)),
      metricas: parseMetricas(raw.citacoes),
      areas: parseAreas(parseXml(raw.xml.areas)),
      idiomas: parseIdiomas(parseXml(raw.xml.idiomas)),
      premios: parsePremios(parseXml(raw.xml.premios)),
      ...parseFormacao(parseXml(raw.xml.formacao)),
      ...parseAtuacoes(parseXml(raw.xml.atuacoes), nome),
      producao: parseProducao(raw.producao),
      orientacoes: parseOrientacoes(raw.orientacoes),
      bancas: parseBancas(raw.bancas),
      eventos: parseEventos(raw.eventos),
      patentes: parsePatentes(
        asArray(raw.patentes).length >= asArray(raw.inovacao?.patentes).length ? raw.patentes : raw.inovacao.patentes),
      projetosInovacao: parseProjetosInovacao(raw.inovacao?.projetos),
      educacao: {
        eventos: parseEventos(raw.educacao?.eventos),
        producao: parseProducao(raw.educacao?.producoesGenericas),
      },
    };
    model.stats = computeStats(model);
    return model;
  }

  function parseEndereco(root) {
    if (!root) return null;
    const p = all(root, "ENDERECO-PROFISSIONAL")[0];
    if (!p) return null;
    return {
      instituicao: attr(p, "NOME-INSTITUICAO-EMPRESA"),
      orgao: attr(p, "NOME-ORGAO"),
      unidade: attr(p, "NOME-UNIDADE"),
      cidade: attr(p, "CIDADE"),
      uf: attr(p, "UF"),
      pais: attr(p, "PAIS"),
      homepage: attr(p, "HOME-PAGE"),
    };
  }

  function parseMetricas(list) {
    return asArray(decodeDeep(list)).map((c) => {
      const nome = c.codBaseBibliog === 99 ? c.txtDescBaseOutra || c.nomeBase : c.nomeBase;
      let url = c.txtUriPesquisadorBase || null;
      if (!url && /^https?:\/\//.test(c.txtArgumento || "")) url = c.txtArgumento;
      return {
        base: nome,
        codigo: c.codBaseBibliog,
        citacoes: c.nroCitacoes,
        h: c.nroIndiceH,
        trabalhos: c.nroTrabalhos,
        data: c.dtaCitacao,
        url,
      };
    }).filter((m) => m.citacoes != null || m.trabalhos != null)
      .map((m, i, arr) => {
        // Bases repetidas (ex.: "Outras" = Google Scholar): diferencia pelo ano da coleta.
        const dup = arr.filter((x) => x.base === m.base).length > 1;
        return dup && m.data ? { ...m, base: `${m.base} (${String(m.data).slice(0, 4)})` } : m;
      });
  }

  function parseAreas(root) {
    if (!root) return [];
    return all(root, "AREA-DE-ATUACAO").map((a) => ({
      grande: titleCase(attr(a, "NOME-GRANDE-AREA-DO-CONHECIMENTO").replace(/_/g, " ")),
      area: attr(a, "NOME-DA-AREA-DO-CONHECIMENTO"),
      sub: attr(a, "NOME-DA-SUB-AREA-DO-CONHECIMENTO"),
      esp: attr(a, "NOME-DA-ESPECIALIDADE"),
    }));
  }

  const PROF = { BEM: "bem", RAZOAVELMENTE: "razoavelmente", POUCO: "pouco" };
  function parseIdiomas(root) {
    if (!root) return [];
    return all(root, "IDIOMA").map((i) => ({
      idioma: attr(i, "DESCRICAO-DO-IDIOMA"),
      compreende: PROF[attr(i, "PROFICIENCIA-DE-COMPREENSAO")] || "",
      fala: PROF[attr(i, "PROFICIENCIA-DE-FALA")] || "",
      le: PROF[attr(i, "PROFICIENCIA-DE-LEITURA")] || "",
      escreve: PROF[attr(i, "PROFICIENCIA-DE-ESCRITA")] || "",
    }));
  }

  function parsePremios(root) {
    if (!root) return [];
    return all(root, "PREMIO-TITULO").map((p) => ({
      ano: attr(p, "ANO-DA-PREMIACAO"),
      nome: attr(p, "NOME-DO-PREMIO-OU-TITULO"),
      entidade: attr(p, "NOME-DA-ENTIDADE-PROMOTORA"),
    })).sort(LD.byYearDesc);
  }

  function parseFormacao(root) {
    const out = { formacao: [], complementar: [] };
    if (!root) return out;
    const tit = all(root, "FORMACAO-ACADEMICA-TITULACAO")[0];
    if (tit) {
      for (const el of kids(tit)) {
        const nivel = el.tagName;
        const kw = all(el, "PALAVRAS-CHAVE")[0];
        const palavras = kw ? Array.from(kw.attributes).map((a) => clean(a.value)).filter(Boolean) : [];
        out.formacao.push({
          nivel,
          label: NIVEIS_FORMACAO[nivel] || titleCase(nivel.replace(/-/g, " ")),
          curso: nonEmpty(attr(el, "NOME-CURSO"), "") || "",
          instituicao: attr(el, "NOME-INSTITUICAO"),
          ini: attr(el, "ANO-DE-INICIO"),
          fim: attr(el, "ANO-DE-CONCLUSAO") || attr(el, "ANO-DE-OBTENCAO-DO-TITULO"),
          status: attr(el, "STATUS-DO-CURSO"),
          titulo: nonEmpty(
            attr(el, "TITULO-DA-DISSERTACAO-TESE"),
            attr(el, "TITULO-DO-TRABALHO-DE-CONCLUSAO-DE-CURSO"),
            attr(el, "TITULO-DA-MONOGRAFIA"),
            attr(el, "TITULO-DO-TRABALHO"),
          ) || "",
          orientador: nonEmpty(attr(el, "NOME-COMPLETO-DO-ORIENTADOR"), attr(el, "NOME-DO-ORIENTADOR")) || "",
          idOrientador: attr(el, "NUMERO-ID-ORIENTADOR"),
          coorientador: attr(el, "NOME-DO-CO-ORIENTADOR"),
          agencia: attr(el, "FLAG-BOLSA") === "SIM" ? attr(el, "NOME-AGENCIA") : "",
          cargaHoraria: attr(el, "CARGA-HORARIA"),
          palavras,
        });
      }
      out.formacao.sort((a, b) => {
        const ia = ORDEM_FORMACAO.indexOf(a.nivel), ib = ORDEM_FORMACAO.indexOf(b.nivel);
        if (ia !== ib) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
        return (parseInt(b.fim || "9999", 10) || 9999) - (parseInt(a.fim || "9999", 10) || 9999);
      });
    }
    const comp = all(root, "FORMACAO-COMPLEMENTAR")[0];
    const fonteComp = comp ? kids(comp) : [];
    const outros = all(root, "OUTROS");
    for (const el of [...fonteComp, ...outros]) {
      out.complementar.push({
        curso: attr(el, "NOME-CURSO"),
        instituicao: attr(el, "NOME-INSTITUICAO"),
        ini: attr(el, "ANO-DE-INICIO"),
        fim: attr(el, "ANO-DE-CONCLUSAO"),
        ano: attr(el, "ANO-DE-CONCLUSAO") || attr(el, "ANO-DE-INICIO"),
        carga: attr(el, "CARGA-HORARIA"),
        tipo: /EXTENSAO/.test(el.tagName) ? "Extensão universitária" : /CURTA/.test(el.tagName) ? "Curta duração" : "Outros",
      });
    }
    const seen = new Set();
    out.complementar = out.complementar.filter((c) => {
      const k = c.curso + "|" + c.ano + "|" + c.instituicao;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).sort(LD.byYearDesc);
    return out;
  }

  function vinculoCargo(v) {
    const enq = attr(v, "ENQUADRAMENTO-FUNCIONAL");
    const outro = attr(v, "OUTRO-ENQUADRAMENTO-FUNCIONAL-INFORMADO");
    if (outro) return outro;
    if (!enq || enq === "LIVRE" || enq === "OUTRO") return "";
    return titleCase(enq.replace(/_/g, " "));
  }
  function vinculoTipo(v) {
    const t = attr(v, "TIPO-DE-VINCULO");
    const outro = attr(v, "OUTRO-VINCULO-INFORMADO");
    if (outro) return outro;
    const map = { SERVIDOR_PUBLICO: "Servidor público", CELETISTA: "Celetista", COLABORADOR: "Colaborador",
      BOLSISTA: "Bolsista", PROFESSOR_VISITANTE: "Professor visitante", AUTONOMO: "Autônomo" };
    return map[t] || (t && t !== "LIVRE" && t !== "OUTRO" ? titleCase(t.replace(/_/g, " ")) : "");
  }

  function atividadeDesc(el) {
    const tag = el.tagName;
    if (tag === "ENSINO") {
      const disc = all(el, "DISCIPLINA").map((d) => clean(d.textContent)).filter(Boolean);
      const tipo = TIPO_ENSINO[attr(el, "TIPO-ENSINO")] || titleCase(attr(el, "TIPO-ENSINO").replace(/_/g, " "));
      return { titulo: [tipo, attr(el, "NOME-CURSO")].filter(Boolean).join(" · "), itens: disc };
    }
    if (tag === "PESQUISA-E-DESENVOLVIMENTO") {
      const linhas = all(el, "LINHA-DE-PESQUISA").map((l) => attr(l, "TITULO-DA-LINHA-DE-PESQUISA")).filter(Boolean);
      return { titulo: attr(el, "NOME-ORGAO") || attr(el, "NOME-UNIDADE"), itens: linhas, rotuloItens: "Linhas de pesquisa" };
    }
    if (tag === "DIRECAO-E-ADMINISTRACAO") {
      return { titulo: [attr(el, "CARGO-OU-FUNCAO"), attr(el, "NOME-ORGAO")].filter(Boolean).join(" — "), itens: [] };
    }
    const desc = nonEmpty(
      attr(el, "ESTAGIO-REALIZADO"), attr(el, "ATIVIDADE-DE-EXTENSAO-REALIZADA"), attr(el, "SERVICO-REALIZADO"),
      attr(el, "ATIVIDADE-REALIZADA"), attr(el, "ESPECIFICACAO"),
    );
    const especs = [...all(el, "TREINAMENTO"), ...all(el, "ESPECIFICACAO")].map((d) => clean(d.textContent)).filter(Boolean);
    return { titulo: attr(el, "NOME-ORGAO") || attr(el, "NOME-UNIDADE") || "", texto: desc || "", itens: especs };
  }

  function parseAtuacoes(root, nomePesquisador) {
    const out = { atuacoes: [], projetos: [], linhas: [] };
    if (!root) return out;
    const linhasSet = new Map();
    const projMap = new Map();

    for (const ap of all(root, "ATUACAO-PROFISSIONAL")) {
      const vinculos = kids(ap, "VINCULOS").map((v) => {
        const atual = !attr(v, "ANO-FIM");
        return {
          periodo: period(attr(v, "ANO-INICIO"), attr(v, "MES-INICIO"), attr(v, "ANO-FIM"), attr(v, "MES-FIM")),
          ini: parseInt(attr(v, "ANO-INICIO"), 10) || 0,
          fim: parseInt(attr(v, "ANO-FIM"), 10) || (atual ? 9999 : 0),
          atual,
          cargo: vinculoCargo(v),
          tipo: vinculoTipo(v),
          carga: attr(v, "CARGA-HORARIA-SEMANAL"),
          dedicacaoExclusiva: attr(v, "FLAG-DEDICACAO-EXCLUSIVA") === "SIM",
          outras: attr(v, "OUTRAS-INFORMACOES"),
        };
      }).sort((a, b) => b.fim - a.fim || b.ini - a.ini);

      const atividades = [];
      for (const grp of kids(ap).filter((k) => k.tagName.startsWith("ATIVIDADES-DE-"))) {
        for (const el of kids(grp)) {
          if (el.tagName === "PARTICIPACAO-EM-PROJETO") continue; // vai para "Projetos"
          const d = atividadeDesc(el);
          atividades.push({
            tipo: ATIVIDADES[el.tagName] || titleCase(el.tagName.replace(/-/g, " ")),
            periodo: period(attr(el, "ANO-INICIO"), attr(el, "MES-INICIO"), attr(el, "ANO-FIM"), attr(el, "MES-FIM")),
            atual: attr(el, "FLAG-PERIODO") === "ATUAL" || !attr(el, "ANO-FIM"),
            fim: parseInt(attr(el, "ANO-FIM"), 10) || 9999,
            ...d,
          });
          if (el.tagName === "PESQUISA-E-DESENVOLVIMENTO") {
            for (const l of all(el, "LINHA-DE-PESQUISA")) {
              const t = attr(l, "TITULO-DA-LINHA-DE-PESQUISA");
              if (t && !linhasSet.has(t.toLowerCase())) {
                linhasSet.set(t.toLowerCase(), { titulo: t, objetivos: attr(l, "OBJETIVOS-LINHA-DE-PESQUISA"), ativa: attr(l, "FLAG-LINHA-DE-PESQUISA-ATIVA") !== "NAO" });
              }
            }
          }
        }
      }
      atividades.sort((a, b) => b.fim - a.fim);

      const atual = vinculos.some((v) => v.atual);
      const ultimoFim = Math.max(0, ...vinculos.map((v) => v.fim), ...atividades.map((a) => (a.fim === 9999 ? 0 : a.fim)));
      out.atuacoes.push({
        instituicao: attr(ap, "NOME-INSTITUICAO"),
        atual,
        ultimoFim,
        vinculos,
        atividades,
      });

      for (const pe of all(ap, "PARTICIPACAO-EM-PROJETO")) {
        for (const pr of all(pe, "PROJETO-DE-PESQUISA")) {
          const nomeProj = attr(pr, "NOME-DO-PROJETO");
          const key = (nomeProj + "|" + attr(pr, "ANO-INICIO")).toLowerCase();
          if (projMap.has(key)) continue;
          const integrantes = all(pr, "INTEGRANTES-DO-PROJETO").map((i) => ({
            nome: attr(i, "NOME-COMPLETO"),
            responsavel: attr(i, "FLAG-RESPONSAVEL") === "SIM",
            id: attr(i, "NRO-ID-CNPQ"),
          }));
          const eu = integrantes.find((i) => i.nome && nomePesquisador && i.nome.toLowerCase() === nomePesquisador.toLowerCase());
          const financiadores = all(pr, "FINANCIADOR-DO-PROJETO").map((f) => attr(f, "NOME-INSTITUICAO")).filter(Boolean);
          projMap.set(key, {
            nome: nomeProj,
            ini: attr(pr, "ANO-INICIO"),
            fim: attr(pr, "ANO-FIM"),
            ano: attr(pr, "ANO-INICIO"),
            periodo: period(attr(pr, "ANO-INICIO"), "", attr(pr, "ANO-FIM"), ""),
            situacao: sentence(attr(pr, "SITUACAO")),
            emAndamento: attr(pr, "SITUACAO") === "EM_ANDAMENTO",
            natureza: NATUREZA_PROJETO[attr(pr, "NATUREZA")] || titleCase(attr(pr, "NATUREZA")),
            descricao: attr(pr, "DESCRICAO-DO-PROJETO"),
            coordenador: !!eu?.responsavel,
            integrantes,
            financiadores: [...new Set(financiadores)],
            instituicao: attr(ap, "NOME-INSTITUICAO"),
          });
        }
      }
    }

    out.atuacoes.sort((a, b) => (b.atual - a.atual) || (b.ultimoFim - a.ultimoFim));
    out.projetos = [...projMap.values()].sort((a, b) =>
      (b.emAndamento - a.emAndamento) || (parseInt(b.ini, 10) || 0) - (parseInt(a.ini, 10) || 0));
    out.linhas = [...linhasSet.values()];
    return out;
  }

  /** Identifica o próprio pesquisador numa lista de autores (por ID ou nome de citação). */
  const keyName = (n) => LD.normalizeSearch(n).replace(/[^a-z]/g, "");
  let selfKeys = new Set();
  let selfId = null;
  const isSelf = (nome, idAutor) => (!!idAutor && idAutor === selfId) || selfKeys.has(keyName(nome));

  /** Normaliza um item de produção (bibliográfica, técnica, etc.). */
  function parseProducao(list) {
    return asArray(decodeDeep(list)).map((p) => {
      const autores = asArray(p.coautores).map((a) => {
        const nome = (a.nomeCitacaoBibliografica || "").replace(/\s*;\s*$/, "").trim();
        return { nome, id: a.nroIdCnpq || null, self: isSelf(nome, a.nroIdCnpq) };
      }).filter((a) => a.nome);
      const cits = {};
      for (const c of asArray(p.citacoes)) {
        if (c.nroCitacoes != null) cits[c.codBaseBibliografica] = { n: c.nroCitacoes, url: c.urlPaginaCitacoes };
      }
      const url = p.urlProducao || p.complementos?.homepage || null;
      const doi = LD.doiFrom(p.urlProducao);
      const cap = asArray(p.capitulosLivro)[0] || null;
      return {
        seq: p.seqProducao,
        categoria: categoriaProducao(p),
        grupo: grupoProducao(p),
        tipo: p.tipoProducao || "",
        subtipo: p.subTipoproducao || "",
        natureza: p.producaoNomeTipo || "",
        titulo: p.tituloProducao || "",
        ano: p.anoProducao || "",
        autores,
        doi,
        url: doi ? `https://doi.org/${doi}` : /^https?:\/\//i.test(url || "") ? url : url && /^www\./i.test(url) ? "https://" + url : null,
        periodico: p.tituloPeriodicoPublic || p.nmePeriodico || "",
        volume: p.numeroVolume || "",
        fasciculo: p.numeroFasciculo || "",
        pagIni: p.numeroPaginaInicial && p.numeroPaginaInicial !== "-" ? p.numeroPaginaInicial : "",
        pagFim: p.numeroPaginaFinal || "",
        evento: p.nomeEvento || "",
        anais: p.tituloDosAnaisOuProcedings || "",
        editora: p.nomeEditora || "",
        cidade: p.cidadeEditora || "",
        issn: p.codIssn || p.complementos?.issnIsbn || "",
        jcr: p.vlrImpacto != null ? Number(p.vlrImpacto) : null,
        jcrAno: p.anoJcr || "",
        idioma: p.complementos?.idioma || "",
        palavrasChave: asArray(p.complementos?.palavrasChave),
        info: p.complementos?.informacoesAdicionais || "",
        tema: p.temaMidiaSocial || "",
        relevante: p.staRelevancia === "SIM",
        citacoes: cits,
        refCapitulo: cap?.referenciaCapituloFormatada || "",
        refLivro: cap?.referenciaLivroFormatada || "",
      };
    }).sort((a, b) => LD.byYearDesc(a, b) || (b.seq || 0) - (a.seq || 0));
  }

  const PAPEL = { ORIENTADOR_PRINCIPAL: "Orientador principal", CO_ORIENTADOR: "Coorientador" };
  function parseOrientacoes(list) {
    return asArray(decodeDeep(list)).map((o) => ({
      situacao: /andamento/i.test(o.tipoOrientacao) ? "Em andamento" : "Concluída",
      tipo: o.tipoProducao || o.codTipoProducao || "Orientação",
      papel: PAPEL[o.tpoOrientacao] || "",
      orientado: o.nomeOrientado || o.nmeAutor || "",
      idOrientado: o.idOrientado || null,
      titulo: o.tituloProducao || "",
      curso: o.curso || "",
      instituicao: o.nomeInstituicaoTese || "",
      fomento: o.nomeInstituicaoFomentoTese || "",
      ano: o.anoProducao || "",
    })).sort(LD.byYearDesc);
  }

  function parseBancas(list) {
    return asArray(decodeDeep(list)).map((b) => ({
      tipo: (b.tipoBanca || "Bancas").replace(/^Participação em bancas? de /i, "").replace(/^./, (c) => c.toUpperCase()),
      nivel: b.tipoProducao || "",
      titulo: b.tituloProducao || "",
      candidato: b.nomeOrientado || "",
      curso: b.curso || "",
      instituicao: b.nomeInstituicaoTese || "",
      ano: b.anoProducao || "",
      membros: asArray(b.coautores).map((a) => ({ nome: a.nomeCitacaoBibliografica, self: isSelf(a.nomeCitacaoBibliografica, a.nroIdCnpq) })),
    })).sort(LD.byYearDesc);
  }

  function parseEventos(list) {
    return asArray(decodeDeep(list)).map((e) => ({
      tipo: e.tipoEvento || "Participação",
      natureza: e.tipoProducao || "",
      titulo: e.tituloProducao || "",
      evento: e.nomeEvento || "",
      ano: e.anoProducao || "",
      url: e.complementos?.homepage || null,
    })).sort(LD.byYearDesc);
  }

  function parsePatentes(list) {
    return asArray(decodeDeep(list)).map((p) => ({
      tipo: p.tpoProducao || "",
      titulo: p.tituloProducao || "",
      ano: p.anoProducao || "",
      registro: p.numeroRegistro || "",
      instituto: p.institutoDeRegistro || "",
      data: p.dataRegistro ? new Date(p.dataRegistro).toLocaleDateString("pt-BR") : "",
      autores: asArray(p.coautores).map((a) => ({ nome: a.nomeCitacaoBibliografica, self: isSelf(a.nomeCitacaoBibliografica, a.nroIdCnpq) })),
      financiadora: p.instituicaoFinanciadora || "",
      descricao: p.complementos?.informacoesAdicionais || "",
      link: p.linkInpi || null,
    })).sort(LD.byYearDesc);
  }

  function parseProjetosInovacao(list) {
    return asArray(decodeDeep(list)).map((p) => ({
      nome: p.txtNomeProjeto || "",
      ini: p.anoInic || "",
      fim: p.anoFim || "",
      ano: p.anoInic || "",
      periodo: period(p.anoInic, "", p.anoFim, ""),
      situacao: sentence(p.tpoSituacao),
      natureza: p.descricaoNatureza || "",
      descricao: p.dscProjeto || "",
    })).sort(LD.byYearDesc);
  }

  function computeStats(m) {
    const bib = m.producao.filter((p) => p.categoria === "bibliografica");
    const artigos = bib.filter((p) => p.grupo === "Artigos completos publicados em periódicos");
    const livrosCap = bib.filter((p) => /Livros|Capítulos/.test(p.grupo));
    const orientConc = m.orientacoes.filter((o) => o.situacao === "Concluída");
    const mestDout = m.orientacoes.filter((o) => /mestrado|doutorado/i.test(o.tipo));
    return {
      artigos: artigos.length,
      livrosCap: livrosCap.length,
      bibliografica: bib.length,
      tecnica: m.producao.filter((p) => p.categoria === "tecnica").length,
      orientacoes: m.orientacoes.length,
      orientacoesConcluidas: orientConc.length,
      orientacoesEmAndamento: m.orientacoes.length - orientConc.length,
      mestradoDoutorado: mestDout.length,
      projetos: m.projetos.length,
      patentes: m.patentes.length,
      artigosComJcr: artigos.filter((a) => a.jcr != null).length,
    };
  }

  LD.model = { build, computeStats, ORDEM_PRODUCAO };
})();
