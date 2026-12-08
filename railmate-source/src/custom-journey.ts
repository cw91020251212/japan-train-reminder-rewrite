import {newDraft, routeSlice, travelDirection, type Draft, type RailRoute} from './core.ts';
import {hasCoordinates, stationText} from './location.ts';
import {esc as h, stopLabel} from './location-view.ts';
import {journeyLineName,sameTransferStop, type JourneyLeg, type JourneyPlan, type JourneyStation} from './journey.ts';

export type CustomLegDraft = Pick<Draft, 'routeId' | 'from' | 'to' | 'direction'>;
export type RouteLookup = (id: string) => RailRoute | undefined;
export const newCustomLeg = (): CustomLegDraft => ({routeId: '', from: -1, to: -1, direction: 1});

/**
 * User-ordered Japanese ride legs, NOT a verified connection or route search.
 * Adjacent legs must use different route IDs; later reuse is allowed.
 * Every stop on each underlying route needs valid coordinates, matching GPS
 * readiness (including stops outside the selected slice). Walking between
 * differently named endpoints is allowed without inferring distance/access.
 * Returns undefined for an empty, incomplete, or invalid selection. No inputs
 * are mutated; the returned core Drafts are fresh, with timing defaults.
 */
export function planFromLegs(drafts: readonly CustomLegDraft[], routeById: RouteLookup): JourneyPlan | undefined {
  if (!drafts.length) return;
  const legs: JourneyLeg[] = [];
  for (const selected of drafts) {
    const line = routeById(selected.routeId);
    if (!line || line.id !== selected.routeId || line.region !== 'jp'
      || legs.at(-1)?.line.id === line.id
      || (selected.direction !== 1 && selected.direction !== -1)
      || line.stops.length < 2 || !line.stops.every(hasCoordinates)) return;
    const draft: Draft = {...newDraft('jp'), routeId: selected.routeId, from: selected.from, to: selected.to, direction: selected.direction};
    const stops = routeSlice(line, draft);
    if (stops.length < 2) return;
    draft.direction = travelDirection(line, draft);
    legs.push({line, draft, stops});
  }
  const endpoint = (leg: JourneyLeg, end: 'from' | 'to'): JourneyStation => {
    const id = `${leg.line.id}:${leg.draft[end]}`;
    return {id, stop: end === 'from' ? leg.stops[0] : leg.stops[leg.stops.length - 1], lines: [leg.line], members: [id]};
  };
  return {
    from: endpoint(legs[0], 'from'), to: endpoint(legs[legs.length - 1], 'to'), legs, custom:true,
    hops: legs.reduce((total, leg) => total + leg.stops.length - 1, 0),
  };
}

/**
 * HTML only: no DOM access, storage, event listeners, preview, or GPS start.
 * An empty array displays one blank draft without mutating the caller's state;
 * initialize parent state with [newCustomLeg()] to match that view.
 * Delegate data-action custom-route/from/to to the parent's indexed picker;
 * custom-dir carries data-value="1"/"-1"; custom-add/remove edit the array.
 * Every control carries a zero-based data-index (add uses the insertion index).
 */
export function customJourneySetup(drafts: readonly CustomLegDraft[], routeById: RouteLookup,
  mapButton: (kind:'route'|'from'|'to', index:number, disabled:boolean)=>string = ()=>''): string {
  const shown = drafts.length ? drafts : [newCustomLeg()];
  const sections = shown.map((draft, index) => {
    const found = routeById(draft.routeId);
    const line = found?.region === 'jp' && found.id === draft.routeId ? found : undefined;
    const validIndex = (n: number) => Boolean(line && Number.isInteger(n) && n >= 0 && n < line.stops.length);
    const from = validIndex(draft.from) ? line!.stops[draft.from] : undefined;
    const to = validIndex(draft.to) ? line!.stops[draft.to] : undefined;
    const prefix = `custom-leg-${index}`;
    const choose = (kind: 'route' | 'from' | 'to', label: string, value: string, markup: string, disabled = false) => {
      const id = `${prefix}-${kind}`;
      const button=mapButton(kind,index,disabled);
      return `<div class="custom-${kind}-field"><label class="tiny-label" for="${id}">${label}</label>${kind==='route'?button:''}<button id="${id}" type="button" class="chooser${value ? ' is-set' : ''}" data-action="custom-${kind}" data-index="${index}" aria-label="${h(`第 ${index + 1} 段 ${label}${value ? `：${value}` : ''}`)}"${disabled ? ' disabled' : ''}>${markup}</button>${kind==='route'?'':button}</div>`;
    };
    const route = choose('route', '路線', line ? `${journeyLineName(line)} · ${line.operator}` : '', line ? `<span class="line-copy"><strong>${h(journeyLineName(line))}</strong><small>${h(line.operator)}</small></span>` : '<span>揀日本路線</span>');
    const stations = choose('from', '上車站', stationText(from), stopLabel(from, '揀上車站'), !line)
      + choose('to', '落車站', stationText(to), stopLabel(to, '揀落車站'), !line || !from);
    const direction = line?.loop ? `<div class="segmented" role="group" aria-labelledby="${prefix}-direction">${([1, -1] as const).map(dir => {
      const next = from ? line.stops[(draft.from + line.stops.length + dir) % line.stops.length] : undefined;
      const label = next ? `下一站：${stationText(next)}` : dir === 1 ? '沿站序方向' : '逆站序方向';
      return `<button type="button" class="seg${draft.direction === dir ? ' active' : ''}" data-action="custom-dir" data-index="${index}" data-value="${dir}" aria-pressed="${draft.direction === dir}" aria-label="${h(`第 ${index + 1} 段 ${label}`)}"${from ? '' : ' disabled'}>${next ? `下一站：${stopLabel(next)}` : h(label)}</button>`;
    }).join('')}</div>` : `<p aria-labelledby="${prefix}-direction">${line && from && to && draft.from !== draft.to ? `往 ${stopLabel(line.stops[draft.to > draft.from ? line.stops.length - 1 : 0])} 方向` : '揀上車站同落車站後顯示方向'}</p>`;
    const previous = index ? routeById(shown[index - 1].routeId) : undefined;
    const previousToIndex = index ? shown[index - 1].to : -1;
    const previousTo = previous?.region === 'jp' && Number.isInteger(previousToIndex) && previousToIndex >= 0 ? previous.stops[previousToIndex] : undefined;
    const walking = previousTo && from && !sameTransferStop(previousTo,from,true)
      ? `<p class="field-hint">上段喺 ${stopLabel(previousTo)} 落車；下一段喺 ${stopLabel(from)} 上車。請自行確認兩站之間點去。</p>` : '';
    return `<li><fieldset class="form-step custom-leg" data-index="${index}"><legend>第 ${index + 1} 段乘車</legend>${route}<div class="station-fields">${stations}</div><div class="custom-direction"><span id="${prefix}-direction" class="tiny-label">乘車方向${line?.loop ? '：請對照車上顯示' : ''}</span>${direction}</div>${walking}<button type="button" class="text-button" data-action="custom-remove" data-index="${index}" aria-label="移除第 ${index + 1} 段乘車"${shown.length === 1 ? ' disabled' : ''}>移除此段</button></fieldset></li>`;
  }).join('');
  return `<section class="custom-journey journey-picker" aria-labelledby="custom-journey-title" aria-describedby="custom-journey-note"><h3 id="custom-journey-title">自行設定轉車行程</h3><p id="custom-journey-note" class="journey-cover">按乘車先後逐段揀路線、上車站同落車站。轉乘由你自行選擇，未核實連接、步行通道或班次；請對照官方資訊。站序唔代表實際班次停站，每段需有完整可用座標。</p><ol class="custom-journey-legs">${sections}</ol><button type="button" class="button secondary" data-action="custom-add" data-index="${shown.length}">加入下一段乘車</button></section>`;
}
