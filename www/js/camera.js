import { translate } from './i18n.js';

export function mediaConstraints(settings) {
  return {
    video: {
      width: { ideal: settings.resolution === 480 ? 854 : settings.resolution === 720 ? 1280 : 1920 },
      height: { ideal: settings.resolution },
      frameRate: { ideal: 30, max: 30 },
      ...(settings.cameraId ? { deviceId: { exact: settings.cameraId } } : { facingMode: { ideal: settings.facing } }),
    },
    audio: {
      ...(settings.micId ? { deviceId: { exact: settings.micId } } : {}),
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  };
}

export function stopStream(stream) {
  stream?.getTracks().forEach(track => track.stop());
}

export async function openCamera(settings) {
  if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error(translate('errCameraSecureContext'));
  }
  return navigator.mediaDevices.getUserMedia(mediaConstraints(settings));
}

export async function listDevices() {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return {
    cameras: devices.filter(d => d.kind === 'videoinput'),
    mics: devices.filter(d => d.kind === 'audioinput'),
  };
}
