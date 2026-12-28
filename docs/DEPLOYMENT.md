# Implantação
## Local
Node.js 24: npm start, http://localhost:8080. Não precisa npm install. Câmera exige HTTPS ou localhost. O endereço HTTP do computador acessado por smartphone não é localhost do telefone.

Teste com prefixo:
```sh
BASE_PATH=/teleprompter/ PORT=8080 npm start
```
Abra http://localhost:8080/teleprompter/.

## Produção estática (preferido)
Sugestão coerente com apps.maiaplatform.org:
- Artefato público: conteúdo de www/ em /srv/maia/apps/teleprompter/
- URL: https://apps.maiaplatform.org/teleprompter/
- Nginx existente atende TLS (ou Edge encaminha a própria rota). Não modificar outros apps.
- Ajuste deploy/teleprompter.nginx.conf dentro do server block existente. Verifique se root vigente já corresponde a /srv/maia/apps. Aplique a configuração apenas após revisar permissões e includes.
- Use rsync -av www/ /srv/maia/apps/teleprompter/ (primeiro com --dry-run, sem --delete por padrão).
- sudo nginx -t && sudo systemctl reload nginx
- Verificar MIME de js, manifest.webmanifest, service worker, HTTPS, CSP, Permissions-Policy, instalação e offline.

O Nginx de produção precisa mapear .webmanifest para application/manifest+json; adicionar ao mime.types ou configurar localmente preservando os tipos dos demais arquivos. Não aplique COOP/COEP por padrão: pode impactar integração e não é necessário para overlay.

## Alternativa com Node + systemd
deploy/maia-teleprompter.service referencia /opt/maia-teleprompter e 127.0.0.1:8087, BASE_PATH=/teleprompter/. Criar usuário/grupo de serviço sem login, copiar repo somente leitura, ajustar caminho de Node, instalar unidade e iniciar. Configurar no Nginx: location /teleprompter/ { proxy_pass http://127.0.0.1:8087; } (sem barra final para preservar prefixo), TLS no proxy. Não use ao mesmo tempo alias e proxy.
Preservar diretório e headers; validar antes de produção.

## Maia Edge
Dar preferência ao Nginx estático: sincronizar www/ para a rota do serviço existente, expor apenas /teleprompter/ em HTTPS, preservar Host/origin e não encaminhar câmera/microfone pela rede. Não alterar rotas ou credenciais do Edge sem acesso e autorização. Se uso on-prem, o browser ainda precisa confiar no certificado TLS. A câmera/mic é sempre local no dispositivo.

## Atualizações PWA
Bump CACHE e version do package quando alterar assets. Service worker instala conjunto de assets, browser ativa quando abas antigas fecham; não forçar skipWaiting durante gravação. Testar primeira instalação, reload online/offline, atualização e isolamento de apps vizinhos. Não limpar storage do usuário como parte automática de atualização. Em caso de rollback, restaurar arquivos versionados e reiniciar cache com novo nome; pedir para fechar e reabrir, não atualizar durante tomada.
