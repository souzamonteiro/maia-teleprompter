import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSettings, normalizeKeys, DEFAULT_SETTINGS, DEFAULT_KEYS, keyAction, keyIdentifier, splitScript, nextAnchor, buildAnchors, chooseMime, extensionFor, durationLabel } from '../www/js/core.js';
import { mediaConstraints, stopStream } from '../www/js/camera.js';
test('settings validam tipos, limites e opções sem propagar chaves extras',()=>{
  const s=normalizeSettings({speed:-5,font:200,position:'invalid',mirror:'yes',resolution:1080,extra:1,lineHeight:Infinity});
  assert.equal(s.speed,5);assert.equal(s.font,80);assert.equal(s.position,'top');assert.equal(s.mirror,true);assert.equal(s.resolution,1080);assert.equal(s.lineHeight,DEFAULT_SETTINGS.lineHeight);assert.equal(s.extra,undefined);
  assert.deepEqual(normalizeSettings(null),DEFAULT_SETTINGS);
});
test('normalização de teclas e propriedade herdada',()=>{
  assert.deepEqual(normalizeKeys(null),DEFAULT_KEYS);
  assert.deepEqual(normalizeKeys({PageDown:'next',PageUp:'bad','<script>':'next',KeyZ:'reset'}),{PageDown:'next',KeyZ:'reset'});
  assert.equal(keyAction({code:'toString'},DEFAULT_KEYS),null);
});
test('PageDown, PageUp, ponto e fallback de code HID',()=>{
  assert.equal(keyAction({code:'PageDown'},DEFAULT_KEYS),'next');
  assert.equal(keyAction({code:'PageUp'},DEFAULT_KEYS),'previous');
  assert.equal(keyAction({code:'Period'},DEFAULT_KEYS),'toggle-record');
  assert.equal(keyIdentifier({code:'Unidentified',key:' '}),'Space');
  assert.equal(keyIdentifier({key:'.'}),'Period');
});
test('atalhos não capturam campos, combinações, repetição, modo inativo/desarmado',()=>{
  const e={code:'PageDown'};
  for(const flag of ['repeat','isComposing','ctrlKey','altKey','shiftKey','metaKey'])assert.equal(keyAction({...e,[flag]:true},DEFAULT_KEYS),null);
  assert.equal(keyAction({...e,target:{closest:()=>true}},DEFAULT_KEYS),null);
  assert.equal(keyAction(e,DEFAULT_KEYS,{armed:false}),null);
  assert.equal(keyAction(e,DEFAULT_KEYS,{active:false}),null);
});
test('blocos separados por linha vazia, CRLF e HTML mantido como texto',()=>{
  assert.deepEqual(splitScript('  Um\r\nlinha\r\n\r\n Dois\n \n <img> '),['Um\nlinha','Dois','<img>']);
  assert.deepEqual(splitScript('  '),[]);
});
test('âncoras de navegação e limites',()=>{
  const a=[0,100,250,400];
  assert.equal(nextAnchor(a,0,1),100);
  assert.equal(nextAnchor(a,100,1),250);
  assert.equal(nextAnchor(a,200,-1),100);
  assert.equal(nextAnchor(a,400,1),400);
  assert.equal(nextAnchor(a,0,-1),0);
  assert.deepEqual(buildAnchors([{top:0,height:350},{top:350,height:30}],400,100),[0,70,140,210,280,350,400]);
});
test('negociação MIME e duração',()=>{
  assert.equal(chooseMime(t=>t==='video/mp4'),'video/mp4');
  assert.equal(chooseMime(t=>t==='video/webm'),'video/webm');
  assert.equal(chooseMime(()=>false),'');
  assert.equal(extensionFor('video/mp4;codecs=avc1'),'mp4');
  assert.equal(extensionFor('video/webm;codecs=vp8'),'webm');
  assert.equal(extensionFor('application/octet-stream'),'bin');
  assert.equal(durationLabel(3661000),'01:01:01');
});
test('câmera usa preferências e áudio nativo; libera tracks',()=>{
  const a=mediaConstraints({...DEFAULT_SETTINGS,cameraId:'cam',micId:'mic',resolution:1080});
  assert.deepEqual(a.video.deviceId,{exact:'cam'});assert.equal(a.video.height.ideal,1080);
  assert.deepEqual(a.audio.deviceId,{exact:'mic'});assert.equal(a.audio.noiseSuppression,true);
  assert.deepEqual(mediaConstraints(DEFAULT_SETTINGS).video.facingMode,{ideal:'user'});
  let n=0;stopStream({getTracks:()=>[{stop:()=>n++},{stop:()=>n++}]});assert.equal(n,2);
});
