# Architecture Decision Records

## ADR-001 — Overlay CSS e MediaRecorder original — aceito
Contexto: texto sobre a prévia durante gravação, mas não no arquivo final.
Decisão: usar HTML video + overlay CSS; MediaRecorder recebe stream de captura, sem Canvas.
Consequência: menor CPU e consumo de bateria; não produz legendas ou vídeo composto. Testar arquivo visualmente.

## ADR-002 — HID com aprendizagem — aceito
Contexto: apontadores emulam teclados.
Decisão: eventos de teclado, mapa local e dispatcher único. Sem WebUSB/WebBluetooth.
Consequência: amplo suporte, não universal; teclas reservadas, botão laser e foco podem impedir entrega. Validar controles reais.

## ADR-003 — Sem dependências de runtime — aceito
HTML/CSS/ES modules, Node HTTP opcional, Nginx estático em produção. Não há build ou API. Mantém o fluxo Maia Platform e facilita PWA.

## ADR-004 — MIME negociado — aceito
Tentar MP4 e WebM com isTypeSupported, constructor fallback, MIME real para extensão. MP4 é desejável, não garantido. Sem transcodificação.

## ADR-005 — Memória limitada no MVP — provisório
Retenção local de um vídeo em memória. Parada preventiva em 256 MiB, alerta de saída, baixar antes de fechar. Não é garantia de preservação. IndexedDB e recuperação testada são prioridade antes de produção.

## ADR-006 — Áudio nativo com RNNoise futuro — provisório
Noise suppression/echo cancellation/AGC solicitados às APIs do navegador, sem dependência WASM. Integrar RNNoise existente somente após revisão de licença e testes de qualidade/performance/latência.

## ADR-007 — Tema e origem — provisório
A base independente utiliza tema escuro Maia-inspirado, não reprodução do CSS Maia Reel canônico. Incorporar versão oficial e registrar procedência. Nenhum arquivo upstream auditado/reutilizado nesta entrega.

## ADR-008 — Autonomia e privacidade — aceito
Scripts/settings/teclas locais; nenhum upload ou backend. PWA cacheia somente shell, não dados pessoais. Hospedar sob HTTPS em subpath próprio.
