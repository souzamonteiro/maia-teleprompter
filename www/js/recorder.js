import { mimeCandidates } from './core.js';
export const MAX_BYTES=256*1024*1024; // bounded memory for first release
export class Recorder {
  constructor({onState,onLimit,onError}={}){Object.assign(this,{onState,onLimit,onError});this.recorder=null;this.chunks=[];this.bytes=0;this.started=0;this.pausedAt=0;this.pausedMs=0;this.limitReached=false;}
  get state(){return this.recorder?.state || 'inactive';}
  get duration(){return this.started?Math.max(0,(this.pausedAt||performance.now())-this.started-this.pausedMs):0;}
  start(stream){
    if(this.state!=='inactive')throw new Error('Já existe uma gravação.');
    if(!globalThis.MediaRecorder)throw new Error('MediaRecorder indisponível neste navegador.');
    if(!stream?.getVideoTracks().some(t=>t.readyState==='live')||!stream?.getAudioTracks().some(t=>t.readyState==='live'))throw new Error('Câmera e microfone devem estar ativos.');
    let rec;
    for(const mimeType of [...mimeCandidates().filter(type=>MediaRecorder.isTypeSupported?.(type)), '']){
      try{rec=new MediaRecorder(stream,mimeType?{mimeType}:undefined);break;}catch{/* try next */}
    }
    if(!rec)throw new Error('Nenhum formato de gravação disponível.');
    this.recorder=rec;this.chunks=[];this.bytes=0;this.pausedMs=0;this.pausedAt=0;this.limitReached=false;this.started=performance.now();
    this.result=new Promise(resolve=>{
      rec.ondataavailable=e=>{
        if(e.data.size){this.chunks.push(e.data);this.bytes+=e.data.size;}
        if(this.bytes>=MAX_BYTES&&!this.limitReached&&rec.state!=='inactive'){
          this.limitReached=true;this.onLimit?.();
        }
      };
      rec.onstop=()=>{
        const type=rec.mimeType||this.chunks[0]?.type||'application/octet-stream';
        const blob=new Blob(this.chunks,{type});this.chunks=[];
        this.started=0;this.pausedAt=0;this.onState?.('inactive');resolve(blob);
      };
    });
    rec.onerror=e=>{this.onError?.(e.error||new Error('Erro no gravador'));if(rec.state!=='inactive')this.stop().catch(()=>{});};
    try{rec.start(1000);}catch(e){this.recorder=null;this.started=0;throw e;}
    this.onState?.('recording');
    return this.result;
  }
  pause(){if(this.state==='recording'){this.recorder.pause();this.pausedAt=performance.now();this.onState?.('paused');}}
  resume(){if(this.state==='paused'){this.recorder.resume();this.pausedMs+=performance.now()-this.pausedAt;this.pausedAt=0;this.onState?.('recording');}}
  async stop(){if(this.state!=='inactive')this.recorder.stop();return this.result;}
}
