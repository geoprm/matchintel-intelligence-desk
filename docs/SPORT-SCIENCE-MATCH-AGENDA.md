# Sport Science 9 · A partida em primeiro lugar

A Home mantém seções separadas para jogos ao vivo e agenda. Cada jogo tem ação de análise. Pré-jogo abre em um toque na mesma Central, mostrando confronto, competição quando informada, horário da Bahia e a consulta real do feed. O diagnóstico técnico sai da abertura da Home; permanece nos modos operacionais, e a metodologia continua acessível num painel recolhível. Legado, controles, identidade e origem do PWA ficam preservados.

Se o horário previsto passar e a fonte ainda declarar pré-jogo, mostramos “Início não confirmado” (até 90 minutos na Agenda). Não usamos o relógio do aparelho ou nomes semelhantes para promover a partida: a passagem ao vivo exige o mesmo ID canônico. Antes disso, nenhum POST de estatísticas é disparado pela nova função. Durante o jogo, a Central reaproveita estatísticas por campo, DNA, gráficos e perguntas locais; nunca ativa todos os motores em paralelo nem afirma cobertura que não existe.

## Fontes e previsão

- As escalações ainda não são consultadas por esta versão. O [endpoint documentado de API-Football](https://www.api-football.com/documentation_v3) exige ID daquela fonte e cobertura específica; acesso técnico não concede [direito de redistribuição](https://www.api-football.com/terms). Quando houver fonte e direito confirmados, distinguir escalação provável de oficial, com horário. Não usar nome aproximado do time para vincular o elenco.
- Sofascore não anuncia [API pública de dados esportivos](https://sofascore.helpscoutdocs.com/article/129-sports-data-api-availability). O [widget oficial 365Scores](https://sports-widgets.365scores.com/) é uma integração distinta, não licença para uma nova coleta. Nenhuma fonte, cobrança ou chamada de previsão foi ativada.
- Laboratório interno do cenário menos de 2,5 gols: **PoissonRegressor** do scikit-learn, com mando e força penalizada de ataque/defesa por time, comparado à frequência histórica. Hudl StatsBomb Open Data, Premier League 2015/16, série cronológica de 230 treino / 73 calibração / 77 teste (commit do dado 4b73468fc5b0f1950f9f66fada70ad3a4f9327cb; uso de pesquisa apenas). Brier frequência 0,24816; Poisson 0,25040; Poisson calibrado 0,24859 (menor é melhor). Zero jogos cruzaram 80% em qualquer versão avaliada. Sem evidência para habilitar probabilidades e sem dados, pesos ou percentuais do laboratório no produto.

## Validação

53 testes automáticos; build. Chromium 360/390/1440: UI real com respostas simuladas para o teste, clique pré-jogo sem consulta adicional; hora da Bahia; nenhuma escalação/probabilidade inventada; não promove time de mesmo nome em outro jogo; promove quando volta o ID vinculado; consulta a partida correta; mantém perguntas privadas.
