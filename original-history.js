/* Japan root navigation. Load before the page bundle; never calls reminder reset/stop. */
(function () {
  'use strict';
  if (window.JTRHistory) return;
  const KEY = '__jtrNavigation', session = Math.random().toString(36).slice(2);
  const handlers = new Map(), entries = new Map();
  let layers = [], sequence = 0, applying = false, pending = false, counter = 0;
  let reminderActive = false;
  const state = (list, seq) => ({session, sequence: seq, layers: list.slice()});
  const merge = value => Object.assign({}, history.state || {}, {[KEY]: value});
  history.replaceState(merge(state([], 0)), '', location.href);
  entries.set(0, []);
  function emit(name, detail) { window.dispatchEvent(new CustomEvent(name, {detail})); }
  function render(next, skipOpen = false) {
    const previous = layers;
    layers = next.slice();
    applying = true;
    try {
      previous.slice().reverse().forEach(id => { if (!next.includes(id)) handlers.get(id)?.(false); });
      if (!skipOpen) next.forEach(id => { if (!previous.includes(id)) handlers.get(id)?.(true); });
    } finally { applying = false; }
    document.documentElement.dataset.jtrHistoryLayer = layers.at(-1) || 'root';
    emit('jtr:history-change', {layers: layers.slice()});
  }
  function write(next, alreadyOpen = false) {
    if (applying || pending) return;
    sequence += 1;
    entries.set(sequence, next.slice());
    history.pushState(merge(state(next, sequence)), '', location.href);
    render(next, alreadyOpen);
  }
  function enter(id, alreadyOpen = false) {
    if (!layers.includes(id) && !applying && !pending) write(layers.concat(id), alreadyOpen);
  }
  function back(id) {
    if (applying || pending) return false;
    const index = id == null ? layers.length - 1 : layers.indexOf(id);
    if (index < 0) return false; // No sentinel entry / no root Back trap.
    const desired = layers.slice(0, index);
    let target = sequence - 1;
    while (target >= 0 && JSON.stringify(entries.get(target)) !== JSON.stringify(desired)) target -= 1;
    if (target >= 0) {
      pending = true;
      history.go(target - sequence);
    } else {
      // A stale/externally changed browser entry: reconcile in place, not a Back loop.
      history.replaceState(merge(state(desired, sequence)), '', location.href);
      entries.set(sequence, desired);
      render(desired);
    }
    return true;
  }
  function observe(id, open) {
    if (applying || pending) return;
    if (open) enter(id, true);
    else if (layers.includes(id)) back(id);
  }
  window.JTRHistory = {
    bind(id, apply) { handlers.set(id, apply); return () => { if (handlers.get(id) === apply) handlers.delete(id); }; },
    observe, enter, back,
    uid(prefix) { return prefix + ':' + (++counter); },
    get layers() { return layers.slice(); },
    get applying() { return applying; },
    get reminderActive() { return reminderActive; },
    setReminder(active) {
      reminderActive = !!active;
      emit('jtr:reminder-state', {active: reminderActive});
    }
  };
  window.addEventListener('beforeunload', event => {
    if (reminderActive) { event.preventDefault(); event.returnValue = ''; }
  });
  window.addEventListener('popstate', event => {
    const value = event.state?.[KEY];
    pending = false;
    if (value?.session === session) {
      sequence = value.sequence;
      render(value.layers || []);
    } else render([]);
  });
  const special = [
    ['advanced', 'jtr:advanced', '[data-jtr-advanced][open]'],
    ['preview', 'jtr:preview', '[data-station-preview]']
  ];
  special.forEach(([id, eventName]) => {
    let trigger = null, detail = null;
    window.JTRHistory.bind(id, open => {
      if (!open) emit(eventName + '-close');
      else {
        emit(eventName + '-show', detail);
        if (id === 'preview' && !document.querySelector('[data-station-preview][open]')) {
          if (window.JTRStationPreview && detail?.station) window.JTRStationPreview.open(detail.station, trigger);
          else if (trigger?.isConnected) trigger.click();
        }
      }
    });
    window.addEventListener(eventName + '-open', event => { detail = event.detail; enter(id, true); });
    window.addEventListener(eventName + '-back', () => back(id));
    window.addEventListener(eventName + '-closed', () => observe(id, false));
    if (id === 'preview') window.addEventListener('jtr:preview-close', event => {
      if (event.cancelable && layers.includes(id)) { event.preventDefault(); back(id); }
    });
    if (id === 'preview') document.addEventListener('click', event => {
      const button = event.target.closest?.('[data-station-preview-back]');
      if (button && layers.includes(id)) { event.preventDefault(); event.stopImmediatePropagation(); back(id); }
      else if (!layers.includes(id)) trigger = event.target.closest?.('button,[role="button"],a') || event.target;
    }, true);
  });
  // Native Escape belongs to the topmost layer, including native <dialog> cancel.
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !layers.length || layers.at(-1) === 'jp') return;
    event.preventDefault(); event.stopImmediatePropagation(); back();
  }, true);
  document.addEventListener('cancel', event => {
    if (!layers.length || layers.at(-1) === 'jp') return;
    event.preventDefault(); event.stopImmediatePropagation(); back();
  }, true);
  // Exiting a genuine native full-screen presentation must not exit its parent.
  let nativeElement = null;
  const nativeId = 'native-fullscreen';
  window.JTRHistory.bind(nativeId, open => {
    if (!open && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else if (open && nativeElement?.isConnected && !document.fullscreenElement) {
      // Browsers may deny this without a fresh gesture; retain a safe parent view.
      Promise.resolve(nativeElement.requestFullscreen?.()).catch(() => {
        observe(nativeId, false);
      });
    }
  });
  document.addEventListener('fullscreenchange', () => {
    // Journey presentation owns one history layer, including its optional
    // document-root native enhancement. Do not add a second Back sentinel.
    if (document.documentElement.dataset.jtrNativeFullscreen === 'journey-fullscreen') return;
    if (document.fullscreenElement) { nativeElement = document.fullscreenElement; enter(nativeId, true); }
    else observe(nativeId, false);
  });
})();
