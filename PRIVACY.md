# Política de Privacidade — Beautiful Lattes

*Última atualização: dezembro de 2026 (versão 0.6.0)*

## Resumo

O Beautiful Lattes funciona **inteiramente no seu navegador**. Não há servidor do projeto:
nenhum dado é coletado, vendido ou compartilhado pelos desenvolvedores.

## Que dados a extensão lê

* As páginas de currículo da nova Plataforma Lattes (`busca-cv-lattes.cnpq.br/curriculo/…`) que **você abre**.
* A API pública do currículo Lattes (`busca-cv-lattes-api.cnpq.br`, do próprio CNPq), a mesma que a
  página oficial usa, para montar o currículo redesenhado. Só vai o ID Lattes, que é público.
* Se a extensão Lattes Metrics estiver instalada, as etiquetas que ela publica na própria página
  (dados dos artigos, sem nenhuma comunicação externa).

## Onde os dados ficam

* Em `chrome.storage.sync`: as suas preferências (tema, tema no celular e estilo de referência).
  Se você usa a sincronização do Chrome, elas seguem a sua conta Google como qualquer outra configuração.
* Em `chrome.storage.local`: se o Lattinho está acordado.

Os currículos **não** são guardados: são lidos da API a cada visita e montados na memória da página.
Os arquivos do menu Exportar (PDF, LaTeX, BibTeX, RIS, CSL-JSON, CSV, JSON e XML) são gerados no
navegador e baixados direto para o seu computador.

## Comunicação com terceiros

Nenhuma. A extensão fala só com os sites do CNPq listados acima. As fontes tipográficas vêm do
Google Fonts, que a página original do Lattes já carrega; sem rede, entram as fontes do sistema.

## Permissões

* `storage`: guardar as preferências acima.
* Acesso a `busca-cv-lattes.cnpq.br` e `busca-cv-lattes-api.cnpq.br`, e a nenhum outro site.

## Contato

Dúvidas e pedidos: abra uma *issue* em https://github.com/LaBiOmicS/beautiful-lattes/issues

---

# Privacy Policy (English)

Beautiful Lattes runs **entirely in your browser**. There is no project server: the developers
collect, sell or share no data. It reads only the Lattes CV pages you open and CNPq's public CV API
(the same one the official page uses), keeps only your preferences (theme and citation style) in
`chrome.storage`, never stores CVs, generates every export file locally, and sends nothing to third
parties. Permissions: `storage`, plus access to `busca-cv-lattes.cnpq.br` and
`busca-cv-lattes-api.cnpq.br` only. Contact: https://github.com/LaBiOmicS/beautiful-lattes/issues
