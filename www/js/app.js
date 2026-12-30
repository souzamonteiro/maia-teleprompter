import { ACTIONS, actionLabel, normalizeSettings, clamp, durationLabel, extensionFor } from './core.js';
import { read, write, loadSettings, loadKeys, loadScripts, newScript } from './storage.js';
import { Teleprompter } from './teleprompter.js';
import { openCamera, stopStream, listDevices } from './camera.js';
import { createAudioPipeline } from './audio.js';
import { Recorder } from './recorder.js';
import { RecordingsDB } from './recordings-db.js';
import { RemoteControl } from './remote-control.js';
import { detectLanguage, applyTranslations, translate } from './i18n.js';

const $ = id => document.getElementById(id);

const initialLang = detectLanguage();
applyTranslations(initialLang);

let settings = loadSettings();
let scripts = loadScripts();
let selected = read('selected', 'welcome');
let activeScript = selected;
let rawStream = null;
let stream = null;
let cleanupAudio = () => {};
let cameraBusy = false;
let counting = false;
let finalizing = false;
let sequence = 0;
let wakeLock = null;
let lastBlob = null;
let lastUrl = null;
let downloaded = false;
let recordingPromise = null;
let armed = read('remoteArmed', true) !== false;
let statusKey = 'statusDefault';
let statusVars = null;
let statusIsError = false;

const stage = $('stage');
const video = $('camera');

const status = (message, error = false) => {
  statusKey = null;
  statusVars = null;
  statusIsError = error;
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
};

const statusFromKey = (key, vars = null, error = false) => {
  statusKey = key;
  statusVars = vars;
  statusIsError = error;
  $('status').textContent = translate(key, vars);
  $('status').classList.toggle('error', error);
};

const focusStage = () => stage.focus({ preventScroll: true });
const busy = () => counting || finalizing || recorder.state !== 'inactive';

const persist = (key, value) => {
  if (!write(key, value)) statusFromKey('statusStorageUnavailable', null, true);
};

const prompt = new Teleprompter($('prompt-scroll'), $('prompt-text'), ({ playing, progress }) => {
  $('play').textContent = (playing ? 'Ⅱ ' : '▶ ') + translate('textBtn');
  $('progress-fill').style.width = progress + '%';
  $('progress-label').textContent = progress + '%';
  $('progress').setAttribute('aria-valuenow', progress);
});

const recordingsDB = new RecordingsDB();

const recorder = new Recorder({
  store: recordingsDB,
  onState: updateUI,
  onLimit: () => {
    statusFromKey('statusMemoryLimit');
    void finishRecording();
  },
  onError: error => {
    statusFromKey('statusRecordError', { message: error.message }, true);
    if (recorder.state !== 'inactive') void finishRecording();
  },
  onStorageError: () => {
    statusFromKey('statusStorageQuota', null, true);
  },
});

function updateCameraLabel() {
  if (!rawStream) {
    $('camera-label').textContent = cameraBusy ? translate('cameraRequesting') : translate('cameraOff');
    return;
  }
  const v = rawStream.getVideoTracks()[0]?.getSettings() || {};
  $('camera-label').textContent = v.width && v.height ? `${v.width} × ${v.height}` : translate('cameraActive');
}

function updateUI() {
  const current = recorder.state;
  const active = current !== 'inactive';
  $('record-status').dataset.state = current;
  $('record-label').textContent = counting
    ? translate('statePreparing')
    : finalizing
      ? translate('stateSaving')
      : current === 'recording'
        ? translate('stateRecording')
        : current === 'paused'
          ? translate('statePaused')
          : translate('stateReady');
  $('record').dataset.active = String(active || counting);
  $('record-button-label').textContent = counting
    ? translate('recordCancelBtn')
    : active
      ? translate('recordStopBtn')
      : finalizing
        ? translate('recordWaitBtn')
        : translate('recordBtn');
  $('record').setAttribute(
    'aria-label',
    counting ? translate('recordCancelAria') : active ? translate('recordStopAria') : translate('recordStartAria'),
  );
  $('record').disabled = finalizing || cameraBusy;
  $('pause-record').disabled = !active || finalizing;
  $('pause-record').textContent = (current === 'paused' ? '▶ ' : 'Ⅱ ') + translate('pauseVideoBtn');
  $('scripts-button').disabled = busy();
  $('review-button').disabled = !lastBlob || busy();
  $('enable-camera').disabled = cameraBusy || busy();
  document.querySelectorAll('[data-capture]').forEach(el => {
    el.disabled = busy() || cameraBusy;
  });
  updateCameraLabel();
}

function displaySettings() {
  const el = $('prompt');
  for (const [prop, val] of Object.entries({
    '--prompt-width': settings.width + '%',
    '--prompt-height': settings.height + '%',
    '--prompt-bg': settings.opacity / 100,
    '--prompt-font': settings.font + 'px',
    '--prompt-line': settings.lineHeight,
  })) {
    el.style.setProperty(prop, val);
  }
  el.dataset.position = settings.position;
  $('prompt-text').style.fontFamily = settings.fontFamily;
  $('prompt-text').classList.toggle('mirror', settings.textMirror);
  video.classList.toggle('mirror', settings.mirror);
  prompt.speed = settings.speed;
  $('quick-speed').value = settings.speed;
  $('speed-label').textContent = settings.speed + ' px/s';
  document.querySelectorAll('[data-setting]').forEach(node => {
    const val = settings[node.dataset.setting];
    if (node.type === 'checkbox') node.checked = val;
    else node.value = String(val);
  });
  document.querySelectorAll('[data-value]').forEach(node => {
    const key = node.dataset.value;
    node.textContent = settings[key] + (key === 'font' ? ' px' : key === 'lineHeight' ? '' : '%');
  });
  $('play').disabled = settings.mode === 'manual';
  if (settings.mode === 'manual') prompt.pause();
}

function changeSetting(key, val) {
  settings = normalizeSettings({ ...settings, [key]: val });
  if (key === 'facing') settings.cameraId = '';
  displaySettings();
  persist('settings', settings);
}

document.querySelectorAll('[data-setting]').forEach(el => {
  el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
    const key = el.dataset.setting;
    changeSetting(key, el.type === 'checkbox' ? el.checked : typeof settings[key] === 'number' ? Number(el.value) : el.value);
  });
});

$('quick-speed').addEventListener('input', e => changeSetting('speed', Number(e.target.value)));
$('quick-speed').addEventListener('change', focusStage);

function setScript(id) {
  const script = scripts.find(s => s.id === id) || scripts[0];
  selected = script?.id || '';
  activeScript = selected;
  persist('selected', selected);
  $('script-name').textContent = script?.title || translate('noScriptName');
  prompt.setText(script?.text || '');
}

function renderScripts() {
  $('script-select').replaceChildren();
  for (const script of scripts) {
    $('script-select').append(new Option(script.title, script.id));
  }
  $('script-select').value = selected;
  const script = scripts.find(s => s.id === selected);
  $('script-title').value = script?.title || '';
  $('script-editor').value = script?.text || '';
  $('script-delete').disabled = !script;
}

function saveScript() {
  const title = $('script-title').value.trim() || translate('untitledScript');
  const text = $('script-editor').value;
  if (text.length > 500000) {
    statusFromKey('statusScriptTooLong', null, true);
    return false;
  }
  let script = scripts.find(s => s.id === selected);
  if (script) Object.assign(script, { title, text });
  else {
    script = newScript(title, text);
    scripts.push(script);
    selected = script.id;
  }
  persist('scripts', scripts);
  setScript(selected);
  renderScripts();
  return true;
}

function draftChanged() {
  const s = scripts.find(x => x.id === selected);
  return $('script-title').value !== (s?.title || '') || $('script-editor').value !== (s?.text || '');
}

function canLeaveDraft() {
  return !draftChanged() || confirm(translate('confirmDiscardDraft'));
}

$('script-select').addEventListener('change', e => {
  const next = e.target.value;
  if (!canLeaveDraft()) {
    e.target.value = selected;
    return;
  }
  setScript(next);
  renderScripts();
});

$('script-new').onclick = () => {
  if (!canLeaveDraft()) return;
  selected = '';
  renderScripts();
  $('script-title').focus();
};

$('script-save').onclick = () => {
  if (saveScript()) $('scripts-dialog').close();
};

$('script-delete').onclick = () => {
  if (!confirm(translate('confirmDeleteScript'))) return;
  scripts = scripts.filter(x => x.id !== selected);
  persist('scripts', scripts);
  setScript(scripts[0]?.id);
  renderScripts();
};

$('script-file').onchange = async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    alert(translate('alertFileTooLarge'));
    e.target.value = '';
    return;
  }
  try {
    const text = await file.text();
    if (text.length > 500000) throw new Error(translate('alertMaxChars'));
    $('script-title').value = file.name.replace(/\.(txt|md)$/i, '').slice(0, 120);
    $('script-editor').value = text;
  } catch (error) {
    alert(error.message);
  } finally {
    e.target.value = '';
  }
};

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

$('script-export').onclick = () =>
  download(new Blob([$('script-editor').value], { type: 'text/plain;charset=utf-8' }), 'script.txt');

function showDialog(id) {
  if (id === 'scripts-dialog') renderScripts();
  if (id === 'settings-dialog') displaySettings();
  $(id).showModal();
}

document.querySelectorAll('[data-close]').forEach(el => {
  el.onclick = () => {
    const id = el.dataset.close;
    if (id === 'scripts-dialog' && !canLeaveDraft()) return;
    $(id).close();
  };
});

document.querySelectorAll('dialog').forEach(el => {
  el.addEventListener('cancel', e => {
    if (el.id === 'scripts-dialog' && !canLeaveDraft()) e.preventDefault();
  });
  el.addEventListener('close', () => {
    if (el.id === 'scripts-dialog') selected = activeScript;
    if (el.id === 'remote-dialog') remote.cancel();
    if (el.id === 'review-dialog') $('review-video').pause();
    focusStage();
  });
});

$('scripts-button').onclick = () => showDialog('scripts-dialog');
$('settings-button').onclick = () => showDialog('settings-dialog');
$('remote-button').onclick = () => showDialog('remote-dialog');
$('review-button').onclick = () => showDialog('review-dialog');

async function refreshDevices() {
  try {
    const { cameras, mics } = await listDevices();
    for (const [id, devices, key, fallbackKey] of [
      ['camera-device', cameras, 'cameraId', 'cameraLabel'],
      ['mic-device', mics, 'micId', 'micLabel'],
    ]) {
      const select = $(id);
      const label = translate(fallbackKey);
      select.replaceChildren(new Option(translate('autoOption'), ''));
      devices.forEach((device, index) => {
        if (device.deviceId) select.add(new Option(device.label || `${label} ${index + 1}`, device.deviceId));
      });
      if (settings[key] && !devices.some(d => d.deviceId === settings[key])) settings[key] = '';
      select.value = settings[key];
    }
    persist('settings', settings);
  } catch {
    // enumeration not essential
  }
}

function watchTracks(current) {
  current.getTracks().forEach(track =>
    track.addEventListener('ended', () => {
      if (rawStream !== current) return;
      statusFromKey('statusDeviceDisconnected', null, true);
      if (counting) cancelCountdown();
      if (recorder.state !== 'inactive') void finishRecording();
      else turnOff();
    }),
  );
}

async function activate() {
  if (busy() || cameraBusy) return false;
  cameraBusy = true;
  updateUI();
  cleanupAudio();
  cleanupAudio = () => {};
  stopStream(rawStream);
  rawStream = null;
  stream = null;
  video.srcObject = null;
  $('placeholder').hidden = false;
  updateCameraLabel();
  try {
    rawStream = await openCamera(settings);
    video.srcObject = rawStream;
    await video.play();
    watchTracks(rawStream);
    $('placeholder').hidden = true;
    const audioResult = await createAudioPipeline(rawStream, settings.rnnoise);
    stream = audioResult.stream;
    cleanupAudio = audioResult.cleanup;
    await refreshDevices();
    if (audioResult.rnnoiseActive) {
      statusFromKey('statusCameraActiveRnnoise');
    } else if (settings.rnnoise && audioResult.fallback) {
      statusFromKey('statusRnnoiseFallback');
    } else {
      statusFromKey('statusCameraActive');
    }
    return true;
  } catch (error) {
    cleanupAudio();
    cleanupAudio = () => {};
    stopStream(rawStream);
    rawStream = null;
    stream = null;
    video.srcObject = null;
    $('placeholder').hidden = false;
    statusFromKey('statusCameraError', { message: error.message }, true);
    return false;
  } finally {
    cameraBusy = false;
    updateUI();
  }
}

function turnOff() {
  if (busy() || cameraBusy) return;
  cleanupAudio();
  cleanupAudio = () => {};
  stopStream(rawStream);
  rawStream = null;
  stream = null;
  video.srcObject = null;
  $('placeholder').hidden = false;
  releaseWake();
  updateUI();
}

$('enable-camera').onclick = async () => {
  await activate();
  focusStage();
};
$('apply-camera').onclick = async () => {
  if (await activate()) $('settings-dialog').close();
  else alert($('status').textContent);
};
$('disable-camera').onclick = () => {
  turnOff();
  $('settings-dialog').close();
};

async function requestWake() {
  if (!navigator.wakeLock || wakeLock || document.visibilityState !== 'visible') return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (!busy() && !prompt.running) {
      await lock.release();
      return;
    }
    wakeLock = lock;
    lock.addEventListener('release', () => {
      if (wakeLock === lock) wakeLock = null;
    });
  } catch {
    // browser or system denies wake lock
  }
}

function releaseWake() {
  const lock = wakeLock;
  wakeLock = null;
  lock?.release().catch(() => {});
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (busy() || prompt.running)) void requestWake();
  if (document.visibilityState === 'hidden' && busy()) statusFromKey('statusBackgroundWarning', null, true);
});

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function cancelCountdown() {
  sequence++;
  counting = false;
  $('countdown-display').hidden = true;
  updateUI();
  if (!prompt.running) releaseWake();
  statusFromKey('statusCountdownCanceled');
}

function discard(clearDb = false) {
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  lastBlob = null;
  lastUrl = null;
  downloaded = false;
  $('review-video').removeAttribute('src');
  $('review-video').load();
  if (clearDb) void recordingsDB.clearAll();
  updateUI();
}

function loadReviewBlob(blob) {
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  lastBlob = blob;
  lastUrl = URL.createObjectURL(blob);
  downloaded = false;
  $('review-video').src = lastUrl;
  $('video-info').textContent = `${(blob.size / 1024 / 1024).toFixed(1)} MB · ${blob.type || translate('unknownFormat')}`;
  $('share-video').hidden = !(navigator.canShare && navigator.share);
  updateUI();
}

async function recoverLastRecording() {
  try {
    const session = await recordingsDB.getLatestSession();
    if (!session) return;
    const blob = await recordingsDB.assembleBlob(session.id);
    if (!blob || !blob.size) return;
    loadReviewBlob(blob);
    statusFromKey(session.state === 'completed' ? 'statusRecoveredCompleted' : 'statusRecoveredInterrupted');
  } catch {
    // Recovery is best-effort; do not block startup.
  }
}

async function beginRecording() {
  if (busy() || cameraBusy) return;
  if (lastBlob && !downloaded && !confirm(translate('confirmOverwriteVideo'))) return;
  if (!stream && !(await activate())) return;
  if (busy() || !stream) return;
  const token = ++sequence;
  counting = true;
  updateUI();
  void requestWake();
  const count = $('countdown-display');
  for (let n = settings.countdown; n > 0; n--) {
    if (token !== sequence) return;
    count.textContent = String(n);
    count.hidden = false;
    await sleep(1000);
  }
  if (token !== sequence) return;
  count.hidden = true;
  counting = false;
  try {
    recordingPromise = recorder.start(stream);
    discard();
    $('timer').textContent = '00:00:00';
    if (settings.autoScroll && settings.mode === 'auto') prompt.play();
    statusFromKey('statusRecordingStarted');
    void recordingPromise
      .then(blob => {
        finalizing = false;
        recordingPromise = null;
        prompt.pause();
        releaseWake();
        if (!blob.size) {
          statusFromKey('statusRecordingEmpty', null, true);
          updateUI();
          return;
        }
        loadReviewBlob(blob);
        statusFromKey('statusRecordingDone');
      })
      .catch(error => {
        finalizing = false;
        recordingPromise = null;
        statusFromKey('statusFinalizeError', { message: error.message }, true);
        updateUI();
      });
  } catch (error) {
    statusFromKey('statusStartError', { message: error.message }, true);
    releaseWake();
    updateUI();
  }
}

async function finishRecording() {
  if (finalizing || recorder.state === 'inactive') return;
  finalizing = true;
  prompt.pause();
  updateUI();
  try {
    await recorder.stop();
  } catch (error) {
    finalizing = false;
    statusFromKey('statusStopError', { message: error.message }, true);
    updateUI();
  }
}

function toggleRecord() {
  if (counting) cancelCountdown();
  else if (recorder.state !== 'inactive') void finishRecording();
  else if (!finalizing) void beginRecording();
}

function toggleRecordPause() {
  try {
    if (recorder.state === 'recording') recorder.pause();
    else if (recorder.state === 'paused') recorder.resume();
  } catch (error) {
    status(error.message, true);
  }
}

const dispatch = action => {
  switch (action) {
    case 'next':
      prompt.step(1);
      break;
    case 'previous':
      prompt.step(-1);
      break;
    case 'reset':
      prompt.reset();
      break;
    case 'toggle-scroll':
      if (settings.mode === 'auto') {
        prompt.toggle();
        if (prompt.running) void requestWake();
        else if (!busy()) releaseWake();
      }
      break;
    case 'toggle-record':
      toggleRecord();
      break;
    case 'toggle-record-pause':
      toggleRecordPause();
      break;
    case 'speed-up':
      changeSetting('speed', clamp(settings.speed + 5, 5, 160));
      break;
    case 'speed-down':
      changeSetting('speed', clamp(settings.speed - 5, 5, 160));
      break;
  }
};

for (const [id, action] of Object.entries({
  previous: 'previous',
  next: 'next',
  reset: 'reset',
  play: 'toggle-scroll',
  record: 'toggle-record',
  'pause-record': 'toggle-record-pause',
  'speed-up': 'speed-up',
  'speed-down': 'speed-down',
})) {
  $(id).onclick = () => {
    dispatch(action);
    focusStage();
  };
}

function renderActionOptions() {
  const prev = $('learn-action').value;
  $('learn-action').replaceChildren();
  for (const value of Object.keys(ACTIONS)) {
    $('learn-action').add(new Option(actionLabel(value), value));
  }
  if (prev && Object.hasOwn(ACTIONS, prev)) $('learn-action').value = prev;
}

function renderKeys(keys) {
  $('mapping-list').replaceChildren();
  for (const [key, action] of Object.entries(keys)) {
    const row = document.createElement('div');
    row.className = 'mapping';
    const label = document.createElement('span');
    label.textContent = actionLabel(action);
    const kbd = document.createElement('kbd');
    kbd.textContent = key;
    const remove = document.createElement('button');
    remove.textContent = translate('removeBtn');
    remove.onclick = () => remote.remove(key);
    row.append(label, kbd, remove);
    $('mapping-list').append(row);
  }
}

const remote = new RemoteControl({
  keys: loadKeys(),
  active: () => !document.querySelector('dialog[open]') && document.visibilityState === 'visible',
  armed: () => armed,
  dispatch,
  onChange: renderKeys,
  onLearn: action => {
    $('learn-status').textContent = action
      ? translate('learnPrompt', { action: actionLabel(action) })
      : translate('learnEnded');
  },
  onStatus: message => {
    $('learn-status').textContent = message;
  },
});

renderActionOptions();
renderKeys(remote.keys);
$('remote-armed').checked = armed;
$('remote-armed').onchange = e => {
  armed = e.target.checked;
  persist('remoteArmed', armed);
};
$('learn-button').onclick = () => remote.learn($('learn-action').value);
$('restore-keys').onclick = () => remote.restore();

const filename = () => 'maia-' + new Date().toISOString().replace(/[:.]/g, '-') + '.' + extensionFor(lastBlob.type);

$('download-video').onclick = () => {
  if (lastBlob) {
    download(lastBlob, filename());
    downloaded = true;
    statusFromKey('statusDownloadStarted');
  }
};

$('share-video').onclick = async () => {
  if (!lastBlob) return;
  const file = new File([lastBlob], filename(), { type: lastBlob.type });
  if (!navigator.canShare?.({ files: [file] })) {
    alert(translate('shareUnavailable'));
    return;
  }
  try {
    await navigator.share({ files: [file] });
    downloaded = true;
  } catch (error) {
    if (error.name !== 'AbortError') alert(error.message);
  }
};

$('discard-video').onclick = () => {
  if (confirm(translate('confirmDiscardVideo'))) {
    discard(true);
    $('review-dialog').close();
  }
};

$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else statusFromKey('statusFullscreenUnavailable');
  } catch (error) {
    status(error.message, true);
  }
  focusStage();
};

function setLanguage(lang) {
  applyTranslations(lang);
  $('language-select').value = lang;
  renderActionOptions();
  renderKeys(remote.keys);
  setScript(selected);
  updateUI();
  if (lastBlob) {
    $('video-info').textContent = `${(lastBlob.size / 1024 / 1024).toFixed(1)} MB · ${lastBlob.type || translate('unknownFormat')}`;
  }
  if (statusKey) statusFromKey(statusKey, statusVars, statusIsError);
}

$('language-select').value = initialLang;
$('language-select').addEventListener('change', e => {
  setLanguage(e.target.value);
  focusStage();
});

setInterval(() => {
  if (recorder.state !== 'inactive') $('timer').textContent = durationLabel(recorder.duration);
  if (wakeLock && !busy() && !prompt.running) releaseWake();
}, 250);

window.addEventListener('beforeunload', e => {
  if (busy() || (lastBlob && !downloaded)) {
    e.preventDefault();
    e.returnValue = '';
  }
});

window.addEventListener('pagehide', () => {
  if (recorder.state !== 'inactive') void finishRecording();
  cleanupAudio();
  stopStream(rawStream);
  releaseWake();
});

displaySettings();
setScript(selected);
updateUI();
focusStage();
void recoverLastRecording();

if ('serviceWorker' in navigator && isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(() => statusFromKey('statusOfflineUnavailable'));
}
