export type Region = 'jp' | 'hk';
export type Stop = {name: string; aliases?: string[]; lat?: number; lng?: number; zh?: string; english?: string};
export type RailRoute = {id: string; region: Region; name: string; operator: string; stops: Stop[]; aliases?: string[]; loop?: boolean; color?: string; tag?: string; subtitle?: string};
export type Draft = {region: Region; routeId: string; from: number; to: number; direction: 1 | -1; mode: 'duration' | 'clock'; minutes: string; clock: string; lead: number};
export type Trip = {id: string; draft: Draft; startedAt: number; arrival: number; alertAt: number; result?: 'shown' | 'missed'};
export type Prefs = {sound: boolean; vibration: boolean; voice: boolean; screen: boolean; gpsScreen: boolean};
export const regionName = {jp: '日本', hk: '香港'};
export const regionTime = {jp: '日本時間', hk: '香港時間'};
export const zones = {jp: 'Asia/Tokyo', hk: 'Asia/Hong_Kong'};
const offset = {jp: 9, hk: 8};
const MINUTE = 60_000;
export const LATE_GRACE = 45_000;
export const defaultPrefs: Prefs = {sound: true, vibration: true, voice: false, screen: false, gpsScreen: true};
export const newDraft = (region: Region = 'jp'): Draft => ({region, routeId: '', from: -1, to: -1, direction: 1, mode: 'duration', minutes: '', clock: '', lead: 2});
export const validRegion = (value: unknown): value is Region => value === 'jp' || value === 'hk';

export function normalize(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/[\s・·/／（）()'-]/g, '').replaceAll('綫', '線');
}
const stopNames = (stop: Stop) => [stop.name, stop.zh || '', stop.english || '', ...(stop.aliases || [])];
export function routeSearch(route: RailRoute, query: string) {
  const words = query.trim().split(/\s+/).map(normalize).filter(Boolean);
  const fields = [route.name, route.operator, route.id, ...(route.aliases || []), ...route.stops.flatMap(stopNames)].map(normalize);
  return words.every(word => fields.some(field => field.includes(word)));
}
export function stopSearch(stop: Stop, query: string) {
  const search = normalize(query);
  return stopNames(stop).some(text => normalize(text).includes(search));
}
export function stationChoices(route: RailRoute, from: number, direction: 1 | -1): number[] {
  const n = route.stops.length;
  if (from < 0 || from >= n) return [];
  if (route.loop) return Array.from({length: n - 1}, (_, k) => (from + direction * (k + 1) + n) % n);
  return route.stops.map((_, k) => k).filter(k => k !== from).sort((a, b) => a - b);
}
export function travelDirection(route: RailRoute, draft: Draft): 1 | -1 {
  return route.loop ? draft.direction : draft.to >= draft.from ? 1 : -1;
}
export function routeSlice(route: RailRoute, draft: Draft): Stop[] {
  const n = route.stops.length;
  if (!Number.isInteger(draft.from) || !Number.isInteger(draft.to) || draft.from < 0 || draft.to < 0 || draft.from === draft.to || draft.from >= n || draft.to >= n) return [];
  const d = travelDirection(route, draft);
  const result: Stop[] = [route.stops[draft.from]];
  for (let k = draft.from, step = 1; step < n; step++) {
    k = (k + n + d) % n;
    result.push(route.stops[k]);
    if (k === draft.to) return result;
  }
  return [];
}
export function toClock(epoch: number, region: Region): string {
  return new Intl.DateTimeFormat('en-GB', {timeZone: zones[region], hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(epoch);
}
export function timedLabel(epoch: number, now: number, region: Region): string {
  const localDay = (x: number) => Math.floor((x + offset[region] * 3_600_000) / 86_400_000);
  const days = localDay(epoch) - localDay(now);
  const day = days === 1 ? '翌日 ' : days > 1 ? `+${days}日 ` : '';
  return `${day}${toClock(epoch, region)}`;
}
export function nextClockTime(value: string, now: number, region: Region): number | null {
  if (!/^\d{2}:\d{2}$/.test(value)) return null;
  const [h, m] = value.split(':').map(Number);
  if (h > 23 || m > 59) return null;
  const offsetMs = offset[region] * 3_600_000;
  const day = Math.floor((now + offsetMs) / 86_400_000);
  const instant = day * 86_400_000 - offsetMs + (h * 60 + m) * MINUTE;
  return instant <= now ? instant + 86_400_000 : instant;
}
export function estimate(draft: Draft, now: number): {arrival: number; alertAt: number} | {error: string} {
  let arrival: number | null;
  if (draft.mode === 'duration') {
    const minutes = Number(draft.minutes);
    if (!/^\d+$/.test(draft.minutes) || !Number.isInteger(minutes) || minutes < 1 || minutes > 720) {
      return {error: '請輸入 1 至 720 分鐘。'};
    }
    arrival = now + minutes * MINUTE;
  } else {
    arrival = nextClockTime(draft.clock, now, draft.region);
    if (arrival === null) return {error: '請輸入預計到站時間。'};
  }
  if (![0, 1, 2, 3, 5, 10, 15].includes(draft.lead)) return {error: '請選擇提前提醒時間。'};
  const alertAt = arrival - draft.lead * MINUTE;
  if (alertAt <= now) return {error: '提前時間要少過乘車時間，請調整後再試。'};
  return {arrival, alertAt};
}
export function stateAt(trip: Trip, now: number): 'waiting' | 'due' | 'late' | 'shown' | 'missed' {
  if (trip.result) return trip.result;
  if (now < trip.alertAt) return 'waiting';
  return now - trip.alertAt > LATE_GRACE ? 'late' : 'due';
}
export function pendingOutcome(trip: Trip, now: number, hidden: boolean, hiddenAt: number): Trip['result'] {
  const phase = stateAt(trip, now);
  if (phase === 'late') return 'missed';
  if (phase !== 'due' || hidden) return undefined;
  return hiddenAt > 0 && trip.alertAt >= hiddenAt && now - trip.alertAt > 15_000 ? 'missed' : 'shown';
}
export function countdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const secs = String(total % 60).padStart(2, '0');
  const mins = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  return h > 0 ? `${h}:${String(mins).padStart(2, '0')}:${secs}` : `${String(mins).padStart(2, '0')}:${secs}`;
}
export function isDraft(value: unknown): value is Draft {
  if (!value || typeof value !== 'object') return false;
  const v = value as Draft;
  return validRegion(v.region) && typeof v.routeId === 'string' && Number.isInteger(v.from) && Number.isInteger(v.to)
    && (v.direction === 1 || v.direction === -1) && (v.mode === 'duration' || v.mode === 'clock')
    && typeof v.minutes === 'string' && typeof v.clock === 'string' && [0,1,2,3,5,10,15].includes(v.lead);
}
export function isTrip(value: unknown): value is Trip {
  if (!value || typeof value !== 'object') return false;
  const v = value as Trip;
  return typeof v.id === 'string' && isDraft(v.draft) && Number.isFinite(v.startedAt) && Number.isFinite(v.arrival) && Number.isFinite(v.alertAt)
    && v.arrival >= v.alertAt && v.alertAt > v.startedAt && (v.result === undefined || v.result === 'shown' || v.result === 'missed');
}
