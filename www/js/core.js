export const DEFAULT_SETTINGS = Object.freeze({
  speed: 45, font: 30, opacity: 50, width: 85, height: 48, position: 'top',
  fontFamily: 'system-ui', lineHeight: 1.4, mirror: true, textMirror: false,
  mode: 'auto', countdown: 3, resolution: 720, facing: 'user', autoScroll: true,
  cameraId: '', micId: ''
});
export const DEFAULT_KEYS = Object.freeze({
  'PageDown':'next','PageUp':'previous','Space':'toggle-scroll',
  'Period':'toggle-record','ArrowUp':'speed-up','ArrowDown':'speed-down',
  'Home':'reset','KeyR':'toggle-record','KeyP':'toggle-record-pause'
});
export const ACTIONS = Object.freeze({
  next:'Avançar bloco', previous:'Voltar bloco', 'toggle-scroll':'Iniciar / pausar texto',
  'toggle-record':'Iniciar / finalizar gravação', 'toggle-record-pause':'Pausar / retomar gravação',
  'speed-up':'Aumentar velocidade', 'speed-down':'Diminuir velocidade', reset:'Voltar ao início'
});
export function clamp(value,min,max){return Math.min(max,Math.max(min,value));}
export function normalizeSettings(raw={}){
  if(!raw || typeof raw!=='object') raw={};
  const s={...DEFAULT_SETTINGS};
  for(const [key,min,max] of [['speed',5,160],['font',16,80],['opacity',0,90],['width',40,100],['height',25,80],['lineHeight',1.1,2.2]]){
    if(typeof raw[key]==='number' && Number.isFinite(raw[key])) s[key]=clamp(raw[key],min,max);
  }
  for(const [key,choices] of Object.entries({position:['top','center','bottom'],fontFamily:['system-ui','Arial','Georgia','monospace'],mode:['auto','manual'],countdown:[0,3,5,10],resolution:[480,720,1080],facing:['user','environment']})){
    if(choices.includes(raw[key])) s[key]=raw[key];
  }
  for(const key of ['mirror','textMirror','autoScroll']) if(typeof raw[key]==='boolean') s[key]=raw[key];
  for(const key of ['cameraId','micId']) if(typeof raw[key]==='string') s[key]=raw[key];
  return s;
}
export function normalizeKeys(raw){
  if(!raw || typeof raw!=='object' || Array.isArray(raw)) return {...DEFAULT_KEYS};
  return Object.fromEntries(Object.entries(raw).filter(([key,action])=>/^[A-Za-z0-9_-]{1,40}$/.test(key)&&Object.hasOwn(ACTIONS,action)));
}
export function keyIdentifier(event){
  return event.code && event.code!=='Unidentified' ? event.code : event.key===' ' ? 'Space' : event.key==='.' ? 'Period' : event.key;
}
export function isEditable(target){
  return Boolean(target?.closest?.('input, textarea, select, button, [contenteditable]:not([contenteditable="false"])'));
}
export function keyAction(event,keys,{armed=true,active=true}={}){
  if(!armed || !active || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || isEditable(event.target)) return null;
  const code = keyIdentifier(event);
  return Object.hasOwn(keys,code) ? keys[code] : null;
}
export function splitScript(text){
  return String(text??'').replace(/\r\n?/g,'\n').split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);
}
// Long paragraphs receive intermediate stops so HID users never skip a screenful.
export function buildAnchors(blocks,max,viewport){
  const step=Math.max(1,viewport*.70);
  const anchors=new Set([0,max]);
  for(const block of blocks){
    const top=clamp(block.top,0,max);
    anchors.add(top);
    const bottom=clamp(block.top+block.height,0,max);
    for(let y=top+step;y<bottom-step*.20;y+=step)anchors.add(y);
  }
  return [...anchors].sort((a,b)=>a-b);
}
export function nextAnchor(anchors,position,direction){
  if(direction>0)return anchors.find(x=>x>position+2)??anchors.at(-1)??0;
  return [...anchors].reverse().find(x=>x<position-2)??0;
}
export function mimeCandidates(){
  return ['video/mp4;codecs=avc1.42001E,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/webm'];
}
export function chooseMime(supports){return mimeCandidates().find(type=>supports(type))||'';}
export function extensionFor(type){return /^video\/mp4\b/i.test(type)?'mp4':/^video\/webm\b/i.test(type)?'webm':'bin';}
export function durationLabel(ms){
  const s=Math.max(0,Math.floor(ms/1000));
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,'0')).join(':');
}
