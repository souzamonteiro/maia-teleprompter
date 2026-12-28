# Integração dos projetos existentes
## Situação desta entrega
Repositórios indicados pelo autor:
- https://github.com/souzamonteiro/teleprompterwebapp — documentação pública consultada; README descreve scripts em localStorage, TXT/MD, rolagem configurável, atalhos, responsividade, licença Apache-2.0 e folha Maia Reel em www/maia-reel.css. A árvore mostra www, LICENSE, README, server.js, certificados e outros arquivos. Não copie arquivos PEM.
- https://github.com/souzamonteiro/camerarecorderwebapp — tentativa de acesso direto falhou. A descrição prévia da conversa cita câmera/mic, WebM, RNNoise, PWA e tema Maia Reel; verificar no código antes de tratar como fato técnico.

O git ls-remote de ambos retornou erro de cadeia TLS no ambiente de geração; a leitura web das pastas também falhou. Nenhum código/asset dos repositórios foi copiado. A implementação atual é nova e autônoma, baseada nos requisitos, não um merge auditado. Não foram obtidos SHAs.

## Procedimento de auditoria (máquina com acesso GitHub)
Na raiz do projeto:
```sh
mkdir -p upstream
git clone https://github.com/souzamonteiro/teleprompterwebapp.git upstream/teleprompterwebapp
git clone https://github.com/souzamonteiro/camerarecorderwebapp.git upstream/camerarecorderwebapp
git -C upstream/teleprompterwebapp rev-parse HEAD
git -C upstream/camerarecorderwebapp rev-parse HEAD
git -C upstream/teleprompterwebapp ls-files
git -C upstream/camerarecorderwebapp ls-files
```
Não contorne certificado inválido. Use CLI normal ou rede confiável. upstream/ está ignorado pelo Git.
1. Anote SHA, branch, licença do repo e de cada dependência de áudio/WASM; examine NOTICE e headers. Não copie certificados/chaves, .DS_Store, node_modules, vídeos, secrets.
2. Compare APIs; selecionar pequenos módulos confiáveis em vez de copiar DOM acoplado. Usar diff e preservar notices/atribuição. Registrar origem e alterações em NOTICE.md e neste documento.
3. Testar regressões com e sem o código importado. Retenha código novo se upstream for menos robusto.
4. Tema: procurar www/maia-reel.css, comparar com canonical no maia-edge-apps-deployment (themes/maia-reel.css). Integrar após layout e verificar contrastes, sem referência CDN.
5. RNNoise: inspecionar build/licença, assets WASM, AudioWorklet, sample rates e estratégia de fallback. Separar em www/js/audio.js; pipeline opcional alimenta MediaStream com faixa de áudio tratada + faixa de vídeo original. Preview deve continuar mudo. Encerrar AudioContext/worklet/tracks após uso. Não ativar COOP/COEP indiscriminadamente; confirmar exigências da biblioteca.
6. Registrar matriz: arquivo/commit/licença/módulo receptor/testes, por exemplo:

| Recurso | Destino atual | Decisão após auditoria |
|---|---|---|
| Biblioteca de scripts | storage.js, app.js | migrar dados ou reaproveitar lógica se melhor |
| Scroll engine | teleprompter.js | comparar dt/pausa/touch; manter comportamento testado |
| Tema | css/app.css | integrar CSS Maia Reel canônico |
| Captura | camera.js | revisar constraints/enumeração |
| Gravador | recorder.js | comparar MIME, suporte mobile e retenção |
| RNNoise | ainda ausente | integrar opcional com fallback |
| PWA | sw.js, manifest | não copiar cache global; manter escopo próprio |

## Proveniência
- Código, layout e ícones desta versão: implementação independente para Maia Platform.
- LICENSE Apache-2.0: modelo padrão; preservar notices de terceiros quando importar.
- Revisão de origem realizada apenas para README do teleprompter; auditoria de código pendente.
