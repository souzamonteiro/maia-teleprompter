# Arquitetura
## Visão
```mermaid
flowchart LR
  C["Câmera + microfone"] -->|getUserMedia| S["MediaStream original"]
  S --> V["HTML video, muted, playsinline"]
  S --> R["MediaRecorder"]
  R --> B["Chunks / Blob local"]
  B --> E["Prévia do arquivo / download"]
  T["Editor de roteiros"] --> P["Teleprompter"]
  T <--> L["localStorage"]
  P --> O["Overlay DOM/CSS"]
  V --> Q["Prévia na tela"]
  O --> Q
  H["HID USB / Bluetooth"] --> D["Dispatcher"]
  U["Controles touch / teclado"] --> D
  D --> P
  D --> R
  D --> K["Configurações"]
  K <--> L
```
A sobreposição não chega ao gravador. O overlay não precisa de canvas, FFmpeg, WebGL nem composição de frames. Não capture tela nem DOM. A gravação utiliza o stream original; a única extensão planejada é áudio opcional tratado (RNNoise).

## Módulos
| Arquivo | Responsabilidade |
|---|---|
| app.js | Orquestração, estado UI, diálogos, wake lock, dispatcher, exportação |
| core.js | Funções puras, defaults, validação, mapeamento, negociação |
| teleprompter.js | Renderização textual, navegação por bloco e scroll monotônico por rAF |
| camera.js | MediaDevices, constraints, liberação de tracks |
| recorder.js | MediaRecorder, callbacks, chunks limitados preventivamente, pausa, Blob |
| remote-control.js | Capture keydown, aprendizado, persistência, debounce |
| storage.js | localStorage namespaced, configuração, roteiros |
| sw.js | App shell cache exclusivo, sem mídia do usuário |
| server.js | HTTP estático para dev (raiz ou prefixo), sem API |

## Fluxo de gravação
```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> CameraReady: autorizar câmera e mic
  CameraReady --> Countdown: gravar
  Countdown --> CameraReady: cancelar
  Countdown --> Recording: contagem completa
  Recording --> Paused: pausar vídeo
  Paused --> Recording: retomar vídeo
  Recording --> Finalizing: finalizar ou limite
  Paused --> Finalizing: finalizar
  Recording --> Finalizing: erro ou track ended
  Finalizing --> Review: Blob disponível
  Finalizing --> CameraReady: falha ou Blob vazio
  Review --> Countdown: próxima gravação
  CameraReady --> Idle: desligar
```
Os estados da rolagem (auto/manual, pausado/rodando) são independentes dos estados de mídia. Pausar vídeo não pausa roteiro automaticamente. Finalizar vídeo pausa roteiro. A contagem regressiva pode ser cancelada por outro acionamento. Alertar o usuário sobre troca de último arquivo não exportado.

## Contrato de ação
```mermaid
sequenceDiagram
  participant H as Apontador HID
  participant K as RemoteControl
  participant D as Dispatcher
  participant P as Teleprompter
  participant R as Recorder
  H->>K: keydown (code/key)
  K->>K: armado, ativo, foco, debounce, mapa
  K->>D: action ID
  alt next / previous / toggle-scroll
    D->>P: step / toggle
  else toggle-record
    D->>R: iniciar após contagem ou finalizar
  end
```
Mapa key code → action ID. Exemplos: PageDown → next; Period → toggle-record. Aprendizado modifica uma entrada por vez; conflito reassocia tecla ao novo comando. Teclas reservadas podem ser indisponíveis. Atalhos nunca são enviados pela rede.

## Persistência
- localStorage com prefixo maia.teleprompter.v1.: settings, keys, scripts, selected, remoteArmed.
- scripts: array de {id,title,text}; máximo de 500 mil caracteres por roteiro. Quota depende do navegador.
- Blob em memória: retenção de um último vídeo, chunks de ~1 segundo quando navegador respeita timeslice. Limite preventivo 256 MiB, tamanho final pode superar. Nenhuma recuperação garantida.
- Próxima evolução: IndexedDB recordingSessions e recordingChunks, sessionId/seq/mime/estado; exportar ordenado. Chunks de uma gravação não são necessariamente arquivos independentes. Enforce quota, limpeza explícita e teste após interrupção.

## Segurança e privacidade
Câmera/mic com ação explícita, origem segura, stream local. Sem API de upload, telemetria, CDN, eval ou HTML de roteiro. Escopo PWA relativo. Não confiar em device labels nem em texto; DOM textContent. Não gravar em segundo plano intencionalmente. O navegador/OS pode suspender captura e wake lock. Arquivo exportado é responsabilidade do usuário.
