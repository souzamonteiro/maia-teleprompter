# Plano de testes / release gate
## Executado na preparação
- Node 24: npm run check (sintaxe JS, ids estáticos, paths PWA) e npm test (11 testes). Teste de gravação usa FakeRecorder, não câmera real.
- Tentativa de smoke real automatizado via Chromium/Playwright: não executada, pois binário Chromium no ambiente ausente. Nenhum resultado de teste de layout, gravação real, PWA instalada ou HID físico pode ser inferido dessa tentativa.

## Matriz — preencher em cada release
| Plataforma | Navegador | Dispositivo físico | Situação inicial |
|---|---|---|---|
| macOS | Safari/Chrome | Mac mini + webcam, Logitech | pendente |
| Linux | Chrome/Firefox | desktop + webcam/USB | pendente |
| Windows | Edge/Chrome | desktop + apontador | pendente |
| Android | Chrome/PWA | smartphone frontal e traseira, Bluetooth/OTG | pendente |
| iOS | Safari/PWA | iPhone + acessório HID compatível | pendente |

## Checklist P0 manual, repetir em ambientes acima
- [ ] Abrir HTTPS (ou localhost desktop), negar permissões, receber erro claro, autorizar novamente.
- [ ] Selecionar câmera/mic, confirmar framing e áudio, testar troca antes de gravação; bloquear troca durante captura.
- [ ] Criar, importar, salvar, excluir, exportar roteiro; testar HTML literal malicioso (não executar); recarregar e verificar persistência.
- [ ] Proporções 320×568, 390×844, 844×390, 1280×800. Touch, teclado, safe area, texto perto da lente, sem clipping ou overflow horizontal.
- [ ] PageDown/PageUp avançam e voltam, sem scroll da página; ponto/R inicia e finaliza, debounce previne repetição; desarmar, mapear e remover; testar controle físico. Registrar code/key gerados e teclas reservadas. Campos/diálogos não podem disparar gravação.
- [ ] Modo auto/manual, pausa, reset, velocidade, opacidade, fonte, posição inclusive durante captura.
- [ ] Iniciar e cancelar countdown, testar 0/3/5/10; início de vídeo + scroll no tempo esperado.
- [ ] Gravar 10s com áudio, pausar texto mantendo vídeo; pausar vídeo mantendo texto; retomar, finalizar duas vezes, exportar.
- [ ] Reabrir arquivo em player externo: áudio/vídeo, duração, sincronismo, extensão, orientação, SEM texto e SEM botões.
- [ ] Revisar gravação de 15 e 30 min, uso de memória/quota; interrupção track, cabo, bloqueio de tela, troca de app, chamada; sem perda silenciosa. Validar recuperação após reload quando implementada.
- [ ] Último vídeo: download, compartilhamento quando suportado, aviso de substituição, descarte, fechar/reabrir com arquivo salvo.
- [ ] PWA instalar (quando suportada), abrir offline, recarregar roteiro, verificar captura local, testar atualização.
- [ ] Nginx subpath /teleprompter/, headers e isolamento do cache, HTTPS com certificado válido no smartphone.
- [ ] Confirmar em DevTools Network que nenhuma mídia/texto é enviado para servidor.
- [ ] Acessibilidade: foco visível, contraste, rótulos, controles por toque, legibilidade a distância.

## Smoke automatizado sugerido
scripts/browser-smoke.cjs aceita Playwright e Chrome/Chromium instalados na máquina de desenvolvimento. Não é dependência de runtime. Simula câmera/mic e eventos de teclado, verifica reprodução do Blob e shell offline. Não substitui testes físicos. Execute com server rodando e BROWSER_EXECUTABLE opcional; use ambiente isolado. Distinguir erro de permissão, hardware, browser ou app.

## Registro
Data, SHA, plataforma/SO, navegador/versão, modelo de apontador, formato real, resolução real, duração/tamanho, resultados e limitações. Anexar evidências sem gravar dados pessoais. Gate: sem regressões P0 e piloto real de Roberto aprovado.
