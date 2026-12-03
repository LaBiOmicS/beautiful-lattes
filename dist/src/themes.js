/* Beautiful Lattes — catálogo de temas (usado pelo content script e pelo popup). */
(function () {
  "use strict";
  const LD = (globalThis.LD = globalThis.LD || {});

  LD.THEMES = [
    { id: "painel", nome: "Painel", desc: "Moderno, em cartões, focado em indicadores", swatch: ["#f3f4f7", "#4f46e5", "#15171c"] },
    { id: "painel-escuro", nome: "Painel escuro", desc: "O Painel em modo escuro", swatch: ["#0e1116", "#8b93ff", "#e7e9ec"] },
    { id: "moderno", nome: "Moderno", desc: "Coluna única, arejado, tipografia editorial", swatch: ["#ffffff", "#0f766e", "#0f172a"] },
    { id: "classico", nome: "Clássico", desc: "Serifado, inspirado em currículos LaTeX", swatch: ["#fbfaf6", "#7a1f2b", "#22201c"] },
    { id: "suico", nome: "Suíço", desc: "Sans-serif minimalista em grade tipográfica", swatch: ["#ffffff", "#e0362c", "#111111"] },
    { id: "periodico", nome: "Periódico", desc: "Barra lateral, estilo revista científica", swatch: ["#f6f8f9", "#0b6e75", "#1c2b33"] },
    { id: "noturno", nome: "Noturno", desc: "Modo escuro, confortável para leitura", swatch: ["#12161c", "#7cc4ff", "#e6e9ee"] },
    { id: "compacto", nome: "Compacto", desc: "Denso e econômico, ideal para impressão", swatch: ["#ffffff", "#2f4b7c", "#202020"] },
    { id: "lattes-antigo", nome: "Lattes antigo", desc: "No estilo da Plataforma Lattes de antes de 2024", swatch: ["#e1eaf2", "#326c99", "#333333"] },
  ];

  LD.CITE_STYLES = [
    { id: "abnt", nome: "ABNT" },
    { id: "apa", nome: "APA" },
    { id: "vancouver", nome: "Vancouver" },
  ];

  // themeMobile: tema usado em telas pequenas ("" = o mesmo do computador).
  // updateCheck: avisar quando houver versão nova (só na instalação manual; ver src/update.js).
  LD.DEFAULTS = { enabled: true, theme: "painel", themeMobile: "", cite: "abnt", lang: "pt", updateCheck: true };

  // Largura máxima (px) em que vale o layout móvel; deve casar com styles/mobile.css.
  LD.MOBILE_MAX = 640;
  LD.isMobile = () => globalThis.matchMedia?.(`(max-width: ${LD.MOBILE_MAX}px)`).matches || false;
  LD.effectiveTheme = (s) => (LD.isMobile() && s.themeMobile) || s.theme;
})();
