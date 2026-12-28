# Maia Teleprompter

**Read. Record. Create.**

Teleprompter com câmera, microfone e gravação local. Um integrante da família Maia Reel / Maia Platform, pensado para cursos, demonstrações de produtos e gravações em desktop ou smartphone.

> v0.1.0 — base executável para desenvolvimento, não uma versão homologada para produção.

## Início rápido

Requer Node.js 24; não há dependências npm nem build.

```sh
npm start
```

Abra **http://localhost:8080** no navegador. Para testar em smartphone utilize HTTPS com certificado confiável (um endereço HTTP da rede local geralmente não permite câmera e microfone).

1. Abra **Roteiros**, crie ou importe TXT/MD, salve.
2. Ative câmera e microfone e confira a própria imagem.
3. Em **Ajustes**, escolha fonte, área do texto, transparência, câmera, microfone e modo de leitura.
4. Conecte um apontador e configure seus botões em **Controle remoto**.
5. Clique **Gravar**. A contagem regressiva precede a captura; a rolagem começa junto se configurada.
6. Finalize e abra **Último vídeo** para conferir e baixar. O arquivo não contém a interface ou o roteiro.

## Controle físico e teclado

Apontadores Logitech ou de outras marcas que emulem teclado (HID) podem ser usados sem WebUSB, WebBluetooth ou driver adicional na aplicação. O sistema operacional deve reconhecer o dispositivo. Em Android, um receptor USB pode exigir OTG. Em iOS/iPadOS, suporte varia conforme aparelho, acessório e sistema.

| Tecla padrão | Ação |
|---|---|
| PageDown | Avançar um bloco |
| PageUp | Voltar um bloco |
| Espaço | Iniciar/pausar a rolagem automática |
| Ponto ou R | Iniciar, cancelar contagem ou finalizar gravação |
| P | Pausar/retomar gravação independentemente do texto |
| ↑ / ↓ | Alterar velocidade |
| Home | Início do roteiro |

Vá a Controle remoto, escolha uma ação e clique em Aprender botão. Pressione o botão físico. O mapa é persistido no navegador. Escape cancela aprendizado. O botão de laser pode não emitir uma tecla. F5/Escape/outros comandos reservados podem ser interceptados pelo navegador/SO; F5 só deve ser mapeado após teste. Atalhos atuam somente na tela principal quando ativados; não capturam edição, campos ou diálogos. Toque/clique na área de apresentação se o foco estiver em um controle. O botão de gravação é sensível: desative o controle remoto ou remapeie ponto/R se necessário.

## Funcionalidades da base

- HTML/CSS/JS modular, sem frameworks, servidor estático Node opcional.
- Layout adaptável desktop e mobile, retrato e paisagem; prévia espelhável separada da mídia gravada.
- Biblioteca local de roteiros, importação textual TXT/MD, exportação TXT; blocos separados por linha em branco.
- Rolagem por requestAnimationFrame, modo manual, ajuste de tamanho/posição/opacidade/velocidade/fonte/entrelinhas.
- Seleção de dispositivos, preferência frontal/traseira, 480/720/1080p solicitados (não garantidos).
- MediaRecorder com negociação de MP4/WebM e gravação/pause independentes.
- Wake Lock quando disponível, PWA com shell offline e exportação local.
- Aprendizado de teclas e debounce para apontadores.
- CI e testes unitários/servidor.

## Limites conhecidos e trabalho prioritário

- A interface precisa ser homologada em Chrome/Edge, Firefox, Safari e Android/iOS reais; não foi testada com câmera/apontador físicos.
- Vídeos ficam em memória; limite preventivo de 256 MiB (por chunks, não um limite rígido de heap). Não sobreviverão ao fechamento/recarga e gravações longas podem ser interrompidas pelo SO. A próxima etapa é persistir os blocos no IndexedDB, prever pressão de memória e recuperação real quando suportada pelo contêiner.
- O áudio usa noiseSuppression, echoCancellation e autoGainControl solicitados ao navegador. RNNoise ainda não foi integrado.
- Importação Markdown como texto simples, não renderiza formatação.
- Tema original Maia Reel não foi copiado: esta interface adota uma identidade escura provisória com acento verde. Ícones provisórios próprios.
- MP4/WebM depende do suporte de gravação do navegador; se o MIME for desconhecido, exporta .bin para não mentir sobre o tipo. Não existe transcodificação nesta versão.
- Tela cheia, instalação PWA, compartilhamento e wake lock dependem do navegador. Em segundo plano, o SO pode suspender a gravação.
- Não há backend, conta, telemetria ou envio de mídia. Roteiros e preferências ficam em localStorage.

## Desenvolvimento

```sh
npm run check
npm test
```

Configuração opcional: HOST (padrão 127.0.0.1), PORT (8080), BASE_PATH (/, deve começar e terminar com /).

- [AGENTS.md](AGENTS.md) — instruções para Antigravity e Codex
- [Arquitetura](docs/ARCHITECTURE.md)
- [Integração dos projetos de origem](docs/UPSTREAM.md)
- [Requisitos e roadmap de 14 dias](docs/ROADMAP.md)
- [Plano de testes e homologação](docs/TEST_PLAN.md)
- [Implantação](docs/DEPLOYMENT.md)
- [Decisões](docs/ADR.md)

## Git

Descompacte o ZIP em uma pasta nova. A partir da pasta maia-teleprompter:

```sh
git init -b main
git add .
git commit -m "feat: bootstrap Maia Teleprompter v0.1.0"
gh repo create souzamonteiro/maia-teleprompter --private --source=. --remote=origin --push
```

Escolha --public se quiser abrir o desenvolvimento desde o início. Caso o repositório já exista, inspecione-o e use o remote correspondente; não sobrescreva histórico. O ZIP não inclui credenciais nem .git.

Licenciamento proposto: Apache-2.0, alinhado aos projetos de origem. Consulte LICENSE e NOTICE.md antes do release.
