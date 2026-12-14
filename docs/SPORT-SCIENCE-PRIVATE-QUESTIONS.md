# MatchIntel — perguntas privadas, v.8

Na Visão geral da Central ao vivo, escolha um assunto ou digite uma pergunta curta em PT-BR. Seis assuntos: o que observar, escanteios, pressão recente, gols, cobertura e placar. Uma resposta só retoma observações já recebidas, com suas fontes e horários; quando a pergunta é ambígua, não espera dados novos nem inventa. “O que observar” orienta a leitura do jogo, não sugere aposta. A camada não ativa previsões.

O texto digitado fica no campo por esta visita, sem nome de formulário, query string, log ou gravação. Após analisar, o texto é apagado e apenas o assunto permitido fica em memória até fechar a partida; a resposta usa o snapshot atual. Não há requisição adicional, download de pesos nem API de IA. O feed anterior permanece on-line. Um snapshot já aberto pode ser analisado sem rede enquanto for válido; não se promete acompanhamento offline.

## Comparação de alternativas (laboratório, dados sintéticos)

- Qwen 2.5 0.5B Instruct Q4_K_M (Apache-2.0, llama.cpp): 9/32 acertos no corpus inicial; aceitou incorretamente os 7 casos fora de escopo.
- [Multilingual E5 Small](https://huggingface.co/intfloat/multilingual-e5-small) (MIT, [ONNX Runtime](https://github.com/microsoft/onnxruntime) em CPU com ONNX INT8): 16/32, 1/7 falsos aceites; no conjunto novo de 28 consultas, 13/28 e 3/8 falsos aceites. Regras de referência (não esta versão da interface): 21/32 e 0/7 no primeiro, 7/28 e 4/8 no segundo. Incluídos diferentes tipos de erro; não são estimativas de qualidade de produção. O pacote testado de pesos e tokenizer ocupou 135.429.554 bytes, sem o runtime. Não habilitado no produto.
- [MiniSearch](https://github.com/lucaong/minisearch) serve para recuperar conteúdo local de um catálogo, não para decidir fatos nem inferir probabilidades. Avaliar quando houver corpus maior de leituras; seis assuntos não justificam uma dependência apenas por ranking.
- [LightGBM](https://github.com/lightgbm-org/LightGBM) segue para avaliação separada da camada de linguagem: comparar em modo sombra, por janela e desfecho, com dados cronológicos autorizados, cobertura e calibração. Não publica números antes da validação.

Testes unitários para roteamento, fonte, zero e ausência, janela de validade, 0 a 0 no intervalo e ausência de formulário/requisições. Teste em Chromium 360/390/1440 com dados controlados: desligou a rede depois de carregar a partida, respondeu consultas, rejeitou ambiguidade, verificou zero requisições durante o uso, e retomou a atualização do feed sem perder a edição em andamento.
