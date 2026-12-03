/* Beautiful Lattes — cliente da API pública da Busca Textual (nova Plataforma Lattes). */
(function () {
  "use strict";
  const LD = globalThis.LD;

  const API = "https://busca-cv-lattes-api.cnpq.br/busca-textual-api/v1/";
  const CV = API + "busca-curriculo/cv/";

  async function get(url, { type = "json", timeout = 60000 } = {}) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        credentials: "omit",
        headers: { Accept: type === "xml" ? "application/xml" : "application/json" },
      });
      if (res.status === 204) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
      if (type === "json") return await res.json();
      return await res.text();
    } finally {
      clearTimeout(t);
    }
  }

  /** Executa a promessa e devolve null em caso de erro (seção opcional). */
  const soft = (p) =>
    p.catch((e) => {
      console.warn("[Beautiful Lattes]", e.message);
      return null;
    });

  /**
   * Busca tudo de um currículo em paralelo.
   * lang: "pt" | "en" (afeta rótulos vindos da API).
   */
  async function fetchCurriculo(id, lang = "pt") {
    const enc = encodeURIComponent(id);
    const q = `?idiomaAplicacao=${lang === "en" ? 2 : 1}`;
    const base = CV + enc + "/";
    const secao = (s) => soft(get(`${base}secao.xml?secao=${encodeURIComponent(s)}`, { type: "xml" }));

    // Tudo em paralelo: com a página original (e, às vezes, outra extensão) pedindo os mesmos
    // dados, a API fica lenta, e esperar a "estrutura" antes do resto somava ~10 s.
    const [
      estrutura,
      producao, orientacoes, bancas, eventos, patentes, inovacao, educacao,
      citacoes, presence,
      xFormacao, xAtuacoes, xEnderecos, xIdiomas, xAreas, xPremios,
    ] = await Promise.all([
      get(base + "estrutura"),
      soft(get(base + "producao" + q, { timeout: 150000 })),
      soft(get(base + "orientacoes" + q)),
      soft(get(base + "bancas" + q)),
      soft(get(base + "eventos" + q)),
      soft(get(base + "patentes" + q)),
      soft(get(base + "inovacao" + q)),
      soft(get(base + "educacao-popularizacao" + q)),
      soft(get(base + "citacoes")),
      soft(get(base + "secoes/has-content" + q)),
      secao("formacao"),
      secao("atuacoes"),
      secao("enderecos"),
      secao("idiomas"),
      secao("areas-atuacao"),
      secao("premios-titulos"),
    ]);

    return {
      id,
      estrutura,
      producao, orientacoes, bancas, eventos, patentes, inovacao, educacao,
      citacoes, presence,
      xml: {
        formacao: xFormacao, atuacoes: xAtuacoes, enderecos: xEnderecos,
        idiomas: xIdiomas, areas: xAreas, premios: xPremios,
      },
    };
  }

  LD.api = {
    API,
    fetchCurriculo,
    fotoUrl: (id) => `${API}foto-perfil/${encodeURIComponent(id)}`,
    lattesUrl: (id) => `https://lattes.cnpq.br/${encodeURIComponent(id)}`,
    cvPageUrl: (id) => `https://busca-cv-lattes.cnpq.br/curriculo/${encodeURIComponent(id)}`,
  };
})();
