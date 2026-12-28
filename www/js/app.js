import { ACTIONS, normalizeSettings, clamp, durationLabel, extensionFor } from './core.js';
import { read, write, loadSettings, loadKeys, loadScripts, newScript } from './storage.js';
import { Teleprompter } from './teleprompter.js';
import { openCamera, stopStream, listDevices } from './camera.js';
import { Recorder } from './recorder.js';
import { RemoteControl } from './remote-control.js';

const $=id=>document.getElementById(id);
let settings=loadSettings(),scripts=loadScripts(),selected=read('selected','welcome');
let activeScript=selected;
let stream=null,cameraBusy=false,counting=false,finalizing=false,sequence=0,wakeLock=null,lastBlob=null,lastUrl=null,downloaded=false,recordingPromise=null;
let armed=read('remoteArmed',true)!==false;
const stage=$('stage'),video=$('camera');
const status=(message,error=false)=>{$('status').textContent=message;$('status').classList.toggle('error',error);};
const focusStage=()=>stage.focus({preventScroll:true});
const busy=()=>counting||finalizing||recorder.state!=='inactive';
const persist=(key,value)=>{if(!write(key,value))status('Armazenamento local indisponível; exporte seu roteiro para evitar perdas.',true);};
const prompt=new Teleprompter($('prompt-scroll'),$('prompt-text'),({playing,progress})=>{
  $('play').textContent=playing?'Ⅱ Texto':'▶ Texto';
  $('progress-fill').style.width=progress+'%';
  $('progress-label').textContent=progress+'%';
  $('progress').setAttribute('aria-valuenow',progress);
});
const recorder=new Recorder({onState:updateUI,onLimit:()=>{status('Limite de memória atingido. Finalizando vídeo para exportação.');void finishRecording();},onError:error=>{status('Falha na gravação: '+error.message,true);if(recorder.state!=='inactive')void finishRecording();}});
function updateUI(){
  const current=recorder.state,active=current!=='inactive';
  $('record-status').dataset.state=current;
  $('record-label').textContent=counting?'Preparando':finalizing?'Salvando':current==='recording'?'Gravando':current==='paused'?'Pausado':'Pronto';
  $('record').dataset.active=String(active||counting);
  $('record-button-label').textContent=counting?'Cancelar':active?'Finalizar':finalizing?'Aguarde':'Gravar';
  $('record').setAttribute('aria-label',counting?'Cancelar contagem':active?'Finalizar gravação':'Iniciar gravação');
  $('record').disabled=finalizing||cameraBusy;
  $('pause-record').disabled=!active||finalizing;
  $('pause-record').textContent=current==='paused'?'▶ Vídeo':'Ⅱ Vídeo';
  $('scripts-button').disabled=busy();
  $('review-button').disabled=!lastBlob||busy();
  $('enable-camera').disabled=cameraBusy||busy();
  document.querySelectorAll('[data-capture]').forEach(el=>el.disabled=busy()||cameraBusy);
}
function displaySettings(){
  const el=$('prompt');
  for(const [prop,val] of Object.entries({'--prompt-width':settings.width+'%','--prompt-height':settings.height+'%','--prompt-bg':settings.opacity/100,'--prompt-font':settings.font+'px','--prompt-line':settings.lineHeight}))el.style.setProperty(prop,val);
  el.dataset.position=settings.position;
  $('prompt-text').style.fontFamily=settings.fontFamily;
  $('prompt-text').classList.toggle('mirror',settings.textMirror);
  video.classList.toggle('mirror',settings.mirror);
  prompt.speed=settings.speed;
  $('quick-speed').value=settings.speed;$('speed-label').textContent=settings.speed+' px/s';
  document.querySelectorAll('[data-setting]').forEach(el=>{
    const val=settings[el.dataset.setting];
    if(el.type==='checkbox')el.checked=val;else el.value=String(val);
  });
  document.querySelectorAll('[data-value]').forEach(el=>{const key=el.dataset.value;el.textContent=settings[key]+(key==='font'?' px':key==='lineHeight'?'':'%');});
  $('play').disabled=settings.mode==='manual';
  if(settings.mode==='manual')prompt.pause();
}
function changeSetting(key,val){
  settings=normalizeSettings({...settings,[key]:val});
  if(key==='facing')settings.cameraId='';
  displaySettings();persist('settings',settings);
}
document.querySelectorAll('[data-setting]').forEach(el=>{
  el.addEventListener(el.type==='range'?'input':'change',()=>{
    const key=el.dataset.setting;
    changeSetting(key,el.type==='checkbox'?el.checked:typeof settings[key]==='number'?Number(el.value):el.value);
  });
});
$('quick-speed').addEventListener('input',e=>changeSetting('speed',Number(e.target.value)));
$('quick-speed').addEventListener('change',focusStage);
function setScript(id){
  const script=scripts.find(s=>s.id===id)||scripts[0];
  selected=script?.id||'';activeScript=selected;persist('selected',selected);
  $('script-name').textContent=script?.title||'Sem roteiro';prompt.setText(script?.text||'');
}
function renderScripts(){
  $('script-select').replaceChildren();
  for(const script of scripts){const opt=new Option(script.title,script.id);$('script-select').append(opt);}
  $('script-select').value=selected;
  const script=scripts.find(s=>s.id===selected);
  $('script-title').value=script?.title||'';$('script-editor').value=script?.text||'';$('script-delete').disabled=!script;
}
function saveScript(){
  const title=$('script-title').value.trim()||'Sem título',text=$('script-editor').value;
  if(text.length>500000){status('Roteiro muito grande (limite de 500 mil caracteres).',true);return false;}
  let script=scripts.find(s=>s.id===selected);
  if(script)Object.assign(script,{title,text});else{script=newScript(title,text);scripts.push(script);selected=script.id;}
  persist('scripts',scripts);setScript(selected);renderScripts();return true;
}
function draftChanged(){
  const s=scripts.find(x=>x.id===selected);
  return $('script-title').value!==(s?.title||'')||$('script-editor').value!==(s?.text||'');
}
function canLeaveDraft(){return !draftChanged()||confirm('Descartar alterações ainda não salvas?');}
$('script-select').addEventListener('change',e=>{const next=e.target.value;if(!canLeaveDraft()){e.target.value=selected;return;}setScript(next);renderScripts();});
$('script-new').onclick=()=>{if(!canLeaveDraft())return;selected='';renderScripts();$('script-title').focus();};
$('script-save').onclick=()=>{if(saveScript())$('scripts-dialog').close();};
$('script-delete').onclick=()=>{if(!confirm('Excluir este roteiro?'))return;scripts=scripts.filter(x=>x.id!==selected);persist('scripts',scripts);setScript(scripts[0]?.id);renderScripts();};
$('script-file').onchange=async e=>{
  const file=e.target.files?.[0];if(!file)return;
  if(file.size>2*1024*1024){alert('Arquivo de roteiro muito grande (máximo 2 MB).');e.target.value='';return;}
  try{const text=await file.text();if(text.length>500000)throw new Error('Máximo de 500 mil caracteres.');$('script-title').value=file.name.replace(/\.(txt|md)$/i,'').slice(0,120);$('script-editor').value=text;}catch(error){alert(error.message);}finally{e.target.value='';}
};
function download(blob,name){
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
$('script-export').onclick=()=>download(new Blob([$('script-editor').value],{type:'text/plain;charset=utf-8'}),'roteiro.txt');
function showDialog(id){
  if(id==='scripts-dialog')renderScripts();
  if(id==='settings-dialog')displaySettings();
  $(id).showModal();
}
document.querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>{const id=el.dataset.close;if(id==='scripts-dialog'&&!canLeaveDraft())return;$(id).close();});
document.querySelectorAll('dialog').forEach(el=>{
  el.addEventListener('cancel',e=>{if(el.id==='scripts-dialog'&&!canLeaveDraft())e.preventDefault();});
  el.addEventListener('close',()=>{if(el.id==='scripts-dialog')selected=activeScript;if(el.id==='remote-dialog')remote.cancel();if(el.id==='review-dialog')$('review-video').pause();focusStage();});
});
$('scripts-button').onclick=()=>showDialog('scripts-dialog');$('settings-button').onclick=()=>showDialog('settings-dialog');$('remote-button').onclick=()=>showDialog('remote-dialog');$('review-button').onclick=()=>showDialog('review-dialog');
async function refreshDevices(){
  try{
    const {cameras,mics}=await listDevices();
    for(const [id,devices,key,label] of [['camera-device',cameras,'cameraId','Câmera'],['mic-device',mics,'micId','Microfone']]){
      const select=$(id);select.replaceChildren(new Option('Automático',''));
      devices.forEach((device,index)=>{if(device.deviceId)select.add(new Option(device.label||label+' '+(index+1),device.deviceId));});
      if(settings[key]&&!devices.some(d=>d.deviceId===settings[key]))settings[key]='';
      select.value=settings[key];
    }
    persist('settings',settings);
  }catch{/* enumeration not essential */}
}
function watchTracks(current){
  current.getTracks().forEach(track=>track.addEventListener('ended',()=>{
    if(stream!==current)return;
    status('Câmera ou microfone desconectado. Verifique o dispositivo.',true);
    if(counting)cancelCountdown();
    if(recorder.state!=='inactive')void finishRecording();
    else turnOff();
  }));
}
async function activate(){
  if(busy()||cameraBusy)return false;
  cameraBusy=true;updateUI();
  stopStream(stream);stream=null;video.srcObject=null;$('placeholder').hidden=false;$('camera-label').textContent='Solicitando permissão…';
  try{
    stream=await openCamera(settings);
    video.srcObject=stream;await video.play();watchTracks(stream);
    $('placeholder').hidden=true;
    const v=stream.getVideoTracks()[0]?.getSettings()||{};
    $('camera-label').textContent=v.width&&v.height?v.width+' × '+v.height:'Câmera ativa';
    await refreshDevices();status('Câmera e microfone ativos. O vídeo gravado não contém o texto.');
    return true;
  }catch(error){
    stopStream(stream);stream=null;video.srcObject=null;$('placeholder').hidden=false;$('camera-label').textContent='Câmera desligada';
    status('Não foi possível acessar câmera/microfone: '+error.message,true);return false;
  }finally{cameraBusy=false;updateUI();}
}
function turnOff(){if(busy()||cameraBusy)return;stopStream(stream);stream=null;video.srcObject=null;$('placeholder').hidden=false;$('camera-label').textContent='Câmera desligada';releaseWake();updateUI();}
$('enable-camera').onclick=async()=>{await activate();focusStage();};
$('apply-camera').onclick=async()=>{if(await activate())$('settings-dialog').close();else alert($('status').textContent);};
$('disable-camera').onclick=()=>{turnOff();$('settings-dialog').close();};
async function requestWake(){
  if(!navigator.wakeLock||wakeLock||document.visibilityState!=='visible')return;
  try{const lock=await navigator.wakeLock.request('screen');if(!busy()&&!prompt.running){await lock.release();return;}wakeLock=lock;lock.addEventListener('release',()=>{if(wakeLock===lock)wakeLock=null;});}catch{/* browser or system denies */}
}
function releaseWake(){const lock=wakeLock;wakeLock=null;lock?.release().catch(()=>{});}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'&&(busy()||prompt.running))void requestWake();
  if(document.visibilityState==='hidden'&&busy())status('Aplicativo em segundo plano: a gravação pode ser interrompida pelo sistema.',true);
});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function cancelCountdown(){sequence++;counting=false;$('countdown-display').hidden=true;updateUI();if(!prompt.running)releaseWake();status('Contagem cancelada.');}
function discard(){if(lastUrl)URL.revokeObjectURL(lastUrl);lastBlob=null;lastUrl=null;downloaded=false;$('review-video').removeAttribute('src');$('review-video').load();updateUI();}
async function beginRecording(){
  if(busy()||cameraBusy)return;
  if(lastBlob&&!downloaded&&!confirm('O último vídeo ainda não foi exportado. Substituí-lo?'))return;
  if(!stream&&!(await activate()))return;
  if(busy()||!stream)return;
  const token=++sequence;counting=true;updateUI();void requestWake();
  const count=$('countdown-display');
  for(let n=settings.countdown;n>0;n--){
    if(token!==sequence)return;count.textContent=String(n);count.hidden=false;await sleep(1000);
  }
  if(token!==sequence)return;
  count.hidden=true;counting=false;
  try{
    recordingPromise=recorder.start(stream);discard();$('timer').textContent='00:00:00';
    if(settings.autoScroll&&settings.mode==='auto')prompt.play();
    status('Gravando. Use o botão de finalizar ou seu controle remoto.');
    void recordingPromise.then(blob=>{
      finalizing=false;recordingPromise=null;prompt.pause();releaseWake();
      if(!blob.size){status('A gravação não gerou dados. Faça um teste de câmera e microfone.',true);updateUI();return;}
      lastBlob=blob;lastUrl=URL.createObjectURL(blob);downloaded=false;
      $('review-video').src=lastUrl;
      $('video-info').textContent=(blob.size/1024/1024).toFixed(1)+' MB · '+(blob.type||'formato desconhecido');
      $('share-video').hidden=!(navigator.canShare&&navigator.share);
      status('Gravação finalizada. Confira e salve em Último vídeo.');updateUI();
    }).catch(error=>{finalizing=false;recordingPromise=null;status('Falha ao finalizar: '+error.message,true);updateUI();});
  }catch(error){status('Não foi possível iniciar gravação: '+error.message,true);releaseWake();updateUI();}
}
async function finishRecording(){
  if(finalizing||recorder.state==='inactive')return;
  finalizing=true;prompt.pause();updateUI();
  try{await recorder.stop();}catch(error){finalizing=false;status('Erro ao finalizar: '+error.message,true);updateUI();}
}
function toggleRecord(){if(counting)cancelCountdown();else if(recorder.state!=='inactive')void finishRecording();else if(!finalizing)void beginRecording();}
function toggleRecordPause(){try{if(recorder.state==='recording')recorder.pause();else if(recorder.state==='paused')recorder.resume();}catch(error){status(error.message,true);}}
const dispatch=action=>{
  switch(action){
    case 'next':prompt.step(1);break;
    case 'previous':prompt.step(-1);break;
    case 'reset':prompt.reset();break;
    case 'toggle-scroll':if(settings.mode==='auto'){prompt.toggle();if(prompt.running)void requestWake();else if(!busy())releaseWake();}break;
    case 'toggle-record':toggleRecord();break;
    case 'toggle-record-pause':toggleRecordPause();break;
    case 'speed-up':changeSetting('speed',clamp(settings.speed+5,5,160));break;
    case 'speed-down':changeSetting('speed',clamp(settings.speed-5,5,160));break;
  }
};
for(const [id,action] of Object.entries({previous:'previous',next:'next',reset:'reset',play:'toggle-scroll',record:'toggle-record','pause-record':'toggle-record-pause','speed-up':'speed-up','speed-down':'speed-down'}))$(id).onclick=()=>{dispatch(action);focusStage();};
function renderKeys(keys){
  $('mapping-list').replaceChildren();
  for(const [key,action] of Object.entries(keys)){
    const row=document.createElement('div');row.className='mapping';
    const label=document.createElement('span');label.textContent=ACTIONS[action];
    const kbd=document.createElement('kbd');kbd.textContent=key;
    const remove=document.createElement('button');remove.textContent='Remover';remove.onclick=()=>remote.remove(key);
    row.append(label,kbd,remove);$('mapping-list').append(row);
  }
}
const remote=new RemoteControl({keys:loadKeys(),active:()=>!document.querySelector('dialog[open]')&&document.visibilityState==='visible',armed:()=>armed,dispatch,onChange:renderKeys,onLearn:action=>{$('learn-status').textContent=action?'Pressione agora o botão para: '+ACTIONS[action]:'Aprendizado encerrado.';},onStatus:message=>{$('learn-status').textContent=message;}});
for(const [value,label] of Object.entries(ACTIONS))$('learn-action').add(new Option(label,value));renderKeys(remote.keys);
$('remote-armed').checked=armed;$('remote-armed').onchange=e=>{armed=e.target.checked;persist('remoteArmed',armed);};
$('learn-button').onclick=()=>remote.learn($('learn-action').value);
$('restore-keys').onclick=()=>remote.restore();
const filename=()=> 'maia-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+extensionFor(lastBlob.type);
$('download-video').onclick=()=>{if(lastBlob){download(lastBlob,filename());downloaded=true;status('Download solicitado. Verifique se o arquivo foi salvo.');}};
$('share-video').onclick=async()=>{
  if(!lastBlob)return;
  const file=new File([lastBlob],filename(),{type:lastBlob.type});
  if(!navigator.canShare?.({files:[file]})){alert('Compartilhamento de arquivo indisponível. Use Baixar vídeo.');return;}
  try{await navigator.share({files:[file]});downloaded=true;}catch(error){if(error.name!=='AbortError')alert(error.message);}
};
$('discard-video').onclick=()=>{if(confirm('Descartar o último vídeo?')){discard();$('review-dialog').close();}};
$('fullscreen').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else status('Tela cheia não está disponível. Use a opção de instalar o aplicativo.');}catch(error){status(error.message,true);}focusStage();
};
setInterval(()=>{if(recorder.state!=='inactive')$('timer').textContent=durationLabel(recorder.duration);if(wakeLock&&!busy()&&!prompt.running)releaseWake();},250);
window.addEventListener('beforeunload',e=>{if(busy()||(lastBlob&&!downloaded)){e.preventDefault();e.returnValue='';}});
window.addEventListener('pagehide',()=>{if(recorder.state!=='inactive')void finishRecording();stopStream(stream);releaseWake();});
displaySettings();setScript(selected);updateUI();focusStage();
if('serviceWorker' in navigator&&isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>status('Modo offline indisponível neste navegador.'));
