import {defaultPrefs, isTrip, type Prefs, type Trip} from './core.ts';
export const activeKey = 'railmate:v1:active';
export const recentKey = 'railmate:v1:recent';
export const prefsKey = 'railmate:v1:prefs';
let canStore = true;
try { localStorage.setItem('railmate:probe', '1'); localStorage.removeItem('railmate:probe'); } catch { canStore = false; }
export const storageAvailable = () => canStore;
export function read<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; }
  catch { return fallback; }
}
export function write(key: string, value: unknown) {
  try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); }
  catch { canStore = false; }
}
export function savedTrip(): Trip | null { const value = read<unknown>(activeKey, null); return isTrip(value) ? value : null; }
export function savedRecent(): Trip[] { const value: unknown = read(recentKey, []); return Array.isArray(value) ? value.filter(isTrip).slice(0, 6) : []; }
export function savedPrefs(): Prefs {
  const incoming = read<Partial<Prefs> | null>(prefsKey, null);
  return Object.fromEntries(Object.entries(defaultPrefs).map(([key, value]) => [key, typeof incoming?.[key as keyof Prefs] === 'boolean' ? incoming[key as keyof Prefs] : value])) as Prefs;
}
export function embedded() { return window.self !== window.top; }
export function permission(): 'no' | 'embedded' | NotificationPermission {
  if (!window.isSecureContext || !('Notification' in window)) return 'no';
  if (embedded() && Notification.permission !== 'granted') return 'embedded';
  return Notification.permission;
}
export const permissionText = {no:'此瀏覽器不支援', embedded:'請在新分頁開啟', default:'尚未授權', denied:'已封鎖', granted:'已允許'};
const workerTask = 'serviceWorker' in navigator && window.isSecureContext && !embedded()
  ? navigator.serviceWorker.register(`${import.meta.env.BASE_URL}rail-alert-sw.js`, {scope: import.meta.env.BASE_URL})
      .then(reg => reg.active ? reg : navigator.serviceWorker.ready).catch(() => undefined)
  : Promise.resolve(undefined);
export async function notify(title: string, body: string, tag: string) {
  if (permission() !== 'granted') return false;
  try {
    const options = {body, tag, icon: `${import.meta.env.BASE_URL}railmate-192.png`};
    const worker = await Promise.race([workerTask, new Promise<undefined>(resolve => setTimeout(resolve, 1200))]);
    if (worker?.active) await worker.showNotification(title, options);
    else new Notification(title, options);
    return true;
  } catch { return false; }
}
let audio: AudioContext | undefined;
export function soundReady() { return audio?.state === 'running'; }
export async function unlockSound() {
  try {
    const Ctx = window.AudioContext || (window as typeof window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!Ctx) return false;
    audio ||= new Ctx();
    if (audio.state !== 'running') await audio.resume();
    return audio.state === 'running';
  } catch { return false; }
}
export function playSound() {
  if (!audio || audio.state !== 'running') return false;
  const ctx = audio;
  [659.25, 783.99, 987.77].forEach((freq, i) => {
    const start = ctx.currentTime + i * 0.14;
    const oscillator = ctx.createOscillator();
    const volume = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = freq;
    volume.gain.setValueAtTime(0.001, start);
    volume.gain.exponentialRampToValueAtTime(0.22, start + 0.025);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
    oscillator.connect(volume).connect(ctx.destination);
    oscillator.start(start); oscillator.stop(start + 0.37);
  });
  return true;
}
export function vibrate() { return typeof navigator.vibrate === 'function' ? navigator.vibrate([170, 90, 220]) : false; }
export function say(text: string) {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return false;
  const voice = window.speechSynthesis.getVoices().find(voice => /^(zh[-_]HK|yue)/i.test(voice.lang));
  if (!voice) return false;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
  return true;
}
let wake: WakeLockSentinel | undefined;
let wakePending = false;
let wantsWake = false;
export async function screenWake(enable: boolean, stateChanged: () => void) {
  wantsWake = enable;
  if (!enable) { if (wake && !wake.released) await wake.release().catch(() => {}); return; }
  if (!('wakeLock' in navigator) || document.hidden || wakePending || (wake && !wake.released)) return;
  wakePending = true;
  try {
    wake = await navigator.wakeLock.request('screen');
    if (!wantsWake && !wake.released) await wake.release().catch(() => {});
    wake.addEventListener('release', stateChanged, {once: true});
  } catch { /* This browser or system can reject a screen lock. */ }
  finally { wakePending = false; stateChanged(); }
}
export function screenOn() { return Boolean(wake && !wake.released); }
