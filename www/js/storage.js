import { normalizeSettings, normalizeKeys } from './core.js';
const PREFIX='maia.teleprompter.v1.';
export function read(key,fallback){try{return JSON.parse(localStorage.getItem(PREFIX+key))??fallback;}catch{return fallback;}}
export function write(key,value){try{localStorage.setItem(PREFIX+key,JSON.stringify(value));return true;}catch{return false;}}
export function loadSettings(){return normalizeSettings(read('settings',{}));}
export function loadKeys(){return normalizeKeys(read('keys',null));}
export function loadScripts(){
  const raw=read('scripts',null);
  return Array.isArray(raw)?raw.filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&typeof x.text==='string'): [{id:'welcome',title:'Roteiro de exemplo',text:'Olá! Seja muito bem-vindo ao Maia Teleprompter.\n\nLeia o roteiro olhando para perto da lente da câmera.\n\nUse um apontador para avançar ou voltar um bloco.\n\nQuando estiver pronto, comece a gravar.'}];
}
export function newScript(title,text=''){return {id:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),title,text};}
