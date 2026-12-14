# Radar .15: confirmação de partidas com até três fontes

Base: Sport Science .14 (5fb4f32). Candidata de prévia; o app instalado fica na .12.

- Hull × Tottenham: os três registros confirmados (ESPN, BBC e 365Scores) viram um cartão. O quarto registro, Sportmonks sem relógio confirmado, fica separado.
- Espanyol × Celta: os dois registros originais (um com ESPN e BBC, outro com 365Scores) viram um cartão e preservam suas duas consultas originais. Não é atribuído um relógio de um registro integrado a um provedor específico.
- Identidade manual validada por registro, IDs nativos, mandante, visitante e kickoff; nos demais casos somente times, competição e kickoff idênticos. Fontes repetidas ou competições conflitantes rejeitam o agrupamento. Teto de três fontes e três registros. Nenhuma alteração no backend, no clássico ou na identidade instalada.
- Estatísticas seguem com fonte, minuto e carimbo por campo. Quando há divergência, não se usa média; os limites de consulta continuam válidos.

## Evidências

- 73 testes Node e build no Windows.
- Chrome local a 320, 390 e 768 px, com replays controlados das identidades e medições da checagem ao vivo de 14/12 (não novo teste ao vivo). Seis registros do feed resultaram em três cartões. Espanyol apresentou 20 × 11 finalizações, xG 1,73 × 1,14 e origens acessíveis; clássico preservou os seis registros.
- O replay isolou produção e ajustou os carimbos do teste à janela de validade, sem simular dados no app publicado. O Radar após meia-noite, a qualidade de previsões, o Android físico e a cobertura universal não fazem parte desta validação.

