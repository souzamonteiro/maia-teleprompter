# Roadmap — 14 dias
Objetivo: versão utilizável para gravações reais dentro de duas semanas. Data de referência: 28/12/2026; janela sugerida até 11/01/2027, ajustável. Não assumir disponibilidade diária de feriados.

| Dias | Prioridade | Entrega verificável |
|---|---|---|
| 1–2 | P0 | Auditar projetos de origem, rodar baseline, câmera/mic e apontador; anotar SHAs/licenças |
| 3–4 | P0 | Corrigir navegação por blocos, rolagem, aprendizado, foco; concluir UI com tema Maia Reel |
| 5–6 | P0 | Gravação real no desktop/Android; iPhone se disponível; validar MP4/WebM, pausa, exportação, preview limpo |
| 7–8 | P0 | Persistência de chunks e recuperação, teste quota/pressão de memória; fallback seguro; wake lock |
| 9–10 | P0 | PWA offline, instalação mobile, HTTPS /teleprompter/, Nginx/Edge; testes de regressão |
| 11–12 | P1 | RNNoise opcional se estável; importação Markdown segura, ajuste de ergonomia |
| 13–14 | P0 | Gravações piloto reais de 15–30 min; aceite de Roberto e release v0.2.0 |

## Gate P0
Não adie por RNNoise, Markdown rico ou UI cosmética. Se armazenamento longo não for homologado, reduzir duração de vídeo recomendada, avisar no app e fazer gravações curtas com exportação entre tomadas. Priorizar exportação confiável e apagar o vídeo somente por decisão explícita do usuário.

## Fora do escopo deste prazo
Sincronização pela voz, geração de roteiro com Maia Chat, nuvem, colaboração, transcrição, compositor de legendas, integração com editor e efeitos de vídeo, aplicação nativa, telemetria.
