/* HK overlays only: no journey, location, route or root navigation changes. */
'use strict';
window.HKPanelBack = (() => {
  const key = 'hkPanelBack';
  const page = location.pathname;
  let hooks, panels = [], pending = false, queued = [];
  const valid = state => state?.[key]?.page === page && Array.isArray(state[key].panels);
  const read = state => valid(state) ? [...new Set(state[key].panels.filter(id => Object.hasOwn(hooks, id)))] : [];
  const stateFor = next => ({...history.state, [key]: {page, panels: next}});
  function render(next) {
    const previous = panels;
    panels = next;
    // Hide topmost first; screen saver cleanup must run without stopping tracking.
    [...previous].reverse().forEach(id => { if (!next.includes(id)) hooks[id](false); });
    next.forEach(id => { if (!previous.includes(id)) hooks[id](true); });
    if (previous.length && previous.at(-1) !== next.at(-1)) {
      const focusId = next.at(-1) === 'saver' ? 'screenSaver' : next.at(-1) === 'estimate' ? 'backEstimate' : next.at(-1) === 'settings' ? 'backSettings' : previous.at(-1) === 'estimate' ? 'officialTimeButton' : 'settingsBtn';
      document.getElementById(focusId)?.focus({preventScroll: true});
    }
  }
  function sync() {
    pending = false;
    render(read(history.state));
    const requests = queued;
    queued = [];
    requests.forEach(open);
  }
  function open(id) {
    if (!hooks || !Object.hasOwn(hooks, id) || panels.includes(id)) return;
    if (pending) { if (!queued.includes(id)) queued.push(id); return; }
    const next = [...panels, id];
    history.pushState(stateFor(next), '', location.href);
    render(next);
  }
  function close(id = panels.at(-1)) {
    if (pending || !panels.includes(id)) return;
    if (panels.at(-1) !== id) {
      const next = panels.filter(panel => panel !== id);
      history.replaceState(stateFor(next), '', location.href);
      render(next);
      return;
    }
    // Exactly one traversal per close gesture, even if click/keydown bubbles or repeats.
    pending = true;
    render(panels.slice(0, -1));
    history.back();
  }
  function init(callbacks) {
    hooks = callbacks;
    if (!valid(history.state)) history.replaceState(stateFor([]), '', location.href);
    render(read(history.state));
    window.addEventListener('popstate', sync);
    window.addEventListener('pageshow', event => { if (event.persisted) sync(); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && panels.length) { event.preventDefault(); close(); }
    });
  }
  return {init, open, close};
})();
