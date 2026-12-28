# AGENTS.md — Maia Teleprompter
## Missão
Entregar em até 14 dias uma ferramenta estável para Roberto gravar vídeos da Maia Platform, usando desktop ou smartphone e um apontador sem fio. Priorizar gravação confiável e olhar próximo à lente. Este repositório é uma base funcional revisável, não faça uma reescrita apenas para mudar de stack.

## Início de cada sessão
1. Leia README.md, docs/ARCHITECTURE.md, docs/UPSTREAM.md, docs/ROADMAP.md, docs/TEST_PLAN.md, docs/ADR.md e os arquivos que vai alterar.
2. Execute npm run check e npm test (Node 24), registre baseline e estado do git.
3. Confirme a tarefa, implemente de forma incremental e adicione testes; ao final, execute novamente os comandos, descreva o que foi realmente testado e o que não foi.
4. Preserve mudanças locais do usuário e não faça push ou deploy sem solicitação.
5. Não inclua credenciais, certificados privados, gravações ou dados do usuário. Nunca desative segurança TLS para baixar dependências.

## Antigravity — primeira fase
- P0: clone os dois projetos de origem em diretório separado, identifique SHA, inventarie módulos e licenças. Ver docs/UPSTREAM.md. Compare o tema e as bibliotecas em vez de copiar todo o código. Não copie chaves PEM ou binários sem licença.
- P0: execute a base em navegador real, testar gravação com áudio, orientar câmera de frente/traseira, exportar, reabrir o arquivo e conferir ausência de overlay no vídeo.
- P0: testar apontador Logitech disponível (registrar event.code/event.key, sistema/navegador, ações). Implementar correções de foco e atalhos sem capturar editores; não exibir códigos em logs remotos.
- P0: revisar tensão de layout em 320-430px, orientação retrato/paisagem, safe area, tela cheia/iOS standalone. Configurações devem permanecer acessíveis.
- P0: persistência de gravação: investigar chunks IndexedDB e resultados após reload/crash; testar sob limite de quota e falta de memória. Não prometer recuperação sem validação de contêiner (MP4/WebM incompleto pode não tocar).
- P1: integrar tema Maia Reel canônico e pipeline RNNoise do recorder existente após verificação de licenças, mantendo fallback nativo e áudio sincronizado.
- P1: adicionar smoke tests de browser com Playwright e fake device. Instalação opcional de ferramenta apenas para desenvolvimento; não aumentar dependências da aplicação.
- P1: evoluir importação Markdown com renderização segura, se tempo permitir.
- Produzir PR/commits pequenos, incluir evidência de dispositivos usados, atualizar checklist e registrar as limitações.

## Codex — segunda fase
- Auditar diffs e estados de MediaRecorder, races (start/stop/cancel/ended), descarte de tracks, wake locks, object URLs, event listeners, mensagens/erros, downloads e quota.
- Conduzir teste ponta-a-ponta com arquivo gravado e verificação de imagem limpa (não apenas mock), teste de gravações 15-30 min, baixa memória, bloqueio de tela, chamadas do sistema e suspensões.
- Auditar teclado HID em modo desktop, mobile, fullscreen e PWA instalada, focus management, PageUp/PageDown e remapeamento.
- Revisar CSP, escopo/cache do service worker, HTTPS e configuração Nginx/Edge. Não introduzir permissões excessivas.
- Confirmar release gate em docs/TEST_PLAN.md. Reportar qualquer item não validado. Não chamar de produção antes dos testes reais.

## Contratos que não podem ser quebrados
- O vídeo de câmera é HTMLVideoElement; a prévia usa uma camada HTML/CSS separada. MediaRecorder recebe apenas MediaStream de câmera e microfone (ou áudio processado opcional); **nunca** capturar o DOM, tela, canvas de preview ou texto no vídeo.
- Preview mirror altera CSS apenas; mídia gravada mantém orientação/sem espelho conforme stream original.
- Sem servidor de processamento: nenhuma mídia, roteiro ou mapeamento de teclas sai do dispositivo.
- Ações centralizadas em dispatch e mapa configurável em core.js + remote-control.js. Use teclado HID nativo, não exija APIs USB/Bluetooth.
- Atalhos só no modo de apresentação e com opção armada; bloquear em diálogo/edição. Ignorar repetição e atalhos modificados. Evitar interromper gravação por eventos duplicados.
- Estados: idle/camera permission/loading/countdown/recording/paused/finalizing/review. Não trocar dispositivos com gravação ativa. Cancelar countdown sem criar vídeo. Pausa de leitura independente.
- Manter compatibilidade com subpath /teleprompter/; todas URLs de assets relativas; não precachear arquivos do usuário.
- MediaRecorder negocia formato e extensão; sem forçar MP4 se indisponível. Captura de vídeo sem mic deve ser opção explícita, caso surja, não fallback silencioso.
- Script importado é texto, nunca innerHTML. Se implementar Markdown, sanitize estritamente.
- Preferir JS puro ES modules, sem bundler, build ou frameworks. Node 24 opcional para servir e testes.
- Mudança de storage exige versionamento/migração; mudança de asset offline exige bump CACHE em sw.js.
- Nunca habilitar service worker para servir páginas de outros apps da Maia Platform.
- UI: controles touch >=44px onde possível, foco visível, sem impedir zoom geral; contraste e legibilidade para usuários com baixa visão.

## Definition of done por tarefa
- npm run check + npm test passam; adicionar teste para regressões.
- Documentar comandos e casos de teste, distinguir simulados dos físicos.
- Validar pelo menos 390×844, 844×390, 1280×800, e ausência de clipping.
- Não deixar controles mortos, não engolir erros críticos; mensagens em português.
- Arquivos de mídia nunca enviados ao servidor. Revisar licenças/NOTICE antes de copiar de upstream.
- Atualizar documentação e status de roadmap.
